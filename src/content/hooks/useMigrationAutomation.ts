import { useCallback, useEffect, useRef, useState } from "react";
import { DESTINO } from "../../lib/constants";
import { cleanDocument, extractDocument } from "../../lib/cpfCnpj";
import { getServiceIssue, skipServiceContract } from "../../lib/domHelpers";
import { playNotificationSound } from "../../lib/notifications";
import { SELECTORS } from "../../lib/selectors";
import { getFlag, getSessionToken, setFlag } from "../../lib/sessionFlags";
import { clickOrSimulate, sgp } from "../../lib/sgp";
import { storage } from "../../lib/storage";
import { toast } from "../../lib/toast";
import type {
  BackgroundRequest,
  BackgroundResponse,
} from "../../types/messages";
import type { MigrationData, StepId } from "../../types/migration";

interface UseMigrationAutomationProps {
  data: MigrationData;
  updateData: (newData: Partial<MigrationData>) => Promise<MigrationData>;
  initialData: MigrationData;
  isFullyAutomatic: boolean;
  isProcessing: React.MutableRefObject<boolean>;
  queue: string[];
  queueIndex: number;
  autoSkipOfflineAndMigrated: boolean;
  autoNextInQueue: boolean;
  updateQueueStatus: (id: string, statusStr: string) => Promise<void>;
  getMyQueueId: (currentData?: MigrationData) => Promise<string | null>;
  handleNextInQueue: () => Promise<void>;
  setData: React.Dispatch<React.SetStateAction<MigrationData>>;
  setIsEnabled: React.Dispatch<React.SetStateAction<boolean>>;
  lastFinishedUrl: React.MutableRefObject<string | null>;
}

export function useMigrationAutomation({
  data,
  updateData,
  initialData,
  isFullyAutomatic,
  isProcessing,
  queue,
  queueIndex,
  autoSkipOfflineAndMigrated,
  autoNextInQueue,
  updateQueueStatus,
  getMyQueueId,
  handleNextInQueue,
  setData,
  setIsEnabled,
  lastFinishedUrl,
}: UseMigrationAutomationProps) {
  const timeoutRefs = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  const trackTimeout = useCallback((id: ReturnType<typeof setTimeout>) => {
    timeoutRefs.current.add(id);
  }, []);

  useEffect(() => {
    const refs = timeoutRefs.current;
    return () => {
      for (const id of refs) {
        clearTimeout(id);
      }
      refs.clear();
    };
  }, []);
  const [isSearchingOnu, setIsSearchingOnu] = useState(false);

  const handleCollectOnu = useCallback(async () => {
    if (!(data.completedSteps || []).includes("edit_onu")) {
      console.log("[Sidebar] Iniciando coleta automática de dados da ONU...");
      const collected = await sgp.collectOnuData();

      console.log("[Sidebar] Salvando dados coletados...");
      await updateData({
        ...collected,
        completedSteps: Array.from(
          new Set([...(data.completedSteps || []), "edit_onu"])
        ) as StepId[],
      });

      await new Promise((r) => setTimeout(r, 2200));

      console.log("[Sidebar] Dados salvos. Voltando para o serviço...");
      if (document.referrer) {
        window.location.href = document.referrer;
      } else {
        window.history.back();
      }

      trackTimeout(
        setTimeout(() => {
          isProcessing.current = false;
        }, 5000)
      );
    }
  }, [data, updateData, isProcessing, trackTimeout]);

  const handleGoToCancel = useCallback(async () => {
    const btn =
      document.querySelector(SELECTORS.origem.btnCancel) ||
      Array.from(document.querySelectorAll("a.button.green")).find((el) =>
        el.textContent?.includes("Status")
      );
    if (btn) {
      await clickOrSimulate(
        btn as HTMLElement,
        "Cancelar Contrato",
        SELECTORS.origemCancel.btnSave
      );
    } else {
      alert("Botão de cancelar contrato não encontrado.");
    }
  }, []);

  const handleGoToChangeLogin = useCallback(async () => {
    const btn =
      document.querySelector(SELECTORS.origem.btnAlterLogin) ||
      Array.from(document.querySelectorAll("a.button.rosy")).find((el) =>
        el.textContent?.includes("Alterar Login")
      );

    if (btn) {
      await clickOrSimulate(
        btn as HTMLElement,
        "Salvar Alteração Login",
        SELECTORS.origemLogin.btnSave
      );
    } else {
      const links = Array.from(
        document.querySelectorAll('a[href*="/admin/servicos/internet/"]')
      );
      let targetLink: HTMLElement | undefined;
      if (data.loginOriginal) {
        targetLink = links.find((link) => {
          const search = (data.loginOriginal || "").trim().toLowerCase();
          if (link.textContent?.trim().toLowerCase() === search) return true;
          const strongs = Array.from(
            (link as HTMLElement).querySelectorAll("strong")
          );
          return strongs.some(
            (s) => s.textContent?.trim().toLowerCase() === search
          );
        }) as HTMLElement;
        if (!targetLink) {
          targetLink = links.find((link) =>
            link.closest("tr")?.textContent?.includes(data.loginOriginal || "")
          ) as HTMLElement;
        }
      }
      if (targetLink) {
        console.log(
          "[Sidebar] Redirecionando para o contrato antes de alterar login..."
        );
        const href = targetLink.getAttribute("href");
        if (href && !href.startsWith("javascript:")) {
          window.location.href =
            href + (href.endsWith("/") ? "login/change/" : "/login/change/");
        } else {
          targetLink.click();
        }
      } else {
        toast.warning(
          "Botão de alterar login não encontrado e também não achamos o contrato na lista."
        );
      }
    }
  }, [data]);

  const handleCancel = useCallback(async () => {
    if (isProcessing.current) return;

    const isAlreadyCancelled = (data.completedSteps || []).includes(
      "cancel_contract"
    );
    const bodyText = document.body.innerText.toLowerCase();
    const hasFidelidadeWarning =
      bodyText.includes("fidelidade") ||
      bodyText.includes("plano de conta") ||
      bodyText.includes("multa");

    if (!isAlreadyCancelled || hasFidelidadeWarning) {
      isProcessing.current = true;
      console.log("[Sidebar] Preenchendo formulário de cancelamento...");

      const newSteps = Array.from(
        new Set([...(data.completedSteps || []), "cancel_contract"])
      ) as StepId[];
      if (!isAlreadyCancelled) {
        await updateData({
          completedSteps: newSteps,
          status: "origem_cancelando",
        });
      }

      await sgp.cancelContract(true);

      trackTimeout(
        setTimeout(() => {
          isProcessing.current = false;
        }, 12000)
      );
    }
  }, [data, updateData, isProcessing, trackTimeout]);

  const handleChangeLogin = useCallback(async () => {
    if (isProcessing.current) return;

    const canChange =
      (data.completedSteps || []).includes("cancel_contract") &&
      !(data.completedSteps || []).includes("change_login");

    if (canChange) {
      isProcessing.current = true;
      console.log("[Sidebar] Iniciando processo de alteração de login...");

      const newLogin = `${data.loginOriginal || "cliente"}1`;
      const newSteps = Array.from(
        new Set([...(data.completedSteps || []), "change_login"])
      ) as StepId[];

      setData((prev) => ({
        ...prev,
        completedSteps: newSteps,
        loginAlterado: newLogin,
      }));

      await updateData({
        loginAlterado: newLogin,
        completedSteps: newSteps,
        status: "origem_login",
      });

      console.log("[Sidebar] Enviando formulário no SGP...");
      try {
        await sgp.changeLogin(
          { ...data, loginAlterado: newLogin, completedSteps: newSteps },
          true
        );
      } catch (e) {
        console.error("[Sidebar] Erro ao trocar login:", e);
        isProcessing.current = false;
        toast.error("Erro ao trocar login automaticamente.");
      }

      trackTimeout(
        setTimeout(() => {
          if (isProcessing.current) {
            console.warn(
              "[Sidebar] Timeout atingido na troca de login. Destravando..."
            );
            isProcessing.current = false;
          }
        }, 10000)
      );
    }
  }, [data, updateData, setData, isProcessing, trackTimeout]);

  const handleActivate = useCallback(async () => {
    if (isProcessing.current) return;
    if (!(data.completedSteps || []).includes("activate_client")) {
      isProcessing.current = true;
      try {
        console.log(
          "[Sidebar] Preenchendo formulário de ativação no destino..."
        );
        await sgp.activateClient(true);
        const newSteps = Array.from(
          new Set([...data.completedSteps, "activate_client"])
        ) as StepId[];
        await updateData({ completedSteps: newSteps });
        console.log("[Sidebar] Ativação do cliente completada com sucesso!");
      } catch (error) {
        console.error("[Sidebar] Erro ao ativar cliente:", error);
        toast.error("Erro ao ativar cliente. Tentando novamente...");
      } finally {
        // CRÍTICO: Sempre resetar o flag para permitir novas tentativas
        isProcessing.current = false;
      }
    }
  }, [data, updateData, isProcessing]);

  const handleStartMigration = async (isManual: boolean = false) => {
    const serviceIssue = getServiceIssue(document);

    if (serviceIssue && !isManual) {
      playNotificationSound("alert");
      const isMigrated = serviceIssue === "migrated";
      toast.error(
        isMigrated
          ? "Cliente já MIGRADO detectado! Ignorando..."
          : "Cliente OFFLINE! Migração não pode ser iniciada automaticamente.",
        10000
      );
      const searchId = await getMyQueueId(data);
      await skipServiceContract(serviceIssue, {
        searchId,
        autoSkip: autoSkipOfflineAndMigrated,
        isFullAuto: isFullyAutomatic,
        hasNext: !!(queue && queueIndex < queue.length - 1),
        updateQueueStatus,
        handleNextInQueue,
      });
      return;
    }

    if (serviceIssue && isManual) {
      const isMigrated = serviceIssue === "migrated";
      const confirmMsg = isMigrated
        ? "ATENÇÃO: Este contrato parece já ter sido migrado ou está com login '1'. Deseja forçar o início da migração?"
        : "ATENÇÃO: O cliente está OFFLINE no SGP. Deseja forçar o início da migração?";

      if (!window.confirm(confirmMsg)) return;
    }

    console.log("[Sidebar] Iniciando fluxo de migração...");
    const baseData = await sgp.collectServiceData();

    const loginToCheck = baseData.loginOriginal || "";
    if (loginToCheck) {
      const checkResult = await storage.isAlreadyMigratedOrActive(loginToCheck);
      if (checkResult.migrated) {
        toast.error(
          `Atenção: O login "${loginToCheck}" já consta como MIGRADO no histórico. Fluxo cancelado por segurança!`,
          10000
        );
        const searchId = await getMyQueueId(data);
        if (searchId) await updateQueueStatus(searchId, "já migrado (skipado)");

        if (
          autoSkipOfflineAndMigrated &&
          isFullyAutomatic &&
          queue &&
          queueIndex < queue.length - 1
        ) {
          toast.info("Pulando cliente já migrado...", 3000);
          trackTimeout(setTimeout(handleNextInQueue, 2500));
        }
        return;
      }
      if (checkResult.active) {
        toast.error(
          `Atenção: O login "${loginToCheck}" já está com migração ATIVA na aba ${checkResult.otherTabId}. Fluxo cancelado!`,
          10000
        );
        return;
      }
    }

    const collected = { ...baseData };

    if (!collected.contratoInfoOrigem && collected.loginOriginal) {
      collected.contratoInfoOrigem = {
        plano: "Vindo da Aba Vendas (.35)",
        login: collected.loginOriginal,
        valor: "---",
        id: collected.contratoIdOrigem || "---",
      };
    }

    await storage.setMigrationData(collected as MigrationData);

    const newData = {
      ...initialData,
      ...collected,
      searchContractId: data.searchContractId,
      status: "collecting" as const,
      completedSteps: [] as StepId[],
      timestamp: Date.now(),
    };
    setData(newData);
    await storage.setMigrationData(newData);
  };

  const handleOpenDestinoSearch = useCallback(
    async (
      active: boolean = true,
      shouldReset: boolean = false,
      customData?: MigrationData
    ) => {
      const isOrigem = window.location.host.includes("35");
      const baseUrlDestino = DESTINO;

      const currentData = customData || data;
      let search = "";
      if (!shouldReset || customData) {
        const rawDoc = (currentData.documentoCliente || "").trim();
        const rawLogin = (
          currentData.loginOriginal ||
          currentData.loginAlterado ||
          ""
        ).trim();

        const loginClean = rawLogin.split(/\s+/)[0].replace(/[:]/g, "");
        if (loginClean) {
          search = loginClean;
        } else {
          const doc = extractDocument(rawDoc);
          search =
            doc ||
            (rawDoc && rawDoc.length > 5 && !rawDoc.includes(" ")
              ? cleanDocument(rawDoc)
              : "");
        }
      }

      const isPolluted = (s: string) => {
        if (!s) return false;
        const low = s.toLowerCase();
        const markers = [
          "tipo",
          "idcontrato",
          "idcliente",
          "nome",
          "razãosocial",
          "telefone",
          "documento",
        ];
        const count = markers.filter((m) => low.includes(m)).length;
        return count >= 2;
      };

      if (isPolluted(search)) {
        const rawLogin = (
          currentData.loginOriginal ||
          currentData.loginAlterado ||
          ""
        ).trim();
        const loginClean = rawLogin.split(/\s+/)[0].replace(/[:]/g, "");

        if (loginClean && !isPolluted(loginClean)) {
          search = loginClean;
        } else {
          search = "";
        }
      }

      if (search.length > 30) {
        console.warn(
          "[Sidebar] Termo de busca muito longo detectado, limitando para evitar 404..."
        );
        search = search.substring(0, 30);
      }

      if (shouldReset && !customData) {
        console.log(
          "[Sidebar] Resetando estado da migração via comando manual..."
        );
        if (currentData.searchContractId) {
          await storage.removeBackup(currentData.searchContractId);
        }
        await storage.clearMigrationData();
        setData(initialData);
        isProcessing.current = false;
      }

      const oldSearchId = currentData.searchContractId;
      if (oldSearchId && isOrigem) {
        await updateQueueStatus(oldSearchId, "concluido .35");
      }

      let urlDestino = `${baseUrlDestino}/admin/servicos/internet/list/?tab=1`;
      if (search) {
        const isNumericSearch = /^\d+$/.test(search);
        if (isNumericSearch) {
          const clientId = await sgp.findClientViaAutocomplete(
            search,
            baseUrlDestino,
            currentData.nomeCliente,
            currentData.documentoCliente
          );
          if (clientId) {
            urlDestino = `${baseUrlDestino}/admin/cliente/${clientId}/contratos/`;
            toast.success("Cliente encontrado no .53!");
          } else {
            urlDestino = `${baseUrlDestino}/admin/cliente/list/?tipoq=cliente&login=${search}&botao_consulta=Consultar`;
            toast.info("Abrindo busca no .53...");
          }
        } else {
          urlDestino = `${baseUrlDestino}/admin/cliente/list/?tipoq=cliente&login=${search}&botao_consulta=Consultar`;
          toast.info("Buscando cliente por login no .53...");
        }
      }

      chrome.runtime.sendMessage<BackgroundRequest, BackgroundResponse>({
        type: "OPEN_TAB",
        url: urlDestino,
        active,
        data: currentData,
      });

      if (isOrigem && active) {
        trackTimeout(
          setTimeout(async () => {
            console.log(
              "[Sidebar] Iniciando limpeza da tela de origem (.35)..."
            );

            document.querySelectorAll("input").forEach((input) => {
              try {
                const isSelect2 =
                  input.classList.contains("select2-search__field") ||
                  input.closest(".select2-container");
                if (
                  !isSelect2 &&
                  ["text", "search", "tel", "number", "email"].includes(
                    input.type
                  )
                ) {
                  input.value = "";
                  input.dispatchEvent(new Event("change", { bubbles: true }));
                  input.dispatchEvent(new Event("input", { bubbles: true }));
                }
              } catch {
                /* empty */
              }
            });

            const oldSearchId = currentData.searchContractId;
            if (isFullyAutomatic || shouldReset) {
              if (oldSearchId) {
                await storage.removeBackup(oldSearchId);
              }
              await storage.clearMigrationData();
              setData(initialData);
            }

            lastFinishedUrl.current = window.location.href;

            if (!isFullyAutomatic) {
              setIsEnabled(false);
              toast.info("Origem limpa. Continue a ativação no servidor .53.");
              if (oldSearchId)
                await updateQueueStatus(oldSearchId, "concluido .35");
            } else {
              if (
                autoNextInQueue &&
                queue &&
                queue.length > 0 &&
                queueIndex < queue.length - 1
              ) {
                toast.success(
                  "Enviado! Carregando próximo cliente da fila...",
                  3000
                );
                isProcessing.current = false;
                if (oldSearchId)
                  await updateQueueStatus(oldSearchId, "concluido .35");
                handleNextInQueue();
              } else {
                toast.success("Pronto para o próximo cliente!");
                if (oldSearchId)
                  await updateQueueStatus(oldSearchId, "concluido .35");
              }
            }
          }, 1500)
        );
      }
    },
    [
      data,
      initialData,
      handleNextInQueue,
      autoNextInQueue,
      queue,
      queueIndex,
      isFullyAutomatic,
      isProcessing,
      lastFinishedUrl,
      setData,
      setIsEnabled,
      updateQueueStatus,
      trackTimeout,
    ]
  );

  const handleDeauth = async () => {
    if (isProcessing.current) return;
    console.log("[Sidebar] Iniciando processo de descadastro...");
    isProcessing.current = true;
    setFlag("isDeauthing", true);

    const current = await storage.getMigrationData();
    const completedSteps = Array.from(
      new Set([...(current?.completedSteps || []), "deauth_onu"])
    ) as StepId[];

    const deauthQueueId = await getMyQueueId(data);
    if (deauthQueueId) {
      await updateQueueStatus(deauthQueueId, "concluido .35");
      console.log(
        "[Queue] Status 'concluido .35' marcado via Deauth:",
        deauthQueueId
      );
    }

    const finalData = await updateData({
      status: "destino_ready",
      completedSteps: completedSteps,
    });

    console.log("[Sidebar] Iniciando abertura do destino .53 em paralelo...");
    handleOpenDestinoSearch(!isFullyAutomatic, false, finalData);

    try {
      await sgp.deauthOnu();

      trackTimeout(
        setTimeout(() => {
          if (getFlag("isDeauthing")) {
            isProcessing.current = false;
            setFlag("isDeauthing", false);
          }
        }, 3000)
      );
    } catch (e) {
      console.warn("[Sidebar] Erro ou navegação interrompeu o descadastro:", e);
      isProcessing.current = false;
      setFlag("isDeauthing", false);
    }
  };

  const handleProvision = async () => {
    if (isProcessing.current) return;
    isProcessing.current = true;
    setFlag("authFillTriggered", true);

    try {
      const newSteps = Array.from(
        new Set([...(data.completedSteps || []), "auth_onu"])
      ) as StepId[];
      await updateData({
        status: "destino_provisionando",
        completedSteps: newSteps,
      });
      await sgp.fillAuthOnu(data);
    } finally {
      trackTimeout(
        setTimeout(() => {
          isProcessing.current = false;
          setFlag("authFillTriggered", false);
        }, 10000)
      );
    }
  };

  const handleSetFixedIp = useCallback(async () => {
    if (isProcessing.current) return;

    if (!(data.completedSteps || []).includes("activate_client")) {
      console.warn(
        "[SGP] Tentativa de setar IP antes de ativar o cliente. Ignorado."
      );
      return;
    }

    const input = document.querySelector(
      SELECTORS.destinoIp.ip
    ) as HTMLInputElement;
    if (input && data.ip) {
      isProcessing.current = true;
      toast.info("Setando IP Fixo...");

      window.dispatchEvent(
        new CustomEvent("SGP_SELECT2_SET_VALUE", {
          detail: {
            selector: SELECTORS.destinoIp.ip,
            value: data.ip,
            sgpToken: getSessionToken() || "",
          },
        })
      );

      trackTimeout(
        setTimeout(async () => {
          const btn = document.querySelector(
            SELECTORS.destinoIp.btnSave
          ) as HTMLElement;
          if (btn) {
            const newSteps = Array.from(
              new Set([...(data.completedSteps || []), "set_fixed_ip"])
            ) as StepId[];
            await updateData({ completedSteps: newSteps });
            await clickOrSimulate(
              btn,
              "Salvar IP Fixo",
              SELECTORS.destinoIp.btnSave
            );
          } else {
            toast.error("Botão de Salvar IP não encontrado.");
            isProcessing.current = false;
          }
        }, 800)
      );

      trackTimeout(
        setTimeout(() => {
          isProcessing.current = false;
        }, 6000)
      );
    } else {
      if (input) {
        toast.error("IP não coletado para preencher.");
      }
    }
  }, [data.ip, data.completedSteps, updateData, isProcessing, trackTimeout]);

  const handleSearchOnu = useCallback(async () => {
    if (isProcessing.current) return;
    isProcessing.current = true;
    setIsSearchingOnu(true);
    toast.info("Iniciando busca de OLT e Serial...");

    const safetyTimer = setTimeout(() => {
      if (isProcessing.current) {
        isProcessing.current = false;
        setIsSearchingOnu(false);
        toast.error("Busca demorou muito e foi cancelada automaticamente.");
      }
    }, 30000);

    try {
      const ok = await sgp.autoSelectUnauthOnu(data);
      if (ok) {
        await new Promise((r) => setTimeout(r, 1500));
        const found = await sgp.searchAndClickOnu(data.serial || "");
        if (!found) {
          toast.error(`Serial ${data.serial} não encontrado nesta OLT.`);
        }
      } else {
        toast.error("Não foi possível selecionar a OLT automaticamente.");
      }
    } catch (err) {
      console.error("Erro na busca:", err);
      toast.error("Falha ao buscar OLT/Serial.");
    } finally {
      clearTimeout(safetyTimer);
      isProcessing.current = false;
      setIsSearchingOnu(false);
    }
  }, [data, isProcessing]);

  return {
    isSearchingOnu,
    handleCollectOnu,
    handleGoToCancel,
    handleGoToChangeLogin,
    handleCancel,
    handleChangeLogin,
    handleActivate,
    handleStartMigration,
    handleOpenDestinoSearch,
    handleDeauth,
    handleProvision,
    handleSetFixedIp,
    handleSearchOnu,
  };
}
