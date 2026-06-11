import React, { useState, useEffect, useCallback } from "react";
import {
  storage,
  type MigrationStats,
  type MigrationHistoryItem,
} from "../../lib/storage";
import { sgp } from "../../lib/sgp";
import { toast } from "../../lib/toast";
import type { MigrationData } from "../../types/migration";
import type { UseSidebarSettings } from "../../content/hooks/useSidebarSettings";
import { MigrationModule } from "./MigrationModule";
import { useMigration } from "./hooks/useMigration";

interface MigrationContainerProps {
  setWorkMode: (mode: "menu" | "migration" | "comodato") => void;
  screen: string;
  data: MigrationData;
  setData: React.Dispatch<React.SetStateAction<MigrationData>>;
  updateData: (updates: Partial<MigrationData>) => Promise<MigrationData>;
  initialData: MigrationData;
  isMasterEnabled: boolean;
  isEnabled: boolean;
  setIsEnabled: React.Dispatch<React.SetStateAction<boolean>>;
  isProcessingRef: React.MutableRefObject<boolean>;
  isProcessingVal: boolean;
  handleReset: () => Promise<void>;
  settings: UseSidebarSettings;
  queue: string[];
  queueIndex: number;
  queueStatuses: Record<string, string>;
  queueTabAssignments: Record<number, string>;
  showQueueStatus: boolean;
  setShowQueueStatus: (val: boolean) => void;
  setShowQueueModal: (val: boolean) => void;
  queueInput: string;
  setQueueInput: (val: string) => void;
  queueLogins?: Record<string, string>;
  updateQueueStatus: (id: string, status: string) => Promise<void>;
  getMyQueueId: () => Promise<string | null>;
  handleNextInQueue: () => Promise<void>;
  handleClearQueue: () => Promise<void>;
}

export const MigrationContainer: React.FC<MigrationContainerProps> = ({
  setWorkMode,
  screen,
  data,
  setData,
  updateData,
  initialData,
  isMasterEnabled,
  isEnabled,
  setIsEnabled,
  isProcessingRef,
  isProcessingVal,
  handleReset,
  settings: {
    isFullyAutomatic,
    isSimulationMode,
    disableOltAltoAlert,
    showDataPreview,
    showWorkPace,
    disableAutoStartTimer,
    autoNextInQueue,
    autoConfirm,
    autoSkipOfflineAndMigrated,
    skipResetOnu,
    isStepsVisible,
    setIsStepsVisible,
    isStatusVisible,
    showHistory,
    setShowHistory,
  },
  queue,
  queueIndex,
  queueStatuses,
  queueTabAssignments,
  showQueueStatus,
  setShowQueueStatus,
  setShowQueueModal,
  queueInput,
  setQueueInput,
  queueLogins,
  updateQueueStatus,
  getMyQueueId,
  handleNextInQueue,
  handleClearQueue,
}) => {
  const [count, setCount] = useState(0);
  const [stats, setStats] = useState<MigrationStats>({
    totalSeconds: 0,
    count: 0,
  });
  const [history, setHistory] = useState<MigrationHistoryItem[]>([]);
  const [isReady, setIsReady] = useState(false);
  const migration = useMigration({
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
    isProcessing: isProcessingRef,
    workMode: "migration",
    initialData,
  });

  const handleIncrement = useCallback(async () => {
    const newCount = count + 1;
    setCount(newCount);
    await storage.setMigrationCount(newCount);
  }, [count]);

  const handleDecrement = useCallback(async () => {
    if (count > 0) {
      const newCount = count - 1;
      setCount(newCount);
      await storage.setMigrationCount(newCount);
    }
  }, [count]);

  const handleResetCount = useCallback(async () => {
    if (confirm("Deseja realmente zerar o contador de migrações?")) {
      setCount(0);
      setStats({ totalSeconds: 0, count: 0 });
      await storage.resetMigrationCount();
      toast.info("Contador resetado.");
    }
  }, []);

  const handleFinishAndReset = useCallback(
    async (shouldClose = true) => {
      const durationMs = Date.now() - data.timestamp;
      const durationSec = Math.floor(durationMs / 1000);

      if (durationSec > 10 && durationSec < 600) {
        const newStats = {
          totalSeconds: stats.totalSeconds + durationSec,
          count: stats.count + 1,
        };
        setStats(newStats);
        await storage.setMigrationStats(newStats);
      }

      const currentLogin = data.loginOriginal || data.loginAlterado || "N/A";
      if (history.length === 0 || history[0].login !== currentLogin) {
        const newItem = {
          login: currentLogin,
          nome: data.nomeCliente || "Cliente s/ nome",
          timestamp: Date.now(),
        };
        await storage.addMigrationHistoryItem(newItem);
        setHistory((prev) => [newItem, ...prev].slice(0, 10));
      }

      await handleIncrement();
      toast.success("Migração concluída com sucesso!", 3000);

      const myQueueId = await getMyQueueId();
      if (myQueueId) await updateQueueStatus(myQueueId, "concluido full");

      await storage.clearMigrationData();
      setData(initialData);
      isProcessingRef.current = false;

      if (shouldClose) {
        setTimeout(() => {
          chrome.runtime.sendMessage({ type: "CLOSE_TAB" });
        }, 1500);
      }
    },
    [
      data,
      stats,
      history,
      initialData,
      getMyQueueId,
      updateQueueStatus,
      setData,
      isProcessingRef,
      handleIncrement,
    ]
  );

  const handleFinishAndGoToComodato = useCallback(async () => {
    const durationMs = Date.now() - data.timestamp;
    const durationSec = Math.floor(durationMs / 1000);

    if (durationSec > 10 && durationSec < 600) {
      const newStats = {
        totalSeconds: stats.totalSeconds + durationSec,
        count: stats.count + 1,
      };
      setStats(newStats);
      await storage.setMigrationStats(newStats);
    }

    const currentLogin = data.loginOriginal || data.loginAlterado || "N/A";
    if (history.length === 0 || history[0].login !== currentLogin) {
      const newItem = {
        login: currentLogin,
        nome: data.nomeCliente || "Cliente s/ nome",
        timestamp: Date.now(),
      };
      await storage.addMigrationHistoryItem(newItem);
      setHistory((prev) => [newItem, ...prev].slice(0, 10));
    }

    await handleIncrement();
    toast.success("Migração concluída! Carregando Comodato...", 3000);

    const myQueueId = await getMyQueueId();
    if (myQueueId) await updateQueueStatus(myQueueId, "concluido full");

    await storage.setUiSettings({ currentMode: "comodato" });
    setWorkMode("comodato");

    const baseUrlDestino = "http://201.158.20.53:8000";
    let clientIdDestino: string | null = null;

    const clienteLink = document.querySelector(
      'a[href*="/admin/cliente/"]'
    ) as HTMLAnchorElement;
    if (clienteLink) {
      const match = clienteLink.href.match(/\/cliente\/(\d+)/);
      if (match?.[1]) clientIdDestino = match[1];
    }

    if (!clientIdDestino && data.clienteIdOrigem && data.contratoIdOrigem) {
      const origClientId = Number(data.clienteIdOrigem);
      const origContractId = Number(data.contratoIdOrigem);
      if (
        !isNaN(origClientId) &&
        !isNaN(origContractId) &&
        origContractId < 20500
      ) {
        clientIdDestino = String(origClientId + 119899);
      }
    }

    if (!clientIdDestino) {
      let search = "";
      const rawDoc = (data.documentoCliente || "").trim();
      const rawLogin = (data.loginOriginal || data.loginAlterado || "").trim();
      const cpfRegex = new RegExp(
        "(\\d{2}[.\\-/\\s]?\\d{3}[.\\-/\\s]?\\d{3}[.\\-/\\s]?\\d{4}[.\\-/\\s]?\\d{2})|(\\d{3}[.\\-/\\s]?\\d{3}[.\\-/\\s]?\\d{3}[.\\-/\\s]?\\d{2})"
      );
      const cpfMatch = rawDoc.match(cpfRegex);

      if (cpfMatch) search = cpfMatch[0].replace(/[.\-/]/g, "").trim();
      else if (rawDoc && rawDoc.length > 5 && !rawDoc.includes(" "))
        search = rawDoc.replace(/[.\-/]/g, "").trim();
      else search = rawLogin.split(/\s+/)[0].replace(/[:]/g, "");

      if (search) {
        try {
          clientIdDestino = await sgp.findClientViaAutocomplete(
            search,
            baseUrlDestino,
            data.nomeCliente,
            data.documentoCliente
          );
        } catch (e) {
          console.error("Erro ao buscar cliente por autocomplete:", e);
        }
      }
    }

    if (!clientIdDestino && data.clienteIdOrigem) {
      const origClientId = Number(data.clienteIdOrigem);
      if (!isNaN(origClientId)) clientIdDestino = String(origClientId + 119899);
    }

    const comodatoData = {
      ...data,
      status: "idle" as const,
      completedSteps: [],
    };
    await storage.setMigrationData(comodatoData);
    setData(comodatoData);
    isProcessingRef.current = false;

    if (clientIdDestino) {
      window.location.href = `${baseUrlDestino}/admin/djadmin/?extra=estoque/comodato/add&cliente_id=${clientIdDestino}`;
    } else {
      window.location.href = `${baseUrlDestino}/admin/cliente/list/`;
    }
  }, [
    data,
    stats,
    history,
    getMyQueueId,
    updateQueueStatus,
    setData,
    isProcessingRef,
    handleIncrement,
    setWorkMode,
  ]);

  useEffect(() => {
    let isMounted = true;
    async function init() {
      const [savedCount, savedStats, savedHistory] = await Promise.all([
        storage.getMigrationCount(),
        storage.getMigrationStats(),
        storage.getMigrationHistory(),
      ]);
      if (!isMounted) return;
      setCount(savedCount);
      setStats(savedStats);
      setHistory(savedHistory);
      setIsReady(true);
    }
    init();

    const urlParams = new URLSearchParams(window.location.search);
    const extSearch = urlParams.get("ext_search_login");
    if (extSearch) {
      setTimeout(() => {
        if (!isNaN(Number(extSearch.trim())))
          sgp.autoSearchContract(extSearch.trim());
        else sgp.autoSearchLogin(extSearch.trim());
      }, 1000);
    }

    const handleStorageChange = (
      changes: { [key: string]: chrome.storage.StorageChange },
      areaName: string
    ) => {
      if (areaName !== "local" || !isMounted) return;
      if (changes["sgp_migration_count"])
        setCount((changes["sgp_migration_count"].newValue as number) || 0);
      if (changes["sgp_migration_stats"])
        setStats(
          (changes["sgp_migration_stats"].newValue as MigrationStats) || {
            totalSeconds: 0,
            count: 0,
          }
        );
      if (changes["sgp_migration_history"])
        setHistory(
          (changes["sgp_migration_history"]
            .newValue as MigrationHistoryItem[]) || []
        );
    };
    chrome.storage.onChanged.addListener(handleStorageChange);

    const handleRuntimeMessage = (
      message: { type: string },
      _sender: chrome.runtime.MessageSender,
      sendResponse: (response?: { status: string }) => void
    ) => {
      if (message.type === "GET_AUTOMATION_STATUS") {
        const steps = data.completedSteps || [];
        const isFinished = steps.includes("check_online");
        const isActive =
          data.status !== "idle" &&
          (data.loginOriginal || data.loginAlterado) &&
          !isFinished;
        sendResponse({
          status: isFinished ? "finished" : isActive ? "running" : "idle",
        });
      }
    };
    chrome.runtime.onMessage.addListener(handleRuntimeMessage);

    return () => {
      isMounted = false;
      chrome.storage.onChanged.removeListener(handleStorageChange);
      chrome.runtime.onMessage.removeListener(handleRuntimeMessage);
    };
  }, [
    data.status,
    data.loginOriginal,
    data.loginAlterado,
    data.completedSteps,
  ]);

  return (
    <MigrationModule
      setWorkMode={setWorkMode}
      screen={screen}
      data={data}
      updateData={updateData}
      count={count}
      stats={stats}
      showHistory={showHistory}
      setShowHistory={setShowHistory}
      history={history}
      queue={queue}
      queueIndex={queueIndex}
      queueStatuses={queueStatuses}
      queueTabAssignments={queueTabAssignments}
      showQueueStatus={showQueueStatus}
      setShowQueueStatus={setShowQueueStatus}
      queueLogins={queueLogins}
      showWorkPace={showWorkPace}
      isStatusVisible={isStatusVisible}
      isOffline={migration.isOffline}
      isMigrated={migration.isMigrated}
      startMigrationCountdown={migration.startMigrationCountdown}
      provisionCountdown={migration.provisionCountdown}
      showDataPreview={showDataPreview}
      isProcessing={isProcessingVal}
      isProcessingRef={isProcessingRef}
      hasSignal={migration.hasSignal}
      isNavigatingToTl1={migration.isNavigatingToTl1}
      setIsNavigatingToTl1={migration.setIsNavigatingToTl1}
      refreshCountdown={migration.refreshCountdown}
      hasOpticsData={migration.hasOpticsData}
      hasTerminalError={migration.hasTerminalError}
      isSearchingOnu={migration.isSearchingOnu}
      isFullyAutomatic={isFullyAutomatic}
      currentServiceStatus={migration.currentServiceStatus}
      isStepsVisible={isStepsVisible}
      setIsStepsVisible={setIsStepsVisible}
      setShowQueueModal={setShowQueueModal}
      queueInput={queueInput}
      setQueueInput={setQueueInput}
      skipResetOnu={skipResetOnu}
      handleDecrement={handleDecrement}
      handleIncrement={handleIncrement}
      handleResetCount={handleResetCount}
      handleNextInQueue={handleNextInQueue}
      handleClearQueue={handleClearQueue}
      handleToggleStep={migration.handleToggleStep}
      handleStartMigration={migration.handleStartMigration}
      handleConfirmGathered={migration.handleConfirmGathered}
      handleReset={handleReset}
      handleGoToCancel={migration.handleGoToCancel}
      handleGoToChangeLogin={migration.handleGoToChangeLogin}
      handleDeauth={migration.handleDeauth}
      handleOpenDestinoSearch={migration.handleOpenDestinoSearch}
      handleCancel={migration.handleCancel}
      handleChangeLogin={migration.handleChangeLogin}
      handleSetFixedIp={migration.handleSetFixedIp}
      handleSearchOnu={migration.handleSearchOnu}
      handleProvision={migration.handleProvision}
      handleActivate={migration.handleActivate}
      handleFinishAndReset={handleFinishAndReset}
      handleFinishAndGoToComodato={handleFinishAndGoToComodato}
    />
  );
};
