import React, { useState, useEffect, useCallback } from "react";
import "./sidebar.css";
import { detectScreen } from "../lib/detect";
import { storage, type UiSettings, type MigrationStats, type MigrationHistoryItem } from "../lib/storage";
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
  ip: "",
};

const findContractLink = (links: HTMLElement[], data: MigrationData): HTMLElement | undefined => {
  if (links.length === 0) return undefined;

  const searchOrig = (data.loginOriginal || "").trim().toLowerCase();
  const searchAlt = (data.loginAlterado || "").trim().toLowerCase();

  if (!searchOrig) return links[0];

  const isMatch = (text: string) => {
    if (!text) return false;
    const t = text.trim().toLowerCase();

    // 1. Match exato ou o login isolado
    if (t === searchOrig || (searchAlt && t === searchAlt)) return true;

    // 2. Match com prefixos comuns do SGP
    if (t.includes(`login: ${searchOrig}`) || (searchAlt && t.includes(`login: ${searchAlt}`))) return true;
    if (t.includes(`login:  ${searchOrig}`) || (searchAlt && t.includes(`login:  ${searchAlt}`))) return true;

    // 3. Match flexível (apenas conter o login rodeado de espaços ou separadores comuns)
    // Isso resolve casos onde o SGP coloca "Internet - mfelix" ou algo similar
    const flexPatternOrig = new RegExp(`(^|[\\s:\\-])` + searchOrig + `($|[\\s:\\-])`, 'i');
    if (flexPatternOrig.test(t)) return true;

    if (searchAlt) {
      const flexPatternAlt = new RegExp(`(^|[\\s:\\-])` + searchAlt + `($|[\\s:\\-])`, 'i');
      if (flexPatternAlt.test(t)) return true;
    }

    return false;
  };

  const isPartialMatch = (text: string) => {
    if (!text) return false;
    const t = text.trim().toLowerCase();

    // Procura pelo login ISOLADO (usando \b para garantir limite de palavra)
    // Isso evita que "mark" dê match em "marks"
    const patternOrig = new RegExp(`\\b${searchOrig}\\b`, 'i');
    if (patternOrig.test(t)) return true;

    if (searchAlt) {
      const patternAlt = new RegExp(`\\b${searchAlt}\\b`, 'i');
      if (patternAlt.test(t)) return true;
    }

    return false;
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

  const normalize = (s: string) =>
    s.toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/\s+/g, ' ')
      .trim();

  const isMatch = (text: string) => {
    if (!text) return false;
    const t = normalize(text);
    const searchOrigNorm = normalize(searchOrig || "");
    const searchAltNorm = normalize(searchAlt || "");
    const searchNameNorm = normalize(searchName || "");
    const searchDocNorm = normalize(data.documentoCliente || "").replace(/[.\-]/g, "");
    const tCleanDoc = t.replace(/[.\-]/g, "");

    // 1. Match de Login
    if (searchOrig && (t === searchOrigNorm || t.includes(`login: ${searchOrigNorm}`) || t.includes(searchOrigNorm))) return true;
    if (searchAlt && (t === searchAltNorm || t.includes(`login: ${searchAltNorm}`) || t.includes(searchAltNorm))) return true;

    // 2. Match de Nome (mais flexível)
    if (searchNameNorm && searchNameNorm.length > 5) {
      if (t === searchNameNorm || t.includes(searchNameNorm)) return true;
      if (searchNameNorm.length > 10 && t.length > 10 && (t.includes(searchNameNorm) || searchNameNorm.includes(t))) return true;
    }

    // 3. Match de Documento (CPF/CNPJ)
    if (searchDocNorm && searchDocNorm.length > 5) {
      if (tCleanDoc.includes(searchDocNorm)) return true;
    }

    return false;
  };

  // 1. Verificar IDs na URL (Método mais seguro)
  const idInUrl = path.match(/\/(?:internet|contrato|servicos|onu|cliente)\/(\d+)\//)?.[1] ||
    path.match(/\/cliente\/(\d+)/)?.[1] ||
    path.match(/\/contrato\/(\d+)/)?.[1];

  if (idInUrl) {
    const isKnownId = data.servicoIdOrigem === idInUrl ||
      data.servicoIdDestino === idInUrl ||
      data.contratoIdOrigem === idInUrl ||
      data.contratoIdDestino === idInUrl ||
      (data as any).onuIdOrigem === idInUrl;

    if (isKnownId) return true;

    // Check URL params for servico_id or similar
    const urlParams = new URLSearchParams(window.location.search);
    const sid = urlParams.get('servico_id');
    if (sid && (data.servicoIdDestino === sid || data.servicoIdOrigem === sid)) return true;

    // Se temos um ID de destino gravado e a URL tem um ID diferente, 
    // verificamos se o nome ou login bate antes de bloquear por segurança.
    if (window.location.host.includes("53") && (data.servicoIdDestino || data.contratoIdDestino) && idInUrl) {
      if (path.match(/\/(internet|contrato|servicos|cadastro)\//)) {
        // Se o nome do cliente ou login bater na página, a aba está correta (é apenas um ID novo, ex: ID de contrato)
        const pageContent = document.body.innerText.toLowerCase();
        const searchOrig = (data.loginOriginal || "").toLowerCase();
        const searchName = (data.nomeCliente || "").toLowerCase();

        const isIdentityMatch = (searchOrig && pageContent.includes(searchOrig)) ||
          (searchName && searchName.length > 5 && pageContent.includes(searchName));

        if (isIdentityMatch) {
          console.log(`[SGP Safety] ID ${idInUrl} validado por identidade no destino.`);
          return true;
        }

        console.warn(`[SGP Safety] Aba bloqueada: ID ${idInUrl} não coincide com destino ${data.servicoIdDestino}/${data.contratoIdDestino}`);
        return false;
      }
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

  // 4. Fallback: Se estivermos numa página de cliente/contrato, busca no corpo inteiro com normalização
  const bodyTextNorm = normalize(document.body.innerText);
  const searchDoc = (data.documentoCliente || "").replace(/[.\-]/g, "");
  const bodyClean = document.body.innerText.toLowerCase().replace(/[.\-]/g, "");

  if (searchOrig && bodyTextNorm.includes(normalize(searchOrig))) return true;
  if (searchAlt && bodyTextNorm.includes(normalize(searchAlt))) return true;
  if (searchName && searchName.length > 5 && bodyTextNorm.includes(normalize(searchName))) return true;
  if (searchDoc && searchDoc.length > 5 && bodyClean.includes(searchDoc)) return true;

  // 5. Caso especial: Se acabamos de chegar no destino (.53) e ainda não temos IDs,
  // mas o login, nome ou documento está em algum lugar
  if (window.location.host.includes("53") && !data.servicoIdDestino) {
    const searchDoc = (data.documentoCliente || "").replace(/[.\-]/g, "");
    const bodyClean = document.body.innerText.toLowerCase().replace(/[.\-]/g, "");

    if (searchOrig && bodyTextNorm.includes(normalize(searchOrig))) return true;
    if (searchName && bodyTextNorm.includes(normalize(searchName))) return true;
    if (searchDoc && searchDoc.length > 5 && bodyClean.includes(searchDoc)) return true;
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
  const [stats, setStats] = useState({ totalSeconds: 0, count: 0 });
  const [history, setHistory] = useState<MigrationHistoryItem[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [isStepsVisible, setIsStepsVisible] = useState(false);
  const [isStatusVisible, setIsStatusVisible] = useState(false);
  const [opacity, setOpacity] = useState(0.95);
  const [isEnabled, setIsEnabled] = useState(true);
  const [isMasterEnabled, setIsMasterEnabled] = useState(true);
  const [isFullyAutomatic, setIsFullyAutomatic] = useState(false);
  const [isSimulationMode, setIsSimulationMode] = useState(false);
  const isProcessing = React.useRef(false);
  const vigiaTimer = React.useRef<any>(null);
  const [provisionCountdown, setProvisionCountdown] = useState(0);
  const [showDataPreview, setShowDataPreview] = useState(false);
  const [hasSignal, setHasSignal] = useState(false);
  const [isSgpLoadingPower, setIsSgpLoadingPower] = useState(false);
  const [isSearchingOnu, setIsSearchingOnu] = useState(false);
  const [refreshCountdown, setRefreshCountdown] = useState(0);
  const [startMigrationCountdown, setStartMigrationCountdown] = useState(0);
  const [isNavigatingToTl1, setIsNavigatingToTl1] = useState(false);
  const [hasTerminalError, setHasTerminalError] = useState(false);
  const [hasOpticsData, setHasOpticsData] = useState(false);

  const lastHref = React.useRef(window.location.href);
  const lastFinishedUrl = React.useRef<string | null>(null);
  const cachedTabId = React.useRef<number | null>(null);
  const lastRedirect = React.useRef({ url: '', time: 0 });

  const screen = detectScreen();
  const tl1Done = (data.completedSteps || []).includes("tl1");

  useEffect(() => {
    let isMounted = true;

    async function init() {
      const saved = await storage.getMigrationData();
      const savedCount = await storage.getMigrationCount();
      const savedStats = await storage.getMigrationStats();
      const savedHistory = await storage.getMigrationHistory();
      const uiSettings = await storage.getUiSettings();

      if (!isMounted) return;

      setCount(savedCount);
      setStats(savedStats);
      setHistory(savedHistory);
      setIsStepsVisible(uiSettings.isStepsVisible);
      setIsStatusVisible(uiSettings.isStatusVisible !== false);
      setOpacity(uiSettings.opacity || 0.95);
      setIsEnabled(uiSettings.isEnabled !== false);
      setIsMasterEnabled(uiSettings.isMasterEnabled !== false);
      setIsFullyAutomatic(!!uiSettings.isFullyAutomatic);
      setIsSimulationMode(!!uiSettings.isSimulationMode);
      setShowDataPreview(!!uiSettings.showDataPreview);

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
          setIsStatusVisible(nextUi.isStatusVisible !== false);
          setOpacity(nextUi.opacity || 0.95);
          setIsEnabled(nextUi.isEnabled !== false);
          setIsMasterEnabled(nextUi.isMasterEnabled !== false);
          setIsFullyAutomatic(!!nextUi.isFullyAutomatic);
          setIsSimulationMode(!!nextUi.isSimulationMode);
          setShowDataPreview(!!nextUi.showDataPreview);
        }
      }

      // Sincronização do Contador
      if (changes['sgp_migration_count']) {
        setCount((changes['sgp_migration_count'].newValue as number) || 0);
      }

      // Sincronização de Estatísticas
      if (changes['sgp_migration_stats']) {
        const nextStats = changes['sgp_migration_stats'].newValue as MigrationStats;
        setStats(nextStats || { totalSeconds: 0, count: 0 });
      }

      // Sincronização de Histórico
      if (changes['sgp_migration_history']) {
        const nextHistory = (changes['sgp_migration_history'].newValue as MigrationHistoryItem[]) || [];
        setHistory(nextHistory);
      }

      // 2. Sincronização de Dados da Aba (Contexto da Migração)
      chrome.runtime.sendMessage({ type: 'GET_TAB_ID' }, (response) => {
        const tabKey = `sgp_migration_${response?.tabId}`;
        if (!changes[tabKey]) return;

        const newValue = changes[tabKey].newValue as MigrationData;
        const oldValue = changes[tabKey].oldValue as MigrationData;

        if (newValue) {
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

  const updateData = useCallback(async (newData: Partial<MigrationData>) => {
    try {
      if (!cachedTabId.current) {
        cachedTabId.current = await storage.getCurrentTabId();
      }

      const saved = await storage.getMigrationData();
      const updated = { ...(saved || data), ...newData };

      // Se mudou o número de passos concluídos, reseta o contador de retentativas
      if (newData.completedSteps && newData.completedSteps.length > (saved?.completedSteps || []).length) {
        updated.retryCount = 0;
        updated.lastAttemptStep = "";
      }

      await storage.setMigrationData(updated);
      setData(updated);
      return updated;
    } catch (e) {
      console.error("[Sidebar] Erro em updateData, usando estado local:", e);
      const updated = { ...data, ...newData };
      setData(updated);
      return updated;
    }
  }, [data]);

  const toggleSimulation = async () => {
    const next = !isSimulationMode;
    setIsSimulationMode(next);
    await storage.setUiSettings({ isSimulationMode: next });
    if (next) toast.warning("Modo Simulação Ativado: botões de envio foram bloqueados.");
    else toast.success("Modo Simulação Desativado.");
  };

  // Monitor especial de OLT
  useEffect(() => {
    if (data.oltNome === "OLT NOKIA ALTO - 192.168.140.10" && data.serial?.startsWith("ALCL")) {
      toast.warning("Atenção: OLT NOKIA ALTO Detectada!", 10000);
    }
  }, [data.oltNome, data.serial]);

  // Handlers para automação e UI
  const handleCollectOnu = useCallback(async () => {
    if (!(data.completedSteps || []).includes("edit_onu")) {
      console.log("[Sidebar] Iniciando coleta automática de dados da ONU...");
      const collected = await sgp.collectOnuData();

      console.log("[Sidebar] Salvando dados coletados...");
      // 1. GARANTE O SALVAMENTO
      await updateData({
        ...collected,
        completedSteps: Array.from(new Set([...data.completedSteps, "edit_onu"])) as StepId[],
      });

      // 2. DELAY PARA SYNC
      await new Promise(r => setTimeout(r, 600));

      console.log("[Sidebar] Dados salvos. Voltando para o serviço...");
      if (document.referrer) {
        window.location.href = document.referrer;
      } else {
        window.history.back();
      }

      // Destrava em 5s se o retorno não recarregar a página imediatamente (raro)
      setTimeout(() => { isProcessing.current = false; }, 5000);
    }
  }, [data, updateData]);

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
        if (href && !href.startsWith("javascript:")) {
          window.location.href = href + (href.endsWith("/") ? "login/change/" : "/login/change/");
        } else {
          targetLink.click();
        }
      } else {
        toast.warning("Botão de alterar login não encontrado e também não achamos o contrato na lista.");
      }
    }
  }, [data]);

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
  }, [data, updateData]);

  const handleChangeLogin = useCallback(async () => {
    if (isProcessing.current) return;

    // Verifica se os requisitos foram batidos
    const canChange = (data.completedSteps || []).includes("cancel_contract") &&
      !(data.completedSteps || []).includes("change_login");

    if (canChange) {
      isProcessing.current = true;
      console.log("[Sidebar] Iniciando processo de alteração de login...");

      const newLogin = (data.loginOriginal || "cliente") + "1";
      const newSteps = Array.from(new Set([...(data.completedSteps || []), "change_login"])) as StepId[];

      // 1. ATUALIZA A UI IMEDIATAMENTE (Visual ✅)
      setData(prev => ({
        ...prev,
        completedSteps: newSteps,
        loginAlterado: newLogin
      }));

      // 2. GARANTE QUE O STORAGE SALVOU
      await updateData({ loginAlterado: newLogin, completedSteps: newSteps });

      // 3. AGUARDA PROPAGAÇÃO
      await new Promise(r => setTimeout(r, 600));

      console.log("[Sidebar] Enviando formulário no SGP...");
      await sgp.changeLogin({ ...data, loginAlterado: newLogin, completedSteps: newSteps });

      // Timeout para destravar se o reload falhar
      setTimeout(() => { isProcessing.current = false; }, 8000);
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
  }, [data, updateData]);

  const handleStartMigration = async () => {
    console.log("[Sidebar] Iniciando fluxo de migração...");
    const baseData = await sgp.collectServiceData();
    // Forçamos o uso de INITIAL_DATA para limpar qualquer resquício de migrações anteriores
    const newData = {
      ...INITIAL_DATA,
      ...baseData,
      status: "collecting" as const,
      completedSteps: [] as StepId[],
      timestamp: Date.now()
    };
    setData(newData);
    await storage.setMigrationData(newData);
  };

  const handleOpenDestinoSearch = useCallback(async (active: boolean = true, shouldReset: boolean = false, customData?: MigrationData) => {
    const isOrigem = window.location.host.includes("35");
    const baseUrlDestino = "http://201.158.20.53:8000";

    const currentData = customData || data;
    // PRIORIDADE DE BUSCA: 1. CPF/CNPJ (Único) -> 2. Login Original -> 3. Login Alterado
    let search = "";
    if (!shouldReset || customData) {
      const rawDoc = (currentData.documentoCliente || "").trim();
      const rawLogin = (currentData.loginOriginal || currentData.loginAlterado || "").trim();

      // REGEX de Limpeza Profunda: Tenta extrair apenas o essencial do que estiver no storage
      const cpfMatch = rawDoc.match(/(\d{3}[.\-\s]?\d{3}[.\-\s]?\d{3}[.\-\s]?\d{2})|(\d{2}[.\-\s]?\d{3}[.\-\s]?\d{3}[.\-\s]?\d{4}[.\-\s]?\d{2})/);

      if (cpfMatch) {
        search = cpfMatch[0].replace(/[.\-/]/g, "").trim();
      } else if (rawDoc && rawDoc.length > 5 && !rawDoc.includes(" ")) {
        search = rawDoc.replace(/[.\-/]/g, "").trim();
      } else {
        // Se o login estiver sujo (como o caso do erro 404), pegamos apenas a primeira palavra ou o que parece ser o login
        const loginClean = rawLogin.split(/\s+/)[0].replace(/[:]/g, "");
        search = loginClean;
      }
    }

    if (search.length > 30) {
      console.warn("[Sidebar] Termo de busca muito longo detectado, limitando para evitar 404...");
      search = search.substring(0, 30);
    }

    // Se solicitado o reset (clique no botão manual ou fim de fluxo auto), limpamos o estado para a próxima migração
    if (shouldReset) {
      console.log("[Sidebar] Resetando estado da migração via comando manual...");
      await storage.clearMigrationData();
      setData(INITIAL_DATA);
      isProcessing.current = false;
    }

    // 1. ABERTURA DO DESTINO (.53): SEMPRE PRIMEIRO
    let urlDestino = `${baseUrlDestino}/admin/servicos/internet/list/`;
    if (search) {
      // Tenta busca rápida via autocomplete no .53
      const clientId = await sgp.findClientViaAutocomplete(search, baseUrlDestino, currentData.nomeCliente, currentData.documentoCliente);
      if (clientId) {
        urlDestino = `${baseUrlDestino}/admin/cliente/${clientId}/contratos/`;
        toast.success("Cliente encontrado no .53!");
      } else {
        urlDestino = `${baseUrlDestino}/admin/servicos/internet/list/?login=${search}&botao_consulta=Consultar`;
        toast.info("Abrindo busca no .53...");
      }
    }

    // Envia comando para abrir em nova aba
    chrome.runtime.sendMessage({ type: "OPEN_TAB", url: urlDestino, active, data: currentData });

    // 2. LIMPEZA E REDIRECIONAMENTO DA ORIGEM (.35)
    if (isOrigem) {
      setTimeout(() => {
        console.log("[Sidebar] Iniciando limpeza da tela de origem (.35)...");

        // 1. Limpeza manual de segurança de todos os inputs de texto e busca (ignorando Select2 interno)
        document.querySelectorAll('input').forEach(input => {
          try {
            const isSelect2 = input.classList.contains('select2-search__field') || input.closest('.select2-container');
            if (!isSelect2 && ['text', 'search', 'tel', 'number', 'email'].includes(input.type)) {
              input.value = '';
              input.dispatchEvent(new Event('change', { bubbles: true }));
              input.dispatchEvent(new Event('input', { bubbles: true }));
            }
          } catch (e) { }
        });

        // 3. Bloqueia re-automação imediata se continuarmos na mesma página
        lastFinishedUrl.current = window.location.href;
        setIsEnabled(false); // Desativa temporariamente para não re-disparar na mesma tela

        toast.info("Origem limpa. Continue a ativação no servidor .53.");
      }, 1500);
    }
  }, [data, updateData]);

  const handleDeauth = async () => {
    if (isProcessing.current) return;
    console.log("[Sidebar] Iniciando processo de descadastro...");
    isProcessing.current = true;
    (window as any)._isDeauthing = true;

    // 1. Atualiza os passos ANTES de agir
    const current = await storage.getMigrationData();
    const completedSteps = Array.from(new Set([...(current?.completedSteps || []), "deauth_onu"])) as StepId[];

    // Adicionamos tbm o deauth ao histórico local imediato para garantir que a nova aba receba
    const finalData = await updateData({
      status: "destino_ready",
      completedSteps: completedSteps,
    });

    // 2. Se estiver no modo automático, abre a aba do destino SEM AWAIT (Fire and forget)
    // Isso evita que uma busca lenta no autocomplete do destino bloqueie o descadastro
    if (isFullyAutomatic) {
      console.log("[Sidebar] Automação: Iniciando abertura do destino .53 em paralelo...");
      handleOpenDestinoSearch(false, true, finalData);
    }

    // 3. Executa o descadastro (que costuma dar reload)
    try {
      await sgp.deauthOnu();

      // Se em 12 segundos a página NÃO recarregou, é provável que deu erro no SGP ou o botão falhou
      setTimeout(() => {
        if ((window as any)._isDeauthing) {
          console.warn("[Sidebar] Descadastro parece ter parado ou está muito lento. Destravando...");
          isProcessing.current = false;
          (window as any)._isDeauthing = false;
          toast.error("O descadastro está demorando para responder. Tente clicar manualmente se necessário.");
        }
      }, 12000);

    } catch (e) {
      console.error("[Sidebar] Erro fatal no descadastro:", e);
      isProcessing.current = false;
      (window as any)._isDeauthing = false;
      toast.error("Erro ao tentar descadastrar. Verifique a aba FTTx.");
    }

    // Fallback de segurança se não recarregou
    setTimeout(() => {
      (window as any)._isDeauthing = false;
      isProcessing.current = false;
    }, 5000);
  };

  // Execução de automação baseada na tela detectada
  useEffect(() => {
    // Usamos um intervalo pois o SGP carrega muitas tabelas via AJAX/DataTables
    // sem recarregar a página ou mudar a URL imediatamente.
    const interval = setInterval(async () => {
      const path = window.location.pathname;
      const idInUrl = path.match(/\/(?:internet|contrato|servicos|onu|cliente)\/(\d+)\//)?.[1] ||
        path.match(/\/cliente\/(\d+)/)?.[1] ||
        path.match(/\/contrato\/(\d+)/)?.[1];
      const activeScreen = detectScreen();

      // Resetar trava se a URL mudou (navegação concluída)
      if (lastHref.current !== window.location.href) {
        lastHref.current = window.location.href;
        if (isProcessing.current) {
          console.log("[Sidebar] URL mudou. Resetando trava de processamento.");
          isProcessing.current = false;
        }
      }

      // TRAVA DE SEGURANÇA: Para se exceder 10 tentativas na mesma etapa
      if ((data.retryCount || 0) >= 10) {
        const blockedTitle = `❌ BLOQUEADO (Loop): ${data.loginOriginal || data.nomeCliente}`;
        if (document.title !== blockedTitle) document.title = blockedTitle;
        return;
      }

      // Bloqueio de Segurança: Não rodar automação se a aba não pertencer ao cliente atual
      if (data.status !== "idle" && data.status !== "collecting" && !isCorrectTab(data)) {
        return;
      }

      // NOVO: Automação Total - Iniciar migração automaticamente na tela de serviço com timer
      if (isEnabled && isMasterEnabled && isFullyAutomatic && activeScreen === "origem_servico" && data.status === "idle" && !isProcessing.current && lastFinishedUrl.current !== window.location.href) {
        if (!window.hasOwnProperty('_start_migration_timer_started')) {
          (window as any)._start_migration_timer_started = Date.now();
          setStartMigrationCountdown(5);
        } else {
          const now = Date.now();
          const started = (window as any)._start_migration_timer_started;
          const elapsed = Math.floor((now - started) / 1000);
          const remaining = Math.max(0, 5 - elapsed);

          if (remaining !== startMigrationCountdown) {
            setStartMigrationCountdown(remaining);
          }

          if (remaining === 0 && !isProcessing.current) {
            delete (window as any)._start_migration_timer_started;
            console.log("[Sidebar] Automação TOTAL: Temporizador esgotado. Iniciando migração...");
            handleStartMigration();
          }
        }
      } else {
        if (window.hasOwnProperty('_start_migration_timer_started')) {
          delete (window as any)._start_migration_timer_started;
        }
        if (startMigrationCountdown !== 0) {
          setStartMigrationCountdown(0);
        }
      }


      // Auto-deteção de Login Alterado na volta para a tela de serviço (.35)
      if (activeScreen === "origem_servico" &&
        !(data.completedSteps || []).includes("change_login") &&
        (data.completedSteps || []).includes("cancel_contract")) {

        const currentLoginOnPage = (document.querySelector(SELECTORS.origem.login) as HTMLElement)?.innerText.trim() || "";
        const expectedAlteredLogin = (data.loginOriginal || "") + "1";

        if (currentLoginOnPage === expectedAlteredLogin && expectedAlteredLogin.length > 3) {
          console.log("[Sidebar] Detectado que o login já foi alterado. Sincronizando passo...");
          const updatedStepsArr = Array.from(new Set([...(data.completedSteps || []), "change_login"])) as StepId[];
          updateData({ completedSteps: updatedStepsArr, loginAlterado: currentLoginOnPage });
        }
      }

      // Auto-deteção de Edição de ONU na volta para a tela de serviço (.35)
      if (activeScreen === "origem_servico" &&
        !(data.completedSteps || []).includes("edit_onu") &&
        (data.completedSteps || []).includes("change_login")) {

        // Se já temos dados internos da ONU (como login da ONU ou senha wifi) e estamos no serviço,
        // significa que o passo de edição/coleta já foi realizado com sucesso.
        if (data.onuLogin || data.wifiPassword || data.onuPassword) {
          console.log("[Sidebar] Detectado que a ONU já foi editada/coletada. Sincronizando passo...");
          const updatedStepsArr = Array.from(new Set([...(data.completedSteps || []), "edit_onu"])) as StepId[];
          updateData({ completedSteps: updatedStepsArr });
        }
      }

      // Capturar IDs (Serviço ou Contrato) no destino (.53) para segurança
      if (window.location.host.includes("53") && idInUrl && isCorrectTab(data)) {
        if (path.includes("/servicos/internet/")) {
          if (data.servicoIdDestino !== idInUrl) {
            console.log("[Sidebar] Capturado ID de Serviço Destino:", idInUrl);
            updateData({ servicoIdDestino: idInUrl });
          }
        } else if (path.includes("/contrato/")) {
          if (data.contratoIdDestino !== idInUrl) {
            console.log("[Sidebar] Capturado ID de Contrato Destino:", idInUrl);
            updateData({ contratoIdDestino: idInUrl });
          }
        }
      }

      if (isEnabled && isMasterEnabled && activeScreen === "origem_servico" && data.status === "confirming" && !(data.completedSteps || []).includes("cancel_contract")) {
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
        if (!data.oltNome || !data.serial || !data.ponLabel) {
          const tab = (Array.from(document.querySelectorAll("a.ui-tabs-anchor")) as HTMLElement[]).find((el) =>
            el.textContent?.includes("FTTx Detalhes") ||
            el.innerText.includes("FTTx Detalhes") ||
            el.innerHTML.includes("FTTx Detalhes")
          );

          if (tab) {
            const li = tab.closest("li");
            const isActive = li && (
              li.classList.contains("ui-tabs-active") ||
              li.classList.contains("ui-state-active") ||
              tab.getAttribute("aria-selected") === "true" ||
              li.getAttribute("aria-selected") === "true"
            );

            if (isEnabled && isMasterEnabled && !isActive) {
              console.log("[Sidebar] Faltam dados. Clicando na aba FTTx Detalhes...");
              tab.click();
            } else {
              // Aba já está aberta, tenta coletar
              console.log("[Sidebar] Aba FTTx aberta. Coletando dados...");
              const extraData = sgp.parseFttxDetails();
              if (extraData.oltNome || extraData.serial) {
                updateData(extraData);
              }
            }
          } else {
            // Se não achou a aba, talvez já esteja na tela de edição ou algo assim
            const extraData = sgp.parseFttxDetails();
            if (extraData.oltNome || extraData.serial) {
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

      if (activeScreen === "origem_contrato_cancel" && data.status === "confirming" && !(data.completedSteps || []).includes("cancel_contract")) {
        console.log("[Sidebar] Tela de cancelamento detectada. Disparando handleCancel...");
        handleCancel();
        clearInterval(interval);
      }

      if (activeScreen === "origem_login_change" && data.status === "confirming" && !(data.completedSteps || []).includes("change_login")) {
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

              if (isEnabled && isMasterEnabled && !(data.completedSteps || []).includes("edit_onu") && needsEditOnu) {
                if (data.status !== "origem_editando_onu" && isFullyAutomatic) {
                  console.log("[Sidebar] Automação (Full): Iniciando coleta (Editar ONU)...");
                  isProcessing.current = true;
                  updateData({ status: "origem_editando_onu" }).then(() => {
                    sgp.goToEditOnu();
                  });
                }
              } else if (isEnabled && isMasterEnabled && !(data.completedSteps || []).includes("deauth_onu")) {
                if (data.status !== "origem_descadastrando" && isFullyAutomatic) {
                  console.log("[Sidebar] Automação (Full): Iniciando descadastro (Deauth ONU)...");
                  handleDeauth();
                }
              }
            }
          }
        }
      }

      // O auto-abrir destino .53 após descadastro agora é feito dentro de handleDeauth
      // para evitar race conditions com o recarregamento de página.

      // Auto-correção: Se caiu no .53 e o status ainda é de origem, força para destino_ready
      if (window.location.host.includes("53") && data.status === "origem_descadastrando") {
        console.log("[Sidebar] Auto-correção: Ajustando status para destino_ready no servidor .53");
        updateData({ status: "destino_ready" });
      }

      // Auto-deteção de "Encontrar Cliente" no destino
      // Só marcamos se o status já estiver indicando que estamos na fase de destino
      if (data.status?.startsWith("destino_") &&
        (activeScreen === "destino_servico" || activeScreen === "destino_cliente" || activeScreen === "destino_cliente_list") &&
        !(data.completedSteps || []).includes("find_client_destino")) {
        console.log("[Sidebar] Cliente encontrado no destino. Marcando etapa como concluída.");
        updateData({ completedSteps: Array.from(new Set([...(data.completedSteps || []), "find_client_destino"])) as StepId[] });
      }

      // Exclusividade: Apenas na tela de serviço (Internet) ou aba de contratos, após validação de login e após encontrar o cliente
      if (data.status?.startsWith("destino_") &&
        (activeScreen === "destino_servico" || activeScreen === "destino_cliente") &&
        (data.completedSteps || []).includes("find_client_destino") &&
        !(data.completedSteps || []).includes("activate_client")) {

        // Se estiver na tela de CLIENTE (aba contratos), tenta entrar no contrato de internet
        if (isEnabled && isMasterEnabled && activeScreen === "destino_cliente" && !isProcessing.current) {
          const links = Array.from(document.querySelectorAll('a[href*="/admin/servicos/internet/"]')) as HTMLElement[];
          const targetLink = findContractLink(links, data);
          if (targetLink) {
            console.log("[Sidebar] Automação: Entrando no contrato de internet encontrado...");
            isProcessing.current = true;
            targetLink.click();
            return; // Sai desta execução do interval para esperar a nova página
          }
        }

        // Se estiver na tela de SERVIÇO, verifica se já está ativo ou clica para ativar
        if (activeScreen === "destino_servico") {
          const statusEl = document.querySelector(SELECTORS.origem.serviceStatus);
          const statusText = statusEl?.textContent?.trim().toLowerCase();

          if (statusText === "ativo") {
            console.log("[Sidebar] Proteção: Cliente já está ATIVO nesta aba. Marcando como concluído.");
            const newSteps = Array.from(new Set([...data.completedSteps, "activate_client"])) as StepId[];
            updateData({ status: "destino_ready", completedSteps: newSteps });
            return;
          }

          const btn = document.querySelector('a[href*="/status/add/"]') ||
            Array.from(document.querySelectorAll('a.button.green, a.button')).find(el => el.textContent?.includes("Status"));

          if (isEnabled && isMasterEnabled && btn && !isProcessing.current && isFullyAutomatic) {
            console.log("[Sidebar] Automação (Full): Tela de serviço detectada. Iniciando ativação...");
            isProcessing.current = true;
            updateData({ status: "destino_ativando" }).then(() => {
              (btn as HTMLElement).click();
            });
          }
        }
      }

      // Auto-ativação ao detectar a tela de Status ADD
      if (isEnabled && isMasterEnabled && activeScreen === "destino_status_add" && !(data.completedSteps || []).includes("activate_client")) {
        if (!isProcessing.current) {
          console.log("[Sidebar] Automação: Tela de ativação detectada. Chamando handleActivate...");
          handleActivate();
        }
      }

      // Temporizador de segurança (5 segundos) para a tela de Cadastro (Independente de modo)
      if (activeScreen === "destino_auth_onu") {
        if (!window.hasOwnProperty('_provision_timer_started')) {
          (window as any)._provision_timer_started = Date.now();
          setProvisionCountdown(5);
        } else {
          const now = Date.now();
          const started = (window as any)._provision_timer_started;
          const elapsed = Math.floor((now - started) / 1000);
          const remaining = Math.max(0, 5 - elapsed);
          if (remaining !== provisionCountdown) setProvisionCountdown(remaining);
        }

        // Preenchimento automático: funciona em AMBOS os modos.
        // Em Full Auto → preenche E clica Salvar.
        // Em Manual    → apenas preenche; o usuário clica em Confirmar.
        if (isEnabled && isMasterEnabled && !isProcessing.current && !(data.completedSteps || []).includes("auth_onu") && !(window as any)._auth_fill_triggered) {
          (window as any)._auth_fill_triggered = true;
          if (isFullyAutomatic) {
            console.log("[Sidebar] Automação (Full): Iniciando provisionamento completo...");
            handleProvision(); // marca auth_onu + preenche + clica Salvar
          } else {
            console.log("[Sidebar] Automação (Manual): Preenchendo formulário (sem clicar Salvar)...");
            isProcessing.current = true;
            sgp.fillAuthOnu(data).finally(() => { isProcessing.current = false; });
          }
        }
      } else {
        delete (window as any)._provision_timer_started;
        delete (window as any)._auth_fill_triggered;
        if (provisionCountdown !== 0) setProvisionCountdown(0);
      }

      // 1. MONITORAMENTO DE POTÊNCIA E DISPARO DE TL1 (.53)
      if (activeScreen === "destino_onu_tl1" || activeScreen === "destino_fttx") {

        // Helper para captura ULTRA PROFUNDA (Recursiva + Shadow DOM + Textareas + Iframes)
        const getTextDeep = (root: Node): string => {
          let text = "";
          if (root.nodeType === Node.TEXT_NODE) return root.textContent || "";
          if (root.nodeType === Node.ELEMENT_NODE) {
            const el = root as HTMLElement;
            if (el.tagName === 'SCRIPT' || el.tagName === 'STYLE') return "";
            text += " " + (el.innerText || "") + " " + ((el as any).value || "");
            if (el.shadowRoot) text += " " + getTextDeep(el.shadowRoot);
          }
          for (const child of Array.from(root.childNodes)) {
            text += " " + getTextDeep(child);
          }
          return text;
        };

        let deepText = getTextDeep(document.body);
        try {
          document.querySelectorAll('iframe').forEach(f => {
            try {
              const doc = f.contentDocument || f.contentWindow?.document;
              if (doc) deepText += " " + getTextDeep(doc.body);
            } catch (e) { }
          });
        } catch (e) { }

        const bodyTextTerminal = deepText;
        const lowText = bodyTextTerminal.toLowerCase();
        const tl1Done = (data.completedSteps || []).includes("tl1");

        // Analisa o sinal atual ou sucesso de comando
        const hasOpticsData_val = bodyTextTerminal.includes("optics table") ||
          bodyTextTerminal.includes("rx-signal-level") ||
          bodyTextTerminal.includes("optics count") ||
          bodyTextTerminal.includes("operational-data table") ||
          bodyTextTerminal.includes("ont-olt-distance") ||
          bodyTextTerminal.includes("COMPLD");

        const hasTerminalError_local = lowText.includes("deny") ||
          lowText.includes("sarb") ||
          lowText.includes("plna") ||
          lowText.includes("ipms") ||
          lowText.includes("sares") ||
          lowText.includes("eof") ||
          lowText.includes("falha");

        const hasOpticsData_local = hasOpticsData_val;

        const hasValidSignal = hasOpticsData_val &&
          !hasTerminalError_local &&
          !lowText.includes("unknown-onu") &&
          !lowText.includes("invalid-port") &&
          !lowText.includes("invalid onu") &&
          !lowText.includes("loss-of-signal: yes") &&
          !lowText.includes("fiber-loss") &&
          // Filtros de falha (unknown/invalid significam sem luz)
          !lowText.includes("unknown") &&
          !lowText.includes("invalid") &&
          !lowText.includes("-40.00");

        if (hasSignal !== hasValidSignal) {
          setHasSignal(hasValidSignal);
        }

        if (hasTerminalError !== hasTerminalError_local) {
          setHasTerminalError(hasTerminalError_local);
        }

        if (hasOpticsData !== hasOpticsData_local) {
          setHasOpticsData(hasOpticsData_local);
        }


        // Cronômetro para desbloqueio do botão de Refresh (15s) na tela FTTx
        if ((activeScreen === "destino_fttx" || activeScreen === "destino_onu_tl1") && !hasValidSignal && !tl1Done) {
          // Inicia ou atualiza o cronômetro de 15s
          if (!window.hasOwnProperty('_fttx_timer_started')) {
            (window as any)._fttx_timer_started = Date.now();
            setRefreshCountdown(15);
          } else {
            const now = Date.now();
            const started = (window as any)._fttx_timer_started;
            const elapsed = Math.floor((now - started) / 1000);
            const remaining = Math.max(0, 15 - elapsed);
            if (refreshCountdown !== remaining) setRefreshCountdown(remaining);
          }
        } else {
          // Reset do timer se mudar de tela ou achar sinal
          delete (window as any)._fttx_timer_started;
          if (refreshCountdown !== 0) setRefreshCountdown(0);
        }

        if (isSgpLoadingPower) setIsSgpLoadingPower(false);

        if (isFullyAutomatic && activeScreen === "destino_onu_tl1") {
          console.log(`[Sidebar] Monitor Terminal - COMPLD: ${bodyTextTerminal.includes("COMPLD")}, Signal: ${hasValidSignal}, Done: ${tl1Done}, Lock: ${isProcessing.current}`);
        }

        // Se estamos no terminal TL1 (.53) e carregou dados, marcamos como concluído
        if (activeScreen === "destino_onu_tl1" && hasOpticsData && !tl1Done && !isProcessing.current) {
          console.log("[Sidebar] Terminal TL1 concluído com sucesso. Marcando passo...");
          const newSteps = Array.from(new Set([...(data.completedSteps || []), "tl1"])) as StepId[];
          updateData({ completedSteps: newSteps });

          isProcessing.current = false;

          if (isFullyAutomatic) {
            console.log("[Sidebar] Automação (Full): Iniciando retorno automático...");
            isProcessing.current = true;
            const serviceId = data.servicoIdDestino;
            if (serviceId) {
              window.location.href = `http://201.158.20.53:8000/admin/servicos/internet/${serviceId}/?tab=1`;
            } else if (document.referrer) {
              window.location.href = document.referrer;
            } else {
              window.history.back();
            }
          }
        }

        // Lógica de Vigia e Clique (No FTTx Detalhes)
        if (activeScreen === "destino_fttx" && !tl1Done && (data.completedSteps || []).includes("auth_onu")) {
          if (hasValidSignal) {
            // CANCELAR REFRESH SE O SINAL APARECEU!
            if (vigiaTimer.current) {
              console.log("[Sidebar] Sinal encontrado! Cancelando refresh agendado...");
              clearTimeout(vigiaTimer.current);
              vigiaTimer.current = null;
              isProcessing.current = false;
            }

            // TEM POTÊNCIA
            if (!(data.completedSteps || []).includes("check_signal")) {
              console.log("[Sidebar] Potência detectada!");
              const newSteps = Array.from(new Set([...(data.completedSteps || []), "check_signal"])) as StepId[];
              await updateData({ completedSteps: newSteps });
              toast.success("Fibra detectada com sinal adequado!");
            }

            if (isFullyAutomatic) {
              const serial = (data.serial || "").trim().toUpperCase();
              const skipTl1 = serial.startsWith("FHTT") || serial.startsWith("NBEL");

              if (skipTl1) {
                console.log("[Sidebar] ONU FHTT/NBEL detectada – TL1 não necessário, avançando...");
                const newSteps = Array.from(new Set([...(data.completedSteps || []), "tl1"])) as StepId[];
                updateData({ completedSteps: newSteps });
              } else if (!isProcessing.current) {
                // DISPARA TL1 AGORA (Apenas automático – Alcatel/outros)
                const tl1Btn = document.querySelector('a[href*="/tl1/cmd/"]') as HTMLElement;
                if (tl1Btn) {
                  console.log("[Sidebar] Potência favorável encontrada! Disparando Comando TL1...");
                  isProcessing.current = true;
                  tl1Btn.setAttribute('target', '_self');
                  tl1Btn.click();
                }
              }
            }
          } else if (isFullyAutomatic && activeScreen === "destino_fttx" && !isProcessing.current) {
            // SEM POTÊNCIA: FICA DE VIGIA (Refresh 15s) - APENAS SE FOR ALCATEL (Pois FHTT/NBEL pula direto)
            const serial = (data.serial || "").trim().toUpperCase();
            const isAlcatel = serial.startsWith("ALCL");

            if (isAlcatel) {
              console.log(`[Sidebar] Vigia: Aguardando sinal na tela ${activeScreen}... Atualizando em 15s.`);
              isProcessing.current = true;
              vigiaTimer.current = setTimeout(async () => {
                if (window.location.href.includes("53")) {
                  const newRetry = (data.retryCount || 0) + 1;
                  console.log(`[Sidebar] Trava de segurança: incrementando retry para ${newRetry}/10`);
                  await updateData({ retryCount: newRetry });
                  window.location.reload();
                } else {
                  isProcessing.current = false;
                  vigiaTimer.current = null;
                }
              }, 15000);
            } else {
              console.log("[Sidebar] ONU FHTT/NBEL – Pula vigia de potência e segue fluxo.");
              const newSteps = Array.from(new Set([...(data.completedSteps || []), "tl1"])) as StepId[];
              updateData({ completedSteps: newSteps });
            }
          }
        }

        // Lógica de Vigia do Terminal (TL1)
        if (activeScreen === "destino_onu_tl1" && isFullyAutomatic && !isProcessing.current) {
          // No terminal, lida com erros ou falta de dados
          if (hasTerminalError) {
            const isNokiaAlto = data.oltNome === "OLT NOKIA ALTO - 192.168.140.10";
            const retryTime = isNokiaAlto ? 30000 : 10000;
            const retryLabel = isNokiaAlto ? "30s" : "10s";

            console.log(`[Sidebar] Erro detectado no terminal (${lowText.includes("deny") ? "DENY" : "Erro"}). Reiniciando em ${retryLabel}...`);
            isProcessing.current = true;
            setTimeout(async () => {
              const newRetry = (data.retryCount || 0) + 1;
              console.log(`[Sidebar] Trava de segurança: incrementando retry para ${newRetry}/10`);
              await updateData({ retryCount: newRetry });
              window.location.reload();
            }, retryTime);
          } else if (!hasOpticsData) {
            // Se não tem NADA de dado em 30s, recarrega
            if (!window.hasOwnProperty('_tl1_wait_started')) {
              (window as any)._tl1_wait_started = Date.now();
            } else if (Date.now() - (window as any)._tl1_wait_started > 30000) {
              console.log(`[Sidebar] Terminal travado/sem resposta em 30s. Recarregando...`);
              isProcessing.current = true;
              window.location.reload();
            }
          } else {
            // Se tem dados, limpa o timer de espera
            delete (window as any)._tl1_wait_started;
          }
        }
      }

      // 2. VERIFICAÇÃO DE STATUS ONLINE (.53 - TAB 1)
      const isOnuAuthDone = (data.completedSteps || []).includes("auth_onu");
      const serialNorm = (data.serial || "").trim().toUpperCase();
      const isAlcatel = serialNorm.startsWith("ALCL");
      const isTl1Concluded = !isAlcatel || (data.completedSteps || []).includes("tl1");

      // Só podemos vigiar o online se a ONU já foi autorizada 
      // E o TL1 já foi feito (ou pulado p/ FHTT/NBEL)
      if ((activeScreen === "destino_servico" || activeScreen === "destino_servico_info" || activeScreen === "destino_fttx") &&
        isOnuAuthDone && isTl1Concluded &&
        !(data.completedSteps || []).includes("check_online")) {

        const statusConn = document.getElementById('statusconn');
        const onlineH1 = statusConn?.querySelector('h1');

        if (onlineH1 && onlineH1.innerText.toLowerCase().includes("online")) {
          console.log("[Sidebar] Checkmate! Cliente ONLINE. Finalizando migração.");
          const newSteps = Array.from(new Set([...(data.completedSteps || []), "check_online"])) as StepId[];
          updateData({ completedSteps: newSteps });
          toast.success("✨ CLIENTE ONLINE! Migração 100% concluída.", 10000);

          if (vigiaTimer.current) {
            clearTimeout(vigiaTimer.current);
            vigiaTimer.current = null;
          }
        } else if (activeScreen === "destino_servico_info") {
          // Já está na aba 1 mas não deu online: MONITORAR (Refresh 15s)
          if (!data.checkOnlineStartTime) {
            updateData({ checkOnlineStartTime: Date.now() });
          }
          if (!isProcessing.current && !vigiaTimer.current) {
            console.log("[Sidebar] Aguardando conexão PPPoE subir... Refresh em 15s.");
            isProcessing.current = true;
            vigiaTimer.current = setTimeout(async () => {
              const newSteps = (await storage.getMigrationData())?.completedSteps || [];
              if (newSteps.includes("check_online")) {
                console.log("[Sidebar] Refresh cancelado: Cliente já está online.");
                vigiaTimer.current = null;
                isProcessing.current = false;
                return;
              }
              const newRetry = (data.retryCount || 0) + 1;
              console.log(`[Sidebar] Trava de segurança: incrementando retry para ${newRetry}/10`);
              await updateData({ retryCount: newRetry });
              window.location.reload();
            }, 15000);
          }
        } else if (!isProcessing.current && (activeScreen === "destino_servico" || activeScreen === "destino_fttx")) {
          // Vai para a aba 1 (Informações Técnicas) via URL automaticamente se TL1 foi concluído ou ignorado (não Alcatel)

          let targetUrl = "";
          if (data.servicoIdDestino) {
            targetUrl = `http://201.158.20.53:8000/admin/servicos/internet/${data.servicoIdDestino}/?tab=1`;
          } else {
            const currentUrl = window.location.href;
            const baseUrl = currentUrl.split('?')[0];
            targetUrl = baseUrl + (baseUrl.endsWith('/') ? '?tab=1' : '/?tab=1');
          }

          // Anti-loop: Só redireciona se a URL for diferente da última tentada OU se passou mais de 5s
          if (targetUrl && (lastRedirect.current.url !== targetUrl || Date.now() - lastRedirect.current.time > 5000)) {
            console.log("[Sidebar] TL1 Concluído/Desnecessário. Indo para aba 1 verificar conexao...");
            isProcessing.current = true;
            lastRedirect.current = { url: targetUrl, time: Date.now() };
            updateData({ checkOnlineStartTime: Date.now() });
            window.location.href = targetUrl;
          }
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

      // Auto-deteção de conclusão na volta para a tela de serviço
      if (activeScreen === "destino_status_add" && data.status === "destino_ativando") {
        handleActivate();
        clearInterval(interval);
      }

      // Lógica de Título Dinâmico (Ajuda no controle visual das abas)
      if (data.status !== "idle") {
        const isDone = (data.completedSteps || []).includes("check_online");
        const isBlocked = (data.retryCount || 0) >= 10;
        let prefix = isDone ? "✅ CONCLUÍDO" : (isBlocked ? "❌ BLOQUEADO" : "⏳ MIGRANDO");

        // NOVO: Verifica se está demorando muito no online (3 min)
        if (!isDone && data.checkOnlineStartTime) {
          const elapsedSeconds = (Date.now() - data.checkOnlineStartTime) / 1000;
          if (elapsedSeconds > 180) {
            prefix = "⚠️ ALERTA (3min+)";
          }
        }

        const targetTitle = `${prefix}: ${data.loginOriginal || data.nomeCliente || "..."}`;
        if (document.title !== targetTitle) {
          document.title = targetTitle;
        }
      }
      if (data.status?.startsWith("destino_") &&
        activeScreen === "destino_servico" &&
        !(data.completedSteps || []).includes("activate_client")) {
        const statusEl = document.querySelector(SELECTORS.origem.serviceStatus);
        const statusText = statusEl?.textContent?.trim().toLowerCase() || "";

        // Verificação de status flexível (ativo ou em uso)
        if (statusText.includes("ativo") || statusText.includes("uso")) {
          console.log("[SGP] Serviço detectado como ATIVO/EM USO no destino. Preparando conclusão...");

          const newSteps = Array.from(new Set([...data.completedSteps, "activate_client"])) as StepId[];
          updateData({
            status: "destino_ready",
            completedSteps: newSteps,
          });

          if (isFullyAutomatic) {
            toast.success("Cliente ONLINE! Clique em FINALIZAR para encerrar.", 8000);
          }
        }
      }

      // Unificação de telas que representam "estamos dentro do serviço no destino"
      const isDentroDoServico = activeScreen === "destino_servico" ||
        activeScreen === "destino_servico_info" ||
        activeScreen === "destino_fttx";

      if (isDentroDoServico) {
        const pathSegments = window.location.pathname.split("/");
        const internetIdx = pathSegments.indexOf("internet");
        const serviceIdDestino = internetIdx !== -1 ? pathSegments[internetIdx + 1] : "";

        // SÓ ATUALIZA SE O NOME OU LOGIN BATER (Validação de Identidade)
        // Isso evita que uma aba de outro cliente aberta "sequestre" a migração atual
        const pageText = document.body.innerText.toLowerCase();
        const searchOrig = (data.loginOriginal || "").toLowerCase();
        const searchName = (data.nomeCliente || "").toLowerCase();

        const isCorrectClient = (searchOrig && pageText.includes(searchOrig)) ||
          (searchName && searchName.length > 5 && pageText.includes(searchName));

        if (isCorrectClient) {
          // Se o ID na URL for diferente do guardado, mas o NOME bate, atualizamos o ID (Correção dinâmica)
          if (serviceIdDestino && data.servicoIdDestino !== serviceIdDestino) {
            console.log(`[Sidebar] ID de destino atualizado para o cliente atual: ${serviceIdDestino}`);
            updateData({ servicoIdDestino: serviceIdDestino });
          }

          // Se estamos no serviço e o nome bate, o passo de encontrar cliente está definitivamente OK
          if (!(data.completedSteps || []).includes("find_client_destino")) {
            console.log("[Sidebar] Cliente identificado com sucesso no destino. Marcando passo...");
            const newSteps = Array.from(new Set([...(data.completedSteps || []), "find_client_destino"])) as StepId[];
            updateData({ completedSteps: newSteps, servicoIdDestino: serviceIdDestino });
          }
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
            // Evitar links de ação direta (como ativar/cancelar) para garantir que entramos na ficha técnica primeiro
            if (href.includes("/status/add/") || href.includes("/change/") || href.includes("/delete/") || href.includes("/deauth/")) return false;
            seenHrefs.add(href);
            return true;
          });

          console.log(`[Sidebar] Encontrados ${links.length} links potenciais.`);
          const targetLink = findContractLink(links, data);

          if (targetLink) {
            console.log("[SGP] Alvo encontrado para redirecionamento automático!");
            isProcessing.current = true;

            const href = targetLink.getAttribute("href");
            if (href && !href.startsWith("javascript:")) {
              console.log("[SGP] Redirecionando automaticamente para:", href);
              window.location.href = href;
            } else {
              console.log("[SGP] Alvo possui link javascript ou requer clique. Usando ponte...");
              const selector = targetLink.id ? `#${targetLink.id}` : 'a[href*="/admin/servicos/internet/"]';
              sgp.clickInMainWorld(targetLink, selector);
            }
          } else if (links.length > 0) {
            // Log opcional removido a pedido do usuário para manter console limpo
          }
        } else if (isProcessing.current) {
          // Log discreto opcional para saber que está travado
          // console.log("[Sidebar] Bloqueado por isProcessing.current");
        }
      }

      // Automatizar provisionamento no destino (Seleção de OLT -> Busca de ONU)
      // Soft Lock: Só provisiona se já tiver ativado o cliente
      if ((activeScreen === "destino_servico" || activeScreen === "destino_servico_info") &&
        (data.completedSteps || []).includes("activate_client") &&
        !(data.completedSteps || []).includes("auth_onu")) {
        const select = document.querySelector(SELECTORS.destino.oltSelect) as HTMLSelectElement;
        const ajaxIndicator = document.querySelector("#ajax-indicator");
        const isAjaxLoading = ajaxIndicator && (ajaxIndicator as HTMLElement).style.display !== "none";

        if (select && data.oltNome && !isAjaxLoading && !isProcessing.current) {
          // Verifica se a OLT selecionada no momento já bate com o nome coletado
          const selectedText = (select.options[select.selectedIndex]?.text || "").toUpperCase();
          const targetText = (data.oltNome || "").toUpperCase().trim();
          const isOltCorrect = selectedText.includes(targetText);

          if (!isOltCorrect) {
            if (isFullyAutomatic) {
              console.log("[Sidebar] Automação (Full): Nome da OLT não bate. Selecionando OLT correta...");
              isProcessing.current = true;
              sgp.autoSelectUnauthOnu(data).then(() => {
                isProcessing.current = false;
              });
            }
          } else {
            // OLT já está certa e o AJAX parou. Tenta buscar a ONU na tabela automaticamente no Modo Putaria.
            const table = document.querySelector(SELECTORS.destino.unauthTable);
            if (table && isFullyAutomatic) {
              console.log("[Sidebar] Automação (Full): OLT Correta. Buscando ONU na tabela...");
              isProcessing.current = true;
              sgp.searchAndClickOnu(data.serial).then(() => {
                // Se clicou, a página vai mudar. Senão, liberamos a trava em 4s para novo check.
                setTimeout(() => { isProcessing.current = false; }, 4000);
              });
            }
          }
        }
      }

      // Preenchimento automático no provisionamento (.53) - REMOVIDO DUPLICIDADE (Lógica agora unificada no bloco acima)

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
  }, [
    isEnabled,
    screen,
    data.status,
    data.loginOriginal,
    data.completedSteps,
    hasSignal,
    provisionCountdown,
    refreshCountdown,
    isFullyAutomatic,
    isSimulationMode,
    isSgpLoadingPower,
    handleCollectOnu,
    handleCancel,
    handleChangeLogin,
    handleActivate,
    handleOpenDestinoSearch,
    updateData
  ]);

  const handleConfirmGathered = async () => {
    const serial = (data.serial || "").trim().toUpperCase();
    const isFiberhome = serial.startsWith("FHTT") || serial.startsWith("NBEL");

    const newSteps = Array.from(new Set([...data.completedSteps, "collect"])) as StepId[];

    // Se for Fiberhome/NBEL, já marca o TL1 como concluído agora para evitar loops no destino
    if (isFiberhome) {
      newSteps.push("tl1");
    }

    await updateData({
      status: "confirming",
      completedSteps: Array.from(new Set(newSteps)) as StepId[],
      timestamp: Date.now()
    });
  };

  const handleProvision = async () => {
    if (isProcessing.current) return;
    isProcessing.current = true;
    (window as any)._auth_fill_triggered = true;

    try {
      // Marca auth_onu ANTES do clique em Salvar — o SGP redireciona a página ao salvar,
      // então precisamos persistir o estado antes da navegação acontecer.
      const newSteps = Array.from(new Set([...(data.completedSteps || []), "auth_onu"])) as StepId[];
      await updateData({
        status: "destino_provisionando",
        completedSteps: newSteps
      });
      await sgp.fillAuthOnu(data);
    } finally {
      // isProcessing será resetado no próximo carregamento de página
    }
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

  const handleIncrement = async (_manual = false) => {
    const newCount = count + 1;
    setCount(newCount);
    await storage.setMigrationCount(newCount);
  };

  const handleFinishAndReset = async () => {
    // Calcular tempo decorrido
    const durationMs = Date.now() - data.timestamp;
    const durationSec = Math.floor(durationMs / 1000);

    // Lógica de Segurança para Estatísticas:
    // 1. Deve durar mais de 10 segundos (evita resets acidentais)
    // 2. Deve durar menos de 10 minutos (evita contar tempos de pausa/almoço/inatividade)
    if (durationSec > 10 && durationSec < 600) {
      const newStats = {
        totalSeconds: stats.totalSeconds + durationSec,
        count: stats.count + 1
      };
      setStats(newStats);
      await storage.setMigrationStats(newStats);
      console.log(`[Stats] Tempo de ${durationSec}s adicionado à média.`);
    } else if (durationSec >= 600) {
      console.warn(`[Stats] Tempo de ${durationSec}s ignorado por exceder o limite de 10min (inatividade detectada).`);
    }

    // Adicionar ao Histórico (Apenas se não for repetido no topo recente)
    const currentLogin = data.loginOriginal || data.loginAlterado || "N/A";
    if (history.length === 0 || history[0].login !== currentLogin) {
      const newItem = {
        login: currentLogin,
        nome: data.nomeCliente || "Cliente s/ nome",
        timestamp: Date.now()
      };
      await storage.addMigrationHistoryItem(newItem);
      setHistory(prev => [newItem, ...prev].slice(0, 10));
    }

    // Incrementa o contador principal sempre (+1)
    await handleIncrement();
    toast.success("🚀 Mão na massa! Migração concluída com sucesso. Contador atualizado!", 5000);

    // Limpa os dados para o próximo (sem confirmação pois o botão já é a intenção)
    await storage.clearMigrationData();
    setData(INITIAL_DATA);
    isProcessing.current = false;

    // NOVO: Fecha a aba automaticamente após um curto delay para o usuário ver o sucesso
    setTimeout(() => {
      chrome.runtime.sendMessage({ type: "CLOSE_TAB" });
    }, 1500);
  };

  const handleDecrement = async () => {
    if (count > 0) {
      const newCount = count - 1;
      setCount(newCount);
      await storage.setMigrationCount(newCount);
    }
  };

  const handleResetCount = async () => {
    if (confirm("Deseja realmente zerar o contador de migrações?")) {
      setCount(0);
      setStats({ totalSeconds: 0, count: 0 });
      await storage.resetMigrationCount();
      toast.info("Contador resetado.");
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

  steps.push({ id: "check_online" as StepId, label: "Verificar Conexão (Online)" });

  // Cálculo inteligente da etapa atual (Andamento ⏳)
  let currentStepId = steps.find((s) => !(data.completedSteps || []).includes(s.id))?.id;

  // Overrides baseados na tela ativa para garantir feedback visual de "Andamento"
  if (screen === "destino_onu_tl1") currentStepId = "tl1";
  if (screen === "destino_status_add") currentStepId = "activate_client";
  if (screen === "origem_contrato_cancel") currentStepId = "cancel_contract";
  if (screen === "origem_login_change") currentStepId = "change_login";
  if (screen === "origem_onu_edit") currentStepId = "edit_onu";
  if (screen === "destino_fttx") currentStepId = "tl1";

  // Se estamos no destino, qualquer passo que seja da ORIGEM não pode ficar como "Andamento" (Stale data)
  const isDestino = window.location.host.includes("53");
  if (isDestino && currentStepId && currentStepId.toString().includes("origem_") ||
    (currentStepId === "cancel_contract" || currentStepId === "change_login" || currentStepId === "edit_onu" || currentStepId === "deauth_onu")) {
    // Se estamos no destino mas aponta passo da origem como andamento, o andamento real é o primeiro do destino
    currentStepId = steps.find(s => s.id.startsWith("find_client_") || s.id === "activate_client" || s.id === "auth_onu")?.id;
  }

  const currentStep = currentStepId;

  if (!isMasterEnabled) return null;

  return (
    <>

      {/* Botão de Minimizar (Sempre fora para ser clicável) */}
      <button
        onClick={() => setIsMinimized(!isMinimized)}
        className="sgp-minimize-handle"
        style={{
          position: "fixed",
          right: isMinimized ? 0 : 350,
          top: "50%",
          transform: "translateY(-50%)",
          background: "var(--sgp-bg)",
          border: "1px solid var(--sgp-border)",
          borderRight: "none",
          color: "var(--sgp-accent)",
          cursor: "pointer",
          padding: "20px 8px",
          borderRadius: "12px 0 0 12px",
          boxShadow: "-4px 0 10px rgba(0,0,0,0.3)",
          zIndex: 10000000,
          transition: "all 0.4s cubic-bezier(0.4, 0, 0.2, 1)"
        }}
        title={isMinimized ? "Expandir" : "Recolher"}
      >
        {isMinimized ? "◀" : "▶"}
      </button>

      <div
        id="sgp-migration-root"
        style={{
          transform: isMinimized ? "translateX(100%)" : "none",
          opacity: isMinimized ? 0 : opacity
        }}
      >
        <div className="sgp-sidebar-header">

          <button
            onClick={() => {
              const next = !isEnabled;
              setIsEnabled(next);
              storage.setUiSettings({ isEnabled: next });
              if (!next) toast.error("AUTOMAÇÃO INTERROMPIDA!", 5000);
              else toast.success("Automação reativada.");
            }}
            className="sgp-emergency-btn"
            title={isEnabled ? "PARAR TUDO (EMERGÊNCIA)" : "ATIVAR AUTOMAÇÃO"}
            style={{
              position: "absolute",
              left: 10,
              background: isEnabled ? "var(--sgp-error)" : "var(--sgp-success)",
              border: "none",
              color: "#11111b",
              cursor: "pointer",
              padding: "4px 10px",
              borderRadius: "4px",
              fontWeight: "bold",
              fontSize: "0.7rem",
              boxShadow: "0 2px 5px rgba(0,0,0,0.2)"
            }}
          >
            {isEnabled ? "STOP" : "RUN"}
          </button>

          <button
            onClick={toggleSimulation}
            title={isSimulationMode ? "Modo Simulação ATIVO (Safe)" : "Modo Real"}
            style={{
              position: "absolute",
              right: 10,
              background: isSimulationMode ? "#fab387" : "transparent",
              color: isSimulationMode ? "#11111b" : "var(--sgp-text-muted)",
              border: `1px solid ${isSimulationMode ? "#fab387" : "var(--sgp-border)"}`,
              padding: "4px 6px",
              borderRadius: "4px",
              fontWeight: "bold",
              fontSize: "0.6rem",
              cursor: "pointer"
            }}
          >
            🛡️ {isSimulationMode ? "SAFE ON" : "SAFE OFF"}
          </button>

          <h1
            className={`sgp-sidebar-title ${isFullyAutomatic ? 'sgp-sidebar-title-auto' : ''}`}
            style={{ opacity: isEnabled ? 1 : 0.5 }}
          >
            Migração SGP {isFullyAutomatic && "🚀"}
          </h1>
        </div>

        {isSimulationMode && (
          <div style={{
            background: "#fab387",
            color: "#11111b",
            fontSize: "0.65rem",
            fontWeight: "bold",
            textAlign: "center",
            padding: "4px 8px",
            letterSpacing: "0.5px"
          }}>
            ⚠️ MODO SIMULAÇÃO: ENVIO BLOQUEADO
          </div>
        )}

        <div className="sgp-sidebar-content">
          {screen !== 'destino_auth_onu' && (
            <div className="sgp-counter-card animate-fade">
              <div className="sgp-counter-title">Migrações Concluídas</div>
              <div className="sgp-counter-main">
                <div className="sgp-counter-value">{count}</div>

                {stats.count > 0 && (
                  <div className="sgp-stats-mini">
                    <div className="sgp-stats-label">Tempo Médio</div>
                    <div className="sgp-stats-value">
                      {Math.floor((stats.totalSeconds / stats.count) / 60)}m {Math.floor((stats.totalSeconds / stats.count) % 60)}s
                    </div>
                  </div>
                )}
              </div>
              <div className="sgp-counter-controls">
                <button title="Reduzir" className="sgp-counter-btn sgp-counter-btn-minus" onClick={handleDecrement}>−</button>
                <button title="Aumentar" className="sgp-counter-btn sgp-counter-btn-plus" onClick={() => handleIncrement(true)}>+</button>
                <button title="Lista de Clientes" className={`sgp-counter-btn ${showHistory ? 'active' : ''}`} onClick={() => setShowHistory(!showHistory)}>📜</button>
                <button title="Zerar Tudo" className="sgp-counter-btn sgp-counter-btn-reset" onClick={handleResetCount}>↺</button>
              </div>

              {showHistory && (
                <div className="sgp-history-container animate-fade">
                  <div className="sgp-history-header">
                    <span>Últimas 10 Migrações</span>
                    <button onClick={() => storage.clearMigrationHistory()}>Limpar</button>
                  </div>
                  {history.length === 0 ? (
                    <div className="sgp-history-empty">Nenhum registro ainda.</div>
                  ) : (
                    <div className="sgp-history-list">
                      {history.map((item, id) => (
                        <div key={id} className="sgp-history-item">
                          <div className="sgp-history-item-main">
                            <span className="sgp-history-item-login">{item.login}</span>
                            <span className="sgp-history-item-time">{new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                          </div>
                          <div className="sgp-history-item-name">{item.nome}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {isStatusVisible && (
            <div className="sgp-card animate-fade">
              <div className="sgp-card-title">Status: {(data.status || 'idle').toUpperCase()}</div>
              <div style={{ fontSize: "0.75rem", color: "var(--sgp-text-muted)" }}>
                Tela detectada: <span style={{ color: "var(--sgp-accent)" }}>{detectScreen()}</span>
              </div>
            </div>
          )}

          {data.status === 'idle' && (
            <div className="sgp-card animate-fade" style={{ borderLeft: '4px solid var(--sgp-accent)', background: 'rgba(137, 180, 250, 0.05)' }}>
              <div className="sgp-card-title" style={{ color: 'var(--sgp-accent)', fontSize: '0.8rem' }}>🛰️ AGUARDANDO INÍCIO</div>
              <p style={{ margin: 0, fontSize: '0.85rem', lineHeight: '1.4' }}>
                Para começar, <b>pesquise o cliente</b> no SGP .35, entre no <b>contrato de internet</b> dele e clique no botão <b>Iniciar Migração</b> que aparecerá logo abaixo.
              </p>
            </div>
          )}

          {data.status !== 'idle' && (
            <div className="sgp-card sgp-active-migration-card animate-fade" style={{ background: 'rgba(137, 180, 250, 0.1)', border: '1px solid rgba(137, 180, 250, 0.3)' }}>
              <div className="sgp-card-title" style={{ color: 'var(--sgp-accent)', marginBottom: 8 }}>MIGRANDO AGORA:</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: '1.1rem', fontWeight: '900', color: '#fff', letterSpacing: '0.5px' }}>
                    {data.loginOriginal || '---'}
                  </span>
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--sgp-text-muted)', textTransform: 'uppercase', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  👤 {data.nomeCliente || 'Cliente s/ nome'}
                </div>
              </div>
            </div>
          )}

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
            {screen === "origem_cliente" && data.status !== "idle" && (
              <div className="sgp-card animate-fade" style={{ border: '1px solid var(--sgp-accent)' }}>
                <div className="sgp-card-title">AÇÃO EM ANDAMENTO</div>
                <button
                  disabled={isProcessing.current}
                  className="sgp-btn sgp-btn-primary"
                  onClick={() => {
                    const links = Array.from(document.querySelectorAll('a[href*="/admin/servicos/internet/"]')) as HTMLElement[];
                    const targetLink = findContractLink(links, data);
                    if (targetLink) targetLink.click();
                    else alert("Nenhum contrato de internet encontrado.");
                  }}
                >
                  {isProcessing.current ? (
                    <><span className="sgp-spin">⚙️</span> Localizando e entrando...</>
                  ) : (
                    <>🚀 Entrar no Contrato (Internet) (Automático)</>
                  )}
                </button>
              </div>
            )}

            {(screen === "destino_cliente_list" || screen === "destino_cliente") && data.status !== 'idle' && (
              <div className="sgp-card animate-fade" style={{ border: '1px solid var(--sgp-accent)' }}>
                <div className="sgp-card-title">AÇÃO EM ANDAMENTO</div>
                <button
                  disabled={isProcessing.current}
                  className="sgp-btn sgp-btn-success"
                  onClick={() => {
                    const links = Array.from(document.querySelectorAll('a[href*="/admin/servicos/internet/"], a[href*="/admin/cliente/"]')) as HTMLElement[];
                    const targetLink = findContractLink(links, data);
                    if (targetLink) {
                      console.log("[SGP] Clicando manualmente no contrato encontrado...");
                      const selector = targetLink.id ? `#${targetLink.id}` : 'a[href*="/admin/servicos/internet/"]';
                      sgp.clickInMainWorld(targetLink, selector);
                      // Se clicar no contrato, já podemos marcar como encontrado
                      if (!(data.completedSteps || []).includes("find_client_destino")) {
                        updateData({ completedSteps: Array.from(new Set([...(data.completedSteps || []), "find_client_destino"])) as StepId[] });
                      }
                    } else {
                      toast.error("Não identifiquei o cliente nesta lista. Por favor, entre manualmente.");
                    }
                  }}
                >
                  {isProcessing.current ? (
                    <><span className="sgp-spin">⚙️</span> Localizando e entrando...</>
                  ) : (
                    <>🚀 1. Entrar no Contrato de Destino (Auto/Manual)</>
                  )}
                </button>
              </div>
            )}

            {screen === "origem_servico" && data.status === "idle" && (
              <button
                className="sgp-btn sgp-btn-primary"
                onClick={handleStartMigration}
                style={startMigrationCountdown > 0 ? {
                  border: '2px solid var(--sgp-accent)',
                  background: 'linear-gradient(45deg, var(--sgp-accent), #74c7ec)',
                  color: '#11111b',
                  fontWeight: '800'
                } : {}}
              >
                {startMigrationCountdown > 0 ? (
                  <>⚡ Iniciando Automático em {startMigrationCountdown}s...</>
                ) : (
                  <>Iniciar Migração</>
                )}
              </button>
            )}

            {screen === "origem_servico" && data.status === "collecting" && (
              <>
                {/* Nesta tela a visualização é obrigatória para conferência */}
                <DataPreview data={data} onUpdate={updateData} />
                <button className="sgp-btn sgp-btn-primary" onClick={handleConfirmGathered}>
                  🚀 Confirmar e Iniciar Automação
                </button>
                <div style={{ textAlign: 'center', fontSize: '0.75rem', color: 'var(--sgp-accent)', marginTop: -4, marginBottom: 16 }}>
                  Próximo passo: <b>1. Cancelar</b> e <b>2. Trocar Login</b> <br />
                  (Serão feitos <b>AUTOMATICAMENTE</b> pela extensão)
                </div>
                <button
                  className="sgp-btn sgp-btn-secondary"
                  style={{ marginTop: 8, opacity: 0.8 }}
                  onClick={handleReset}
                >
                  Recusar / Tentar Novamente
                </button>
              </>
            )}

            {(data.status === "confirming" || data.status === "origem_editando_onu" || data.status === "origem_descadastrando" || data.status === "destino_ready") && !(screen || "").startsWith("destino_") && (
              <div className="sgp-card sgp-action-card-origem">
                <div className="sgp-card-title">AÇÕES NO .35</div>

                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {!(data.completedSteps || []).includes("cancel_contract") && (
                    <button
                      disabled={screen === "origem_contrato_cancel" || isProcessing.current}
                      className="sgp-btn sgp-btn-secondary"
                      onClick={handleGoToCancel}
                    >
                      {screen === "origem_contrato_cancel" ? "⏳ Preenchendo Cancelamento..." : "🚀 1. Ir para Cancelar (Auto)"}
                    </button>
                  )}

                  {(data.completedSteps || []).includes("cancel_contract") && !(data.completedSteps || []).includes("change_login") && (
                    <button
                      disabled={screen === "origem_login_change" || isProcessing.current}
                      className="sgp-btn sgp-btn-secondary"
                      onClick={handleGoToChangeLogin}
                    >
                      {screen === "origem_login_change" ? "⏳ Preenchendo Login..." : "🚀 2. Ir para Alterar Login (Auto)"}
                    </button>
                  )}

                  {(data.completedSteps || []).includes("change_login") && !(data.completedSteps || []).includes("edit_onu") && screen === "origem_servico" && !(data.serial && ((data.serial || "").trim().toUpperCase().startsWith("FHTT") || (data.serial || "").trim().toUpperCase().startsWith("NBEL"))) && (
                    <button onClick={() => sgp.goToEditOnu()} className="sgp-btn sgp-btn-secondary">
                      🛠️ 3. Ir para Editar ONU (Manual)
                    </button>
                  )}

                  {(data.completedSteps || []).includes("change_login") &&
                    ((data.completedSteps || []).includes("edit_onu") || (data.serial && ((data.serial || "").trim().toUpperCase().startsWith("FHTT") || (data.serial || "").trim().toUpperCase().startsWith("NBEL")))) &&
                    !(data.completedSteps || []).includes("deauth_onu") && (
                      <button className="sgp-btn sgp-btn-danger" onClick={handleDeauth}>
                        💀 Descadastrar ONU (Manual)
                      </button>
                    )}

                  {(data.completedSteps || []).includes("deauth_onu") && (
                    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                      <button
                        className="sgp-btn sgp-btn-success"
                        onClick={() => handleOpenDestinoSearch(true, false)}
                      >
                        🚀 1. Ir para .53 (Buscar {data.loginOriginal})
                      </button>

                      <button
                        className="sgp-btn sgp-btn-secondary"
                        style={{ fontSize: '0.75rem', opacity: 0.8, marginTop: 4 }}
                        onClick={handleReset}
                      >
                        🧹 Nova Migração (Limpar Tudo)
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}



            {screen === "origem_contrato_cancel" && (
              <div className="sgp-card animate-fade" style={{ border: '2px solid var(--sgp-accent)' }}>
                <div className="sgp-card-title">AÇÃO EM ANDAMENTO</div>
                <button className="sgp-btn sgp-btn-primary" onClick={handleCancel}>
                  🚀 Executar Cancelamento (Automático)
                </button>
              </div>
            )}

            {screen === "origem_onu_edit" && (
              <div className="sgp-card animate-fade" style={{ border: '1px solid var(--sgp-accent)', background: 'rgba(255, 255, 255, 0.05)' }}>
                <div className="sgp-card-title" style={{ fontSize: '0.8rem', opacity: 0.8 }}>⚡ PROCESSANDO EDIÇÃO</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: '8px 0' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.9rem' }}>
                    <span className="sgp-spin">📡</span> Pegando informações...
                  </div>
                  {(data.completedSteps || []).includes("edit_onu") && (
                    <>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.9rem', color: '#a6e3a1' }}>
                        <span>✅</span> Informações salvas!
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.9rem', opacity: 0.7 }}>
                        <span className="sgp-spin">⏳</span> Fechando e voltando...
                      </div>
                    </>
                  )}
                </div>

                <button
                  className="sgp-btn sgp-btn-secondary"
                  style={{ marginTop: 8, fontSize: '0.8rem', padding: '8px' }}
                  onClick={() => (window.location.href = `http://201.158.20.35:8000/admin/servicos/internet/${data.servicoIdOrigem}/`)}
                >
                  ⬅ Cancelar e Voltar
                </button>
              </div>
            )}

            {screen === "origem_login_change" && (
              <div className="sgp-card animate-fade" style={{ border: '2px solid var(--sgp-accent)' }}>
                <div className="sgp-card-title">AÇÃO EM ANDAMENTO</div>
                <button className="sgp-btn sgp-btn-primary" onClick={handleChangeLogin}>
                  🚀 Executar Troca de Login (Automático)
                </button>
              </div>
            )}

            {(screen === "destino_servico" || screen === "destino_cliente" || screen === "destino_cliente_list" || screen === "destino_fttx" || screen === "destino_onu_tl1") && (data.status?.startsWith("destino_") || data.status === "origem_descadastrando") && (
              <div className="sgp-card sgp-action-card-destino">
                <div className="sgp-card-title">AÇÕES NO .53</div>

                {/* Visualização de dados sempre disponível no destino para referência e correção */}
                {showDataPreview && (
                  <div style={{ marginBottom: 12 }}>
                    <DataPreview data={data} onUpdate={updateData} />
                  </div>
                )}

                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {!(data.completedSteps || []).includes("find_client_destino") && (
                    <button
                      className="sgp-btn sgp-btn-primary"
                      onClick={() => {
                        const newSteps = Array.from(new Set([...(data.completedSteps || []), "find_client_destino"])) as StepId[];
                        updateData({ completedSteps: newSteps });
                        toast.success("Cliente marcado como encontrado!");
                      }}
                    >
                      🛠️ Confirmar: Cliente Encontrado (.53)
                    </button>
                  )}
                  {!(data.completedSteps || []).includes("activate_client") && (
                    <button
                      className="sgp-btn sgp-btn-primary"
                      onClick={() => {
                        updateData({ status: "destino_ativando" });
                        const btn = document.querySelector('a[href*="/status/add/"]');
                        if (btn) (btn as HTMLElement).click();
                        else toast.error("Botão de Status (Ativar) não encontrado.");
                      }}
                    >
                      🛠️ 1. Ir para Ativar Cliente (Manual)
                    </button>
                  )}


                  {/* Se Ativação concluída, mas Provisionamento não */}
                  {(data.completedSteps || []).includes("activate_client") && !(data.completedSteps || []).includes("auth_onu") && (
                    <button
                      disabled={isSearchingOnu}
                      className={`sgp-btn sgp-btn-primary ${isSearchingOnu ? 'sgp-btn-loading' : ''}`}
                      onClick={async () => {
                        if (isProcessing.current) return;
                        isProcessing.current = true;
                        setIsSearchingOnu(true);
                        toast.info("Iniciando busca de OLT e Serial...");

                        try {
                          // 1. Tenta selecionar a OLT (se necessário)
                          await sgp.autoSelectUnauthOnu(data);

                          // 2. Aguarda um pouco para o AJAX da tabela (se houve troca)
                          setTimeout(async () => {
                            toast.info("Buscando serial na tabela...");
                            await sgp.searchAndClickOnu(data.serial);
                            isProcessing.current = false;
                            setIsSearchingOnu(false);
                          }, 2000);
                        } catch (err) {
                          console.error("Erro na busca manual:", err);
                          toast.error("Falha ao buscar OLT/Serial.");
                          isProcessing.current = false;
                          setIsSearchingOnu(false);
                        }
                      }}
                    >
                      {isSearchingOnu ? (
                        <>
                          <span className="sgp-spin">⚙️</span> Buscando OLT/Serial...
                        </>
                      ) : (
                        <>🛠️ 2. Buscar OLT e Serial (Manual)</>
                      )}
                    </button>
                  )}

                  {/* Botões de Navegação Técnica (FTTx / TL1) - Prioridade por Tela */}
                  {((data.completedSteps || []).includes("auth_onu") || screen === "destino_fttx" || screen === "destino_onu_tl1") && (
                    <>
                      {/* Botão para ir para a tela técnica se ainda não estiver nela */}
                      {screen !== "destino_fttx" && screen !== "destino_onu_tl1" && (
                        <button className="sgp-btn sgp-btn-success" onClick={() => {
                          const tabLink = document.querySelector('a[href*="/detail/"]') as HTMLElement;
                          if (tabLink) {
                            tabLink.setAttribute('target', '_self');
                            tabLink.click();
                          } else toast.error("Aba FTTx Detalhes não encontrada.");
                        }}>
                          🚀 3. Ir para FTTx Detalhes (Potência/TL1)
                        </button>
                      )}

                      {/* Botão se já estiver no FTTx para ir ao Terminal TL1 */}
                      {screen === "destino_fttx" && (
                        <button
                          disabled={(!hasSignal && !tl1Done) || isNavigatingToTl1}
                          className={`sgp-btn ${hasSignal || tl1Done ? 'sgp-btn-success' : 'sgp-btn-secondary'} ${isNavigatingToTl1 ? 'sgp-btn-loading' : ''}`}
                          style={{ opacity: hasSignal || tl1Done ? 1 : 0.7 }}
                          onClick={() => {
                            const tl1Btn = document.querySelector('a[href*="/tl1/cmd/"]') as HTMLElement;
                            if (tl1Btn) {
                              console.log("[Sidebar] Indo para o terminal TL1...");
                              setIsNavigatingToTl1(true);
                              tl1Btn.setAttribute('target', '_self');
                              tl1Btn.click();
                            } else {
                              toast.error("Botão do Terminal TL1 não encontrado.");
                            }
                          }}>
                          {isNavigatingToTl1 ? (
                            <><span className="sgp-spin">⚙️</span> Abrindo Terminal...</>
                          ) : (
                            hasSignal || tl1Done ? "🚀 4. Ir para Terminal TL1" : "⏳ 4. Aguardando Potência..."
                          )}
                        </button>
                      )}

                      {/* Botão de Refresh (Desbloqueia após 15s) */}
                      {screen === "destino_fttx" && !hasSignal && !tl1Done && (
                        <button
                          disabled={refreshCountdown > 0}
                          className={`sgp-btn ${refreshCountdown > 0 ? 'sgp-btn-secondary' : 'sgp-btn-alert-pulse'}`}
                          style={{
                            marginTop: -4,
                            fontSize: '0.85rem',
                            opacity: (refreshCountdown > 0) ? 0.5 : 0.8,
                            cursor: (refreshCountdown > 0) ? 'not-allowed' : 'pointer'
                          }}
                          onClick={() => {
                            window.location.reload();
                          }}
                        >
                          {refreshCountdown > 0 ? (
                            `⏳ Aguardando p/ Recarregar (${refreshCountdown}s)`
                          ) : (
                            "🔄 Recarregar Página"
                          )}
                        </button>
                      )}

                      {/* Botão para disparar o comando se já estiver na tela do terminal */}
                      {screen === "destino_onu_tl1" && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                          {/* Feedback Visual do Terminal */}
                          {hasOpticsData && (
                            <div className={`sgp-feedback-banner ${hasTerminalError ? 'sgp-feedback-error' : 'sgp-feedback-success'}`} style={{
                              padding: '10px',
                              borderRadius: '8px',
                              marginBottom: '8px',
                              fontSize: '0.85rem',
                              textAlign: 'center',
                              fontWeight: 'bold',
                              border: `1px solid ${hasTerminalError ? '#f38ba8' : '#a6e3a1'}`,
                              backgroundColor: `${hasTerminalError ? 'rgba(243, 139, 168, 0.1)' : 'rgba(166, 227, 161, 0.1)'}`,
                              color: `${hasTerminalError ? '#f38ba8' : '#a6e3a1'}`
                            }}>
                              {hasTerminalError ? (
                                <>⚠️ Parece que não funcionou (Erro detectado) EM FASE DE TESTES</>
                              ) : (
                                <>✅ Parece que tá tudo OK (Comando processado) EM FASE DE TESTES</>
                              )}
                            </div>
                          )}

                          {!hasOpticsData && (
                            <div style={{
                              padding: '10px',
                              borderRadius: '8px',
                              marginBottom: '8px',
                              fontSize: '0.85rem',
                              textAlign: 'center',
                              opacity: 0.7,
                              border: '1px dashed var(--sgp-border)'
                            }}>
                              ⏳ Aguardando retorno do terminal...
                            </div>
                          )}

                          <button
                            className="sgp-btn sgp-btn-success"
                            style={{ padding: '12px', fontSize: '1rem' }}
                            onClick={() => {
                              const serviceId = data.servicoIdDestino;
                              if (serviceId) window.location.href = `http://201.158.20.53:8000/admin/servicos/internet/${serviceId}/?tab=1`;
                              else window.history.back();
                            }}
                          >
                            ✅ TL1 Enviado / Voltar p/ Contrato
                          </button>

                          <button className="sgp-btn sgp-btn-error" onClick={() => {
                            const btnPrincipal = document.querySelector('button[type="submit"]') ||
                              document.querySelector('input[type="submit"]') ||
                              Array.from(document.querySelectorAll('button, a.button')).find(el =>
                                el.textContent?.toLowerCase().includes("consultar") ||
                                el.textContent?.toLowerCase().includes("enviar") ||
                                el.textContent?.toLowerCase().includes("executar")
                              );

                            if (btnPrincipal) {
                              toast.info("Enviando comando TL1...");
                              (btnPrincipal as HTMLElement).click();
                            } else {
                              toast.info("Atualizando página do terminal...");
                              window.location.reload();
                            }
                          }}>
                            🔄 5. Tentar Novamente / Atualizar Terminal
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            )}

            {screen === "destino_auth_onu" && (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {/* Visualização de dados SEMPRE visível no cadastro para conferência/edição */}
                <div style={{ marginBottom: 8 }}>
                  <DataPreview data={data} onUpdate={updateData} />
                </div>

                {/* 1. O botão de cadastro/confirmação (Ação Primária) */}
                {/* Aparece: durante countdown, OU se o formulário foi preenchido e ainda não confirmado */}
                {(!(data.completedSteps || []).includes("auth_onu") && ((window as any)._auth_fill_triggered || provisionCountdown > 0)) && (
                  <button
                    disabled={provisionCountdown > 0}
                    className={`sgp-btn ${provisionCountdown > 0 ? 'sgp-btn-secondary' : 'sgp-btn-success'}`}
                    style={{
                      cursor: provisionCountdown > 0 ? "not-allowed" : "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 8,
                      opacity: provisionCountdown > 0 ? 0.7 : 1,
                      marginTop: 8
                    }}
                    onClick={() => {
                      const btn = document.querySelector(SELECTORS.destinoAuth.btnCadastrar) as HTMLElement;
                      if (btn) {
                        const completed = Array.from(new Set([...(data.completedSteps || []), "auth_onu"])) as StepId[];
                        updateData({
                          completedSteps: completed,
                          status: "destino_provisionando"
                        });
                        btn.click();
                      } else {
                        toast.error("Botão Cadastrar não encontrado na página.");
                      }
                    }}
                  >
                    {provisionCountdown > 0 ? (
                      <>⏳ Verifique os dados ({provisionCountdown}s)...</>
                    ) : (
                      <>🛠️ ✅ Confirmar Cadastro (Manual)</>
                    )}
                  </button>
                )}

                {/* 2. O botão de preencher (Ação de Suporte/Refazer) */}
                {provisionCountdown === 0 && (
                  <button
                    className="sgp-btn sgp-btn-primary"
                    onClick={() => {
                      handleProvision();
                    }}
                  >
                    Auto-Preencher Formulário
                  </button>
                )}
              </div>
            )}


            {screen === "destino_status_add" && (
              <div className="sgp-card animate-fade" style={{ border: '2px solid var(--sgp-accent)' }}>
                <div className="sgp-card-title">AÇÃO EM ANDAMENTO</div>
                <button className="sgp-btn sgp-btn-primary" onClick={handleActivate}>
                  🚀 Executar Ativação no Destino (Automático)
                </button>
              </div>
            )}

            {/* Vigia Online - Exibe informações enquanto aguarda o cliente subir (Somente APÓS provisionar) */}
            {(screen === "destino_servico" || screen === "destino_servico_info") && (data.completedSteps || []).includes("auth_onu") && !(data.completedSteps || []).includes("check_online") && (
              <div className="sgp-card animate-fade" style={{ border: '1px solid #a6e3a1', background: 'rgba(166, 227, 161, 0.05)' }}>
                <div className="sgp-card-title" style={{ color: '#a6e3a1' }}>🔍 VIGIA ONLINE</div>
                <div style={{ fontSize: '0.85rem', lineHeight: '1.4' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                    <span className="sgp-spin">📡</span> <b>Monitorando conexão...</b>
                  </div>
                  <p style={{ margin: '8px 0', opacity: 0.9 }}>
                    Aguardando o SGP detectar o cliente como <b style={{ color: '#a6e3a1' }}>ATIVO</b> ou <b style={{ color: '#a6e3a1' }}>EM USO</b> no destino.
                  </p>
                  <p style={{ fontSize: '0.75rem', opacity: 0.7, fontStyle: 'italic' }}>
                    💡 O botão de <b>Finalizar</b> aparecerá automaticamente assim que o sinal for detectado.
                  </p>
                </div>
              </div>
            )}

            {/* Botão de Finalização - Só aparece quando estiver de fato Online */}
            {(data.completedSteps || []).includes("check_online") && (
              <div style={{ marginTop: 32, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <button
                  className="sgp-btn sgp-btn-success sgp-btn-finish-pulse"
                  onClick={handleFinishAndReset}
                  style={{ padding: '18px', fontSize: '1.2rem' }}
                >
                  ✨ Finalizar Migração (+1) ✨
                </button>
                <div style={{ textAlign: 'center', fontSize: '0.8rem', opacity: 0.9, marginTop: 4, color: '#a6e3a1', fontWeight: 'bold' }}>
                  🚪 A aba será fechada automaticamente após clicar.
                </div>
              </div>
            )}

            {/* Link de emergência para limpar dados (sempre visível no rodapé mas discreto se não estiver online) */}
            {!(data.completedSteps || []).includes("check_online") && data.status !== 'idle' && !window.location.host.includes("53") && (
              <button
                className="sgp-btn sgp-btn-secondary"
                style={{ marginTop: 32, opacity: 0.5, fontSize: '0.7rem' }}
                onClick={handleReset}
              >
                Reiniciar / Limpar tudo
              </button>
            )}
          </div>
        </div>
      </div>
    </>
  );
};

export default Sidebar;
