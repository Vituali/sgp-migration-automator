import React, { useState, useEffect, useCallback } from "react";
import "./sidebar.css";
import { detectScreen, type SGPScreen } from "../lib/detect";
import { storage } from "../lib/storage";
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
  vlan: "",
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
};

const Sidebar: React.FC = () => {
  const [data, setData] = useState<MigrationData>(INITIAL_DATA);
  const [screen] = useState<SGPScreen>(() => detectScreen());
  const [isMinimized, setIsMinimized] = useState(false);
  const isProcessing = React.useRef(false);

  useEffect(() => {
    let isMounted = true;

    async function init() {
      const saved = await storage.getMigrationData();
      if (!isMounted) return;

      if (saved) {
        if (Date.now() - saved.timestamp > 2 * 60 * 60 * 1000) {
          await storage.clearMigrationData();
          setData(INITIAL_DATA);
        } else {
          setData(saved);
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

    // Listener para sincronizar estado entre abas
    const handleStorageChange = (changes: { [key: string]: chrome.storage.StorageChange }, areaName: string) => {
      if (areaName === "local" && changes.migrationData) {
        console.log("[Sidebar] Estado atualizado via Storage em outra aba.");
        setData(changes.migrationData.newValue as MigrationData);
      }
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

  // Handlers para automação e UI
  const handleCollectOnu = useCallback(async () => {
    if (!data.completedSteps.includes("edit_onu")) {
      console.log("[Sidebar] Iniciando coleta automática de dados da ONU...");
      const collected = await sgp.collectOnuData();
      await updateData({
        ...collected,
        completedSteps: Array.from(new Set([...data.completedSteps, "edit_onu"])) as StepId[],
      });

      console.log("[Sidebar] Dados coletados. Atualizando a página anterior e fechando a aba...");
      setTimeout(() => {
        if (window.opener && !window.opener.closed) {
          window.opener.location.reload();
        }
        window.close();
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
    if (!data.completedSteps.includes("cancel_contract")) {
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
    if (data.completedSteps.includes("cancel_contract") && !data.completedSteps.includes("change_login")) {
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
    if (!data.completedSteps.includes("activate_client")) {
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
      if (screen === "origem_onu_edit" && !data.completedSteps.includes("edit_onu")) {
         handleCollectOnu();
         clearInterval(interval);
      }
      
      if (screen === "origem_contrato_cancel" && data.status === "confirming") {
         handleCancel();
         clearInterval(interval);
      }
      
      if (screen === "origem_login_change" && data.status === "confirming") {
         handleChangeLogin();
         clearInterval(interval);
      }

      // Auto-abrir aba FTTx Detalhes após trocar login para expor botões de ONU
      if (screen === "origem_servico" && data.completedSteps.includes("change_login") && !data.completedSteps.includes("deauth_onu")) {
        const fttxTab = Array.from(document.querySelectorAll("a.ui-tabs-anchor")).find((el) => el.textContent?.includes("FTTx Detalhes")) as HTMLElement;
        if (fttxTab) {
          const li = fttxTab.closest("li");
          const isInactive = li && !li.classList.contains("ui-tabs-active") && li.getAttribute("aria-selected") !== "true";
          if (isInactive) {
            console.log("[Sidebar] Abrindo aba FTTx Detalhes automaticamente...");
            fttxTab.click();
            // Não limpamos o interval aqui pois ainda podemos precisar de outras automações nessa tela
          }
        }
      }

      // Auto-retornar ao contrato na origem (.35) logo após cancelar se cairmos na página do cliente
      if (screen === "origem_cliente" && data.completedSteps.includes("cancel_contract") && !data.completedSteps.includes("change_login") && data.loginOriginal) {
         const links = Array.from(document.querySelectorAll('a[href*="/admin/servicos/internet/"]'));
         const search = data.loginOriginal.trim().toLowerCase();
         
         if (links.length > 0) {
           let targetLink = links.find(link => {
             if (link.textContent?.trim().toLowerCase() === search) return true;
             const strongs = Array.from((link as HTMLElement).querySelectorAll('strong'));
             return strongs.some(s => s.textContent?.trim().toLowerCase() === search);
           }) as HTMLElement;
           
           if (!targetLink) {
             targetLink = links.find(link => link.closest('tr')?.textContent?.toLowerCase().includes(search)) as HTMLElement;
           }

           if (!targetLink) {
             console.log("[SGP] Não achamos o login exato (" + search + "), tentando fallback cego...");
             targetLink = links[0] as HTMLElement;
           }

           if (targetLink) {
             const href = targetLink.getAttribute("href");
             if (href) {
               console.log("[SGP] Redirecionando automaticamente para alterar login...");
               window.location.href = href + (href.endsWith("/") ? "login/change/" : "/login/change/");
               clearInterval(interval);
             }
           }
         }
      }

      // Auto-retornar ao contrato se cairmos na página do cliente mas já alteramos login (!deauth)
      if (screen === "origem_cliente" && data.completedSteps.includes("change_login") && !data.completedSteps.includes("deauth_onu") && data.loginOriginal) {
         const links = Array.from(document.querySelectorAll('a[href*="/admin/servicos/internet/"]'));
         const searchOriginal = data.loginOriginal.trim().toLowerCase();
         const searchAlterado = (data.loginAlterado || "").trim().toLowerCase();
         
         if (links.length > 0) {
           let targetLink = links.find(link => {
             const text = link.textContent?.trim().toLowerCase();
             if (text === searchOriginal || (searchAlterado && text === searchAlterado)) return true;
             const strongs = Array.from((link as HTMLElement).querySelectorAll('strong'));
             return strongs.some(s => {
               const sText = s.textContent?.trim().toLowerCase();
               return sText === searchOriginal || (searchAlterado && sText === searchAlterado);
             });
           }) as HTMLElement;
           
           if (!targetLink) {
             targetLink = links.find(link => {
               const trText = link.closest('tr')?.textContent?.toLowerCase() || "";
               return trText.includes(searchOriginal) || (searchAlterado && trText.includes(searchAlterado));
             }) as HTMLElement;
           }

           if (!targetLink) {
             targetLink = links[0] as HTMLElement;
           }

           if (targetLink) {
             const href = targetLink.getAttribute("href");
             if (href) {
               console.log("[SGP] Voltando para o contrato automaticamente...");
               window.location.href = href;
               clearInterval(interval);
             }
           }
         }
      }

      if (screen === "destino_status_add" && data.status === "destino_ativando") {
        handleActivate();
        clearInterval(interval);
      }

      // Auto-deteção de conclusão na volta para a tela de serviço
      if (screen === "destino_servico" && !data.completedSteps.includes("activate_client")) {
        const statusText = document.querySelector(".ss_bold2")?.textContent?.trim().toLowerCase();
        if (statusText === "ativo") {
          console.log("[SGP] Serviço detectado como ATIVO. Marcando etapa como concluída.");
          updateData({
            status: "destino_ready",
            completedSteps: Array.from(new Set([...data.completedSteps, "activate_client"])) as StepId[],
          });
        }
      }

      if ((screen === "destino_cliente_list" || screen === "destino_cliente") && data.loginOriginal) {
        const search = data.loginOriginal.toLowerCase().trim();
        const links = Array.from(document.querySelectorAll('a[href*="/admin/servicos/internet/"]'));
        if (links.length > 0) {
          let targetLink = links.find(link => {
            if (link.textContent?.trim().toLowerCase() === search) return true;
            const strongs = Array.from((link as HTMLElement).querySelectorAll('strong'));
            return strongs.some(s => s.textContent?.trim().toLowerCase() === search);
          }) as HTMLElement;
  
          if (!targetLink) {
            targetLink = links.find((link) => link.closest("tr")?.textContent?.toLowerCase().includes(search)) as HTMLElement;
          }
          
          if (!targetLink) targetLink = links[0] as HTMLElement;
  
          if (targetLink) {
            const href = targetLink.getAttribute("href");
            if (href) {
               console.log("[SGP] Entrando no contrato encontrado no destino...");
               window.location.href = href;
               clearInterval(interval);
            }
          }
        }
      }
    }, 1000);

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
    const isDone = data.completedSteps.includes(id);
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

  const steps: { id: StepId; label: string }[] = [{ id: "collect" as StepId, label: "Coleta de dados" }, { id: "cancel_contract" as StepId, label: "Cancelar contrato no .35" }, { id: "change_login" as StepId, label: "Alterar login no .35" }, ...(data.serial?.toUpperCase().startsWith("FHTT") ? [] : [{ id: "edit_onu" as StepId, label: "Editar ONU no .35" }]), { id: "deauth_onu" as StepId, label: "Descadastrar ONU no .35" }, { id: "activate_client" as StepId, label: "Ativar o cliente no .53" }, { id: "auth_onu" as StepId, label: "Provisionar no .53" }];

  if (data.serial?.startsWith("ALCL")) {
    steps.push({ id: "tl1", label: "Comando TL1 (Alcatel)" });
  }

  const currentStep = steps.find((s) => !data.completedSteps.includes(s.id))?.id;

  return (
    <div id="sgp-migration-root" style={{ transform: isMinimized ? "translateX(calc(100% - 40px))" : "none" }}>
      <div className="sgp-sidebar-header">
        <h1>Migração SGP</h1>
        <button onClick={() => setIsMinimized(!isMinimized)} className="sgp-minimize-btn" style={{ position: "absolute", left: 0, background: "none", border: "none", color: "var(--sgp-accent)", cursor: "pointer", padding: 10 }}>
          {isMinimized ? "◀" : "▶"}
        </button>
      </div>

      <div className="sgp-sidebar-content">
        <div className="sgp-card animate-fade">
          <div className="sgp-card-title">Status: {data.status.toUpperCase()}</div>
          <div style={{ fontSize: "0.75rem", color: "var(--sgp-text-muted)" }}>
            Tela detectada: <span style={{ color: "var(--sgp-accent)" }}>{screen}</span>
          </div>
        </div>

        <StepList steps={steps} completedSteps={data.completedSteps} currentStepId={currentStep} onToggleStep={handleToggleStep} />

        <div style={{ marginTop: 24 }} className="animate-fade">
          {screen === "origem_cliente" && (
            <button
              className="sgp-btn sgp-btn-primary"
              onClick={() => {
                const links = Array.from(document.querySelectorAll('a[href*="/admin/servicos/internet/"]'));
                if (data.loginOriginal) {
                  let targetLink = links.find(link => {
                  const search = data.loginOriginal.trim().toLowerCase();
                  if (link.textContent?.trim().toLowerCase() === search) return true;
                  const strongs = Array.from((link as HTMLElement).querySelectorAll('strong'));
                  return strongs.some(s => s.textContent?.trim().toLowerCase() === search);
                }) as HTMLElement;

                  if (!targetLink) {
                    targetLink = links.find((link) => link.closest("tr")?.textContent?.includes(data.loginOriginal)) as HTMLElement;
                  }

                  if (targetLink) {
                    targetLink.click();
                    return;
                  }
                }
                const link = links[0] as HTMLElement;
                if (link) link.click();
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
                const links = Array.from(document.querySelectorAll('a[href*="/admin/servicos/internet/"]'));
                if (data.loginOriginal) {
                  const search = data.loginOriginal.toLowerCase().trim();
                  let targetLink = links.find(link => {
                  if (link.textContent?.trim().toLowerCase() === search) return true;
                  const strongs = Array.from((link as HTMLElement).querySelectorAll('strong'));
                  return strongs.some(s => s.textContent?.trim().toLowerCase() === search);
                }) as HTMLElement;

                  if (!targetLink) {
                    targetLink = links.find((link) => link.closest("tr")?.textContent?.toLowerCase().includes(search)) as HTMLElement;
                  }

                  if (targetLink) {
                    targetLink.click();
                    return;
                  }
                }
                const link = links[0] as HTMLElement;
                if (link) link.click();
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

          {(data.status === "confirming" || data.status === "origem_editando_onu" || data.status === "origem_descadastrando") && !screen.startsWith("destino_") && (
            <div className="sgp-card sgp-action-card-origem">
              <div className="sgp-card-title">AÇÕES NO .35</div>

              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {!data.completedSteps.includes("cancel_contract") && (
                  <button className="sgp-btn sgp-btn-secondary" onClick={handleGoToCancel}>
                    1. Ir para Cancelar Contrato
                  </button>
                )}

                {data.completedSteps.includes("cancel_contract") && !data.completedSteps.includes("change_login") && (
                  <button className="sgp-btn sgp-btn-secondary" onClick={handleGoToChangeLogin}>
                    2. Ir para Alterar Login
                  </button>
                )}

                {data.completedSteps.includes("change_login") && !data.completedSteps.includes("edit_onu") && !(data.serial && data.serial.trim().toUpperCase().startsWith("FHTT")) && (
                  <button onClick={() => sgp.goToEditOnu()} className="sgp-btn sgp-btn-secondary">
                    3. Ir para Editar ONU (Coletar)
                  </button>
                )}

                {data.completedSteps.includes("change_login") && !data.completedSteps.includes("deauth_onu") && (
                  <button className="sgp-btn sgp-btn-danger" onClick={handleDeauth}>
                    💀 Descadastrar ONU
                  </button>
                )}

                {data.completedSteps.includes("deauth_onu") && (
                  <button
                    className="sgp-btn sgp-btn-success"
                    onClick={() => {
                      const search = data.loginOriginal || data.loginAlterado;
                      window.open(`http://201.158.20.53:8000/admin/cliente/list/?login=${search}&botao_consulta=Consultar`, "_blank");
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

              {!data.completedSteps.includes("deauth_onu") && (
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
                {!data.completedSteps.includes("activate_client") && (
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

                {data.completedSteps.includes("activate_client") && !data.completedSteps.includes("auth_onu") && (
                  <>
                    <button className="sgp-btn sgp-btn-secondary" onClick={() => sgp.autoSelectUnauthOnu(data)}>
                      2. Selecionar OLT Automat.
                    </button>
                    <button className="sgp-btn sgp-btn-secondary" onClick={() => sgp.searchAndClickOnu(data.serial)}>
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

          <button className="sgp-btn sgp-btn-secondary" style={{ marginTop: 24, opacity: 0.6 }} onClick={handleReset}>
            Reiniciar Fluxo
          </button>
        </div>
      </div>
    </div>
  );
};

export default Sidebar;
