import React, { useState, useEffect, useRef, useCallback } from "react";
import { detectScreen } from "../../lib/detect";
import { storage, type WorkMode } from "../../lib/storage";
import { sgp, clickOrSimulate } from "../../lib/sgp";
import { toast } from "../../lib/toast";
import { SELECTORS } from "../../lib/selectors";
import type { MigrationData, StepId } from "../../types/migration";
import { isOfflineElement, getServiceIssue, getTextDeep, findContractLink, isCorrectTab } from "../../lib/domHelpers";
import { playNotificationSound } from "../../lib/notifications";

declare global {
  interface Window {
    _start_migration_timer_started?: number;
    _provision_timer_started?: number;
    _auth_fill_triggered?: boolean;
    _fttx_timer_started?: number;
    _tl1_wait_started?: number;
    _auto_confirm_timer?: boolean;
    _login_warned_1?: boolean;
    _service_issue_warned?: boolean;
    _duplicate_migrated_warned?: boolean;
    _duplicate_active_warned?: boolean;
    _offline_warned_list?: boolean;
    _linked_warned?: boolean;
    _pending_refresh_set?: boolean;
    _offline_alert_played?: boolean;
  }
}

interface UseMigrationLoopProps {
  // Global States/Settings from Sidebar
  isEnabled: boolean;
  isMasterEnabled: boolean;
  isReady: boolean;
  data: MigrationData;
  initialData: MigrationData;
  updateData: (newData: Partial<MigrationData>) => Promise<MigrationData>;
  setData: React.Dispatch<React.SetStateAction<MigrationData>>;
  
  // Refs
  isProcessing: React.MutableRefObject<boolean>;
  lastFinishedUrl: React.MutableRefObject<string | null>;
  vigiaTimer: React.MutableRefObject<number | null>;

  // Queue State
  queue: string[];
  queueIndex: number;
  autoNextInQueue: boolean;
  autoSkipOfflineAndMigrated: boolean;
  updateQueueStatus: (id: string, statusStr: string) => Promise<void>;
  handleNextInQueue: () => Promise<void>;
  getMyQueueId: (currentData?: MigrationData) => Promise<string | null>;

  // Automation Modes & Settings
  workMode: WorkMode;
  isFullyAutomatic: boolean;
  disableAutoStartTimer: boolean;
  isSimulationMode: boolean;
  skipResetOnu: boolean;
  autoConfirm: boolean;

  // Automation Handlers
  handleStartMigration: (isManual?: boolean) => Promise<void>;
  handleConfirmGathered: () => Promise<void>;
  handleGoToCancel: () => Promise<void>;
  handleCollectOnu: () => Promise<void>;
  handleCancel: () => Promise<void>;
  handleChangeLogin: () => Promise<void>;
  handleDeauth: () => Promise<void>;
  handleActivate: () => Promise<void>;
  handleProvision: () => Promise<void>;
  handleSetFixedIp: () => Promise<void>;
  handleSearchOnu: () => Promise<void>;
}

export function useMigrationLoop({
  isEnabled,
  isMasterEnabled,
  isReady,
  data,
  initialData,
  updateData,
  setData,
  isProcessing,
  lastFinishedUrl,
  vigiaTimer,
  queue,
  queueIndex,
  autoNextInQueue,
  autoSkipOfflineAndMigrated,
  updateQueueStatus,
  handleNextInQueue,
  getMyQueueId,
  workMode,
  isFullyAutomatic,
  disableAutoStartTimer,
  skipResetOnu,
  autoConfirm,
  handleStartMigration,
  handleConfirmGathered,
  handleGoToCancel,
  handleCollectOnu,
  handleCancel,
  handleChangeLogin,
  handleDeauth,
  handleActivate,
  handleProvision,
  handleSetFixedIp,
  handleSearchOnu,
}: UseMigrationLoopProps) {
  const [startMigrationCountdown, setStartMigrationCountdown] = useState(0);
  const [provisionCountdown, setProvisionCountdown] = useState(0);
  const [refreshCountdown, setRefreshCountdown] = useState(0);
  const [hasSignal, setHasSignal] = useState(false);
  const [hasTerminalError, setHasTerminalError] = useState(false);
  const [hasOpticsData, setHasOpticsData] = useState(false);
  const [currentServiceStatus, setCurrentServiceStatus] = useState("");
  const [isLinkedContractDetected, setIsLinkedContractDetected] = useState(false);
  const [isSgpLoadingPower, setIsSgpLoadingPower] = useState(false);

  const lastHref = useRef(window.location.href);
  const lastRedirect = useRef({ url: '', time: 0 });

  const formatLog = (msg: string) => `${new Date().toISOString()} ${msg}`;

  // Helper 1: Avanço da fila na origem
  const processOrigemDoneQueueAdvance = useCallback(async () => {
    if (isProcessing.current) return;
    isProcessing.current = true;
    const oldSearchId = data.searchContractId;
    console.log("[useMigrationLoop] Trabalho da origem concluído. Avançando a fila...");
    if (oldSearchId) {
      await updateQueueStatus(oldSearchId, "concluido .35");
    }
    if (queueIndex < queue.length - 1) {
      toast.success("Origem concluída! Carregando próximo cliente da fila...", 3000);
      await storage.clearMigrationData();
      setData(initialData);
      isProcessing.current = false;
      handleNextInQueue();
    } else {
      toast.success("Pronto! Fila de origem totalmente processada.", 3000);
      await storage.clearMigrationData();
      setData(initialData);
      isProcessing.current = false;
    }
  }, [data.searchContractId, queue, queueIndex, initialData, setData, updateQueueStatus, handleNextInQueue, isProcessing]);

  // Helper 2: Monitoramento óptico no FTTx e Terminal TL1 (.53)
  const handleDestinoOpticsMonitoring = useCallback(async (activeScreen: string) => {
    let deepText = getTextDeep(document.body);
    try {
      document.querySelectorAll('iframe').forEach(f => {
        try {
          const doc = f.contentDocument || f.contentWindow?.document;
          if (doc) deepText += " " + getTextDeep(doc.body);
        } catch {
          // Ignore cross-origin errors
        }
      });
    } catch {
      // Ignore iframe fetch errors
    }

    const bodyTextTerminal = deepText;
    const lowText = bodyTextTerminal.toLowerCase();
    const tl1Done = (data.completedSteps || []).includes("tl1");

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

    if ((activeScreen === "destino_fttx" || activeScreen === "destino_onu_tl1") && !hasValidSignal && !tl1Done) {
      if (!window._fttx_timer_started) {
        window._fttx_timer_started = Date.now();
        setRefreshCountdown(15);
      } else {
        const now = Date.now();
        const started = window._fttx_timer_started;
        const elapsed = Math.floor((now - started) / 1000);
        const remaining = Math.max(0, 15 - elapsed);
        if (refreshCountdown !== remaining) setRefreshCountdown(remaining);
      }
    } else {
      delete window._fttx_timer_started;
      if (refreshCountdown !== 0) setRefreshCountdown(0);
    }

    if (isSgpLoadingPower) setIsSgpLoadingPower(false);

    if (isFullyAutomatic && activeScreen === "destino_onu_tl1") {
      console.log(`[useMigrationLoop] Monitor Terminal - COMPLD: ${bodyTextTerminal.includes("COMPLD")}, Signal: ${hasValidSignal}, Done: ${tl1Done}, Lock: ${isProcessing.current}`);
    }

    if (activeScreen === "destino_onu_tl1" && hasOpticsData && !tl1Done && !isProcessing.current) {
      console.log("[useMigrationLoop] Terminal TL1 concluído com sucesso. Marcando passo...");
      const newSteps = Array.from(new Set([...(data.completedSteps || []), "tl1"])) as StepId[];
      await updateData({ completedSteps: newSteps });

      if (isFullyAutomatic) {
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

    if (activeScreen === "destino_fttx" && !tl1Done && (data.completedSteps || []).includes("auth_onu")) {
      if (hasValidSignal) {
        if (vigiaTimer.current) {
          console.log("[useMigrationLoop] Sinal encontrado! Cancelando refresh agendado...");
          clearTimeout(vigiaTimer.current);
          vigiaTimer.current = null;
          isProcessing.current = false;
        }

        if (!(data.completedSteps || []).includes("check_signal")) {
          console.log("[useMigrationLoop] Potência detectada!");
          const newSteps = Array.from(new Set([...(data.completedSteps || []), "check_signal"])) as StepId[];
          await updateData({ completedSteps: newSteps });
          toast.success("Fibra detectada com sinal adequado!");
        }

        if (isFullyAutomatic) {
          const currentSerial = (data.serial || "").trim().toUpperCase();
          const isFHTT = currentSerial.startsWith("FHTT");
          const isNBEL = currentSerial.startsWith("NBEL");

          if (isFHTT) {
            if (skipResetOnu) {
              console.log("[useMigrationLoop] ONU FHTT detectada – Pula Reset ONU e segue fluxo (skipResetOnu ativo).");
              const newSteps = Array.from(new Set([...(data.completedSteps || []), "tl1"])) as StepId[];
              await updateData({ completedSteps: newSteps });
            } else {
              const resetBtn = document.querySelector(SELECTORS.resetOnu.btnReset) as HTMLElement;
              if (resetBtn && !isProcessing.current) {
                console.log("[useMigrationLoop] ONU FHTT detectada – Disparando Reset ONU...");
                isProcessing.current = true;
                resetBtn.setAttribute('target', '_self');
                resetBtn.click();
              } else if (!resetBtn) {
                console.log("[useMigrationLoop] ONU FHTT detectada – Reset não disponível, avançando...");
                const newSteps = Array.from(new Set([...(data.completedSteps || []), "tl1"])) as StepId[];
                await updateData({ completedSteps: newSteps });
              }
            }
          } else if (isNBEL) {
            console.log("[useMigrationLoop] ONU NBEL detectada – Pula TL1 e segue fluxo.");
            const newSteps = Array.from(new Set([...(data.completedSteps || []), "tl1"])) as StepId[];
            await updateData({ completedSteps: newSteps });
          } else if (!isProcessing.current) {
            const tl1Btn = document.querySelector('a[href*="/tl1/cmd/"]') as HTMLElement;
            if (tl1Btn) {
              console.log("[useMigrationLoop] Potência favorável encontrada! Disparando Comando TL1...");
              isProcessing.current = true;
              tl1Btn.setAttribute('target', '_self');
              tl1Btn.click();
            }
          }
        }
      } else if (isEnabled && isMasterEnabled && isFullyAutomatic && activeScreen === "destino_fttx" && !isProcessing.current) {
        const serial = (data.serial || "").trim().toUpperCase();
        const isAlcatel = serial.startsWith("ALCL");

        if (isAlcatel) {
          console.log(`[useMigrationLoop] Vigia: Aguardando sinal na tela ${activeScreen}... Atualizando em 15s.`);
          isProcessing.current = true;
          vigiaTimer.current = setTimeout(async () => {
            if (window.location.href.includes("53")) {
              const newRetry = (data.retryCount || 0) + 1;
              console.log(`[useMigrationLoop] Trava de segurança: incrementando retry para ${newRetry}/10`);
              await updateData({ retryCount: newRetry });
              window.location.reload();
            } else {
              isProcessing.current = false;
              vigiaTimer.current = null;
            }
          }, 15000);
        } else if (serial.startsWith("FHTT")) {
          if (skipResetOnu) {
            console.log("[useMigrationLoop] ONU FHTT (Vigia) – Pula Reset ONU e segue fluxo (skipResetOnu ativo).");
            const newSteps = Array.from(new Set([...(data.completedSteps || []), "tl1"])) as StepId[];
            await updateData({ completedSteps: newSteps });
          } else {
            const resetBtn = document.querySelector(SELECTORS.resetOnu.btnReset) as HTMLElement;
            if (resetBtn && !isProcessing.current) {
              console.log("[useMigrationLoop] ONU FHTT (Vigia) – Reset disponível. Disparando...");
              isProcessing.current = true;
              resetBtn.setAttribute('target', '_self');
              resetBtn.click();
            } else {
              console.log("[useMigrationLoop] ONU FHTT – Aguardando sinal ou Reset aparecer...");
            }
          }
        } else {
          console.log("[useMigrationLoop] ONU de outro modelo – Pula vigia de potência e segue fluxo.");
          const newSteps = Array.from(new Set([...(data.completedSteps || []), "tl1"])) as StepId[];
          await updateData({ completedSteps: newSteps });
        }
      }
    }

    if (isEnabled && isMasterEnabled && activeScreen === "destino_onu_tl1" && isFullyAutomatic && !isProcessing.current) {
      if (hasTerminalError) {
        const isNokiaAlto = data.oltNome === "OLT NOKIA ALTO - 192.168.140.10";
        const retryTime = isNokiaAlto ? 30000 : 10000;
        const retryLabel = isNokiaAlto ? "30s" : "10s";

        console.log(`[useMigrationLoop] Erro detectado no terminal (${lowText.includes("deny") ? "DENY" : "Erro"}). Reiniciando em ${retryLabel}...`);
        isProcessing.current = true;
        setTimeout(async () => {
          const newRetry = (data.retryCount || 0) + 1;
          console.log(`[useMigrationLoop] Trava de segurança: incrementando retry para ${newRetry}/10`);
          await updateData({ retryCount: newRetry });
          window.location.reload();
        }, retryTime);
      } else if (!hasOpticsData) {
        if (!window._tl1_wait_started) {
          window._tl1_wait_started = Date.now();
        } else if (Date.now() - (window._tl1_wait_started || 0) > 30000) {
          console.log(`[useMigrationLoop] Terminal travado/sem resposta em 30s. Recarregando...`);
          isProcessing.current = true;
          window.location.reload();
        }
      } else {
        delete window._tl1_wait_started;
      }
    }
  }, [
    data,
    updateData,
    isProcessing,
    hasSignal,
    hasTerminalError,
    hasOpticsData,
    refreshCountdown,
    isSgpLoadingPower,
    isFullyAutomatic,
    vigiaTimer,
    skipResetOnu,
    isEnabled,
    isMasterEnabled
  ]);

  // Helper 3: Lógica principal de automação na tela de serviço na origem (.35)
  const runOrigemServicoAutomation = useCallback(async () => {
    // 1. Iniciar migração automaticamente na tela de serviço com timer
    if (isFullyAutomatic && data.status === "idle" && !isProcessing.current && lastFinishedUrl.current !== window.location.href) {
      const currentLogin = (document.querySelector(SELECTORS.origem.login) as HTMLElement)?.innerText.trim() || "";

      if (currentLogin.endsWith("1")) {
        if (!window._login_warned_1) {
          console.log("[useMigrationLoop] Login já termina com '1'. Ignorando automação total para segurança.");
          window._login_warned_1 = true;
          toast.warning("Automação pausada: Login já termina com '1'.", 5000);
        }
        return;
      }

      const checkResult = await storage.isAlreadyMigratedOrActive(currentLogin);
      if (checkResult.migrated) {
        if (!window._duplicate_migrated_warned) {
          window._duplicate_migrated_warned = true;
          toast.warning(`Cliente "${currentLogin}" já consta como MIGRADO no histórico.`, 8000);

          const searchId = await getMyQueueId();
          if (queue && queue.length > 0 && queueIndex < queue.length - 1 && autoSkipOfflineAndMigrated) {
            if (searchId) updateQueueStatus(searchId, "já migrado (pulo auto)");
            toast.info("Pulando para o próximo da fila...");
            setTimeout(() => handleNextInQueue(), 2000);
          } else if (searchId) {
            updateQueueStatus(searchId, "já migrado");
          }
        }
        return;
      }
      if (checkResult.active) {
        if (!window._duplicate_active_warned) {
          window._duplicate_active_warned = true;
          toast.warning(`Cliente "${currentLogin}" já está sendo migrado em OUTRA ABA (Tab: ${checkResult.otherTabId}).`, 8000);
        }
        return;
      }

      const serviceIssue = getServiceIssue(document);
      const stepsCount = (data.completedSteps || []).length;

      if (serviceIssue && stepsCount === 0) {
        const isMigrated = serviceIssue === 'migrated';
        if (!window._service_issue_warned) {
          console.log(`[useMigrationLoop] Problema detectado: ${serviceIssue}. Cancelando automação automática.`);
          window._service_issue_warned = true;

          const errorMsg = isMigrated ? "Cliente JÁ MIGRADO!" : "Cliente OFFLINE!";
          const statusStr = isMigrated ? "já migrado (skipado)" : "offline (skipado)";

          toast.error(errorMsg, 10000);

          const searchId = await getMyQueueId();
          if (queue && queue.length > 0 && queueIndex < queue.length - 1 && autoSkipOfflineAndMigrated) {
            if (searchId) updateQueueStatus(searchId, statusStr);
            toast.info(isMigrated ? "Pulando cliente já migrado..." : "Pulando cliente offline na fila...", 3000);
            setTimeout(() => handleNextInQueue(), 2500);
          } else if (searchId) {
            await updateQueueStatus(searchId, statusStr);
          }
        }
        return;
      }

      if (disableAutoStartTimer) {
        console.log("[useMigrationLoop] Automação TOTAL: Timer desativado. Iniciando migração imediatamente...");
        handleStartMigration(false);
        return;
      }

      if (!window._start_migration_timer_started) {
        window._start_migration_timer_started = Date.now();
        setStartMigrationCountdown(2);
      } else {
        const now = Date.now();
        const started = window._start_migration_timer_started || 0;
        const elapsed = Math.floor((now - started) / 1000);
        const remaining = Math.max(0, 2 - elapsed);

        if (remaining !== startMigrationCountdown) {
          setStartMigrationCountdown(remaining);
        }

        if (remaining === 0 && !isProcessing.current) {
          delete window._start_migration_timer_started;
          console.log("[useMigrationLoop] Automação TOTAL: Temporizador esgotado. Iniciando migração...");
          handleStartMigration(false);
        }
      }
    } else {
      if (window._start_migration_timer_started) {
        delete window._start_migration_timer_started;
      }
      if (startMigrationCountdown !== 0) {
        setStartMigrationCountdown(0);
      }
    }

    // 2. Auto-deteção de Login Alterado na volta para a tela de serviço (.35)
    if (!(data.completedSteps || []).includes("change_login") && (data.completedSteps || []).includes("cancel_contract")) {
      const currentLoginOnPage = (document.querySelector(SELECTORS.origem.login) as HTMLElement)?.innerText.trim() || "";
      const expectedAlteredLogin = (data.loginOriginal || "") + "1";

      if (currentLoginOnPage === expectedAlteredLogin && expectedAlteredLogin.length > 3) {
        console.log("[useMigrationLoop] Detectado que o login já foi alterado. Sincronizando passo...");
        const updatedStepsArr = Array.from(new Set([...(data.completedSteps || []), "change_login"])) as StepId[];
        await updateData({ completedSteps: updatedStepsArr, loginAlterado: currentLoginOnPage });
      }
    }

    // 3. Auto-deteção de Edição de ONU na volta para a tela de serviço (.35)
    if (!(data.completedSteps || []).includes("edit_onu") && (data.completedSteps || []).includes("change_login")) {
      if (data.onuLogin || data.wifiPassword || data.onuPassword) {
        console.log("[useMigrationLoop] Detectado que a ONU já foi editada/coletada. Sincronizando passo...");
        const updatedStepsArr = Array.from(new Set([...(data.completedSteps || []), "edit_onu"])) as StepId[];
        await updateData({ completedSteps: updatedStepsArr });
      }
    }

    // 4. Auto-abrir aba FTTx Detalhes e prosseguir com as ações da ONU (Editar / Descadastrar)
    if ((data.completedSteps || []).includes("change_login") && !(data.completedSteps || []).includes("deauth_onu")) {
      if (!data.session_disconnected) {
        await updateData({ session_disconnected: true });
        return;
      }

      const fttxTab = Array.from(document.querySelectorAll("a.ui-tabs-anchor")).find((el) => el.textContent?.includes("FTTx Detalhes")) as HTMLElement;
      if (fttxTab) {
        const li = fttxTab.closest("li");
        const isInactive = li && !li.classList.contains("ui-tabs-active") && li.getAttribute("aria-selected") !== "true";
        if (isInactive) {
          console.log("[useMigrationLoop] Abrindo aba FTTx Detalhes automaticamente...");
          fttxTab.click();
        } else {
          const isFttxLoaded = document.querySelector(SELECTORS.origem.btnEditOnu) || document.querySelector(SELECTORS.origemOnu.btnDeauth);

          if (isFttxLoaded && !isProcessing.current) {
            const needsEditOnu = !(data.serial && ((data.serial || "").trim().toUpperCase().startsWith("FHTT") || (data.serial || "").trim().toUpperCase().startsWith("NBEL")));

            if (!(data.completedSteps || []).includes("edit_onu") && needsEditOnu) {
              if (data.status !== "origem_editando_onu" && isFullyAutomatic) {
                console.log("[useMigrationLoop] Automação (Full): Iniciando coleta (Editar ONU)...");
                isProcessing.current = true;
                await updateData({ status: "origem_editando_onu" });
                sgp.goToEditOnu();
              }
            } else if (!(data.completedSteps || []).includes("deauth_onu")) {
              if (data.status !== "origem_descadastrando" && isFullyAutomatic) {
                console.log("[useMigrationLoop] Automação (Full): Iniciando descadastro (Deauth ONU)...");
                handleDeauth();
              }
            }
          }
        }
      }
    }

    // 5. Detectar status "Pendente" na origem e dar um "empurrão" (refresh)
    if ((data.completedSteps || []).includes("change_login") && !(data.completedSteps || []).includes("deauth_onu")) {
      const statusEl = document.querySelector(SELECTORS.origem.serviceStatus);
      const statusTextLocal = statusEl?.textContent?.trim().toLowerCase();

      if (statusTextLocal === "pendente") {
        console.log("[useMigrationLoop] Status detectado como PENDENTE. Aguardando atualização do SGP...");
        if (!window._pending_refresh_set) {
          window._pending_refresh_set = true;
          toast.info("Serviço está PENDENTE. Atualizando página em 4s para sincronizar...", 4000);
          setTimeout(() => {
            window.location.reload();
          }, 4000);
        }
      }
    }

    // 6. Alerta sonoro de cliente offline
    if (data.status === "collecting") {
      const isOffline = isOfflineElement(document);
      if (isOffline && !window._offline_alert_played) {
        window._offline_alert_played = true;
        console.log("[useMigrationLoop] Alerta sonoro: Cliente Offline detectado na origem.");
        playNotificationSound('alert');
      }
    }

    // 7. Navegação para cancelamento
    if ((data.status === "confirming" || data.status === "origem_cancelando") && !(data.completedSteps || []).includes("cancel_contract")) {
      if (!isProcessing.current) {
        console.log("[useMigrationLoop] Automação: Indo para a tela de cancelamento...");
        isProcessing.current = true;
        handleGoToCancel();
        setTimeout(() => { isProcessing.current = false; }, 3000);
      }
    }

    // 8. Auto confirmação na origem para coleta
    if (autoConfirm && !isProcessing.current && data.status === "collecting") {
      if (!window._auto_confirm_timer) {
        window._auto_confirm_timer = true;
        toast.info("Auto-Confirmando dados em 3s...", 3000);
        setTimeout(() => {
          delete window._auto_confirm_timer;
          handleConfirmGathered();
        }, 3000);
      }
    }
  }, [
    data,
    isFullyAutomatic,
    lastFinishedUrl,
    startMigrationCountdown,
    isProcessing,
    disableAutoStartTimer,
    handleStartMigration,
    updateData,
    queue,
    queueIndex,
    autoSkipOfflineAndMigrated,
    getMyQueueId,
    updateQueueStatus,
    handleNextInQueue,
    handleDeauth,
    handleGoToCancel,
    autoConfirm,
    handleConfirmGathered
  ]);

  // Helper 4: Auto-entrar no contrato após busca por ID/Contrato (.35)
  const runOrigemServicoListAutomation = useCallback(async (searchId: string | null) => {
    if (workMode !== "migration" && workMode !== "migration_auto") return;
    const links = Array.from(document.querySelectorAll('a[href*="/admin/servicos/internet/"]')) as HTMLElement[];
    const detailLinks = links.filter(l => l.getAttribute("href")?.match(/\/internet\/\d+\//));

    if (detailLinks.length === 1) {
      const targetLink = detailLinks[0];
      const row = targetLink.closest('tr');
      const serviceIssue = getServiceIssue(row);
      const stepsCount = (data.completedSteps || []).length;

      if (serviceIssue && stepsCount === 0) {
        if (!window._offline_warned_list) {
          const isMigrated = serviceIssue === 'migrated';
          console.log(`[useMigrationLoop] Cliente único encontrado na lista, mas está ${serviceIssue.toUpperCase()}. Ignorando auto-enter.`);
          window._offline_warned_list = true;
          const statusStr = isMigrated ? "já migrado (skipado)" : "offline (skipado)";
          if (searchId) await updateQueueStatus(searchId, statusStr);

          if (autoSkipOfflineAndMigrated && isFullyAutomatic && queue && queueIndex < queue.length - 1) {
            toast.info(isMigrated ? "Pulando cliente já migrado..." : "Pulando cliente offline na fila...", 2000);
            setTimeout(handleNextInQueue, 1500);
          } else {
            toast.warning(isMigrated ? "Cliente único encontrado, mas já está MIGRADO." : "Cliente único encontrado, mas está OFFLINE.");
          }
        }
      } else {
        console.log("[useMigrationLoop] Resultado único encontrado após busca. Entrando automaticamente...");
        isProcessing.current = true;
        targetLink.click();
      }
    } else if (detailLinks.length > 1 && searchId) {
      const exactMatch = detailLinks.find(l => l.getAttribute("href")?.includes(`/${searchId}/`));
      if (exactMatch) {
        const row = exactMatch.closest('tr');
        const serviceIssue = getServiceIssue(row);
        const stepsCount = (data.completedSteps || []).length;

        if (serviceIssue && stepsCount === 0) {
          if (!window._offline_warned_list) {
            const isMigrated = serviceIssue === 'migrated';
            window._offline_warned_list = true;
            const statusStr = isMigrated ? "já migrado (skipado)" : "offline (skipado)";
            if (searchId) await updateQueueStatus(searchId, statusStr);

            if (autoSkipOfflineAndMigrated && isFullyAutomatic && queue && queueIndex < queue.length - 1) {
              toast.info(isMigrated ? "Pulando cliente já migrado..." : "Pulando cliente offline na fila...", 2000);
              setTimeout(handleNextInQueue, 1500);
            } else {
              toast.warning(isMigrated ? "Contrato encontrado, mas já está MIGRADO." : "Contrato encontrado, mas está OFFLINE.");
            }
          }
        } else {
          console.log("[useMigrationLoop] Resultado exato encontrado. Entrando...");
          isProcessing.current = true;
          exactMatch.click();
        }
      }
    }
  }, [data.completedSteps, autoSkipOfflineAndMigrated, isFullyAutomatic, queue, queueIndex, updateQueueStatus, handleNextInQueue, isProcessing, workMode]);

  // Helper 5: Auto-clicar na aba Contratos e entrar no contrato correto (.35)
  const runOrigemClienteAutomation = useCallback(async (searchId: string | null) => {
    if (workMode !== "migration" && workMode !== "migration_auto") return;
    const tabContratos = document.querySelector('a#contratosdo, a[href="#contratos"]') as HTMLElement;
    if (!tabContratos) return;

    const li = tabContratos.closest("li");
    const isTabActive = li?.classList.contains("ui-tabs-active") || li?.classList.contains("ui-state-active");

    if (!isTabActive) {
      console.log("[useMigrationLoop] Clicando na aba Contratos...");
      tabContratos.click();
      return;
    }

    const rows = Array.from(document.querySelectorAll("#contratos table tbody tr, #contratos tbody tr")) as HTMLElement[];
    const targetRow = rows.find(row => {
      const cells = Array.from(row.querySelectorAll("td"));
      return cells.some(cell => cell.textContent?.trim() === String(searchId));
    });

    if (!targetRow) return;

    // Verifica se há contrato vinculado
    const hasLinkedContract = targetRow.textContent?.includes("Contrato:");
    if (hasLinkedContract) {
      if (!isLinkedContractDetected) setIsLinkedContractDetected(true);
      if (!window._linked_warned) {
        window._linked_warned = true;
        toast.error("⚠️ ALERTA: Contrato VINCULADO detectado! Verifique antes de prosseguir.", 10000);
      }
      return; // BLOQUEIA AUTOMAÇÃO
    } else if (isLinkedContractDetected) {
      setIsLinkedContractDetected(false);
    }

    // Verifica se este contrato específico na tabela está offline ou migrado
    const serviceIssue = getServiceIssue(targetRow);
    const stepsCount = (data.completedSteps || []).length;

    if (serviceIssue && stepsCount === 0) {
      if (!window._offline_warned_list) {
        const isMigrated = serviceIssue === 'migrated';
        console.log(`[useMigrationLoop] Contrato encontrado na tabela, mas está ${serviceIssue.toUpperCase()}. Ignorando auto-enter.`);
        window._offline_warned_list = true;
        const statusStr = isMigrated ? "já migrado (skipado)" : "offline (skipado)";
        if (searchId) await updateQueueStatus(searchId, statusStr);

        if (autoSkipOfflineAndMigrated && isFullyAutomatic && queue && queueIndex < queue.length - 1) {
          toast.info(isMigrated ? "Pulando cliente já migrado..." : "Pulando cliente offline na fila...", 2000);
          setTimeout(handleNextInQueue, 1500);
        } else {
          toast.warning(isMigrated ? "Contrato encontrado, mas já está MIGRADO no servidor .35." : "Contrato encontrado, mas está OFFLINE no servidor .35.");
        }
      }
    } else {
      const link = targetRow.querySelector('a[href*="/admin/servicos/internet/"]') as HTMLElement;
      if (link) {
        console.log("[useMigrationLoop] Contrato encontrado na tabela. Acessando serviço...");
        isProcessing.current = true;
        link.click();
      }
    }
  }, [
    isLinkedContractDetected,
    data.completedSteps,
    autoSkipOfflineAndMigrated,
    isFullyAutomatic,
    queue,
    queueIndex,
    updateQueueStatus,
    handleNextInQueue,
    isProcessing,
    workMode
  ]);

  // Helper 6: Lógica principal de automação no servidor de Destino (.53)
  const runDestinoAutomation = useCallback(async (activeScreen: string | null, idInUrl: string | null) => {
    // 1. Auto-deteção de "Encontrar Cliente" no destino
    if (!(data.completedSteps || []).includes("find_client_destino") &&
        (activeScreen === "destino_servico" || activeScreen === "destino_cliente" || activeScreen === "destino_cliente_list")) {
      console.log(formatLog("[useMigrationLoop] Cliente encontrado no destino. Marcando etapa como concluída."));
      await updateData({ completedSteps: Array.from(new Set([...(data.completedSteps || []), "find_client_destino"])) as StepId[] });
    }

    // 2. Navegação e Ativação do Cliente
    if ((data.completedSteps || []).includes("find_client_destino") && !data.completedSteps.includes("activate_client")) {
      if ((activeScreen === "destino_cliente" || activeScreen === "destino_cliente_list") && !isProcessing.current) {
        const links = Array.from(document.querySelectorAll('a[href*="/admin/servicos/internet/"], a[href*="/admin/servicos/internet/detail/"], a[href*="/admin/contrato/"]')) as HTMLElement[];
        const targetLink = findContractLink(links, data);
        if (targetLink) {
          console.log(formatLog("[useMigrationLoop] Automação: Entrando no contrato de internet encontrado..."));
          isProcessing.current = true;
          targetLink.click();
          return;
        }
      }

      if (activeScreen === "destino_servico" || activeScreen === "destino_servico_info") {
        const statusTextLocal = currentServiceStatus;

        if (statusTextLocal === 'inativo' || statusTextLocal === 'desativado') {
          if (!window._status_warned) {
            window._status_warned = true;
            toast.warning("⚠️ Atenção: Cliente INATIVO no destino. É necessário ativar antes de provisionar.");
          }
          if (isFullyAutomatic && !isProcessing.current) {
            const btn = document.querySelector('a[href*="/status/add/"]') as HTMLElement;
            if (btn) {
              console.log("[AutoConfirm] Navegando para Ativação...");
              const contractMatch = btn.getAttribute("href")?.match(/\/contrato\/(\d+)\//);
              const contratoId = contractMatch ? contractMatch[1] : "";
              if (contratoId) {
                await updateData({ contratoIdDestino: contratoId });
              }
              btn.click();
            }
          }
          return;
        }

        const btn = document.querySelector('a[href*="/status/add/"]') ||
          Array.from(document.querySelectorAll('a.button.green, a.button')).find(el => el.textContent?.includes("Status"));

        if (btn && !isProcessing.current && isFullyAutomatic) {
          console.log(formatLog("[useMigrationLoop] Automação (Full): Tela de serviço detectada. Iniciando ativação..."));
          isProcessing.current = true;
          const contractMatch = btn.getAttribute("href")?.match(/\/contrato\/(\d+)\//);
          const contratoId = contractMatch ? contractMatch[1] : "";
          await updateData({ status: "destino_ativando", ...(contratoId ? { contratoIdDestino: contratoId } : {}) });
          await clickOrSimulate(btn as HTMLElement, "Iniciar Ativação", "a[href*='/status/add/']", isMasterEnabled);
        }
      }
    }

    // 3. Auto-ativação ao detectar a tela de Status ADD
    if (activeScreen === "destino_status_add" && !(data.completedSteps || []).includes("activate_client")) {
      if (!isProcessing.current) {
        console.log(formatLog("[useMigrationLoop] Automação: Tela de ativação detectada. Chamando handleActivate..."));
        handleActivate();
      }
    }

    // 4. Preenchimento de ONU Cadastro (auth_onu)
    if (activeScreen === "destino_auth_onu") {
      if (!window._provision_timer_started) {
        window._provision_timer_started = Date.now();
        setProvisionCountdown(5);
      } else {
        const now = Date.now();
        const started = window._provision_timer_started;
        const elapsed = Math.floor((now - started) / 1000);
        const remaining = Math.max(0, 5 - elapsed);
        if (remaining !== provisionCountdown) setProvisionCountdown(remaining);
      }

      if (!isProcessing.current && !(data.completedSteps || []).includes("auth_onu") && !window._auth_fill_triggered) {
        window._auth_fill_triggered = true;
        if (isFullyAutomatic) {
          console.log("[useMigrationLoop] Automação (Full): Iniciando provisionamento completo...");
          handleProvision();
        } else {
          console.log("[useMigrationLoop] Automação (Manual): Preenchendo formulário (sem clicar Salvar)...");
          isProcessing.current = true;
          sgp.fillAuthOnu(data, false).finally(() => { isProcessing.current = false; });
        }
      }
    } else {
      delete window._provision_timer_started;
      delete window._auth_fill_triggered;
      if (provisionCountdown !== 0) setProvisionCountdown(0);
    }

    // 5. Monitoramento de Potência, TL1 e FTTx
    if (activeScreen === "destino_onu_tl1" || activeScreen === "destino_fttx") {
      await handleDestinoOpticsMonitoring(activeScreen);
    }

    // 6. Monitoramento de Conexão PPPoE Online
    const isOnuAuthDone = (data.completedSteps || []).includes("auth_onu");
    const serialNorm = (data.serial || "").trim().toUpperCase();
    const isAlcatel = serialNorm.startsWith("ALCL");
    const isFHTT = serialNorm.startsWith("FHTT");
    const isTl1Concluded = (data.completedSteps || []).includes("tl1") || (!isAlcatel && (!isFHTT || skipResetOnu));

    if (isOnuAuthDone && !(data.completedSteps || []).includes("tl1") && (!isAlcatel && (!isFHTT || skipResetOnu))) {
      console.log("[useMigrationLoop] Automação: Reset/TL1 pulado por configuração/modelo. Marcando 'tl1' como concluído.");
      const newSteps = Array.from(new Set([...(data.completedSteps || []), "tl1"])) as StepId[];
      await updateData({ completedSteps: newSteps });
    }

    if ((activeScreen === "destino_servico" || activeScreen === "destino_servico_info" || activeScreen === "destino_fttx") &&
      isOnuAuthDone && isTl1Concluded &&
      !(data.completedSteps || []).includes("check_online")) {

      const statusConn = document.getElementById('statusconn');
      const onlineH1 = statusConn?.querySelector('h1');

      if (onlineH1 && onlineH1.innerText.toLowerCase().includes("online")) {
        console.log("[useMigrationLoop] Checkmate! Cliente ONLINE. Finalizando parte do .53.");
        const newSteps = Array.from(new Set([...(data.completedSteps || []), "check_online"])) as StepId[];

        await updateData({
          completedSteps: newSteps,
          status: "done"
        });

        toast.success("✨ CLIENTE ONLINE! Parte do destino concluída.", 10000);

        if (vigiaTimer.current) {
          clearTimeout(vigiaTimer.current);
          vigiaTimer.current = null;
        }
      } else if (activeScreen === "destino_servico_info") {
        if (!data.checkOnlineStartTime) {
          await updateData({ checkOnlineStartTime: Date.now() });
        }
        if (!isProcessing.current && !vigiaTimer.current) {
          console.log("[useMigrationLoop] Aguardando conexão PPPoE subir... Refresh em 15s.");
          isProcessing.current = true;
          vigiaTimer.current = setTimeout(async () => {
            const newSteps = (await storage.getMigrationData())?.completedSteps || [];
            if (newSteps.includes("check_online")) {
              console.log("[useMigrationLoop] Refresh cancelado: Cliente já está online.");
              vigiaTimer.current = null;
              isProcessing.current = false;
              return;
            }
            const newRetry = (data.retryCount || 0) + 1;
            console.log(`[useMigrationLoop] Trava de segurança: incrementando retry para ${newRetry}/10`);
            await updateData({ retryCount: newRetry });
            window.location.reload();
          }, 15000);
        }
      } else if (!isProcessing.current && (activeScreen === "destino_servico" || activeScreen === "destino_fttx") && !(data.completedSteps || []).includes("check_online")) {
        let targetUrl = "";
        if (data.servicoIdDestino) {
          targetUrl = `http://201.158.20.53:8000/admin/servicos/internet/${data.servicoIdDestino}/?tab=1`;
        } else {
          const currentUrl = window.location.href;
          const baseUrl = currentUrl.split('?')[0];
          targetUrl = baseUrl + (baseUrl.endsWith('/') ? '?tab=1' : '/?tab=1');
        }

        if (targetUrl && (lastRedirect.current.url !== targetUrl || Date.now() - lastRedirect.current.time > 5000)) {
          console.log("[useMigrationLoop] TL1 Concluído/Desnecessário. Indo para aba 1 verificar conexao...");
          isProcessing.current = true;
          lastRedirect.current = { url: targetUrl, time: Date.now() };
          await updateData({ checkOnlineStartTime: Date.now() });
          window.location.href = targetUrl;
        }
      }
    }

    // 7. Identificação de identidade na tela de serviço
    const isDentroDoServico = activeScreen === "destino_servico" ||
      activeScreen === "destino_servico_info" ||
      activeScreen === "destino_fttx";

    if (isDentroDoServico) {
      const pathSegments = window.location.pathname.split("/");
      const internetIdx = pathSegments.indexOf("internet");
      const serviceIdDestino = internetIdx !== -1 ? pathSegments[internetIdx + 1] : "";

      const pageText = document.body.innerText.toLowerCase();
      const searchOrig = (data.loginOriginal || "").toLowerCase();
      const searchName = (data.nomeCliente || "").toLowerCase();

      const isCorrectClient = (searchOrig && pageText.includes(searchOrig)) ||
        (searchName && searchName.length > 5 && pageText.includes(searchName));

      if (isCorrectClient) {
        if (serviceIdDestino && data.servicoIdDestino !== serviceIdDestino) {
          console.log(`[useMigrationLoop] ID de destino atualizado para o cliente atual: ${serviceIdDestino}`);
          await updateData({ servicoIdDestino: serviceIdDestino });
        }

        if (!(data.completedSteps || []).includes("find_client_destino")) {
          console.log(formatLog("[useMigrationLoop] Cliente identificado com sucesso no destino. Marcando passo..."));
          const newSteps = Array.from(new Set([...(data.completedSteps || []), "find_client_destino"])) as StepId[];
          await updateData({ completedSteps: newSteps, servicoIdDestino: serviceIdDestino });
        }

        if (activeScreen === "destino_servico" && !(data.completedSteps || []).includes("activate_client")) {
          const statusEl = document.querySelector(SELECTORS.origem.serviceStatus);
          const statusTextLocal = statusEl?.textContent?.trim().toLowerCase() || "";

          if (statusTextLocal.includes("ativo") || statusTextLocal.includes("uso")) {
            console.log(formatLog("[SGP] Serviço detectado como ATIVO/EM USO no destino (Identidade OK)."));
            const newSteps = Array.from(new Set([...data.completedSteps, "activate_client"])) as StepId[];
            await updateData({
              status: "destino_ready",
              completedSteps: newSteps,
            });
            if (isFullyAutomatic) {
              toast.success("Cliente ONLINE no destino!");
            }
          }
        }

        if (isFullyAutomatic && data.status === "destino_ready" && activeScreen === "destino_servico" && !(data.completedSteps || []).includes("activate_client")) {
          console.log(formatLog("[useMigrationLoop] Fallback: status=destino_ready detectado. Tentando iniciar ativação..."));
          if (!isProcessing.current) {
            const btn = document.querySelector('a[href*="/status/add/"]') ||
              Array.from(document.querySelectorAll('a.button.green, a.button')).find(el => el.textContent?.includes("Status"));
            if (btn) {
              try {
                isProcessing.current = true;
                const contractMatch = btn.getAttribute("href")?.match(/\/contrato\/(\d+)\//);
                const contratoId = contractMatch ? contractMatch[1] : "";
                await updateData({ status: "destino_ativando", ...(contratoId ? { contratoIdDestino: contratoId } : {}) });
                await clickOrSimulate(btn as HTMLElement, "Iniciar Ativação (fallback)", "a[href*='/status/add/']", isMasterEnabled);
              } catch (e) {
                console.error(new Date().toISOString(), '[useMigrationLoop] Fallback: erro ao tentar iniciar ativação', e);
                isProcessing.current = false;
              }
            }
          }
        }
      }
    }

    // 8. Auto preenchimento de IP Fixo
    if (isFullyAutomatic &&
        (data.completedSteps || []).includes("activate_client") &&
        data.ip &&
        !(data.completedSteps || []).includes("set_fixed_ip") &&
        !isProcessing.current) {
      const hasField = document.querySelector(SELECTORS.destinoIp.ip);
      if (!hasField) {
        const targetUrl = `http://201.158.20.53:8000/admin/servicos/internet/${data.servicoIdDestino || idInUrl}/?tab=0`;
        if (window.location.href !== targetUrl) {
          console.log("[useMigrationLoop] Redirecionando automaticamente para configurar o IP Fixo...");
          isProcessing.current = true;
          window.location.href = targetUrl;
          return;
        }
      }
    }

    if ((activeScreen === "destino_servico" || activeScreen === "destino_ip_add") &&
        data.ip &&
        !(data.completedSteps || []).includes("set_fixed_ip") &&
        !isProcessing.current) {
      const hasField = document.querySelector(SELECTORS.destinoIp.ip);
      if (hasField) {
        console.log("[useMigrationLoop] Campo de IP detectado. Preenchendo IP Fixo...");
        handleSetFixedIp();
      }
    }

    // 9. Auto-confirmação no destino
    if (autoConfirm && !isProcessing.current && data.status !== 'idle') {
      if (activeScreen === "destino_auth_onu" && provisionCountdown === 0 && !(data.completedSteps || []).includes("auth_onu")) {
        const btn = document.querySelector(SELECTORS.destinoAuth.btnCadastrar) as HTMLElement;
        if (btn) {
          console.log("[AutoConfirm] Clicando em Confirmar Cadastro...");
          const completed = Array.from(new Set([...(data.completedSteps || []), "auth_onu"])) as StepId[];
          await updateData({ completedSteps: completed, status: "destino_provisionando" });
          await clickOrSimulate(btn, "Confirmar Cadastro", SELECTORS.destinoAuth.btnCadastrar);
        }
      } else if (activeScreen === "destino_ip_add" && data.ip && (data.completedSteps || []).includes("activate_client") && !(data.completedSteps || []).includes("set_fixed_ip")) {
        handleSetFixedIp();
      } else if ((activeScreen === "destino_servico" || activeScreen === "destino_ip_add" || activeScreen === "destino_servico_info") && (data.completedSteps || []).includes("activate_client") && (!data.ip || (data.completedSteps || []).includes("set_fixed_ip")) && !(data.completedSteps || []).includes("auth_onu")) {
        handleSearchOnu();
      } else if ((activeScreen === "destino_servico" || activeScreen === "destino_ip_add" || activeScreen === "destino_servico_info") && !(data.completedSteps || []).includes("activate_client")) {
        const btn = document.querySelector('a[href*="/status/add/"]') as HTMLElement;
        if (btn) {
          await clickOrSimulate(btn, "Navegar para Ativação", 'a[href*="/status/add/"]');
        }
      } else if (activeScreen === "destino_status_add" && !(data.completedSteps || []).includes("activate_client")) {
        handleActivate();
      }
    }
  }, [
    data,
    updateData,
    isProcessing,
    currentServiceStatus,
    isFullyAutomatic,
    isMasterEnabled,
    handleActivate,
    provisionCountdown,
    handleProvision,
    skipResetOnu,
    vigiaTimer,
    lastRedirect,
    handleSetFixedIp,
    autoConfirm,
    handleSearchOnu,
    handleDestinoOpticsMonitoring
  ]);

  useEffect(() => {
    const interval = setInterval(async () => {
      // Detecta se a extensão foi atualizada/recarregada
      let contextValid = true;
      try {
        contextValid = !!(chrome && chrome.runtime && chrome.runtime.id);
      } catch {
        contextValid = false;
      }

      if (!contextValid) {
        console.warn("[useMigrationLoop] Contexto da extensão invalidado (atualizada/recarregada). Parando automação.");
        clearInterval(interval);
        return;
      }

      // 1. Lógica Global: Rodar apenas se habilitado
      if (!isMasterEnabled || !isEnabled || !isReady) return;

      const activeScreen = detectScreen();

      // Bloqueio Global p/ Idle - Se não houver migração ativa, ignora toda a lógica de automação de passos
      if (data.status === 'idle' &&
        activeScreen !== "origem_servico" &&
        activeScreen !== "origem_servico_list" &&
        activeScreen !== "origem_cliente") {
        return;
      }
      const path = window.location.pathname;
      const idInUrl = path.match(/\/(?:internet|contrato|servicos|onu|cliente)\/(\d+)\//)?.[1] ||
        path.match(/\/cliente\/(\d+)/)?.[1] ||
        path.match(/\/contrato\/(\d+)/)?.[1];

      // Resetar trava se a URL mudou (navegação concluída)
      if (lastHref.current !== window.location.href) {
        lastHref.current = window.location.href;
        console.log("[useMigrationLoop] URL mudou. Resetando trava de processamento.");
        isProcessing.current = false;
        delete window._login_warned_1;
        delete window._service_issue_warned;
        delete window._status_warned;
        delete window._duplicate_migrated_warned;
        delete window._duplicate_active_warned;
      }

      // Detecção de Status do Serviço (Real-time)
      const statusEl = document.querySelector(SELECTORS.origem.serviceStatus);
      const statusText = statusEl?.textContent?.trim().toLowerCase() || "";
      if (statusText !== currentServiceStatus) {
        setCurrentServiceStatus(statusText);
      }

      // TRAVA DE SEGURANÇA: Para se exceder 10 tentativas na mesma etapa
      if ((data.retryCount || 0) >= 10) {
        const blockedTitle = `❌ BLOQUEADO (Loop): ${data.loginOriginal || data.nomeCliente}`;
        if (document.title !== blockedTitle) document.title = blockedTitle;
        return;
      }

      const isOrigem = !window.location.host.includes("53");

      // Avançar fila na origem se concluído
      const isOriginDone = data.status.startsWith("destino_") || (data.completedSteps || []).includes("deauth_onu" as StepId);
      if (isOrigem && isOriginDone && autoNextInQueue && queue && queue.length > 0) {
        await processOrigemDoneQueueAdvance();
        return;
      }

      // Bloqueio de Segurança: Não rodar se for a aba errada
      if (data.status !== "idle" && data.status !== "collecting" && !isCorrectTab(data)) {
        return;
      }

      // Direcionamento do monitor de automação com base na aba e no servidor (Origem / Destino)
      if (isOrigem) {
        if (activeScreen === "origem_servico") {
          await runOrigemServicoAutomation();
        } else if (activeScreen === "origem_servico_list") {
          await runOrigemServicoListAutomation(idInUrl || data.searchContractId || null);
        } else if (activeScreen === "origem_cliente") {
          await runOrigemClienteAutomation(idInUrl || data.searchContractId || null);
        } else if (activeScreen === "origem_onu_edit" && !(data.completedSteps || []).includes("edit_onu")) {
          console.log("[useMigrationLoop] Tela de Edição detectada. Iniciando coleta...");
          await handleCollectOnu();
        } else if (activeScreen === "origem_contrato_cancel" && (data.status === "confirming" || data.status === "origem_cancelando")) {
          const isAlreadyCancelled = (data.completedSteps || []).includes("cancel_contract");
          const bodyTextLow = document.body.innerText.toLowerCase();
          const hasFidelidadeWarning = bodyTextLow.includes("fidelidade") || bodyTextLow.includes("plano de conta") || bodyTextLow.includes("multa");

          if (!isAlreadyCancelled || hasFidelidadeWarning) {
            console.log("[useMigrationLoop] Tela de cancelamento detectada. Disparando handleCancel...");
            await handleCancel();
          }
        } else if (activeScreen === "origem_login_change" && (data.status === "confirming" || data.status === "origem_login" || data.status === "origem_cancelando") && !(data.completedSteps || []).includes("change_login")) {
          console.log("[useMigrationLoop] Tela de alteração de login detectada. Disparando handleChangeLogin...");
          await handleChangeLogin();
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

        // Auto-retornar ao contrato se cairmos na página do cliente mas já alteramos login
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
      } else { // Servidor de Destino (.53)
        await runDestinoAutomation(activeScreen, idInUrl || null);
      }
    }, 500);

    return () => clearInterval(interval);
  }, [
    isMasterEnabled,
    isEnabled,
    isReady,
    data,
    autoNextInQueue,
    queue,
    processOrigemDoneQueueAdvance,
    runOrigemServicoAutomation,
    runOrigemServicoListAutomation,
    runOrigemClienteAutomation,
    handleCollectOnu,
    handleCancel,
    handleChangeLogin,
    runDestinoAutomation
  ]);

  return {
    startMigrationCountdown,
    provisionCountdown,
    refreshCountdown,
    hasSignal,
    hasTerminalError,
    hasOpticsData,
    currentServiceStatus,
    isLinkedContractDetected
  };
}
