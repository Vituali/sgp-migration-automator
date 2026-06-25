import React, { useState, useEffect, useCallback, useRef } from "react";
import { detectScreen } from "../../../lib/detect";
import { storage, type WorkMode } from "../../../lib/storage";
import { clickOrSimulate } from "../../../lib/sgp";
import { toast } from "../../../lib/toast";
import { SELECTORS } from "../../../lib/selectors";
import type { MigrationData, StepId } from "../../../types/migration";
import { useMigrationAutomation } from "../../../content/hooks/useMigrationAutomation";
import { isCorrectTab, $ } from "../../../lib/domHelpers";
import { setFlag, getFlag, getSessionToken } from "../../../lib/sessionFlags";
import { DESTINO } from "../../../lib/constants";
import { dispatchScreenHandlers } from "./screenHandlers";

interface UseMigrationProps {
  data: MigrationData;
  setData: React.Dispatch<React.SetStateAction<MigrationData>>;
  updateData: (newData: Partial<MigrationData>) => Promise<MigrationData>;
  isMasterEnabled: boolean;
  isEnabled: boolean;
  setIsEnabled: React.Dispatch<React.SetStateAction<boolean>>;
  isReady: boolean;
  isFullyAutomatic: boolean;
  autoSkipOfflineAndMigrated: boolean;
  autoNextInQueue: boolean;
  disableAutoStartTimer: boolean;
  disableOltAltoAlert: boolean;
  skipResetOnu: boolean;
  autoConfirm: boolean;
  isSimulationMode: boolean;
  queue: string[];
  queueIndex: number;
  updateQueueStatus: (id: string, status: string) => Promise<void>;
  getMyQueueId: () => Promise<string | null>;
  handleNextInQueue: () => Promise<void>;
  isProcessing: React.MutableRefObject<boolean>;
  workMode: WorkMode;
  initialData: MigrationData;
}

export const useMigration = ({
  data,
  setData,
  updateData,
  isMasterEnabled,
  isEnabled,
  setIsEnabled,
  isReady,
  isFullyAutomatic,
  autoSkipOfflineAndMigrated,
  autoNextInQueue,
  disableAutoStartTimer,
  disableOltAltoAlert,
  skipResetOnu,
  autoConfirm,
  isSimulationMode,
  queue,
  queueIndex,
  updateQueueStatus,
  getMyQueueId,
  handleNextInQueue,
  isProcessing,
  workMode,
  initialData,
}: UseMigrationProps) => {
  const [provisionCountdown, setProvisionCountdown] = useState(0);
  const [hasSignal] = useState(false);
  const [isSgpLoadingPower] = useState(false);
  const [refreshCountdown, setRefreshCountdown] = useState(0);
  const [startMigrationCountdown, setStartMigrationCountdown] = useState(0);
  const [isNavigatingToTl1, setIsNavigatingToTl1] = useState(false);
  const [hasTerminalError, setHasTerminalError] = useState(false);
  const [hasOpticsData, setHasOpticsData] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [isMigrated, setIsMigrated] = useState(false);
  const [isLinkedContractDetected, setIsLinkedContractDetected] =
    useState(false);
  const [currentServiceStatus, setCurrentServiceStatus] = useState("");

  const lastHref = useRef(window.location.href);
  const lastFinishedUrl = useRef<string | null>(null);
  const lastRedirect = useRef({ url: "", time: 0 });
  const vigiaTimer = useRef<number | null>(null);
  const autoConfirmRunningRef = useRef(false);

  const screen = detectScreen();

  const automation = useMigrationAutomation({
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
  });

  const handleConfirmGathered = useCallback(async () => {
    const missing: string[] = [];
    if (!data.loginOriginal) missing.push("Login");
    if (!data.serial) missing.push("Serial ONU");
    if (!data.oltNome) missing.push("OLT");
    if (!data.templateNome) missing.push("Template");

    if (missing.length > 0) {
      const msg = `Aviso: Os seguintes dados mínimos necessários não foram coletados:\n${missing.map((m) => `- ${m}`).join("\n")}\n\nDeseja confirmar e iniciar a migração mesmo assim?`;
      if (!window.confirm(msg)) {
        return;
      }
    }

    const newSteps = Array.from(
      new Set([...data.completedSteps, "collect"])
    ) as StepId[];

    await updateData({
      status: "confirming",
      completedSteps: Array.from(new Set(newSteps)) as StepId[],
      timestamp: Date.now(),
    });
  }, [data, updateData]);

  useEffect(() => {
    const handleSessionDisconnected = (e: Event) => {
      const token = (e as CustomEvent).detail?.sgpToken;
      if (token && token !== getSessionToken()) {
        console.warn(
          "[Sidebar] SGP_SESSION_DISCONNECTED_CONFIRMED rejeitado: token invalido"
        );
        return;
      }
      console.log("[Sidebar] SGP_SESSION_DISCONNECTED_CONFIRMED recebido!");
      toast.success("Sessão desconectada com sucesso no SGP!");
      updateData({ session_disconnected: true });
    };

    window.addEventListener(
      "SGP_SESSION_DISCONNECTED_CONFIRMED",
      handleSessionDisconnected
    );
    return () => {
      window.removeEventListener(
        "SGP_SESSION_DISCONNECTED_CONFIRMED",
        handleSessionDisconnected
      );
    };
  }, [updateData]);

  // Monitor especial de OLT NOKIA ALTO
  useEffect(() => {
    if (
      !disableOltAltoAlert &&
      data.oltNome === "OLT NOKIA ALTO - 192.168.140.10" &&
      data.serial?.startsWith("ALCL")
    ) {
      toast.warning("Atenção: OLT NOKIA ALTO Detectada!", 10000);
    }
  }, [data.oltNome, data.serial, disableOltAltoAlert]);

  const runAutoConfirmRef = useRef<
    (currentData: MigrationData, currentScreen: string) => Promise<void>
  >(async () => {});

  runAutoConfirmRef.current = async (
    currentData: MigrationData,
    currentScreen: string
  ) => {
    if (
      !autoConfirm ||
      isProcessing.current ||
      autoConfirmRunningRef.current ||
      currentData.status === "idle"
    )
      return;

    autoConfirmRunningRef.current = true;
    try {
      if (
        currentScreen === "origem_servico" &&
        currentData.status === "collecting"
      ) {
        const hasRequiredData =
          currentData.loginOriginal &&
          currentData.serial &&
          currentData.oltNome &&
          currentData.templateNome;
        if (!hasRequiredData) {
          if (getFlag("autoConfirmTimer")) {
            setFlag("autoConfirmTimer", false);
          }
          return;
        }
        if (!getFlag("autoConfirmTimer")) {
          setFlag("autoConfirmTimer", true);
          toast.info("Auto-Confirmando dados em 3s...", 3000);
          setTimeout(() => {
            setFlag("autoConfirmTimer", false);
            handleConfirmGathered();
          }, 3000);
        }
      } else if (
        (currentScreen === "destino_ip_add" ||
          currentScreen === "destino_servico" ||
          currentScreen === "destino_servico_info") &&
        currentData.ip &&
        (currentData.completedSteps || []).includes("activate_client") &&
        !(currentData.completedSteps || []).includes("set_fixed_ip")
      ) {
        const hasField = $(SELECTORS.destinoIp.ip);
        if (hasField) {
          console.log("[AutoConfirm] Preenchendo IP Fixo...");
          automation.handleSetFixedIp();
        } else {
          console.log(
            "[AutoConfirm] Redirecionando para aba 0 para setar IP Fixo..."
          );
          autoConfirmRunningRef.current = false;
          window.location.href = `${DESTINO}/admin/servicos/internet/${currentData.servicoIdDestino}/?tab=0`;
          return;
        }
      } else if (
        (currentScreen === "destino_servico" ||
          currentScreen === "destino_ip_add" ||
          currentScreen === "destino_servico_info") &&
        (currentData.completedSteps || []).includes("activate_client") &&
        (!currentData.ip ||
          (currentData.completedSteps || []).includes("set_fixed_ip")) &&
        !(currentData.completedSteps || []).includes("auth_onu")
      ) {
        console.log("[AutoConfirm] Iniciando busca OLT/Serial...");
        automation.handleSearchOnu();
      } else if (
        (currentScreen === "destino_servico" ||
          currentScreen === "destino_ip_add" ||
          currentScreen === "destino_servico_info") &&
        !(currentData.completedSteps || []).includes("activate_client")
      ) {
        const btn = $('a[href*="/status/add/"]');
        if (btn) {
          isProcessing.current = true;
          await clickOrSimulate(
            btn,
            "Navegar para Ativação",
            'a[href*="/status/add/"]'
          );
        }
      } else if (
        currentScreen === "destino_status_add" &&
        !(currentData.completedSteps || []).includes("activate_client")
      ) {
        console.log("[AutoConfirm] Executando Ativação automática...");
        automation.handleActivate();
      }
    } finally {
      autoConfirmRunningRef.current = false;
    }
  };

  const ctxRef = useRef({
    data,
    updateData,
    setData,
    automation,
    screen: detectScreen(),
    isEnabled,
    isMasterEnabled,
    currentServiceStatus,
    setCurrentServiceStatus,
    isLinkedContractDetected,
    setIsLinkedContractDetected,
    isFullyAutomatic,
    autoSkipOfflineAndMigrated,
    autoNextInQueue,
    disableAutoStartTimer,
    autoConfirm,
    isSimulationMode,
    skipResetOnu,
    queue,
    queueIndex,
    workMode,
    initialData,
    updateQueueStatus,
    getMyQueueId,
    handleNextInQueue,
    handleConfirmGathered,
    setIsOffline,
    setIsMigrated,
    setStartMigrationCountdown,
    provisionCountdown,
    setProvisionCountdown,
    setRefreshCountdown,
    setHasTerminalError,
    setHasOpticsData,
    setIsNavigatingToTl1,
  });
  ctxRef.current = {
    data,
    updateData,
    setData,
    automation,
    screen: detectScreen(),
    isEnabled,
    isMasterEnabled,
    currentServiceStatus,
    setCurrentServiceStatus,
    isLinkedContractDetected,
    setIsLinkedContractDetected,
    isFullyAutomatic,
    autoSkipOfflineAndMigrated,
    autoNextInQueue,
    disableAutoStartTimer,
    autoConfirm,
    isSimulationMode,
    skipResetOnu,
    queue,
    queueIndex,
    workMode,
    initialData,
    updateQueueStatus,
    getMyQueueId,
    handleNextInQueue,
    handleConfirmGathered,
    setIsOffline,
    setIsMigrated,
    setStartMigrationCountdown,
    provisionCountdown,
    setProvisionCountdown,
    setRefreshCountdown,
    setHasTerminalError,
    setHasOpticsData,
    setIsNavigatingToTl1,
  };

  useEffect(() => {
    let moTimer: ReturnType<typeof setTimeout> | null = null;

    const cleanup = () => {
      if (moTimer) clearTimeout(moTimer);
      clearInterval(heartbeat);
      observer.disconnect();
      window.removeEventListener("popstate", onChange);
      window.removeEventListener("hashchange", onChange);
    };

    const run = async () => {
      let contextValid = true;
      try {
        contextValid = !!(chrome && chrome.runtime && chrome.runtime.id);
      } catch {
        contextValid = false;
      }

      if (!contextValid) {
        console.warn(
          "[Sidebar] Contexto da extensão invalidado (atualizada/recarregada). Parando automação."
        );
        cleanup();
        return;
      }

      if (!isMasterEnabled || !isEnabled || !isReady) return;

      const c = ctxRef.current;
      const activeScreen = detectScreen();

      if (
        c.data.status === "idle" &&
        activeScreen !== "origem_servico" &&
        activeScreen !== "origem_servico_list" &&
        activeScreen !== "origem_cliente"
      ) {
        return;
      }

      if (lastHref.current !== window.location.href) {
        lastHref.current = window.location.href;
        console.log("[Sidebar] URL mudou. Resetando trava de processamento.");
        isProcessing.current = false;
        setFlag("loginWarned1", false);
        setFlag("serviceIssueWarned", false);
        setFlag("statusWarned", false);
        setFlag("duplicateMigratedWarned", false);
        setFlag("duplicateActiveWarned", false);
      }

      const statusEl = $(SELECTORS.origem.serviceStatus);
      const statusText = statusEl?.textContent?.trim().toLowerCase() || "";
      if (statusText !== c.currentServiceStatus) {
        c.setCurrentServiceStatus(statusText);
      }

      const clientName = c.data.loginOriginal || c.data.nomeCliente || "...";

      if ((c.data.retryCount || 0) >= 10) {
        const blockedTitle = `❌ ${clientName} — BLOQUEADO (Loop)`;
        if (document.title !== blockedTitle) document.title = blockedTitle;
        return;
      }

      const screenLabel = activeScreen
        .replace(/_/g, " ")
        .replace(/\b\w/g, (c) => c.toUpperCase());
      const statusPrefix =
        c.data.status === "collecting"
          ? "📋"
          : c.data.status === "confirming"
            ? "✅"
            : c.data.status?.startsWith("origem_")
              ? "✂️"
              : c.data.status?.startsWith("destino_")
                ? "🚀"
                : "";
      const title =
        clientName === "..."
          ? `SGP — ${screenLabel}`
          : `${clientName} ${statusPrefix} ${screenLabel}`.trim();
      if (document.title !== title) document.title = title;

      const isOrigem = !window.location.host.includes("53");
      const isOriginDone =
        c.data.status.startsWith("destino_") ||
        (c.data.completedSteps || []).includes("deauth_onu" as StepId);
      if (
        isOrigem &&
        isOriginDone &&
        c.autoNextInQueue &&
        c.queue &&
        c.queue.length > 0
      ) {
        if (!isProcessing.current) {
          isProcessing.current = true;
          const oldSearchId = c.data.searchContractId;
          console.log(
            "[Sidebar] Trabalho da origem concluído. Avançando a fila..."
          );
          if (oldSearchId) {
            await c.updateQueueStatus(oldSearchId, "concluido .35");
          }
          if (c.queueIndex < c.queue.length - 1) {
            toast.success(
              "Origem concluída! Carregando próximo cliente da fila...",
              3000
            );
            await storage.clearMigrationData();
            c.setData(c.initialData);
            isProcessing.current = false;
            await c.handleNextInQueue();
          } else {
            toast.success(
              "Pronto! Fila de origem totalmente processada.",
              3000
            );
            await storage.clearMigrationData();
            c.setData(c.initialData);
            isProcessing.current = false;
          }
        }
        return;
      }

      if (
        c.data.status !== "idle" &&
        c.data.status !== "collecting" &&
        !isCorrectTab(c.data)
      ) {
        return;
      }

      if (
        c.data.status?.startsWith("destino_") &&
        (activeScreen === "destino_servico" ||
          activeScreen === "destino_servico_info" ||
          activeScreen === "destino_cliente" ||
          activeScreen === "destino_cliente_list") &&
        !(c.data.completedSteps || []).includes("find_client_destino")
      ) {
        console.log(
          "[Sidebar] Cliente encontrado no destino. Marcando etapa como concluída."
        );
        c.updateData({
          completedSteps: Array.from(
            new Set([...(c.data.completedSteps || []), "find_client_destino"])
          ) as StepId[],
        });
      }

      if (
        c.data.status?.startsWith("destino_") &&
        !(c.data.completedSteps || []).includes("tl1")
      ) {
        const serialUpper = (c.data.serial || "").toUpperCase();
        const isFHTT = serialUpper.startsWith("FHTT");
        const isNBEL = serialUpper.startsWith("NBEL");
        if (isNBEL || (isFHTT && c.skipResetOnu)) {
          console.log(
            "[Sidebar] Modelo com desativação de TL1 detectado. Autocompletando etapa TL1."
          );
          c.updateData({
            completedSteps: Array.from(
              new Set([...(c.data.completedSteps || []), "tl1" as StepId])
            ),
          });
        }
      }

      await dispatchScreenHandlers({
        data: c.data,
        setData: c.setData,
        updateData: c.updateData,
        screen: activeScreen,
        isEnabled: c.isEnabled,
        isMasterEnabled: c.isMasterEnabled,
        lastHref,
        lastFinishedUrl,
        lastRedirect,
        vigiaTimer,
        isProcessing,
        currentServiceStatus: c.currentServiceStatus,
        setCurrentServiceStatus: c.setCurrentServiceStatus,
        setIsOffline: c.setIsOffline,
        setIsMigrated: c.setIsMigrated,
        isLinkedContractDetected: c.isLinkedContractDetected,
        setIsLinkedContractDetected: c.setIsLinkedContractDetected,
        setStartMigrationCountdown: c.setStartMigrationCountdown,
        provisionCountdown: c.provisionCountdown,
        setProvisionCountdown: c.setProvisionCountdown,
        setRefreshCountdown: c.setRefreshCountdown,
        setHasTerminalError: c.setHasTerminalError,
        setHasOpticsData: c.setHasOpticsData,
        setIsNavigatingToTl1: c.setIsNavigatingToTl1,
        isFullyAutomatic: c.isFullyAutomatic,
        autoSkipOfflineAndMigrated: c.autoSkipOfflineAndMigrated,
        autoNextInQueue: c.autoNextInQueue,
        disableAutoStartTimer: c.disableAutoStartTimer,
        autoConfirm: c.autoConfirm,
        isSimulationMode: c.isSimulationMode,
        skipResetOnu: c.skipResetOnu,
        queue: c.queue,
        queueIndex: c.queueIndex,
        workMode: c.workMode,
        initialData: c.initialData,
        updateQueueStatus: c.updateQueueStatus,
        getMyQueueId: c.getMyQueueId,
        handleNextInQueue: c.handleNextInQueue,
        handleConfirmGathered: c.handleConfirmGathered,
        automation: c.automation,
        interval: 0,
        clearPolling: cleanup,
      });

      await runAutoConfirmRef.current(c.data, activeScreen);
    };

    const onChange = () => run();

    window.addEventListener("popstate", onChange);
    window.addEventListener("hashchange", onChange);

    const observer = new MutationObserver(() => {
      if (!moTimer) {
        moTimer = setTimeout(() => {
          moTimer = null;
          run();
        }, 300);
      }
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
    });

    const heartbeat = setInterval(() => {
      run();
    }, 2000);

    return cleanup;
  }, [isReady, isMasterEnabled, isEnabled]);

  useEffect(() => {
    const handleKeydown = async (e: KeyboardEvent) => {
      if (e.altKey && e.key === "Enter") {
        if (screen === "origem_servico" && data.status === "collecting") {
          console.log("[Shortcut] Confirmando dados da coleta (Alt+Enter)...");
          handleConfirmGathered();
        } else if (screen === "destino_auth_onu" && provisionCountdown === 0) {
          console.log(
            "[Shortcut] Confirmando cadastro no destino (Alt+Enter)..."
          );
          const btn = $(SELECTORS.destinoAuth.btnCadastrar);
          if (btn) {
            const completed = Array.from(
              new Set([...(data.completedSteps || []), "auth_onu"])
            ) as StepId[];
            updateData({
              completedSteps: completed,
              status: "destino_provisionando",
            });
            await clickOrSimulate(
              btn,
              "Salvar Edição ONU",
              "input[type='submit']"
            );
          }
        }
      }
    };

    window.addEventListener("keydown", handleKeydown);
    return () => window.removeEventListener("keydown", handleKeydown);
  }, [
    screen,
    data.status,
    data.completedSteps,
    provisionCountdown,
    handleConfirmGathered,
    updateData,
  ]);

  const handleToggleStep = useCallback(
    async (id: StepId) => {
      const isDone = (data.completedSteps || []).includes(id);
      let newSteps: StepId[];
      let newStatus = data.status;

      if (isDone) {
        newSteps = (data.completedSteps || []).filter((s) => s !== id);
        if (id === "collect") newStatus = "idle";
        if (id === "activate_client") newStatus = "destino_ready";
        if (id === "auth_onu") newStatus = "destino_ready";
      } else {
        newSteps = [...(data.completedSteps || []), id];
        if (id === "collect") newStatus = "collecting";
        if (id === "auth_onu") newStatus = "destino_provisionando";
      }

      await updateData({
        completedSteps: Array.from(new Set(newSteps)) as StepId[],
        status: newStatus,
      });
    },
    [data, updateData]
  );

  return {
    provisionCountdown,
    hasSignal,
    isSgpLoadingPower,
    refreshCountdown,
    startMigrationCountdown,
    isNavigatingToTl1,
    setIsNavigatingToTl1,
    hasTerminalError,
    hasOpticsData,
    isOffline,
    isMigrated,
    isLinkedContractDetected,
    currentServiceStatus,
    isSearchingOnu: automation.isSearchingOnu,
    // Handlers migrados
    handleConfirmGathered,
    handleCollectOnu: automation.handleCollectOnu,
    handleGoToCancel: automation.handleGoToCancel,
    handleGoToChangeLogin: automation.handleGoToChangeLogin,
    handleCancel: automation.handleCancel,
    handleChangeLogin: automation.handleChangeLogin,
    handleActivate: automation.handleActivate,
    handleStartMigration: automation.handleStartMigration,
    handleOpenDestinoSearch: automation.handleOpenDestinoSearch,
    handleDeauth: automation.handleDeauth,
    handleProvision: automation.handleProvision,
    handleSetFixedIp: automation.handleSetFixedIp,
    handleSearchOnu: automation.handleSearchOnu,
    handleToggleStep,
  };
};
