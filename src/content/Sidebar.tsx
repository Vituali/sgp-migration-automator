import React, { useState, useEffect, useCallback } from "react";
import "./sidebar.css";
import { detectScreen } from "../lib/detect";
import { storage, type UiSettings } from "../lib/storage";
import { sgp } from "../lib/sgp";
import { toast } from "../lib/toast";
import { SELECTORS } from "../lib/selectors";
import type { MigrationData, StepId } from "../types/migration";
import StepList from "./components/StepList";
import DataPreview from "./components/DataPreview";

const INITIAL_DATA: MigrationData = {
  loginOriginal: "",
  loginAlterado: "",
  serial: "",
  oltNome: "",
  oltId: "",
  ponLabel: "",
  ponId: "",
  templateNome: "",
  ident: "",
  servicoIdOrigem: "",
  onuIdOrigem: "",
  onuLogin: "",
  onuPassword: "",
  wifiSsid: "",
  wifiPassword: "",
  wifiChannel: "",
  wifiSsid5: "",
  wifiPassword5: "",
  wifiChannel5: "",
  status: "idle",
  completedSteps: [],
  timestamp: Date.now(),
  servicoIdDestino: "",
  contratoIdOrigem: "",
  contratoIdDestino: "",
  nomeCliente: "",
};

const findContractLink = (links: HTMLElement[], data: MigrationData): HTMLElement | undefined => {
  if (links.length === 0) return undefined;
  
  const searchOrig = (data.loginOriginal || "").trim().toLowerCase();
  const searchAlt = (data.loginAlterado || "").trim().toLowerCase();
  
  if (!searchOrig) return links[0];
  
  const isMatch = (text: string) => {
    if (!text) return false;
    const t = text.trim().toLowerCase();
    // Match exato ou o login como palavra isolada
    if (t === searchOrig || (searchAlt && t === searchAlt)) return true;
    if (t.includes(`login: ${searchOrig}`) || (searchAlt && t.includes(`login: ${searchAlt}`))) return true;
    if (t.includes(`login:  ${searchOrig}`) || (searchAlt && t.includes(`login:  ${searchAlt}`))) return true;
    return false;
  };

  const isPartialMatch = (text: string) => {
    if (!text) return false;
    const t = text.trim().toLowerCase();
    // Procura por login: ... ou apenas o login
    return t.includes(searchOrig) || (searchAlt && t.includes(searchAlt));
  };

  console.log(`[SGP] Buscando contrato para "${searchOrig}" entre ${links.length} links...`);

  // 1. Matching exato no texto do link (Prioridade máxima)
  let target = links.find(link => isMatch(link.textContent || ""));
  
  // 2. Matching por ID do serviço no destino se já coletamos
  if (!target && data.servicoIdDestino && window.location.host.includes("53")) {
    target = links.find(link => link.getAttribute("href")?.includes(`/${data.servicoIdDestino}/`));
  }

  // 3. Matching por ID do serviço se estivermos no mesmo SGP (Origem)
  if (!target && data.servicoIdOrigem && window.location.host.includes("35")) {
    target = links.find(link => link.getAttribute("href")?.includes(`/${data.servicoIdOrigem}/`));
  }

  // 4. Se estiver em uma tabela, buscar na linha (TR) por matches
  if (!target) {
    target = links.find(link => {
      const tr = link.closest("tr") || link.closest(".item-contrato") || link.closest(".box") || link.parentElement?.closest("div");
      if (!tr) return false;
      
      // Busca em qualquer elemento descendente do container (não apenas TD)
      const content = tr.textContent?.toLowerCase() || "";
      if (isMatch(content) || isPartialMatch(content)) return true;
      return false;
    });
  }
  
  // 5. Fallback: Matching por partes no texto do próprio link
  if (!target && searchOrig.length > 5) {
     target = links.find(link => isPartialMatch(link.textContent || ""));
  }
  
  // 6. Se houver apenas um link de contrato na página, e o login está em QUALQUER lugar da página
  if (!target && links.length === 1) {
    if (document.body.innerText.toLowerCase().includes(searchOrig)) {
       console.log("[SGP] Apenas um link e login encontrado na página. Assumindo que é este.");
       return links[0];
    }
  }

  if (target) console.log("[SGP] Link do contrato encontrado:", target.getAttribute("href"));
  return target;
};

const isCorrectTab = (data: MigrationData): boolean => {
  if (!data.loginOriginal && !data.nomeCliente) return true;

  const searchOrig = (data.loginOriginal || "").trim().toLowerCase();
  const searchAlt = (data.loginAlterado || "").trim().toLowerCase();
  const searchName = (data.nomeCliente || "").toLowerCase().trim();
  const path = window.location.pathname;

  const isMatch = (text: string) => {
    if (!text) return false;
    const t = text.trim().toLowerCase();
    
    // 1. Match de Login
    if (searchOrig && (t === searchOrig || t.includes(`login: ${searchOrig}`) || t.includes(`login:  ${searchOrig}`))) return true;
    if (searchAlt && (t === searchAlt || t.includes(`login: ${searchAlt}`) || t.includes(`login:  ${searchAlt}`))) return true;
    
    // 2. Match de Nome (mais flexível)
    if (searchName && searchName.length > 5) {
       if (t === searchName || t.includes(searchName)) return true;
       // Tenta match parcial se o texto for grande (ex: "Cliente: FULANO DE TAL")
       if (searchName.length > 10 && t.length > 10 && (t.includes(searchName) || searchName.includes(t))) return true;
    }
    
    return false;
  };

  // 1. Verificar IDs na URL (Método mais seguro)
  const idInUrl = path.match(/\/(?:internet|contrato|servicos|onu|cliente)\/(\d+)\//)?.[1] || 
                  path.match(/\/cliente\/(\d+)/)?.[1] ||
                  path.match(/\/contrato\/(\d+)/)?.[1];
  
  if (idInUrl) {
    if (data.servicoIdOrigem === idInUrl || 
        data.servicoIdDestino === idInUrl || 
        data.contratoIdOrigem === idInUrl || 
        data.contratoIdDestino === idInUrl || 
        (data as any).onuIdOrigem === idInUrl) {
      return true;
    }
    // Se temos um ID de destino gravado e a URL tem um ID diferente, bloqueia IMEDIATAMENTE (Segurança de múltiplas abas)
    // Mas apenas se estivermos em abas de serviço/contrato (no cliente pode ter vários IDs de contrato listados)
    if (window.location.host.includes("53") && data.servicoIdDestino && idInUrl && 
        path.match(/\/(internet|contrato|servicos)\//) &&
        data.servicoIdDestino !== idInUrl) {
        console.warn(`[SGP Safety] Aba bloqueada: ID ${idInUrl} não coincide com o destino esperado ${data.servicoIdDestino}`);
        return false;
    }
  }

  // 2. Procura o Login em campos de formulário (Muito confiável)
  const inputs = document.querySelectorAll('input[name*="login"], #id_onu_login, #id_login, #id_description, #id_service-autocomplete, #id_clientebusca');
  for (const input of Array.from(inputs)) {
    const val = (input as HTMLInputElement).value || "";
    if (val.length < 3) continue;
    if (isMatch(val)) return true;
  }

  // 3. Procura o Login/Nome na página (Elementos de identificação)
  const loginElements = document.querySelectorAll('span.blue_bold, .ss_bold2, #id_cliente_descr, .nome_cliente, .breadcrumb, .box-title, strong, b, .ss_bold, td.bold, .page-header h1, .profile-username');
  let foundIdentification = false;
  
  for (const el of Array.from(loginElements)) {
    const text = el.textContent?.trim().toLowerCase() || "";
    if (text === "" || text.length < 3) continue;
    foundIdentification = true;
    if (isMatch(text)) return true;
  }

  // 4. Fallback: Se estivermos numa página de cliente/contrato, busca no corpo inteiro
  const bodyText = document.body.innerText.toLowerCase();
  if (searchOrig && bodyText.includes(searchOrig)) return true;
  if (searchAlt && bodyText.includes(searchAlt)) return true;
  if (searchName && searchName.length > 8 && bodyText.includes(searchName)) return true;

  // 5. Caso especial: Se acabamos de chegar no destino (.53) e ainda não temos IDs,
  // mas o login ou nome está em algum lugar (mesmo que não seja nos seletores oficiais)
  if (window.location.host.includes("53") && !data.servicoIdDestino) {
    if (searchOrig && bodyText.includes(searchOrig)) return true;
    if (searchName && bodyText.includes(searchName)) return true;
  }

  // Se achamos elementos de identificação fortes mas nenhum bateu, bloqueia por segurança
  if (foundIdentification && !path.includes("/list/")) {
    console.warn("[SGP Safety] Bloqueio de segurança: Elementos de ID encontrados mas nenhum bate com", searchOrig, "ou", searchName);
    return false;
  }

  return true; 
};

const Sidebar: React.FC = () => {
  const [data, setData] = useState<MigrationData>(INITIAL_DATA);
  const [count, setCount] = useState(0);
  const [isMinimized, setIsMinimized] = useState(false);
  const [isStepsVisible, setIsStepsVisible] = useState(true);
  const [opacity, setOpacity] = useState(0.95);
  const isProcessing = React.useRef(false);
  const lastHref = React.useRef(window.location.href);
  
  const screen = detectScreen();

  useEffect(() => {
    let isMounted = true;

    async function init() {
      const saved = await storage.getMigrationData();
      const savedCount = await storage.getMigrationCount();
      const uiSettings = await storage.getUiSettings();
      
      if (!isMounted) return;

      setCount(savedCount);
      setIsStepsVisible(uiSettings.isStepsVisible);
      setOpacity(uiSettings.opacity || 0.95);

      if (saved) {
        if (Date.now() - saved.timestamp > 2 * 60 * 60 * 1000) {
          await storage.clearMigrationData();
          setData(INITIAL_DATA);
        } else {
          setData(saved);
          // Capturar ID do destino se estivermos lá
          const path = window.location.pathname;
          if (screen?.startsWith("destino_")) {
            const idMatch = path.match(/\/(?:internet|contrato|servicos|onu)\/(\d+)\//);
            if (idMatch && idMatch[1]) {
               const id = idMatch[1];
               if (path.includes("/contrato/") && saved?.contratoIdDestino !== id) {
                  await storage.setMigrationData({ ...saved!, contratoIdDestino: id });
               } else if (path.includes("/internet/") && saved?.servicoIdDestino !== id) {
                  await storage.setMigrationData({ ...saved!, servicoIdDestino: id });
               }
            }
          }
        }
      }
    }

    init();

    // Detecção de busca automática via URL (?ext_search_login=...)
    const urlParams = new URLSearchParams(window.location.search);
    const extSearch = urlParams.get("ext_search_login");
    if (extSearch) {
      setTimeout(() => sgp.autoSearchLogin(extSearch), 1000);
    }

    // Listener para sincronizar estado entre abas (isolado por tabId)
    const handleStorageChange = (
      changes: { [key: string]: chrome.storage.StorageChange },
      areaName: string
    ) => {
      if (areaName !== 'local') return;

      // 1. Sincronização de Preferências Globais (UI)
      if (changes['sgp_ui_settings']) {
        const nextUi = changes['sgp_ui_settings'].newValue as UiSettings;
        if (nextUi) {
          setIsStepsVisible(nextUi.isStepsVisible);
          setOpacity(nextUi.opacity || 0.95);
        }
      }

      // 2. Sincronização de Dados da Aba (Contexto da Migração)
      chrome.runtime.sendMessage({ type: 'GET_TAB_ID' }, (response) => {
        const tabKey = `sgp_migration_${response?.tabId}`;
        if (!changes[tabKey]) return;

        const newValue = changes[tabKey].newValue as MigrationData;
        const oldValue = changes[tabKey].oldValue as MigrationData;

        if (newValue) {
          setData(newValue);
          const stepsChanged = JSON.stringify(newValue.completedSteps) !== JSON.stringify(oldValue?.completedSteps);
          const statusChanged = newValue.status !== oldValue?.status;
          if (stepsChanged || statusChanged) {
            console.log("[Sidebar] Estado sincronizado desta aba.");
            isProcessing.current = false;
          }
        }
      });
    };
    chrome.storage.onChanged.addListener(handleStorageChange);

    return () => {
      isMounted = false;
      chrome.storage.onChanged.removeListener(handleStorageChange);
    };
  }, []);

  const updateData = useCallback(
    async (updates: Partial<MigrationData>) => {
      const saved = await storage.getMigrationData();
      const current = saved || data;
      const newData = { ...current, ...updates, timestamp: Date.now() };

      setData(newData);
      await storage.setMigrationData(newData);
    },
    [data],
  );

  // Monitor especial de OLT
  useEffect(() => {
    if (data.oltNome === "OLT NOKIA ALTO - 192.168.140.10") {
      toast.warning("Atenção: OLT NOKIA ALTO Detectada!", 10000);
    }
  }, [data.oltNome]);

  // Handlers para automação e UI
  const handleCollectOnu = useCallback(async () => {
    if (!(data.completedSteps || []).includes("edit_onu")) {
      console.log("[Sidebar] Iniciando coleta automática de dados da ONU...");
      const collected = await sgp.collectOnuData();
      
      console.log("[Sidebar] Salvando dados coletados...");
      await updateData({
        ...collected,
        completedSteps: Array.from(new Set([...data.completedSteps, "edit_onu"])) as StepId[],
      });

      console.log("[Sidebar] Dados salvos. Voltando para o serviço...");
      setTimeout(() => {
        window.history.back();
      }, 1000);
    }
  }, [data.completedSteps, updateData]);

  const handleGoToCancel = useCallback(() => {
    const btn = document.querySelector(SELECTORS.origem.btnCancel) || Array.from(document.querySelectorAll("a.button.green")).find((el) => el.textContent?.includes("Status"));
    if (btn) (btn as HTMLElement).click();
    else alert("Botão de cancelar contrato não encontrado.");
  }, []);

  const handleGoToChangeLogin = useCallback(() => {
    const btn = document.querySelector(SELECTORS.origem.btnAlterLogin) || Array.from(document.querySelectorAll("a.button.rosy")).find((el) => el.textContent?.includes("Alterar Login"));

    if (btn) {
      (btn as HTMLElement).click();
    } else {
      const links = Array.from(document.querySelectorAll('a[href*="/admin/servicos/internet/"]'));
      let targetLink: HTMLElement | undefined;
      if (data.loginOriginal) {
        targetLink = links.find(link => {
          const search = data.loginOriginal.trim().toLowerCase();
          if (link.textContent?.trim().toLowerCase() === search) return true;
          const strongs = Array.from((link as HTMLElement).querySelectorAll('strong'));
          return strongs.some(s => s.textContent?.trim().toLowerCase() === search);
        }) as HTMLElement;
        if (!targetLink) {
          targetLink = links.find((link) => link.closest("tr")?.textContent?.includes(data.loginOriginal)) as HTMLElement;
        }
      }
      if (targetLink) {
        console.log("[Sidebar] Redirecionando para o contrato antes de alterar login...");
        const href = targetLink.getAttribute("href");
        if (href) {
          window.location.href = href + (href.endsWith("/") ? "login/change/" : "/login/change/");
        } else {
          targetLink.click();
        }
      } else {
        toast.warning("Botão de alterar login não encontrado e também não achamos o contrato na lista.");
      }
    }
  }, [data.loginOriginal]);

  const handleCancel = useCallback(async () => {
    if (isProcessing.current) return;
    if (!(data.completedSteps || []).includes("cancel_contract")) {
      isProcessing.current = true;
      console.log("[Sidebar] Preenchendo formulário de cancelamento...");
      const newSteps = Array.from(new Set([...data.completedSteps, "cancel_contract"])) as StepId[];
      await updateData({ completedSteps: newSteps });
      await sgp.cancelContract();
      // Não resetamos o lock pois a página deve recarregar
    }
  }, [data.completedSteps, updateData]);

  const handleChangeLogin = useCallback(async () => {
    if (isProcessing.current) return;
    if ((data.completedSteps || []).includes("cancel_contract") && !(data.completedSteps || []).includes("change_login")) {
      isProcessing.current = true;
      console.log("[Sidebar] Preenchendo formulário de alteração de login...");
      const newLogin = (data.loginOriginal || "cliente") + "1";
      const updatedData = { ...data, loginAlterado: newLogin };

      const newSteps = Array.from(new Set([...data.completedSteps, "change_login"])) as StepId[];
      await updateData({ loginAlterado: newLogin, completedSteps: newSteps });

      await sgp.changeLogin(updatedData);
      // Não resetamos o lock pois a página deve recarregar
    }
  }, [data, updateData]);

  const handleActivate = useCallback(async () => {
    if (isProcessing.current) return;
    if (!(data.completedSteps || []).includes("activate_client")) {
      isProcessing.current = true;
      console.log("[Sidebar] Preenchendo formulário de ativação no destino...");
      const newSteps = Array.from(new Set([...data.completedSteps, "activate_client"])) as StepId[];
      await updateData({ completedSteps: newSteps });
      await sgp.activateClient();
      // Não resetamos o lock pois a página deve recarregar
    }
  }, [data.completedSteps, updateData]);

  // Execução de automação baseada na tela detectada
  useEffect(() => {
    // Usamos um intervalo pois o SGP carrega muitas tabelas via AJAX/DataTables
    // sem recarregar a página ou mudar a URL imediatamente.
    const interval = setInterval(() => {
      const activeScreen = detectScreen();

      // Resetar trava se a URL mudou (navegação concluída)
      if (lastHref.current !== window.location.href) {
        lastHref.current = window.location.href;
        if (isProcessing.current) {
          console.log("[Sidebar] URL mudou. Resetando trava de processamento.");
          isProcessing.current = false;
        }
      }
      
      // Bloqueio de Segurança: Não rodar automação se a aba não pertencer ao cliente atual
      if (data.status !== "idle" && data.status !== "collecting" && !isCorrectTab(data)) {
        return;
      }

      // Auto-avançar da confirmação para o cancelamento (.35)
      if (activeScreen === "origem_servico" && data.status === "confirming" && !(data.completedSteps || []).includes("cancel_contract")) {
         if (!isProcessing.current) {
            console.log("[Sidebar] Automação: Indo para a tela de cancelamento...");
            isProcessing.current = true;
            handleGoToCancel();
            setTimeout(() => { isProcessing.current = false; }, 3000);
         }
      }

      // Capturar ID do serviço no destino para travar as abas corretamente
      // Segurança: Só captura se o login bater (isCorrectTab já roda antes no interval)
      if (activeScreen === "destino_servico" && !data.servicoIdDestino) {
        const id = window.location.pathname.match(/\/internet\/(\d+)\//)?.[1];
        if (id && isCorrectTab(data)) {
          console.log("[Sidebar] Capturado ID Destino validado por login:", id);
          updateData({ servicoIdDestino: id });
        }
      }

      if (activeScreen === "origem_servico" && data.status === "collecting") {
        if (!data.oltNome || !data.serial) {
          console.log("[Sidebar] Faltam dados (OLT ou Serial). Abrindo aba FTTx Detalhes...");
          const tab = Array.from(document.querySelectorAll("a.ui-tabs-anchor")).find((el) => el.textContent?.includes("FTTx Detalhes")) as HTMLElement;
          if (tab) {
             tab.click();
             const extraData = sgp.parseFttxDetails();
             if (extraData.oltNome || extraData.serial) {
                console.log("[Sidebar] Dados extras coletados com sucesso!");
                updateData(extraData);
             }
          }
        }
      }

      if (activeScreen === "origem_onu_edit" && !(data.completedSteps || []).includes("edit_onu")) {
         console.log("[Sidebar] Tela de Edição detectada. Iniciando coleta...");
         handleCollectOnu();
         clearInterval(interval);
      }
      
      if (activeScreen === "origem_contrato_cancel" && data.status === "confirming") {
         console.log("[Sidebar] Tela de cancelamento detectada. Disparando handleCancel...");
         handleCancel();
         clearInterval(interval);
      }
      
      if (activeScreen === "origem_login_change" && data.status === "confirming") {
         console.log("[Sidebar] Tela de alteração de login detectada. Disparando handleChangeLogin...");
         handleChangeLogin();
         clearInterval(interval);
      }

      // Auto-abrir aba FTTx Detalhes e prosseguir com as ações da ONU (Editar / Descadastrar)
      if (activeScreen === "origem_servico" && (data.completedSteps || []).includes("change_login") && !(data.completedSteps || []).includes("deauth_onu")) {
        const fttxTab = Array.from(document.querySelectorAll("a.ui-tabs-anchor")).find((el) => el.textContent?.includes("FTTx Detalhes")) as HTMLElement;
        if (fttxTab) {
          const li = fttxTab.closest("li");
          const isInactive = li && !li.classList.contains("ui-tabs-active") && li.getAttribute("aria-selected") !== "true";
          if (isInactive) {
            console.log("[Sidebar] Abrindo aba FTTx Detalhes automaticamente...");
            fttxTab.click();
            // Não limpamos o interval aqui pois ainda podemos precisar de automações nesta tela
          } else {
            // A aba está ativa. Verificar se carregou os botões.
            const isFttxLoaded = document.querySelector(SELECTORS.origem.btnEditOnu) || document.querySelector(SELECTORS.origemOnu.btnDeauth);
            
            if (isFttxLoaded && !isProcessing.current) {
            const needsEditOnu = !(data.serial && ((data.serial || "").trim().toUpperCase().startsWith("FHTT") || (data.serial || "").trim().toUpperCase().startsWith("NBEL")));
              
              if (!(data.completedSteps || []).includes("edit_onu") && needsEditOnu) {
                if (data.status !== "origem_editando_onu") {
                  console.log("[Sidebar] Automação: Iniciando coleta (Editar ONU)...");
                  isProcessing.current = true;
                  updateData({ status: "origem_editando_onu" }).then(() => {
                    sgp.goToEditOnu();
                  });
                }
              } else if (!(data.completedSteps || []).includes("deauth_onu")) {
                if (data.status !== "origem_descadastrando") {
                  console.log("[Sidebar] Automação: Iniciando descadastro (Deauth ONU)...");
                  isProcessing.current = true;
                  handleDeauth();
                }
              }
            }
          }
        }
      }

      // Auto-abrir destino .53 após descadastro completo
      if ((activeScreen === "origem_servico" || activeScreen === "origem_cliente") && 
          (data.completedSteps || []).includes("deauth_onu") && 
          data.status === "origem_descadastrando") {
        if (!isProcessing.current) {
          console.log("[Sidebar] Automação: Abrindo busca no .53 e encerrando fluxo na origem.");
          
          isProcessing.current = true;
          // Atualiza status ANTES de abrir a aba para o background clonar o estado correto
          updateData({ status: "destino_ready" }).then(() => {
            const search = data.loginOriginal || data.loginAlterado;
            if (search) {
              const url = `http://201.158.20.53:8000/admin/cliente/list/?login=${search}&botao_consulta=Consultar`;
              chrome.runtime.sendMessage({ type: "OPEN_TAB", url });
            }
          });
        }
      }

      // Auto-correção: Se caiu no .53 e o status ainda é de origem, força para destino_ready
      if (window.location.host.includes("53") && data.status === "origem_descadastrando") {
        console.log("[Sidebar] Auto-correção: Ajustando status para destino_ready no servidor .53");
        updateData({ status: "destino_ready" });
      }

      // Auto-deteção de "Encontrar Cliente" no destino
      // Só marcamos se o status já estiver indicando que estamos na fase de destino
      // EXCLUSIVIDADE: Apenas quando chegar na tela de SERVIÇO (Internet)
      if (data.status?.startsWith("destino_") && 
          activeScreen === "destino_servico" && 
          !(data.completedSteps || []).includes("find_client_destino")) {
         console.log("[Sidebar] Identificado serviço de internet no destino. Marcando cliente como encontrado.");
         updateData({ completedSteps: Array.from(new Set([...(data.completedSteps || []), "find_client_destino"])) as StepId[] });
      }

      // Exclusividade: Apenas na tela de serviço (Internet), após validação de login e após encontrar o cliente
      // Garantia: Ativação exclusiva na tela de Serviço de Internet (destino_servico)
      if (data.status?.startsWith("destino_") && 
          activeScreen === "destino_servico" && 
          (data.completedSteps || []).includes("find_client_destino") &&
          !(data.completedSteps || []).includes("activate_client")) {
        
        // Verificação final: se já estiver ativo na tela, não clica
        const statusEl = document.querySelector(SELECTORS.origem.serviceStatus);
        const statusText = statusEl?.textContent?.trim().toLowerCase();
        if (statusText === "ativo") {
          console.log("[Sidebar] Proteção: Cliente já está ATIVO nesta aba. Pulando clique automática de ativação.");
          return;
        }

        const btn = document.querySelector('a[href*="/status/add/"]') || 
                    Array.from(document.querySelectorAll('a.button.green, a.button')).find(el => el.textContent?.includes("Status"));
                    
        if (btn && !isProcessing.current) {
          console.log("[Sidebar] Automação: Tela de serviço detectada. Iniciando ativação...");
          isProcessing.current = true;
          updateData({ status: "destino_ativando" }).then(() => {
            (btn as HTMLElement).click();
          });
        }
      }

      // Auto-retornar ao contrato na origem (.35) logo após cancelar se cairmos na página do cliente
      if (activeScreen === "origem_cliente" && (data.completedSteps || []).includes("cancel_contract") && !(data.completedSteps || []).includes("change_login") && data.loginOriginal) {
         const links = Array.from(document.querySelectorAll('a[href*="/admin/servicos/internet/"]')) as HTMLElement[];
         const targetLink = findContractLink(links, data);
         
         if (targetLink) {
           const href = targetLink.getAttribute("href");
           if (href) {
             console.log("[SGP] Redirecionando automaticamente para alterar login...");
             window.location.href = href + (href.endsWith("/") ? "login/change/" : "/login/change/");
             clearInterval(interval);
           }
         }
      }

      // Auto-retornar ao contrato se cairmos na página do cliente mas já alteramos login (!deauth)
      if (activeScreen === "origem_cliente" && (data.completedSteps || []).includes("change_login") && !(data.completedSteps || []).includes("deauth_onu") && data.loginOriginal) {
         const links = Array.from(document.querySelectorAll('a[href*="/admin/servicos/internet/"]')) as HTMLElement[];
         const targetLink = findContractLink(links, data);
         
         if (targetLink) {
           const href = targetLink.getAttribute("href");
           if (href) {
             console.log("[SGP] Voltando para o contrato automaticamente...");
             window.location.href = href;
             clearInterval(interval);
           }
         }
      }

      if (activeScreen === "destino_status_add" && data.status === "destino_ativando") {
        handleActivate();
        clearInterval(interval);
      }

      // Auto-deteção de conclusão na volta para a tela de serviço
      if (data.status?.startsWith("destino_") && 
          activeScreen === "destino_servico" && 
          !(data.completedSteps || []).includes("activate_client")) {
        const statusEl = document.querySelector(SELECTORS.origem.serviceStatus);
        const statusText = statusEl?.textContent?.trim().toLowerCase();
        
        if (statusText === "ativo") {
          console.log("[SGP] Serviço detectado como ATIVO no destino. Finalizando...");
          handleIncrement();
          
          const newSteps = Array.from(new Set([...data.completedSteps, "find_client_destino", "activate_client"])) as StepId[];
          updateData({
            status: "destino_ready",
            completedSteps: newSteps,
          });
        }
      }

      if ((activeScreen === "destino_cliente_list" || activeScreen === "destino_cliente") && data.loginOriginal) {
        // Soft Lock: Não entrar no contrato se já terminamos tudo (auth_onu feito)
        if (!isProcessing.current && !(data.completedSteps || []).includes("auth_onu")) {
          console.log("[Sidebar] Tentando entrar no contrato no destino (Necessário para ativação ou provisionamento)...");
          // Busca primeiro por links de contrato (internet), depois por links de cliente (para entrar no dashboard)
          let linkSelectors = [
            'a[href*="/admin/servicos/internet/"]',
            'a[href*="/admin/servicos/internet/detail/"]',
            'a[href*="/admin/contrato/"]',
            'a[href*="/admin/cadastro/contrato/"]',
            'a[href*="/admin/cliente/"]',
            'a[href*="/admin/cadastro/cliente/"]'
          ];
          
          let allLinks: HTMLElement[] = [];
          for (const selector of linkSelectors) {
            const found = Array.from(document.querySelectorAll(selector)) as HTMLElement[];
            if (found.length > 0) {
              allLinks = [...allLinks, ...found];
            }
          }

          // Filtrar links duplicados por href
          const seenHrefs = new Set();
          const links = allLinks.filter(link => {
            const href = link.getAttribute('href');
            if (!href || seenHrefs.has(href)) return false;
            seenHrefs.add(href);
            return true;
          });
          
          console.log(`[Sidebar] Encontrados ${links.length} links potenciais.`);
          const targetLink = findContractLink(links, data);
          
          if (targetLink) {
            console.log("[SGP] Alvo encontrado para redirecionamento automático!");
            isProcessing.current = true;
            
            const href = targetLink.getAttribute("href");
            if (href) {
              console.log("[SGP] Redirecionando automaticamente para:", href);
              window.location.href = href;
            } else {
              console.log("[SGP] Alvo não possui href direto. Tentando clique...");
              targetLink.click();
            }
          } else if (links.length > 0) {
            console.warn(`[SGP] Encontramos ${links.length} links, mas nenhum bateu com o login: ${data.loginOriginal}. Talvez o contrato ainda não esteja visível ou a aba errada está aberta.`);
          }
        } else if (isProcessing.current) {
          // Log discreto opcional para saber que está travado
          // console.log("[Sidebar] Bloqueado por isProcessing.current");
        }
      }

      // Automatizar provisionamento no destino (Seleção de OLT -> Busca de ONU)
      // Soft Lock: Só provisiona se já tiver ativado o cliente
      if (activeScreen === "destino_servico" && 
          (data.completedSteps || []).includes("activate_client") && 
          !(data.completedSteps || []).includes("auth_onu")) {
        const select = document.querySelector(SELECTORS.destino.oltSelect) as HTMLSelectElement;
        const ajaxIndicator = document.querySelector("#ajax-indicator");
        const isAjaxLoading = ajaxIndicator && (ajaxIndicator as HTMLElement).style.display !== "none";

        if (select && data.oltId && !isAjaxLoading && !isProcessing.current) {
          if (select.value !== data.oltId) {
            console.log("[Sidebar] Automação: Selecionando OLT...");
            isProcessing.current = true;
            sgp.autoSelectUnauthOnu(data);
            // O disparar do change vai fazer o ajax-indicator aparecer.
            // O próximo ciclo do interval (1s) vai detectar o loading ou a conclusão.
            setTimeout(() => { isProcessing.current = false; }, 2000);
          } else {
            // OLT já selecionada e não está carregando. Buscar na tabela.
            const table = document.querySelector(SELECTORS.destino.unauthTable);
            if (table) {
              console.log("[Sidebar] Automação: Buscando ONU na tabela...");
              isProcessing.current = true;
              sgp.searchAndClickOnu(data.serial);
            }
          }
        }
      }

      // Preenchimento automático no provisionamento (.53)
      if (activeScreen === "destino_auth_onu" && 
          (data.completedSteps || []).includes("activate_client") && 
          (data.completedSteps || []).includes("find_client_destino") &&
          !(data.completedSteps || []).includes("auth_onu")) {
        if (!isProcessing.current) {
          console.log("[Sidebar] Automação: Preenchendo formulário de provisionamento...");
          isProcessing.current = true;
          
          sgp.fillAuthOnu(data)
            .then(async () => {
              console.log("[Sidebar] Preenchimento concluído. Atualizando progresso...");
              const newSteps = Array.from(new Set([...(data.completedSteps || []), "auth_onu"])) as StepId[];
              await updateData({ 
                status: "destino_provisionando", 
                completedSteps: newSteps 
              });
              // Mantemos isProcessing = true para evitar que o interval tente preencher de novo
            })
            .catch((err) => {
              console.error("[Sidebar] Erro no preenchimento automático:", err);
              isProcessing.current = false;
            });

          // Timeout de segurança: se em 20s não mudou de página ou não terminou, libera o lock
          setTimeout(() => {
            if (isProcessing.current && !(data.completedSteps || []).includes("auth_onu")) {
              console.log("[Sidebar] Resetando lock de processamento por timeout no provisionamento.");
              isProcessing.current = false;
            }
          }, 20000);
        }
      }

      // Detectar status "Pendente" na origem e dar um "empurrão" (refresh)
      if (activeScreen === "origem_servico" && (data.completedSteps || []).includes("change_login") && !(data.completedSteps || []).includes("deauth_onu")) {
        const statusEl = document.querySelector(SELECTORS.origem.serviceStatus);
        const statusText = statusEl?.textContent?.trim().toLowerCase();
        
        if (statusText === "pendente") {
           console.log("[Sidebar] Status detectado como PENDENTE. Aguardando atualização do SGP...");
           // Se estiver pendente por mais de 5 segundos nesta tela, dá um refresh para forçar atualização
           if (!window.hasOwnProperty('_pending_refresh_set')) {
             (window as any)._pending_refresh_set = true;
             toast.info("Serviço está PENDENTE. Atualizando página em 4s para sincronizar...", 4000);
             setTimeout(() => {
               window.location.reload();
             }, 4000);
           }
        }
      }
    }, 500);

    return () => clearInterval(interval);
  }, [screen, data.status, data.loginOriginal, data.completedSteps, handleCollectOnu, handleCancel, handleChangeLogin, handleActivate, updateData]);

  // Handlers Manuais
  const handleStartMigration = async () => {
    console.log("[Sidebar] Iniciando fluxo de migração...");
    const baseData = await sgp.collectServiceData();
    await updateData({
      ...baseData,
      status: "collecting",
      completedSteps: [],
    });
  };

  const handleConfirmGathered = async () => {
    await updateData({
      status: "confirming",
      completedSteps: Array.from(new Set([...data.completedSteps, "collect"])) as StepId[],
    });
  };

  const handleDeauth = async () => {
    console.log("[Sidebar] Iniciando processo de descadastro...");

    const current = await storage.getMigrationData();
    const completedSteps = Array.from(new Set([...(current?.completedSteps || []), "deauth_onu"])) as StepId[];

    await updateData({
      status: "origem_descadastrando",
      completedSteps: completedSteps,
    });

    // O descadastro geralmente causa recarregamento da página
    await sgp.deauthOnu();
    
    // Se a página não recarregou imediatamente, libera a trava para que o listener subsequente consiga abrir e mudar o status
    isProcessing.current = false;
  };

  const handleProvision = async () => {
    await sgp.fillAuthOnu(data);
    const completed = Array.from(new Set([...data.completedSteps, "auth_onu"])) as StepId[];
    await updateData({
      status: "destino_ativando",
      completedSteps: completed,
    });
  };

  const handleTL1 = async () => {
    await sgp.sendTl1();
  };

  const handleToggleStep = async (id: StepId) => {
    const isDone = (data.completedSteps || []).includes(id);
    let newSteps: StepId[];

    if (isDone) {
      newSteps = data.completedSteps.filter((s) => s !== id);
    } else {
      newSteps = [...data.completedSteps, id];
    }

    await updateData({ completedSteps: Array.from(new Set(newSteps)) as StepId[] });
  };

  const handleReset = async () => {
    if (confirm("Deseja realmente limpar todos os dados e reiniciar o fluxo?")) {
      await storage.clearMigrationData();
      setData(INITIAL_DATA);
      isProcessing.current = false;
    }
  };

  const handleIncrement = async () => {
    const newCount = count + 1;
    setCount(newCount);
    await storage.setMigrationCount(newCount);
  };

  const handleFinishAndReset = async () => {
    // Incrementa o contador
    await handleIncrement();
    toast.success("Migração finalizada! Contador +1.", 3000);

    // Limpa os dados para o próximo (sem confirmação pois o botão já é a intenção)
    await storage.clearMigrationData();
    setData(INITIAL_DATA);
    isProcessing.current = false;
  };

  const handleDecrement = async () => {
    if (count > 0) {
      const newCount = count - 1;
      setCount(newCount);
      await storage.setMigrationCount(newCount);
    }
  };

  const steps: { id: StepId; label: string }[] = [
    { id: "collect" as StepId, label: "Coleta de dados" },
    { id: "cancel_contract" as StepId, label: "Cancelar contrato no .35" },
    { id: "change_login" as StepId, label: "Alterar login no .35" },
    ...(((data.serial || "").toUpperCase().startsWith("FHTT") || (data.serial || "").toUpperCase().startsWith("NBEL")) 
        ? [] 
        : [{ id: "edit_onu" as StepId, label: "Editar ONU no .35" }]),
    { id: "deauth_onu" as StepId, label: "Descadastrar ONU no .35" },
    { id: "find_client_destino" as StepId, label: "Encontrar cliente no .53" },
    { id: "activate_client" as StepId, label: "Ativar o cliente no .53" },
    { id: "auth_onu" as StepId, label: "Provisionar no .53" }
  ];

  if (data.serial?.startsWith("ALCL")) {
    steps.push({ id: "tl1" as StepId, label: "Comando TL1 (Alcatel)" });
  }

  const currentStep = steps.find((s) => !(data.completedSteps || []).includes(s.id))?.id;

  return (
    <div 
      id="sgp-migration-root" 
      style={{ 
        transform: isMinimized ? "translateX(calc(100% - 40px))" : "none",
        opacity: isMinimized ? 0.3 : opacity 
      }}
    >
      <div className="sgp-sidebar-header">
        <h1>Migração SGP</h1>
        <button onClick={() => setIsMinimized(!isMinimized)} className="sgp-minimize-btn" style={{ position: "absolute", left: 0, background: "none", border: "none", color: "var(--sgp-accent)", cursor: "pointer", padding: 10 }}>
          {isMinimized ? "◀" : "▶"}
        </button>
      </div>

      <div className="sgp-sidebar-content">
        <div className="sgp-counter-card animate-fade">
          <div className="sgp-counter-title">Migrações Concluídas</div>
          <div className="sgp-counter-main">
            <div className="sgp-counter-value">{count}</div>
          </div>
          <div className="sgp-counter-controls">
            <button title="Reduzir" className="sgp-counter-btn sgp-counter-btn-minus" onClick={handleDecrement}>−</button>
            <button title="Adicionar" className="sgp-counter-btn sgp-counter-btn-plus" onClick={handleIncrement}>+</button>
          </div>
        </div>

        <div className="sgp-card animate-fade">
          <div className="sgp-card-title">Status: {(data.status || 'idle').toUpperCase()}</div>
          <div style={{ fontSize: "0.75rem", color: "var(--sgp-text-muted)" }}>
            Tela detectada: <span style={{ color: "var(--sgp-accent)" }}>{detectScreen()}</span>
          </div>
        </div>
        
        <div 
          className="sgp-sidebar-section-header" 
          onClick={() => {
            const next = !isStepsVisible;
            setIsStepsVisible(next);
            storage.setUiSettings({ isStepsVisible: next });
          }}
          style={{ 
            display: 'flex', 
            justifyContent: 'space-between', 
            alignItems: 'center', 
            padding: '8px 12px',
            backgroundColor: 'rgba(255,255,255,0.05)',
            borderRadius: '8px',
            cursor: 'pointer',
            marginBottom: '10px',
            transition: 'background 0.2s',
            fontSize: '0.75rem',
            fontWeight: 'bold',
            color: 'var(--sgp-text-muted)'
          }}
        >
          <span>ETAPAS DA MIGRAÇÃO</span>
          <span>{isStepsVisible ? '▼' : '▲'}</span>
        </div>

        {isStepsVisible && (
          <StepList steps={steps} completedSteps={data.completedSteps} currentStepId={currentStep} onToggleStep={handleToggleStep} />
        )}

        <div style={{ marginTop: 24 }} className="animate-fade">
          {screen === "origem_cliente" && (
            <button
              className="sgp-btn sgp-btn-primary"
              onClick={() => {
                const links = Array.from(document.querySelectorAll('a[href*="/admin/servicos/internet/"]')) as HTMLElement[];
                const targetLink = findContractLink(links, data);
                if (targetLink) targetLink.click();
                else alert("Nenhum contrato de internet encontrado.");
              }}
            >
              Entrar no Contrato (Internet)
            </button>
          )}

          {(screen === "destino_cliente_list" || screen === "destino_cliente") && (
            <button
              className="sgp-btn sgp-btn-success"
              style={{ marginBottom: "12px" }}
              onClick={() => {
                const links = Array.from(document.querySelectorAll('a[href*="/admin/servicos/internet/"]')) as HTMLElement[];
                const targetLink = findContractLink(links, data);
                if (targetLink) targetLink.click();
                else alert("Nenhum contrato de internet encontrado.");
              }}
            >
              🚀 Entrar no Contrato de Destino
            </button>
          )}

          {screen === "origem_servico" && data.status === "idle" && (
            <button className="sgp-btn sgp-btn-primary" onClick={handleStartMigration}>
              Iniciar Migração
            </button>
          )}

          {screen === "origem_servico" && data.status === "collecting" && (
            <>
              <DataPreview data={data} />
              <button className="sgp-btn sgp-btn-primary" onClick={handleConfirmGathered}>
                Confirmar Dados Coletados
              </button>
            </>
          )}

          {(data.status === "confirming" || data.status === "origem_editando_onu" || data.status === "origem_descadastrando" || data.status === "destino_ready") && !(screen || "").startsWith("destino_") && (
            <div className="sgp-card sgp-action-card-origem">
              <div className="sgp-card-title">AÇÕES NO .35</div>

              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {!(data.completedSteps || []).includes("cancel_contract") && (
                  <button className="sgp-btn sgp-btn-secondary" onClick={handleGoToCancel}>
                    1. Ir para Cancelar Contrato
                  </button>
                )}

                {(data.completedSteps || []).includes("cancel_contract") && !(data.completedSteps || []).includes("change_login") && (
                  <button className="sgp-btn sgp-btn-secondary" onClick={handleGoToChangeLogin}>
                    2. Ir para Alterar Login
                  </button>
                )}

                {(data.completedSteps || []).includes("change_login") && !(data.completedSteps || []).includes("edit_onu") && !(data.serial && ((data.serial || "").trim().toUpperCase().startsWith("FHTT") || (data.serial || "").trim().toUpperCase().startsWith("NBEL"))) && (
                  <button onClick={() => sgp.goToEditOnu()} className="sgp-btn sgp-btn-secondary">
                    3. Ir para Editar ONU (Coletar)
                  </button>
                )}

                {(data.completedSteps || []).includes("change_login") && !(data.completedSteps || []).includes("deauth_onu") && (
                  <button className="sgp-btn sgp-btn-danger" onClick={handleDeauth}>
                    💀 Descadastrar ONU
                  </button>
                )}

                {(data.completedSteps || []).includes("deauth_onu") && (
                  <button
                    className="sgp-btn sgp-btn-success"
                    onClick={() => {
                      const search = data.loginOriginal || data.loginAlterado;
                      const url = `http://201.158.20.53:8000/admin/cliente/list/?login=${search}&botao_consulta=Consultar`;
                      chrome.runtime.sendMessage({ type: "OPEN_TAB", url });
                    }}
                  >
                    🚀 Abrir Busca no .53
                  </button>
                )}
              </div>
            </div>
          )}



          {screen === "origem_contrato_cancel" && (
            <button className="sgp-btn sgp-btn-primary" onClick={handleCancel}>
              Executar Cancelamento
            </button>
          )}

          {screen === "origem_onu_edit" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <button
                className="sgp-btn sgp-btn-secondary"
                onClick={() => {
                  const link = document.querySelector('a[href*="/admin/servicos/internet/"]') as HTMLAnchorElement;
                  if (link) link.click();
                  else window.history.back();
                }}
              >
                ⬅ Voltar para o Serviço
              </button>

              {!(data.completedSteps || []).includes("deauth_onu") && (
                <button className="sgp-btn sgp-btn-danger" onClick={handleDeauth}>
                  💀 Descadastrar ONU
                </button>
              )}
            </div>
          )}

          {screen === "origem_login_change" && (
            <button className="sgp-btn sgp-btn-primary" onClick={handleChangeLogin}>
              Executar Alteração de Login
            </button>
          )}

          {screen === "destino_servico" && (data.status === "destino_ready" || data.status === "origem_descadastrando" || data.status === "destino_ativando") && (
            <div className="sgp-card sgp-action-card-destino">
              <div className="sgp-card-title">AÇÕES NO .53</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {!(data.completedSteps || []).includes("activate_client") && (
                  <button
                    className="sgp-btn sgp-btn-primary"
                    onClick={() => {
                      updateData({ status: "destino_ativando" });
                      const btn = document.querySelector('a[href*="/status/add/"]');
                      if (btn) (btn as HTMLElement).click();
                    }}
                  >
                    1. Ir para Ativar Cliente
                  </button>
                )}

                {(data.completedSteps || []).includes("activate_client") && !(data.completedSteps || []).includes("auth_onu") && (
                  <>
                    <button className="sgp-btn sgp-btn-secondary" onClick={() => {
                      console.log("[Sidebar] Click: Selecionar OLT. Data:", data);
                      sgp.autoSelectUnauthOnu(data);
                    }}>
                      2. Selecionar OLT Automat.
                    </button>
                    <button className="sgp-btn sgp-btn-secondary" onClick={() => {
                      console.log("[Sidebar] Click: Buscar ONU. Serial:", data.serial);
                      sgp.searchAndClickOnu(data.serial);
                    }}>
                      3. Buscar ONU na Tabela
                    </button>
                  </>
                )}
              </div>
            </div>
          )}

          {screen === "destino_auth_onu" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <button className="sgp-btn sgp-btn-primary" onClick={handleProvision}>
                Auto-Preencher Formulário
              </button>
              {data.completedSteps.includes("auth_onu") && (
                <input
                  type="submit"
                  value="Cadastrar"
                  style={{ cursor: "pointer" }}
                  className="sgp-btn sgp-btn-success"
                  onClick={() => {
                    const btn = document.querySelector(SELECTORS.destinoAuth.btnCadastrar) as HTMLElement;
                    if (btn) btn.click();
                    else toast.error("Botão Cadastrar não encontrado na página.");
                  }}
                />
              )}
            </div>
          )}

          {(screen === "destino_onu_tl1" || screen === "destino_fttx" || screen === "destino_servico") && data.serial?.startsWith("ALCL") && data.completedSteps.includes("auth_onu") && (
            <button className="sgp-btn sgp-btn-primary" onClick={handleTL1} style={{ marginTop: 12 }}>
              {screen === "destino_onu_tl1" ? "Enviar Comando TL1" : "Ir para Enviar TL1"}
            </button>
          )}

          {screen === "destino_status_add" && (
            <button className="sgp-btn sgp-btn-primary" onClick={handleActivate}>
              Executar Ativação no Destino
            </button>
          )}

          <div style={{ marginTop: 32, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <button 
              className="sgp-btn sgp-btn-success" 
              onClick={handleFinishAndReset}
              style={{ padding: '12px' }}
            >
              🏁 Marcar como Finalizado (+1)
            </button>
            <button className="sgp-btn sgp-btn-secondary" style={{ opacity: 0.7 }} onClick={handleReset}>
              Reiniciar Fluxo (Limpar Dados)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Sidebar;
