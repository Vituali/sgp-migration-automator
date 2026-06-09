import React, { useState, useEffect, useCallback } from "react";
import "./sidebar.css";
import { detectScreen } from "../lib/detect";
<<<<<<< Updated upstream
import { storage, type UiSettings, type MigrationStats, type MigrationHistoryItem, type WorkMode } from "../lib/storage";
import { sgp } from "../lib/sgp";
import { toast } from "../lib/toast";
import { SELECTORS } from "../lib/selectors";
import type { MigrationData, StepId } from "../types/migration";
import StepList from "./components/StepList";
import DataPreview from "./components/DataPreview";
import WorkPace from "./components/WorkPace";
import { SidebarSettings } from "./components/SidebarSettings";
import { SidebarHistory } from "./components/SidebarHistory";
import { SidebarQueue } from "./components/SidebarQueue";
=======
import { storage, type UiSettings, type MigrationStats, type MigrationHistoryItem, type WorkMode, type CompletedReportItem } from "../lib/storage";
import { sgp, clickOrSimulate } from "../lib/sgp";
import { toast } from "../lib/toast";
import { SELECTORS } from "../lib/selectors";
import type { MigrationData, StepId } from "../types/migration";
import { SidebarSettings, SidebarQueue } from "./components";
import { useDeveloperMode, useMigrationQueue, useMigrationAutomation, useMigrationLoop } from "./hooks";

// Módulos principais importados estaticamente para evitar erros de caminhos 404 em scripts de conteúdo
>>>>>>> Stashed changes
import ComodatoModule from "../modules/comodato/ComodatoModule";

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

<<<<<<< Updated upstream
import { isOfflineElement, getTextDeep, findContractLink, isCorrectTab } from "../lib/domHelpers";

=======
>>>>>>> Stashed changes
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
<<<<<<< Updated upstream
  const vigiaTimer = React.useRef<any>(null);
  const [provisionCountdown, setProvisionCountdown] = useState(0);
  const [showDataPreview, setShowDataPreview] = useState(false);
  const [hasSignal, setHasSignal] = useState(false);
  const [isSgpLoadingPower, setIsSgpLoadingPower] = useState(false);
  const [isSearchingOnu, setIsSearchingOnu] = useState(false);
  const [refreshCountdown, setRefreshCountdown] = useState(0);
  const [startMigrationCountdown, setStartMigrationCountdown] = useState(0);
=======
  const vigiaTimer = React.useRef<number | null>(null);

  const [showDataPreview, setShowDataPreview] = useState(false);
>>>>>>> Stashed changes
  const [isNavigatingToTl1, setIsNavigatingToTl1] = useState(false);
  const [activeTabs, setActiveTabs] = useState(0);
  const [finishedTabs, setFinishedTabs] = useState(0);
  const [disableOltAltoAlert, setDisableOltAltoAlert] = useState(false);
  const [disableAutoStartTimer, setDisableAutoStartTimer] = useState(false);
  const [autoNextInQueue, setAutoNextInQueue] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [isDeveloperMode, setIsDeveloperMode] = useState(false);
  const [showWorkPace, setShowWorkPace] = useState(false);
<<<<<<< Updated upstream
  const [clickCount, setClickCount] = useState(0);
  const [searchContract, setSearchContract] = useState("");
  const [isOffline, setIsOffline] = useState(false);
  const [queueInput, setQueueInput] = useState("");
  const [showQueueModal, setShowQueueModal] = useState(false);
  const [queue, setQueue] = useState<string[]>([]);
  const [queueIndex, setQueueIndex] = useState(0);
  const [autoConfirm, setAutoConfirm] = useState(false);
  const [isLinkedContractDetected, setIsLinkedContractDetected] = useState(false);
  const [currentServiceStatus, setCurrentServiceStatus] = useState("");
=======
  const [autoConfirm, setAutoConfirm] = useState(false);
  const [autoSkipOfflineAndMigrated, setAutoSkipOfflineAndMigrated] = useState(true);
  const [autoSkipCompletedComodato, setAutoSkipCompletedComodato] = useState(true);
  const [skipResetOnu, setSkipResetOnu] = useState(true);
  const [isReady, setIsReady] = useState(false);
>>>>>>> Stashed changes
  const [workMode, setWorkMode] = useState<WorkMode>('menu');
  const [completedReportsCount, setCompletedReportsCount] = useState(0);

  const lastFinishedUrl = React.useRef<string | null>(null);
  const cachedTabId = React.useRef<number | null>(null);
<<<<<<< Updated upstream
  const lastRedirect = React.useRef({ url: '', time: 0 });

  // Auto-minimizar no servidor .35 quando estiver no modo comodato
  useEffect(() => {
    if (workMode === 'comodato' && window.location.host.includes("35")) {
      setIsMinimized(true);
    }
  }, [workMode]);
=======
>>>>>>> Stashed changes

  const screen = detectScreen();
  const tl1Done = (data.completedSteps || []).includes("tl1");

<<<<<<< Updated upstream
  useEffect(() => {
    let isMounted = true;

    async function init() {
      const saved = await storage.getMigrationData();
      const savedCount = await storage.getMigrationCount();
      const savedStats = await storage.getMigrationStats();
      const savedHistory = await storage.getMigrationHistory();
      const uiSettings = await storage.getUiSettings();
      const globalQueue = await storage.getGlobalQueue();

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
      setDisableOltAltoAlert(!!uiSettings.disableOltAltoAlert);
      setIsDeveloperMode(!!uiSettings.isDeveloperMode);
      setShowWorkPace(!!uiSettings.showWorkPace);
      setDisableAutoStartTimer(!!uiSettings.disableAutoStartTimer);
      setAutoNextInQueue(!!uiSettings.autoNextInQueue);
      setAutoConfirm(!!uiSettings.autoConfirm);
      setShowDataPreview(!!uiSettings.showDataPreview);
      setWorkMode(uiSettings.currentMode || 'menu');

      if (saved) {
        let baseData = { ...saved };
        if (Date.now() - saved.timestamp > 2 * 60 * 60 * 1000) {
          await storage.clearMigrationData();
          baseData = { ...INITIAL_DATA };
        }

        setData(baseData);

        // Capturar ID do destino se estivermos lá
        const path = window.location.pathname;
        if (screen?.startsWith("destino_")) {
          const idMatch = path.match(/\/(?:internet|contrato|servicos|onu)\/(\d+)\//);
          if (idMatch && idMatch[1]) {
            const id = idMatch[1];
            if (path.includes("/contrato/") && saved?.contratoIdDestino !== id) {
              await storage.setMigrationData({ ...baseData, contratoIdDestino: id });
            } else if (path.includes("/internet/") && saved?.servicoIdDestino !== id) {
              await storage.setMigrationData({ ...baseData, servicoIdDestino: id });
            }
          }
        }
      }

      if (globalQueue) {
        setQueue(globalQueue.queue);
        setQueueIndex(globalQueue.index);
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
          setDisableOltAltoAlert(!!nextUi.disableOltAltoAlert);
          setIsDeveloperMode(!!nextUi.isDeveloperMode);
          setShowWorkPace(!!nextUi.showWorkPace);
          setDisableAutoStartTimer(!!nextUi.disableAutoStartTimer);
          setAutoNextInQueue(!!nextUi.autoNextInQueue);
          setAutoConfirm(!!nextUi.autoConfirm);
          setShowDataPreview(!!nextUi.showDataPreview);
          setWorkMode(nextUi.currentMode || 'menu');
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

      // Sincronização da Fila Global
      if (changes['sgp_migration_queue']) {
        const nextQueue = changes['sgp_migration_queue'].newValue as { queue: string[], index: number };
        if (nextQueue) {
          setQueue(nextQueue.queue);
          setQueueIndex(nextQueue.index);
        } else {
          setQueue([]);
          setQueueIndex(0);
        }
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
            // REMOVIDO: isProcessing.current = false; 
            // Resetar o lock via sync de storage causa race conditions durante a execução de passos async.
            // O lock deve ser gerenciado individualmente por cada handler ou via reload de página.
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

  // Listener para o background contar abas ativas
  useEffect(() => {
    const handleRuntimeMessage = (message: any, _sender: any, sendResponse: any) => {
      if (message.type === 'GET_AUTOMATION_STATUS') {
        // Definição mais ampla de concluído para os badges do header
        const steps = data.completedSteps || [];
        const isFinished = steps.includes("check_online" as any);
        const isActive = data.status !== 'idle' && (data.loginOriginal || data.loginAlterado) && !isFinished;

        if (isFinished) sendResponse({ status: 'finished' });
        else if (isActive) sendResponse({ status: 'running' });
        else sendResponse({ status: 'idle' });
      }
    };
    chrome.runtime.onMessage.addListener(handleRuntimeMessage);
    return () => chrome.runtime.onMessage.removeListener(handleRuntimeMessage);
  }, [data.status, data.loginOriginal, data.loginAlterado]);

  // Monitor Global de Abas Ativas (para o header)
  useEffect(() => {
    const checkTabs = () => {
      chrome.runtime.sendMessage({ type: 'COUNT_ACTIVE_TABS' }, (response) => {
        if (response) {
          setActiveTabs(response.count);
          setFinishedTabs(response.finished || 0);
        }
      });
    };
    checkTabs();
    const interval = setInterval(checkTabs, 10000);
    return () => clearInterval(interval);
  }, []);

=======
>>>>>>> Stashed changes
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

<<<<<<< Updated upstream
=======
  // Controle do modo desenvolvedor para desbloqueio de logs e testes
  const {
    isDeveloperMode,
    setIsDeveloperMode,
    handleVersionClick
  } = useDeveloperMode();

  // Controle de Fila em Lote: Armazena IDs de contratos a serem migrados
  // Sincroniza estados do lote no Chrome Storage para consistência multi-abas
  const {
    queueInput,
    setQueueInput,
    showQueueModal,
    setShowQueueModal,
    queue,
    queueIndex,
    queueStatuses,
    queueTabAssignments,
    showQueueStatus,
    setShowQueueStatus,
    updateQueueStatus,
    getMyQueueId,
    handleStartQueue,
    handleNextInQueue,
    handleClearQueue
  } = useMigrationQueue({
    updateData,
    initialData: INITIAL_DATA,
    isProcessing
  });

  // Ponte centralizador das automações de baixo nível e manipulação direta da DOM do SGP
  // Responsável por acionar ações de cancelamento, troca de login, coleta de ONU, provisionamento e ativação
  const {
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
    handleSearchOnu
  } = useMigrationAutomation({
    data,
    updateData,
    initialData: INITIAL_DATA,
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
    workMode,
  });

  const handleConfirmGathered = useCallback(async () => {
    const newSteps = Array.from(new Set([...data.completedSteps, "collect"])) as StepId[];

    await updateData({
      status: "confirming",
      completedSteps: Array.from(new Set(newSteps)) as StepId[],
      timestamp: Date.now()
    });
  }, [data.completedSteps, updateData]);

  // Loop de monitoramento de tela delegado para o hook useMigrationLoop
  const {
    startMigrationCountdown,
    provisionCountdown,
    refreshCountdown,
    hasSignal,
    hasTerminalError,
    hasOpticsData,
    currentServiceStatus
  } = useMigrationLoop({
    isEnabled,
    isMasterEnabled,
    isReady,
    data,
    initialData: INITIAL_DATA,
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
    isSimulationMode,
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
    handleSearchOnu
  });

  useEffect(() => {
    let isMounted = true;
    let myTabIdLocal: number | null = null;

    chrome.runtime.sendMessage({ type: 'GET_TAB_ID' }, (response) => {
      if (response?.tabId) {
        myTabIdLocal = response.tabId;
        cachedTabId.current = response.tabId;
      }
    });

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
      const mode = uiSettings.currentMode || 'menu';
      setWorkMode(mode);
      if (mode === 'migration_auto') {
        setIsFullyAutomatic(true);
        setAutoConfirm(true);
        setAutoNextInQueue(false);
      } else {
        setIsFullyAutomatic(!!uiSettings.isFullyAutomatic);
        setAutoConfirm(!!uiSettings.autoConfirm);
        setAutoNextInQueue(!!uiSettings.autoNextInQueue);
      }
      setIsSimulationMode(!!uiSettings.isSimulationMode);
      setDisableOltAltoAlert(!!uiSettings.disableOltAltoAlert);
      setShowWorkPace(!!uiSettings.showWorkPace);
      setDisableAutoStartTimer(!!uiSettings.disableAutoStartTimer);
      setAutoSkipOfflineAndMigrated(uiSettings.autoSkipOfflineAndMigrated !== false);
      setAutoSkipCompletedComodato(uiSettings.autoSkipCompletedComodato !== false);
      setSkipResetOnu(uiSettings.skipResetOnu !== false);
      setShowDataPreview(!!uiSettings.showDataPreview);
      const reports = await storage.getCompletedReports();
      setCompletedReportsCount(reports.length);

      if (saved) {
        let baseData = { ...saved };
        if (Date.now() - saved.timestamp > 2 * 60 * 60 * 1000) {
          await storage.clearMigrationData();
          baseData = { ...INITIAL_DATA };
        }

        setData(baseData);

        // Capturar ID do destino se estivermos lá
        const path = window.location.pathname;
        const currentScreen = detectScreen();
        if (currentScreen?.startsWith("destino_")) {
          const idMatch = path.match(/\/(?:internet|contrato|servicos|onu)\/(\d+)\//);
          if (idMatch && idMatch[1]) {
            const id = idMatch[1];
            if (path.includes("/contrato/") && saved?.contratoIdDestino !== id) {
              const updated = { ...baseData, contratoIdDestino: id };
              await storage.setMigrationData(updated);
              setData(updated);
            } else if (path.includes("/internet/") && saved?.servicoIdDestino !== id) {
              const updated = { ...baseData, servicoIdDestino: id };
              await storage.setMigrationData(updated);
              setData(updated);
            }
          }
        }
      }

      setIsReady(true);
    }

    init();

    // Detecção de busca automática via URL (?ext_search_login=...)
    const urlParams = new URLSearchParams(window.location.search);
    const extSearch = urlParams.get("ext_search_login");
    if (extSearch) {
      if (!isNaN(Number(extSearch.trim()))) {
        setTimeout(() => sgp.autoSearchContract(extSearch.trim()), 1000);
      } else {
        setTimeout(() => sgp.autoSearchLogin(extSearch.trim()), 1000);
      }
    }

    const handleStorageChange = (
      changes: { [key: string]: chrome.storage.StorageChange },
      areaName: string
    ) => {
      if (areaName !== 'local') return;

      if (changes['sgp_ui_settings']) {
        const nextUi = changes['sgp_ui_settings'].newValue as UiSettings;
        if (nextUi) {
          setIsStepsVisible(nextUi.isStepsVisible);
          setIsStatusVisible(nextUi.isStatusVisible !== false);
          setOpacity(nextUi.opacity || 0.95);
          setIsEnabled(nextUi.isEnabled !== false);
          setIsMasterEnabled(nextUi.isMasterEnabled !== false);
          const mode = nextUi.currentMode || 'menu';
          setWorkMode(mode);
          if (mode === 'migration_auto') {
            setIsFullyAutomatic(true);
            setAutoConfirm(true);
          } else {
            setIsFullyAutomatic(!!nextUi.isFullyAutomatic);
            setAutoConfirm(!!nextUi.autoConfirm);
          }
          setIsSimulationMode(!!nextUi.isSimulationMode);
          setDisableOltAltoAlert(!!nextUi.disableOltAltoAlert);
          setIsDeveloperMode(!!nextUi.isDeveloperMode);
          setShowWorkPace(!!nextUi.showWorkPace);
          setDisableAutoStartTimer(!!nextUi.disableAutoStartTimer);
          setAutoNextInQueue(!!nextUi.autoNextInQueue);
          setAutoSkipOfflineAndMigrated(nextUi.autoSkipOfflineAndMigrated !== false);
          setAutoSkipCompletedComodato(nextUi.autoSkipCompletedComodato !== false);
          setSkipResetOnu(nextUi.skipResetOnu !== false);
          setShowDataPreview(!!nextUi.showDataPreview);
        }
      }

      if (changes['sgp_completed_reports']) {
        const nextVal = (changes['sgp_completed_reports'].newValue as CompletedReportItem[]) || [];
        setCompletedReportsCount(nextVal.length);
      }

      if (changes['sgp_migration_count']) {
        setCount((changes['sgp_migration_count'].newValue as number) || 0);
      }

      if (changes['sgp_migration_stats']) {
        const nextStats = changes['sgp_migration_stats'].newValue as MigrationStats;
        setStats(nextStats || { totalSeconds: 0, count: 0 });
      }

      if (changes['sgp_migration_history']) {
        const nextHistory = (changes['sgp_migration_history'].newValue as MigrationHistoryItem[]) || [];
        setHistory(nextHistory);
      }

      const activeTabId = myTabIdLocal || cachedTabId.current;
      if (activeTabId) {
        const tabKey = `sgp_migration_${activeTabId}`;

        if (!changes[tabKey]) return;
        const newValue = changes[tabKey].newValue as MigrationData;
        const oldValue = changes[tabKey].oldValue as MigrationData;

        if (newValue) {
          const hasChanged = JSON.stringify(newValue) !== JSON.stringify(oldValue);
          if (hasChanged) {
            console.log("[Sidebar] Estado sincronizado desta aba.");
            setData(newValue);
          }
        }
      }
    };
    chrome.storage.onChanged.addListener(handleStorageChange);

    return () => {
      isMounted = false;
      chrome.storage.onChanged.removeListener(handleStorageChange);
    };
  }, [setIsDeveloperMode]);

  // Listener para o background contar abas ativas
  useEffect(() => {
    const handleRuntimeMessage = (
      message: { type: string },
      _sender: chrome.runtime.MessageSender,
      sendResponse: (response?: { status: string }) => void
    ) => {
      if (message.type === 'GET_AUTOMATION_STATUS') {
        // Definição mais ampla de concluído para os badges do header
        const steps = data.completedSteps || [];
        const isFinished = steps.includes("check_online");
        const isActive = data.status !== 'idle' && (data.loginOriginal || data.loginAlterado) && !isFinished;

        if (isFinished) sendResponse({ status: 'finished' });
        else if (isActive) sendResponse({ status: 'running' });
        else sendResponse({ status: 'idle' });
      }
    };
    chrome.runtime.onMessage.addListener(handleRuntimeMessage);
    return () => chrome.runtime.onMessage.removeListener(handleRuntimeMessage);
  }, [data.status, data.loginOriginal, data.loginAlterado, data.completedSteps]);

  // Monitor Global de Abas Ativas (para o header)
  useEffect(() => {
    const checkTabs = () => {
      chrome.runtime.sendMessage({ type: 'COUNT_ACTIVE_TABS' }, (response) => {
        if (response) {
          setActiveTabs(response.count);
          setFinishedTabs(response.finished || 0);
        }
      });
    };
    checkTabs();
    const interval = setInterval(checkTabs, 10000);
    return () => clearInterval(interval);
  }, []);

>>>>>>> Stashed changes
  const toggleSimulation = async () => {
    const next = !isSimulationMode;
    setIsSimulationMode(next);
    await storage.setUiSettings({ isSimulationMode: next });
    if (next) toast.warning("Modo Simulação Ativado: botões de envio foram bloqueados.");
    else toast.success("Modo Simulação Desativado.");
  };

<<<<<<< Updated upstream
  const handleVersionClick = async () => {
    const nextCount = clickCount + 1;
    if (nextCount >= 10) {
      const nextDevMode = !isDeveloperMode;
      setIsDeveloperMode(nextDevMode);
      await storage.setUiSettings({ isDeveloperMode: nextDevMode });
      toast.info(nextDevMode ? "Modo Desenvolvedor Ativado! (Auto ON)" : "Modo Desenvolvedor Desativado.");
      setClickCount(0);
    } else {
      setClickCount(nextCount);
    }
  };
=======
  // Listener para aguardar confirmação de sessão desconectada
  useEffect(() => {
    const controller = new AbortController();
    const handleSessionDisconnected = () => {
      console.log("[Sidebar] SGP_SESSION_DISCONNECTED_CONFIRMED recebido!");
      toast.success("Sessão desconectada com sucesso no SGP!");
      updateData({ session_disconnected: true });
    };

    window.addEventListener("SGP_SESSION_DISCONNECTED_CONFIRMED", handleSessionDisconnected, { signal: controller.signal });
    return () => controller.abort();
  }, [updateData]);
>>>>>>> Stashed changes

  // Monitor especial de OLT
  useEffect(() => {
    if (!disableOltAltoAlert && data.oltNome === "OLT NOKIA ALTO - 192.168.140.10" && data.serial?.startsWith("ALCL")) {
      toast.warning("Atenção: OLT NOKIA ALTO Detectada!", 10000);
    }
  }, [data.oltNome, data.serial, disableOltAltoAlert]);

<<<<<<< Updated upstream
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

  const handleGoToCancel = useCallback(async () => {
    const btn = document.querySelector(SELECTORS.origem.btnCancel) || Array.from(document.querySelectorAll("a.button.green")).find((el) => el.textContent?.includes("Status"));
    if (btn) {
      await clickOrSimulate(btn as HTMLElement, "Cancelar Contrato", SELECTORS.origemCancel.btnSave);
    }
    else alert("Botão de cancelar contrato não encontrado.");
  }, []);

  const handleGoToChangeLogin = useCallback(async () => {
    const btn = document.querySelector(SELECTORS.origem.btnAlterLogin) || Array.from(document.querySelectorAll("a.button.rosy")).find((el) => el.textContent?.includes("Alterar Login"));

    if (btn) {
      await clickOrSimulate(btn as HTMLElement, "Salvar Alteração Login", SELECTORS.origemLogin.btnSave);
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

    const isAlreadyCancelled = (data.completedSteps || []).includes("cancel_contract");
    const hasFidelidadeWarning = document.body.innerText.toLowerCase().includes("fidelidade") ||
      document.body.innerText.toLowerCase().includes("plano de conta") ||
      document.body.innerText.toLowerCase().includes("multa");

    if (!isAlreadyCancelled || hasFidelidadeWarning) {
      isProcessing.current = true;
      console.log("[Sidebar] Preenchendo formulário de cancelamento...");

      const newSteps = Array.from(new Set([...(data.completedSteps || []), "cancel_contract"])) as StepId[];
      if (!isAlreadyCancelled) {
        await updateData({ completedSteps: newSteps });
      }

      await sgp.cancelContract();
      // Não resetamos o lock pois a página deve recarregar
    }
  }, [data, updateData]);

  const handleStartQueue = useCallback(async () => {
    const ids = queueInput.split(/[\n, ]+/).map(id => id.trim()).filter(id => id.length > 0);
    if (ids.length === 0) {
      toast.error("Insira ao menos um contrato válido.");
      return;
    }

    console.log("[Queue] Iniciando fila global com", ids.length, "clientes.");
    await storage.setGlobalQueue(ids, 0);
    setQueue(ids);
    setQueueIndex(0);

    await updateData({
      ...INITIAL_DATA,
      searchContractId: ids[0]
    });
    setQueueInput("");
    setShowQueueModal(false);
    sgp.autoSearchContract(ids[0]);
  }, [queueInput, updateData]);

  const handleNextInQueue = useCallback(async () => {
    if (isProcessing.current) return;

    if (queue && queueIndex + 1 < queue.length) {
      const nextIndex = queueIndex + 1;
      const nextId = queue[nextIndex];
      console.log("[Queue] Indo para o próximo contrato (Global):", nextId);

      await storage.setGlobalQueue(queue, nextIndex);
      setQueueIndex(nextIndex);

      await updateData({
        ...INITIAL_DATA,
        searchContractId: nextId,
        status: 'idle',
        completedSteps: []
      });

      sgp.autoSearchContract(nextId);
    } else {
      toast.success("Fila finalizada! Parabéns pelo trabalho. 🚀");
      await storage.clearGlobalQueue();
      setQueue([]);
      setQueueIndex(0);
      await updateData({
        status: 'idle',
        completedSteps: []
      });
    }
  }, [queue, queueIndex, updateData]);

  const handleClearQueue = useCallback(async () => {
    await storage.clearGlobalQueue();
    setQueue([]);
    setQueueIndex(0);
    toast.info("Fila limpa.");
  }, []);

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
    // Safeguard: Check for offline status before starting
    const offlineBadge = isOfflineElement(document);

    if (offlineBadge) {
      toast.error("Cliente OFFLINE! Migração não pode ser iniciada automaticamente.", 10000);
      return;
    }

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

    // Se solicitado o reset (clique no botão manual), limpamos o estado para a próxima migração
    if (shouldReset && !customData) {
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

    // 2. LIMPEZA E REDIRECIONAMENTO DA ORIGEM (.35) - Apenas se estivermos NAVEGANDO na aba atual
    if (isOrigem && active) {
      setTimeout(async () => {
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

        // 2. Reset do Storage para esta aba (Prepara para o próximo cliente)
        if (isFullyAutomatic || shouldReset) {
          await storage.clearMigrationData();
          setData(INITIAL_DATA);
        }

        // 3. Bloqueia re-automação imediata se continuarmos na mesma página
        lastFinishedUrl.current = window.location.href;

        // SÓ desativa se NÃO for automação total (no modo total queremos que continue pronto)
        if (!isFullyAutomatic) {
          setIsEnabled(false);
          toast.info("Origem limpa. Continue a ativação no servidor .53.");
        } else {
          if (autoNextInQueue && queue && queue.length > 0 && queueIndex < queue.length - 1) {
            toast.success("Enviado! Carregando próximo cliente da fila...", 3000);
            isProcessing.current = false; // Importante: Resetar o lock para permitir o salto da fila
            handleNextInQueue();
          } else {
            toast.success("Pronto para o próximo cliente!");
          }
        }
      }, 1500);
    }
  }, [data, updateData, handleNextInQueue, autoNextInQueue, queue, queueIndex, isFullyAutomatic]);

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
      handleOpenDestinoSearch(false, false, finalData);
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
      // 1. Lógica Global: Rodar apenas se habilitado
      if (!isMasterEnabled || !isEnabled) return;

      const activeScreen = detectScreen();

      // NOVO: Bloqueio Global p/ Idle - Se não houver migração ativa, ignora toda a lógica de automação de passos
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
        console.log("[Sidebar] URL mudou. Resetando trava de processamento.");
        isProcessing.current = false;
        delete (window as any)._login_warned_1;
        delete (window as any)._offline_warned;
        delete (window as any)._status_warned;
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

      // Bloqueio de Segurança: Não rodar automação se a aba não pertencer ao cliente atual
      if (data.status !== "idle" && data.status !== "collecting" && !isCorrectTab(data)) {
        return;
      }

      // NOVO: Automação Total - Iniciar migração automaticamente na tela de serviço com timer
      if (isEnabled && isMasterEnabled && isFullyAutomatic && activeScreen === "origem_servico" && data.status === "idle" && !isProcessing.current && lastFinishedUrl.current !== window.location.href) {
        const currentLogin = (document.querySelector(SELECTORS.origem.login) as HTMLElement)?.innerText.trim() || "";

        if (currentLogin.endsWith("1")) {
          if (!window.hasOwnProperty('_login_warned_1')) {
            console.log("[Sidebar] Login já termina com '1'. Ignorando automação total para segurança.");
            (window as any)._login_warned_1 = true;
            toast.warning("Automação pausada: Login já termina com '1'.", 5000);
          }
          return;
        }

        // VERIFICAÇÃO DE STATUS ONLINE NO SGP
        const isCurrentOffline = isOfflineElement(document);
        if (isOffline !== isCurrentOffline) {
          setIsOffline(isCurrentOffline);
        }

        if (isCurrentOffline) {
          if (!window.hasOwnProperty('_offline_warned')) {
            console.log("[Sidebar] Cliente OFFLINE detectado. Cancelando automação automática.");
            (window as any)._offline_warned = true;
            toast.error("Cliente OFFLINE! Automação automática cancelada por segurança.", 10000);
          }
          return;
        }

        if (disableAutoStartTimer) {
          console.log("[Sidebar] Automação TOTAL: Timer desativado. Iniciando migração imediatamente...");
          handleStartMigration();
          return;
        }

        if (!window.hasOwnProperty('_start_migration_timer_started')) {
          (window as any)._start_migration_timer_started = Date.now();
          setStartMigrationCountdown(2);
        } else {
          const now = Date.now();
          const started = (window as any)._start_migration_timer_started;
          const elapsed = Math.floor((now - started) / 1000);
          const remaining = Math.max(0, 2 - elapsed);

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

      // NOVO: Auto-entrar no contrato após busca por ID/Contrato (.35)
      if (activeScreen === "origem_servico_list" && !isProcessing.current && workMode === "migration") {
        const urlParams = new URLSearchParams(window.location.search);
        const shouldAutoEnter = urlParams.get("ext_auto_enter") === "true";
        const searchId = urlParams.get("id") || urlParams.get("contrato");

        if (shouldAutoEnter || searchId) {
          const links = Array.from(document.querySelectorAll('a[href*="/admin/servicos/internet/"]')) as HTMLElement[];
          const detailLinks = links.filter(l => l.getAttribute("href")?.match(/\/internet\/\d+\//));

          if (detailLinks.length === 1) {
            const targetLink = detailLinks[0];
            const row = targetLink.closest('tr');

            // Verifica se este item específico na lista está offline
            const isOffline = isOfflineElement(row);

            if (isOffline) {
              if (!window.hasOwnProperty('_offline_warned_list')) {
                console.log("[Sidebar] Cliente único encontrado na lista, mas está OFFLINE. Ignorando auto-enter.");
                (window as any)._offline_warned_list = true;
                toast.warning("Cliente único encontrado, mas está OFFLINE. Entre manualmente se desejar prosseguir.");
              }
            } else {
              console.log("[Sidebar] Resultado único encontrado após busca. Entrando automaticamente...");
              isProcessing.current = true;
              targetLink.click();
            }
          } else if (detailLinks.length > 1 && searchId) {
            const exactMatch = detailLinks.find(l => l.getAttribute("href")?.includes(`/${searchId}/`));
            if (exactMatch) {
              const row = exactMatch.closest('tr');
              const isOffline = isOfflineElement(row);

              if (isOffline) {
                if (!window.hasOwnProperty('_offline_warned_list')) {
                  (window as any)._offline_warned_list = true;
                  toast.warning("Contrato encontrado, mas está OFFLINE. Entre manualmente se desejar prosseguir.");
                }
              } else {
                console.log("[Sidebar] Resultado exato encontrado. Entrando...");
                isProcessing.current = true;
                exactMatch.click();
              }
            }
          }
        }
      }

      // NOVO: Auto-clicar na aba Contratos e entrar no contrato correto (.35)
      if (activeScreen === "origem_cliente" && !isProcessing.current && workMode === "migration") {
        const urlParams = new URLSearchParams(window.location.search);
        const searchId = urlParams.get("id") || urlParams.get("contrato") || (data as any).searchContractId;

        if (searchId) {
          const tabContratos = document.querySelector('a#contratosdo, a[href="#contratos"]') as HTMLElement;
          if (tabContratos) {
            const li = tabContratos.closest("li");
            const isTabActive = li?.classList.contains("ui-tabs-active") || li?.classList.contains("ui-state-active");

            if (!isTabActive) {
              console.log("[Sidebar] Clicando na aba Contratos...");
              tabContratos.click();
            } else {
              const rows = Array.from(document.querySelectorAll("#contratos table tbody tr, #contratos tbody tr")) as HTMLElement[];
              const targetRow = rows.find(row => {
                const cells = Array.from(row.querySelectorAll("td"));
                return cells.some(cell => cell.textContent?.trim() === String(searchId));
              });

              if (targetRow) {
                // Verifica se há contrato vinculado (Bloqueio solicitado pelo usuário)
                const hasLinkedContract = targetRow.textContent?.includes("Contrato:");
                if (hasLinkedContract) {
                  if (!isLinkedContractDetected) setIsLinkedContractDetected(true);
                  if (!window.hasOwnProperty('_linked_warned')) {
                    (window as any)._linked_warned = true;
                    toast.error("⚠️ ALERTA: Contrato VINCULADO detectado! Verifique antes de prosseguir.", 10000);
                  }
                  return; // BLOQUEIA AUTOMAÇÃO
                } else if (isLinkedContractDetected) {
                  setIsLinkedContractDetected(false);
                }

                // Verifica se este contrato específico na tabela está offline
                const isOffline = isOfflineElement(targetRow);

                if (isOffline) {
                  if (!window.hasOwnProperty('_offline_warned_list')) {
                    console.log("[Sidebar] Contrato encontrado na tabela, mas está OFFLINE. Ignorando auto-enter.");
                    (window as any)._offline_warned_list = true;
                    toast.warning("Contrato encontrado, mas está OFFLINE no servidor .35. Entre manualmente se desejar prosseguir.");
                  }
                } else {
                  const link = targetRow.querySelector('a[href*="/admin/servicos/internet/"]') as HTMLElement;
                  if (link) {
                    console.log("[Sidebar] Contrato encontrado na tabela. Acessando serviço...");
                    isProcessing.current = true;
                    link.click();
                  }
                }
              }
            }
          }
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

      if (activeScreen === "origem_contrato_cancel" && data.status === "confirming") {
        const isAlreadyCancelled = (data.completedSteps || []).includes("cancel_contract");
        const bodyTextLow = document.body.innerText.toLowerCase();
        const hasFidelidadeWarning = bodyTextLow.includes("fidelidade") ||
          bodyTextLow.includes("plano de conta") ||
          bodyTextLow.includes("multa");

        if (!isAlreadyCancelled || hasFidelidadeWarning) {
          console.log("[Sidebar] Tela de cancelamento detectada (ou aviso de fidelidade). Disparando handleCancel...");
          handleCancel();
          clearInterval(interval);
        }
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
        (activeScreen === "destino_servico" || activeScreen === "destino_servico_info" || activeScreen === "destino_cliente" || activeScreen === "destino_cliente_list") &&
        (data.completedSteps || []).includes("find_client_destino") &&
        !(data.completedSteps || []).includes("activate_client")) {

        // Se estiver na tela de CLIENTE (aba contratos), tenta entrar no contrato de internet
        if (isEnabled && isMasterEnabled && (activeScreen === "destino_cliente" || activeScreen === "destino_cliente_list") && !isProcessing.current) {
          const links = Array.from(document.querySelectorAll('a[href*="/admin/servicos/internet/"], a[href*="/admin/servicos/internet/detail/"], a[href*="/admin/contrato/"]')) as HTMLElement[];
          const targetLink = findContractLink(links, data);
          if (targetLink) {
            console.log("[Sidebar] Automação: Entrando no contrato de internet encontrado...");
            isProcessing.current = true;
            targetLink.click();
            return; // Sai desta execução do interval para esperar a nova página
          }
        }

        // Se estiver na tela de SERVIÇO, verifica se já está ativo ou clica para ativar
        if (activeScreen === "destino_servico" || activeScreen === "destino_servico_info") {
          const statusText = currentServiceStatus;

          if (statusText === 'inativo' || statusText === 'desativado') {
            if (!window.hasOwnProperty('_status_warned')) {
              (window as any)._status_warned = true;
              toast.warning("⚠️ Atenção: Cliente INATIVO no destino. É necessário ativar antes de provisionar.");
            }
            // Auto-ativar se configurado
            if (isFullyAutomatic && !isProcessing.current && !(data.completedSteps || []).includes("activate_client")) {
              const btn = document.querySelector('a[href*="/status/add/"]') as HTMLElement;
              if (btn) {
                console.log("[AutoConfirm] Navegando para Ativação...");
                btn.click();
              }
            }
            return;
          }

          const btn = document.querySelector('a[href*="/status/add/"]') ||
            Array.from(document.querySelectorAll('a.button.green, a.button')).find(el => el.textContent?.includes("Status"));

          if (isEnabled && isMasterEnabled && btn && !isProcessing.current && isFullyAutomatic) {
            console.log("[Sidebar] Automação (Full): Tela de serviço detectada. Iniciando ativação...");
            isProcessing.current = true;
            updateData({ status: "destino_ativando" }).then(async () => {
              await clickOrSimulate(btn as HTMLElement, "Iniciar Ativação", "a[href*='/status/add/']");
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
          } else if (isEnabled && isMasterEnabled && isFullyAutomatic && activeScreen === "destino_fttx" && !isProcessing.current) {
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
        if (isEnabled && isMasterEnabled && activeScreen === "destino_onu_tl1" && isFullyAutomatic && !isProcessing.current) {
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
        } else if (isEnabled && isMasterEnabled && activeScreen === "destino_servico_info") {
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
        } else if (isEnabled && isMasterEnabled && !isProcessing.current && (activeScreen === "destino_servico" || activeScreen === "destino_fttx")) {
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
      if (isEnabled && isMasterEnabled && activeScreen === "origem_cliente" && (data.completedSteps || []).includes("cancel_contract") && !(data.completedSteps || []).includes("change_login") && data.loginOriginal) {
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
      if (isEnabled && isMasterEnabled && activeScreen === "origem_cliente" && (data.completedSteps || []).includes("change_login") && !(data.completedSteps || []).includes("deauth_onu") && data.loginOriginal) {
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
      if (isEnabled && isMasterEnabled && activeScreen === "destino_status_add" && data.status === "destino_ativando") {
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

      // AUTO-PRÓXIMO DA FILA: Redirecionamento da fila para o servidor .35
      // Se estivermos no .35 e o descadastro (último passo da origem) foi concluído, 
      // e o lock estiver livre (pós-reload), pula para o próximo cliente.
      if (autoNextInQueue && window.location.host.includes("35") && (data.completedSteps || []).includes("deauth_onu" as StepId) && !isProcessing.current && queue && queue.length > 0 && queueIndex < queue.length - 1) {
        handleNextInQueue();
      }

      // AUTO-CONFIRMAÇÃO: Se o modo estiver ativo e estivermos em uma tela de confirmação
      if (autoConfirm && !isProcessing.current && data.status !== 'idle') {
        if (screen === "origem_servico" && data.status === "collecting") {
          if (!window.hasOwnProperty('_auto_confirm_timer')) {
            (window as any)._auto_confirm_timer = true;
            toast.info("Auto-Confirmando dados em 3s...", 3000);
            setTimeout(() => {
              delete (window as any)._auto_confirm_timer;
              handleConfirmGathered();
            }, 3000);
          }
        } else if (screen === "destino_auth_onu" && provisionCountdown === 0 && !(data.completedSteps || []).includes("auth_onu")) {
          const btn = document.querySelector(SELECTORS.destinoAuth.btnCadastrar) as HTMLElement;
          if (btn) {
            console.log("[AutoConfirm] Clicando em Confirmar Cadastro...");
            const completed = Array.from(new Set([...(data.completedSteps || []), "auth_onu"])) as StepId[];
            updateData({
              completedSteps: completed,
              status: "destino_provisionando"
            });
          await clickOrSimulate(btn, "Confirmar Descadastro", "button.confirm, .swal2-confirm");
          }
        } else if (screen === "destino_ip_add" && data.ip && (data.completedSteps || []).includes("activate_client") && !(data.completedSteps || []).includes("set_fixed_ip")) {
          // Auto-preenchimento de IP se estiver no modo auto-confirm
          console.log("[AutoConfirm] Preenchendo IP Fixo...");
          handleSetFixedIp();
        } else if ((screen === "destino_servico" || screen === "destino_ip_add" || screen === "destino_servico_info") && autoConfirm && !isProcessing.current && (data.completedSteps || []).includes("activate_client") && (!data.ip || (data.completedSteps || []).includes("set_fixed_ip")) && !(data.completedSteps || []).includes("auth_onu")) {
          // Após Ativar (e Setar IP se houver), inicia busca da OLT/Serial automaticamente
          console.log("[AutoConfirm] Iniciando busca de OLT/Serial automaticamente...");
          handleSearchOnu();
        } else if ((screen === "destino_servico" || screen === "destino_ip_add" || screen === "destino_servico_info") && autoConfirm && !isProcessing.current && !(data.completedSteps || []).includes("activate_client")) {
          // Auto-navegar para tela de Ativação no .53
          const btn = document.querySelector('a[href*="/status/add/"]') as HTMLElement;
          if (btn) {
            console.log("[AutoConfirm] Navegando para Ativação...");
          await clickOrSimulate(btn, "Confirmar Descadastro (OK)", "button.confirm, .swal2-confirm");
          }
        } else if (screen === "destino_status_add" && autoConfirm && !isProcessing.current && !(data.completedSteps || []).includes("activate_client")) {
          // Auto-confirmar Ativação no .53
          console.log("[AutoConfirm] Executando Ativação automática...");
          handleActivate();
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



  const handleConfirmGathered = useCallback(async () => {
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
  }, [data.serial, data.completedSteps, data.timestamp, updateData]);

=======
>>>>>>> Stashed changes
  // Listener para Atalhos de Teclado
  useEffect(() => {
    const controller = new AbortController();
    const handleKeydown = async (e: KeyboardEvent) => {
<<<<<<< Updated upstream
=======
      const activeEl = document.activeElement;

>>>>>>> Stashed changes
      // 1. Alt + Enter para Confirmar Dados (Origem ou Destino)
      if (e.altKey && e.key === 'Enter') {
        if (screen === "origem_servico" && data.status === "collecting") {
          console.log("[Shortcut] Confirmando dados da coleta (Alt+Enter)...");
          handleConfirmGathered();
        } else if (screen === "destino_auth_onu" && provisionCountdown === 0) {
          console.log("[Shortcut] Confirmando cadastro no destino (Alt+Enter)...");
          const btn = document.querySelector(SELECTORS.destinoAuth.btnCadastrar) as HTMLElement;
          if (btn) {
            const completed = Array.from(new Set([...(data.completedSteps || []), "auth_onu"])) as StepId[];
            updateData({
              completedSteps: completed,
              status: "destino_provisionando"
            });
          await clickOrSimulate(btn, "Salvar Edição ONU", "input[type='submit']");
          }
        }
      }
<<<<<<< Updated upstream
=======

      // Evitar atalhos se o foco estiver em campos de texto, inputs ou select
      if (activeEl && (
        activeEl.tagName === 'INPUT' ||
        activeEl.tagName === 'TEXTAREA' ||
        activeEl.tagName === 'SELECT' ||
        activeEl.getAttribute('contenteditable') === 'true'
      )) {
        return;
      }

      // 2. Atalhos Numéricos (1 a 9)
      if (!e.altKey && !e.ctrlKey && !e.metaKey && e.key >= '1' && e.key <= '9') {
        const digit = e.key;

        const host = document.querySelector('#sgp-migration-ext-root');
        const root = host?.shadowRoot;
        if (!root) {
          console.error("[Shortcut Debug] ShadowRoot de '#sgp-migration-ext-root' não encontrado!");
          return;
        }

        const buttons = Array.from(root.querySelectorAll('button')) as HTMLButtonElement[];

        const targetBtn = buttons.find(btn => {
          const txt = btn.textContent || "";
          // Verifica se contém o número seguido de ponto (Ex: "1.", "2.", "3.")
          return txt.includes(`${digit}.`) || txt.includes(`${digit} .`);
        });

        if (targetBtn) {
          if (targetBtn.disabled) {
            console.warn(`[Shortcut Debug] Botão encontrado para a tecla ${digit} está DESABILITADO:`, targetBtn.textContent);
          } else {
            console.log(`[Shortcut Debug] ✅ EXECUTANDO CLICK na tecla ${digit}:`, targetBtn.textContent);
            e.preventDefault();
            targetBtn.click();
          }
        }
      }
>>>>>>> Stashed changes
    };

    window.addEventListener('keydown', handleKeydown, { signal: controller.signal });
    return () => controller.abort();
  }, [screen, data.status, data.completedSteps, provisionCountdown, handleConfirmGathered, updateData]);

<<<<<<< Updated upstream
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

=======
  const handleCopyReportToClipboard = useCallback(async () => {
    const reports = await storage.getCompletedReports();
    if (reports.length === 0) {
      toast.info("Nenhum relatório de migração concluída disponível.");
      return;
    }
    
    // Formata cada linha como TSV: ContratoID \t Nome \t Status \t Vencimento \t STATUS DA MIGRAÇÃO
    const textLines = reports.map(r => 
      `${r.contratoId}\t${r.nome}\t${r.status}\t${r.vencimento}\t${r.statusMigracao}`
    );
    const clipText = textLines.join("\n");
    
    try {
      await navigator.clipboard.writeText(clipText);
      toast.success(`${reports.length} concluídos copiados! Pressione Ctrl+V na planilha.`);
    } catch (err) {
      toast.error("Falha ao copiar para a área de transferência.");
    }
  }, []);

  const handleClearCompletedReports = useCallback(async () => {
    if (window.confirm("Deseja realmente limpar a lista de relatórios concluídos?")) {
      await storage.clearCompletedReports();
      toast.info("Lista de relatórios limpa.");
    }
  }, []);
>>>>>>> Stashed changes

  const handleToggleStep = async (id: StepId) => {
    const isDone = (data.completedSteps || []).includes(id);
    let newSteps: StepId[];
    let newStatus = data.status;

    if (isDone) {
      newSteps = data.completedSteps.filter((s) => s !== id);
      // Sincronização de Status ao desmarcar
      if (id === "collect") newStatus = "idle";
      if (id === "activate_client") newStatus = "destino_ready";
      if (id === "auth_onu") newStatus = "destino_ready";
    } else {
      newSteps = [...data.completedSteps, id];
      // Sincronização de Status ao marcar manualmente
      if (id === "collect") newStatus = "collecting";
      if (id === "auth_onu") newStatus = "destino_provisionando";
    }

    await updateData({ 
      completedSteps: Array.from(new Set(newSteps)) as StepId[],
      status: newStatus 
    });
  };

  const handleReset = async () => {
    if (window.confirm("Deseja realmente limpar todos os dados e reiniciar o fluxo?")) {
      await storage.clearMigrationData();
      setData(INITIAL_DATA);
      isProcessing.current = false;
      toast.info("Fluxo reiniciado com sucesso.");
    }
  };

  const handleIncrement = async (_manual = false) => {
    const newCount = count + 1;
    setCount(newCount);
    await storage.setMigrationCount(newCount);
  };

  const handleFinishAndReset = async (shouldClose = true) => {
    // Calcular tempo decorrido
    const durationMs = Date.now() - data.timestamp;
    const durationSec = Math.floor(durationMs / 1000);

    if (durationSec > 10 && durationSec < 600) {
      const newStats = {
        totalSeconds: stats.totalSeconds + durationSec,
        count: stats.count + 1
      };
      setStats(newStats);
      await storage.setMigrationStats(newStats);
    }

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

    await handleIncrement();
    toast.success("🚀 Migração concluída com sucesso!", 3000);

<<<<<<< Updated upstream
=======
    // Busca ID da fila desta aba (mesmo se data.searchContractId já foi limpo)
    const myQueueId = await getMyQueueId();
    if (myQueueId) {
      await updateQueueStatus(myQueueId, "concluido full");
    }

    const contractId = data.contratoIdOrigem || data.searchContractId || myQueueId || "---";
    const reportItem = {
      contratoId: contractId,
      nome: data.nomeCliente || "Cliente s/ nome",
      status: data.statusServico || "Ativo",
      vencimento: data.vencimento || "10",
      statusMigracao: "CONCLUIDA",
      timestamp: Date.now()
    };
    await storage.addCompletedReportItem(reportItem);

>>>>>>> Stashed changes
    await storage.clearMigrationData();
    setData(INITIAL_DATA);
    isProcessing.current = false;

    if (shouldClose) {
      setTimeout(() => {
        chrome.runtime.sendMessage({ type: "CLOSE_TAB" });
      }, 1500);
    }
  };

<<<<<<< Updated upstream
=======
  const handleFinishAndGoToComodato = async () => {
    // Calcular tempo decorrido
    const durationMs = Date.now() - data.timestamp;
    const durationSec = Math.floor(durationMs / 1000);

    if (durationSec > 10 && durationSec < 600) {
      const newStats = {
        totalSeconds: stats.totalSeconds + durationSec,
        count: stats.count + 1
      };
      setStats(newStats);
      await storage.setMigrationStats(newStats);
    }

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

    await handleIncrement();
    toast.success("🚀 Migração concluída com sucesso! Carregando Comodato...", 3000);

    // Busca ID da fila desta aba (mesmo se data.searchContractId já foi limpo)
    const myQueueId = await getMyQueueId();
    if (myQueueId) {
      await updateQueueStatus(myQueueId, "concluido full");
    }

    const contractId = data.contratoIdOrigem || data.searchContractId || myQueueId || "---";
    const reportItem = {
      contratoId: contractId,
      nome: data.nomeCliente || "Cliente s/ nome",
      status: data.statusServico || "Ativo",
      vencimento: data.vencimento || "10",
      statusMigracao: "CONCLUIDA",
      timestamp: Date.now()
    };
    await storage.addCompletedReportItem(reportItem);

    // Mudar modo para 'comodato' nas configurações
    await storage.setUiSettings({ currentMode: 'comodato' });
    setWorkMode('comodato');

    const baseUrlDestino = "http://201.158.20.53:8000";
    let clientIdDestino: string | null = null;

    // Método 1: Tentar puxar direto do DOM
    const clienteLink = document.querySelector('a[href*="/admin/cliente/"]') as HTMLAnchorElement;
    if (clienteLink) {
      const match = clienteLink.href.match(/\/cliente\/(\d+)/);
      if (match && match[1]) {
        clientIdDestino = match[1];
      }
    }

    // Método 2: Se for cliente antigo (ID do contrato < 20500), calcula via (+119899)
    if (!clientIdDestino && data.clienteIdOrigem && data.contratoIdOrigem) {
      const origClientId = Number(data.clienteIdOrigem);
      const origContractId = Number(data.contratoIdOrigem);
      if (!isNaN(origClientId) && !isNaN(origContractId) && origContractId < 20500) {
        clientIdDestino = String(origClientId + 119899);
      }
    }

    // Método 3: Fazer busca rápida por autocomplete
    if (!clientIdDestino) {
      let search = "";
      const rawDoc = (data.documentoCliente || "").trim();
      const rawLogin = (data.loginOriginal || data.loginAlterado || "").trim();
      const cpfRegex = new RegExp("(\\d{2}[.\\-/\\s]?\\d{3}[.\\-/\\s]?\\d{3}[.\\-/\\s]?\\d{4}[.\\-/\\s]?\\d{2})|(\\d{3}[.\\-/\\s]?\\d{3}[.\\-/\\s]?\\d{3}[.\\-/\\s]?\\d{2})");
      const cpfMatch = rawDoc.match(cpfRegex);

      if (cpfMatch) {
        search = cpfMatch[0].replace(/[.\-/]/g, "").trim();
      } else if (rawDoc && rawDoc.length > 5 && !rawDoc.includes(" ")) {
        search = rawDoc.replace(/[.\-/]/g, "").trim();
      } else {
        const loginClean = rawLogin.split(/\s+/)[0].replace(/[:]/g, "");
        search = loginClean;
      }

      if (search) {
        try {
          clientIdDestino = await sgp.findClientViaAutocomplete(search, baseUrlDestino, data.nomeCliente, data.documentoCliente);
        } catch (e) {
          console.error("Erro ao buscar cliente por autocomplete:", e);
        }
      }
    }

    // Método 4: Fallback ID calculado
    if (!clientIdDestino && data.clienteIdOrigem) {
      const origClientId = Number(data.clienteIdOrigem);
      if (!isNaN(origClientId)) {
        clientIdDestino = String(origClientId + 119899);
      }
    }

    // Preparar os dados de comodato no storage
    const comodatoData = {
      ...data,
      status: 'idle' as const,
      completedSteps: []
    };

    await storage.setMigrationData(comodatoData);
    setData(comodatoData);
    isProcessing.current = false;

    // Redirecionar
    if (clientIdDestino) {
      window.location.href = `${baseUrlDestino}/admin/djadmin/?extra=estoque/comodato/add&cliente_id=${clientIdDestino}`;
    } else {
      window.location.href = `${baseUrlDestino}/admin/cliente/list/`;
    }
  };

>>>>>>> Stashed changes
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

<<<<<<< Updated upstream
  const handleSetFixedIp = useCallback(async () => {
    if (isProcessing.current) return;

    // Segurança: Garantir que o cliente já foi ativado antes de setar IP
    if (!(data.completedSteps || []).includes("activate_client")) {
      console.warn("[SGP] Tentativa de setar IP antes de ativar o cliente. Ignorado.");
      return;
    }

    const input = document.querySelector(SELECTORS.destinoIp.ip) as HTMLInputElement;
    if (input && data.ip) {
      isProcessing.current = true;
      toast.info("Setando IP Fixo...");

      // Usar a ponte do Main World para garantir que o SGP/jQuery processe a mudança
      window.dispatchEvent(new CustomEvent('SGP_SELECT2_SET_VALUE', { 
        detail: { selector: SELECTORS.destinoIp.ip, value: data.ip } 
      }));

      setTimeout(async () => {
        const btn = document.querySelector(SELECTORS.destinoIp.btnSave) as HTMLElement;
        if (btn) {
          const newSteps = Array.from(new Set([...(data.completedSteps || []), "set_fixed_ip"])) as StepId[];
          await updateData({ completedSteps: newSteps });
          await clickOrSimulate(btn, "Salvar IP Fixo", SELECTORS.destinoIp.btnSave);
        } else {
          toast.error("Botão de Salvar IP não encontrado.");
          isProcessing.current = false;
        }
      }, 800);

      // Segurança: Destrava após 6s se a página não recarregar
      setTimeout(() => { isProcessing.current = false; }, 6000);
    } else {
      if (screen === "destino_ip_add" || document.querySelector(SELECTORS.destinoIp.ip)) {
        toast.error("Campo de IP não encontrado ou sem IP coletado.");
      }
    }
  }, [data.ip, data.completedSteps, screen, updateData]);

  const handleSearchOnu = useCallback(async () => {
    if (isProcessing.current) return;
    isProcessing.current = true;
    setIsSearchingOnu(true);
    toast.info("Iniciando busca de OLT e Serial...");

    // Timer de segurança: Se em 30s não terminar, libera a trava por garantia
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
        // Pequena espera após selecionar OLT para a tabela carregar via AJAX
        await new Promise(r => setTimeout(r, 1500));
        const found = await sgp.searchAndClickOnu(data.serial);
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
  }, [data.serial, data.oltId, updateData]);

  const isSensitiveModel = (data.serial || "").toUpperCase().startsWith("FHTT") || (data.serial || "").toUpperCase().startsWith("NBEL");

  const steps: { id: StepId; label: string }[] = [
    { id: "collect" as StepId, label: "Coleta de dados" },
    { id: "cancel_contract" as StepId, label: "Cancelar contrato no .35" },
    { id: "change_login" as StepId, label: "Alterar login no .35" },
    ...(!isSensitiveModel ? [{ id: "edit_onu" as StepId, label: "Editar ONU no .35" }] : []),
    { id: "deauth_onu" as StepId, label: "Descadastrar ONU no .35" },
    { id: "find_client_destino" as StepId, label: "Encontrar cliente no .53" },
    { id: "activate_client" as StepId, label: "Ativar o cliente no .53" },
    ...(data.ip ? [{ id: "set_fixed_ip" as StepId, label: "Setar IP Fixo no .53" }] : []),
    { id: "auth_onu" as StepId, label: "Provisionar no .53" },
    ...(!isSensitiveModel ? [{ id: "tl1" as StepId, label: "Comando TL1 (Alcatel)" }] : []),
    { id: "check_online" as StepId, label: "Verificar Conexão (Online)" }
  ];

  const isDestino = window.location.host.includes("53");

  // Sincronização inteligente: Se chegamos em um passo avançado no destino, marca os anteriores como concluídos
  if (isDestino && (data.completedSteps || []).length > 0) {
    const lastDestinoStep = (data.completedSteps || []).reverse().find(id =>
      id === "find_client_destino" || id === "activate_client" || id === "auth_onu" || id === "tl1" || id === "set_fixed_ip"
    );

    if (lastDestinoStep) {
      const stepIndex = steps.findIndex(s => s.id === lastDestinoStep);
      const prevStepsToMark = steps.slice(0, stepIndex).filter(s =>
        (s.id === "find_client_destino" || s.id === "activate_client" || s.id === "auth_onu") &&
        !(data.completedSteps || []).includes(s.id)
      );

      if (prevStepsToMark.length > 0) {
        const updatedSteps = Array.from(new Set([...(data.completedSteps || []), ...prevStepsToMark.map(s => s.id)])) as StepId[];
        updateData({ completedSteps: updatedSteps });
      }
    }
  }

  // Cálculo inteligente da etapa atual (Andamento ⏳)
  let currentStepId = steps.find((s) => !(data.completedSteps || []).includes(s.id))?.id;

  // Overrides baseados na tela ativa para garantir feedback visual de "Andamento"
  if (screen === "destino_onu_tl1") currentStepId = "tl1";
  if (screen === "destino_status_add") currentStepId = "activate_client";
  if (screen === "origem_contrato_cancel") currentStepId = "cancel_contract";
  if (screen === "origem_login_change") currentStepId = "change_login";
  if (screen === "origem_onu_edit") currentStepId = "edit_onu";
  if (screen === "destino_fttx") currentStepId = "tl1";
  if (screen === "destino_ip_add" && data.ip && !(data.completedSteps || []).includes("set_fixed_ip")) currentStepId = "set_fixed_ip";

  // Se estamos no destino, qualquer passo que seja da ORIGEM não pode ficar como "Andamento" (Stale data)
  if (isDestino && currentStepId && currentStepId.toString().includes("origem_") ||
    (currentStepId === "cancel_contract" || currentStepId === "change_login" || currentStepId === "edit_onu" || currentStepId === "deauth_onu")) {
    // Se estamos no destino mas aponta passo da origem como andamento, o andamento real é o primeiro do destino
    currentStepId = steps.find(s => s.id.startsWith("find_client_") || s.id === "activate_client" || s.id === "auth_onu")?.id;
  }

  const currentStep = currentStepId;

=======
>>>>>>> Stashed changes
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
            onClick={() => setShowSettings(!showSettings)}
            title="Configurações Extras"
            style={{
              position: "absolute",
              right: 10,
              background: showSettings ? "rgba(255,255,255,0.1)" : "transparent",
              color: "var(--sgp-text-muted)",
              border: `1px solid var(--sgp-border)`,
              padding: "4px 6px",
              borderRadius: "4px",
              fontWeight: "bold",
              fontSize: "0.65rem",
              cursor: "pointer",
              transition: "all 0.2s"
            }}
          >
            ⚙️
          </button>

          <h1
            className={`sgp-sidebar-title ${isFullyAutomatic ? 'sgp-sidebar-title-auto' : ''}`}
            style={{ opacity: isEnabled ? 1 : 0.5 }}
          >
            Nexus SGP {isFullyAutomatic && "🚀"}
          </h1>

          {(activeTabs > 0 || finishedTabs > 0) && (
            <div style={{
              position: 'absolute',
              bottom: 4,
              left: 0,
              right: 0,
              display: 'flex',
              justifyContent: 'center',
              gap: '8px',
              whiteSpace: 'nowrap',
              pointerEvents: 'none',
              zIndex: 10
            }}>
              {activeTabs > 0 && (
                <div style={{
                  fontSize: '9px',
                  background: 'rgba(166, 227, 161, 0.12)',
                  color: '#a6e3a1',
                  padding: '2px 8px',
                  borderRadius: '10px',
                  border: '1px solid rgba(166, 227, 161, 0.3)',
                  fontWeight: '800',
                  letterSpacing: '0.4px',
                  boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  animation: 'sgp-pulse 2s infinite'
                }}>
                  <span style={{ width: '5px', height: '5px', backgroundColor: '#a6e3a1', borderRadius: '50%' }}></span>
                  MIGRANDO: {activeTabs}
                </div>
              )}
              {finishedTabs > 0 && (
                <div style={{
                  fontSize: '9px',
                  background: 'rgba(137, 180, 250, 0.12)',
                  color: '#89b4fa',
                  padding: '2px 8px',
                  borderRadius: '10px',
                  border: '1px solid rgba(137, 180, 250, 0.3)',
                  fontWeight: '800',
                  letterSpacing: '0.4px',
                  boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px'
                }}>
                  <span>✅</span>
                  PRONTAS: {finishedTabs}
                </div>
              )}
            </div>
          )}
        </div>

        <SidebarSettings 
          showSettings={showSettings}
          setShowSettings={setShowSettings}
          isSimulationMode={isSimulationMode}
          toggleSimulation={toggleSimulation}
          disableOltAltoAlert={disableOltAltoAlert}
          setDisableOltAltoAlert={setDisableOltAltoAlert}
          showDataPreview={showDataPreview}
          setShowDataPreview={setShowDataPreview}
          isDeveloperMode={isDeveloperMode}
          showWorkPace={showWorkPace}
          setShowWorkPace={setShowWorkPace}
          isFullyAutomatic={isFullyAutomatic}
          setIsFullyAutomatic={setIsFullyAutomatic}
          disableAutoStartTimer={disableAutoStartTimer}
          setDisableAutoStartTimer={setDisableAutoStartTimer}
          autoNextInQueue={autoNextInQueue}
          setAutoNextInQueue={setAutoNextInQueue}
          autoConfirm={autoConfirm}
          setAutoConfirm={setAutoConfirm}
        />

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
          {workMode === 'menu' && (
            <div className="sgp-menu animate-fade" style={{ padding: '20px 12px' }}>
              <div style={{ textAlign: 'center', marginBottom: 24 }}>
                <h3 style={{ margin: 0, color: 'var(--sgp-accent)', fontSize: '1.2rem', fontWeight: '800' }}>NEXUS SGP</h3>
                <p style={{ margin: '4px 0 0 0', opacity: 0.6, fontSize: '0.75rem' }}>Selecione o módulo de trabalho</p>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <button
                  className="sgp-btn sgp-btn-primary"
                  style={{
                    height: 80,
                    fontSize: '0.95rem',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                    background: 'linear-gradient(135deg, var(--sgp-accent), #74c7ec)',
                    color: '#11111b',
                    fontWeight: 'bold',
                    boxShadow: '0 4px 15px rgba(137, 180, 250, 0.2)'
                  }}
                  onClick={async () => {
                    setWorkMode('migration');
                    const settings = await storage.getUiSettings();
                    setIsFullyAutomatic(!!settings.isFullyAutomatic);
                    setAutoConfirm(!!settings.autoConfirm);
                    await storage.setUiSettings({ currentMode: 'migration' });
                  }}
                >
                  <span style={{ fontSize: '1.5rem' }}>🚀</span>
                  Migração de Login (.35 ➔ .53)
                </button>

                {isDeveloperMode && (
                  <button
                    className="sgp-btn sgp-menu-btn-large success-grad"
                    onClick={async () => {
                      setWorkMode('migration_auto');
                      setIsFullyAutomatic(true);
                      setAutoConfirm(true);
                      setAutoNextInQueue(false);
                      await storage.setUiSettings({
                        currentMode: 'migration_auto',
                        isFullyAutomatic: true,
                        autoConfirm: true,
                        autoNextInQueue: false
                      });
                    }}
                  >
                    <span className="sgp-menu-btn-large-icon">🤖</span>
                    Migrar 1 por 1 Automático
                  </button>
                )}

                <button
                  className="sgp-btn sgp-btn-secondary"
                  style={{
                    height: 80,
                    fontSize: '0.95rem',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                    background: 'rgba(255,255,255,0.05)',
                    border: '1px solid rgba(255,255,255,0.1)'
                  }}
                  onClick={async () => {
                    setWorkMode('comodato');
                    await storage.setUiSettings({ currentMode: 'comodato' });
                  }}
                >
                  <span style={{ fontSize: '1.5rem' }}>📦</span>
                  Cadastrador de Comodato
                </button>
              </div>

              <div style={{ marginTop: 32, padding: 12, borderRadius: 8, background: 'rgba(0,0,0,0.2)', fontSize: '0.75rem', opacity: 0.8, textAlign: 'center' }}>
                💡 Você pode alternar entre os módulos a qualquer momento através do menu.
              </div>
            </div>
          )}

<<<<<<< Updated upstream
=======
          {workMode === 'servicos' && (
            <ServicosModule
              setWorkMode={setWorkMode}
            />
          )}

>>>>>>> Stashed changes
          {workMode === 'comodato' && (
            <ComodatoModule setWorkMode={setWorkMode} screen={screen} />
          )}

<<<<<<< Updated upstream
          {workMode === 'migration' && (
            <>
              <div className="sgp-migration-module animate-fade">
              {/* Cabeçalho do Módulo de Migração */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '4px 12px 16px 12px' }}>
                <span style={{ fontSize: '0.7rem', fontWeight: 'bold', color: 'var(--sgp-accent)', opacity: 0.8, textTransform: 'uppercase', letterSpacing: '1px' }}>
                  🚀 Módulo: Migração
                </span>
                {data.status === 'idle' && (
                  <button 
                    className="sgp-btn sgp-btn-secondary" 
                    style={{ padding: '4px 8px', fontSize: '0.65rem', width: 'auto', background: 'rgba(255,255,255,0.05)', opacity: 0.6 }}
                    onClick={async () => {
                      setWorkMode('menu');
                      await storage.setUiSettings({ currentMode: 'menu' });
                    }}
                  >
                    Mudar Módulo
                  </button>
                )}
              </div>
=======
          {(workMode === 'migration' || workMode === 'migration_auto') && (
            <MigrationModule
              setWorkMode={async (mode) => {
                setWorkMode(mode);
                if (mode === 'menu') {
                  const settings = await storage.getUiSettings();
                  setIsFullyAutomatic(!!settings.isFullyAutomatic);
                  setAutoConfirm(!!settings.autoConfirm);
                }
                await storage.setUiSettings({ currentMode: mode });
              }}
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
              showWorkPace={showWorkPace}
              isStatusVisible={isStatusVisible}
              startMigrationCountdown={startMigrationCountdown}
              provisionCountdown={provisionCountdown}
              showDataPreview={showDataPreview}
              isProcessing={isProcessing}
              hasSignal={hasSignal}
              isNavigatingToTl1={isNavigatingToTl1}
              setIsNavigatingToTl1={setIsNavigatingToTl1}
              refreshCountdown={refreshCountdown}
              hasOpticsData={hasOpticsData}
              hasTerminalError={hasTerminalError}
              isSearchingOnu={isSearchingOnu}
              isFullyAutomatic={isFullyAutomatic}
              currentServiceStatus={currentServiceStatus}
              isStepsVisible={isStepsVisible}
              setIsStepsVisible={setIsStepsVisible}
              setShowQueueModal={setShowQueueModal}
              queueInput={queueInput}
              setQueueInput={setQueueInput}
              skipResetOnu={skipResetOnu}
              completedReportsCount={completedReportsCount}
              handleCopyReport={handleCopyReportToClipboard}
              handleClearReports={handleClearCompletedReports}
>>>>>>> Stashed changes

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

              <SidebarHistory showHistory={showHistory} history={history} />
            </div>
          )}

          {data.status === 'idle' && showWorkPace && (
            <WorkPace currentCount={count} />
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

              <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 6 }}>
                <label style={{ fontSize: '0.7rem', fontWeight: 'bold', color: 'var(--sgp-accent)', opacity: 0.8 }}>
                  BUSCA RÁPIDA POR CONTRATO (.35)
                </label>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input
                    type="text"
                    placeholder="Nº do Contrato..."
                    value={searchContract}
                    onChange={(e) => setSearchContract(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        storage.setMigrationData({ ...data, searchContractId: searchContract });
                        sgp.autoSearchContract(searchContract);
                      }
                    }}
                    style={{
                      flex: 1,
                      background: 'rgba(0,0,0,0.2)',
                      border: '1px solid rgba(137, 180, 250, 0.3)',
                      borderRadius: '6px',
                      padding: '8px 10px',
                      color: '#fff',
                      fontSize: '0.85rem',
                      outline: 'none'
                    }}
                  />
                  <button
                    onClick={() => {
                      storage.setMigrationData({ ...data, searchContractId: searchContract });
                      sgp.autoSearchContract(searchContract);
                    }}
                    style={{
                      background: 'var(--sgp-accent)',
                      color: '#11111b',
                      border: 'none',
                      borderRadius: '6px',
                      padding: '0 12px',
                      fontWeight: 'bold',
                      cursor: 'pointer',
                      fontSize: '0.8rem'
                    }}
                  >
                    🔍
                  </button>
                </div>
              </div>

              {/* FILA DE MIGRAÇÃO (MODO DEV) */}
              {isDeveloperMode && (
                <div style={{ marginTop: 20, paddingTop: 16, borderTop: '1px dashed rgba(137, 180, 250, 0.2)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <label style={{ fontSize: '0.7rem', fontWeight: 'bold', color: 'var(--sgp-accent)', opacity: 0.8 }}>
                      FILA DE MIGRAÇÃO EM LOTE
                    </label>
                    {queue && queue.length > 0 && (
                      <span style={{ fontSize: '0.65rem', color: '#a6e3a1' }}>
                        {queueIndex + 1} / {queue.length}
                      </span>
                    )}
                  </div>

                  {(!queue || queue.length === 0) ? (
                    <button
                      onClick={() => setShowQueueModal(true)}
                      className="sgp-btn sgp-btn-secondary"
                      style={{ fontSize: '0.75rem', padding: '6px' }}
                    >
                      📥 Importar Lista de Clientes
                    </button>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          onClick={handleNextInQueue}
                          className="sgp-btn sgp-btn-success"
                          style={{ flex: 2, fontSize: '0.75rem', padding: '6px' }}
                        >
                          🚀 Iniciar: <b>{queue[queueIndex]}</b>
                        </button>
                        <button
                          onClick={handleClearQueue}
                          className="sgp-btn sgp-btn-error"
                          style={{ flex: 1, fontSize: '0.75rem', padding: '6px' }}
                        >
                          🗑️ Limpar
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* MODAL PARA IMPORTAR FILA */}
          <SidebarQueue
            showQueueModal={showQueueModal}
            setShowQueueModal={setShowQueueModal}
            queueInput={queueInput}
            setQueueInput={setQueueInput}
            handleStartQueue={handleStartQueue}
          />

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

          {/* Visualização Opcional: Ativada pelo toggle, exceto em locais onde já é exibida de forma fixa */}
          {showDataPreview && data.status !== 'idle' && 
            !(screen === "origem_servico" && data.status === "collecting") && 
            screen !== 'destino_auth_onu' && (
            <div className="animate-fade" style={{ marginBottom: 16 }}>
              <DataPreview data={data} onUpdate={updateData} />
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
          </div>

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
                disabled={isOffline}
                className={`sgp-btn ${isOffline ? 'sgp-btn-error' : 'sgp-btn-primary'}`}
                onClick={handleStartMigration}
                style={startMigrationCountdown > 0 && !isOffline ? {
                  border: '2px solid var(--sgp-accent)',
                  background: 'linear-gradient(45deg, var(--sgp-accent), #74c7ec)',
                  color: '#11111b',
                  fontWeight: '800'
                } : (isOffline ? { opacity: 0.8, cursor: 'not-allowed' } : {})}
              >
                {isOffline ? (
                  <>⚠️ Cliente OFFLINE</>
                ) : startMigrationCountdown > 0 ? (
                  <>⚡ Iniciando Automático em {startMigrationCountdown}s...</>
                ) : (
                  <>Iniciar Migração</>
                )}
              </button>
            )}

            {screen === "origem_servico" && data.status === "collecting" && (
              <>
                <DataPreview data={data} onUpdate={updateData} />
                <button className="sgp-btn sgp-btn-primary" onClick={handleConfirmGathered} title="Atalho: Alt + Enter">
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
              <>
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
              </>
            )}

            {screen === "origem_login_change" && (
              <div className="sgp-card animate-fade" style={{ border: '2px solid var(--sgp-accent)' }}>
                <div className="sgp-card-title">AÇÃO EM ANDAMENTO</div>
                <button className="sgp-btn sgp-btn-primary" onClick={handleChangeLogin}>
                  🚀 Executar Troca de Login (Automático)
                </button>
              </div>
            )}

            {(screen === "destino_servico" || screen === "destino_servico_info" || screen === "destino_ip_add" || screen === "destino_cliente" || screen === "destino_cliente_list" || screen === "destino_fttx" || screen === "destino_onu_tl1") && (data.status?.startsWith("destino_") || data.status === "origem_descadastrando") && !(data.completedSteps || []).includes("check_online") && (
              <div className="sgp-card sgp-action-card-destino">
                <div className="sgp-card-title">AÇÕES NO .53</div>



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


                  {/* NOVO: Setar IP Fixo logo após Ativação se houver IP coletado */}
                  {(data.completedSteps || []).includes("activate_client") && data.ip && !(data.completedSteps || []).includes("set_fixed_ip") && (
                    <button
                      className="sgp-btn sgp-btn-alert-pulse"
                      style={{ background: '#fab387', color: '#11111b', fontWeight: 'bold' }}
                      onClick={() => {
                        const hasField = document.querySelector(SELECTORS.destinoIp.ip);
                        if (hasField) {
                          handleSetFixedIp();
                        } else {
                          const url = `http://201.158.20.53:8000/admin/servicos/internet/${data.servicoIdDestino}/?tab=0`;
                          window.location.href = url;
                        }
                      }}
                    >
                      🌐 2. Setar IP Fixo ({data.ip})
                    </button>
                  )}


                  {/* Alerta de Cliente Inativo no Destino */}
                  {window.location.host.includes("53") && (currentServiceStatus === 'inativo' || currentServiceStatus === 'desativado') && (
                    <div className="sgp-alert sgp-alert-error animate-pulse" style={{ marginBottom: 12 }}>
                      ❌ CLIENTE INATIVO NO .53<br/>
                      Ative o cliente antes de provisionar.
                    </div>
                  )}

                  {/* Se Ativação concluída, mas Provisionamento não */}
                  {(data.completedSteps || []).includes("activate_client") && !(data.completedSteps || []).includes("auth_onu") && (
                    <button
                      disabled={isSearchingOnu || (window.location.host.includes("53") && (currentServiceStatus === 'inativo' || currentServiceStatus === 'desativado'))}
                      className={`sgp-btn sgp-btn-primary ${isSearchingOnu ? 'sgp-btn-loading' : ''}`}
                      onClick={handleSearchOnu}
                    >
                      {isSearchingOnu ? (
                        <>
                          <span className="sgp-spin">⚙️</span> Buscando OLT/Serial...
                        </>
                      ) : (
                        <>🛠️ {data.ip ? "3" : "2"}. Buscar OLT e Serial (Manual)</>
                      )}
                    </button>
                  )}

                  {/* Botões de Navegação Técnica (FTTx / TL1) - Prioridade por Tela (Ocultos p/ FHTT/NBEL) */}
                  {((data.completedSteps || []).includes("auth_onu") || screen === "destino_fttx" || screen === "destino_onu_tl1") && !isSensitiveModel && (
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
                <div style={{ marginBottom: 8 }}>
                  <DataPreview data={data} onUpdate={updateData} />
                </div>

                {/* 1. O botão de cadastro/confirmação (Ação Primária) */}
                {/* Aparece: durante countdown, OU se o formulário foi preenchido e ainda não confirmado */}
                {(!(data.completedSteps || []).includes("auth_onu") && ((window as any)._auth_fill_triggered || provisionCountdown > 0)) && (
                    <button
                      disabled={provisionCountdown > 0}
                      className={`sgp-btn ${provisionCountdown > 0 ? 'sgp-btn-secondary' : 'sgp-btn-success'}`}
                      title={provisionCountdown > 0 ? "Aguarde o temporizador..." : "Atalho: Alt + Enter"}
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


            {screen === "destino_status_add" && data.status !== 'idle' && (
              <div className="sgp-card animate-fade" style={{ border: '2px solid var(--sgp-accent)' }}>
                <div className="sgp-card-title">AÇÃO EM ANDAMENTO</div>
                <button className="sgp-btn sgp-btn-primary" onClick={handleActivate}>
                  🚀 Executar Ativação no Destino (Automático)
                </button>
              </div>
            )}

            {screen === "destino_ip_add" && data.ip && !(data.completedSteps || []).includes("set_fixed_ip") && (
              <div className="sgp-card animate-fade" style={{ border: '2px solid var(--sgp-accent)' }}>
                <div className="sgp-card-title">AÇÃO EM ANDAMENTO</div>
                <button 
                  disabled={isProcessing.current || (data.completedSteps || []).includes("set_fixed_ip")} 
                  className="sgp-btn sgp-btn-primary" 
                  onClick={handleSetFixedIp}
                >
                  {(data.completedSteps || []).includes("set_fixed_ip") ? "✅ IP Fixo Salvo!" : (isProcessing.current ? "⏳ Salvando..." : `🚀 Setar IP Fixo (${data.ip})`)}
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
                
                {data.ip && !(data.completedSteps || []).includes("set_fixed_ip") && (
                  <div className="sgp-card animate-fade" style={{ border: '2px solid #fab387', background: 'rgba(250, 179, 135, 0.05)', marginBottom: 8, padding: '12px' }}>
                    <div className="sgp-card-title" style={{ color: '#fab387', marginBottom: 8 }}>⚠️ IP FIXO DETECTADO</div>
                    <div style={{ fontSize: '0.8rem', marginBottom: 10, opacity: 0.9 }}>
                      O cliente possui o IP fixo: <b style={{ color: '#fff' }}>{data.ip}</b>. <br/>
                      Não esqueça de vinculá-lo no destino!
                    </div>
                    <button 
                      className="sgp-btn sgp-btn-alert-pulse"
                      style={{ background: '#fab387', color: '#11111b', fontWeight: 'bold' }}
                      onClick={() => {
                        const url = `http://201.158.20.53:8000/admin/servicos/internet/${data.servicoIdDestino}/?tab=0`;
                        window.location.href = url;
                      }}
                    >
                      🌐 Adicionar IP Fixo no .53
                    </button>
                  </div>
                )}

                <button
                  className="sgp-btn sgp-btn-success sgp-finish-pulse"
                  onClick={() => handleFinishAndReset(true)}
                  style={{ padding: '18px', fontSize: '1.1rem' }}
                >
                  ✨ Finalizar e Fechar Aba ✨
                </button>

                {queue && queueIndex < queue.length - 1 && (
                  <button
                    className="sgp-btn sgp-btn-primary"
                    onClick={async () => {
                      await handleFinishAndReset(false);
                      setTimeout(() => {
                        handleNextInQueue();
                      }, 500);
                    }}
                    style={{ padding: '12px', fontSize: '0.95rem' }}
                  >
                    ⏩ Finalizar e Ir p/ Próximo ({queue[queueIndex + 1]})
                  </button>
                )}

                <div style={{ textAlign: 'center', fontSize: '0.8rem', opacity: 0.9, marginTop: 4, color: '#a6e3a1', fontWeight: 'bold' }}>
                  🚪 A aba será fechada automaticamente após clicar em finalizar.
                </div>
              </div>
            )}

            {/* Link de emergência para limpar dados (sempre visível no rodapé mas discreto se não estiver online) */}
            {workMode === 'migration' && !(data.completedSteps || []).includes("check_online") && data.status !== 'idle' && !window.location.host.includes("53") && (
              <button
                className="sgp-btn sgp-btn-secondary"
                style={{ marginTop: 32, opacity: 0.5, fontSize: '0.7rem' }}
                onClick={handleReset}
              >
                Reiniciar / Limpar tudo
              </button>
            )}

                </div>
              </>
            )}
        </div>

        <div
          onClick={handleVersionClick}
          style={{
            padding: "10px 16px",
            textAlign: "center",
            fontSize: "10px",
            color: "var(--sgp-text-muted)",
            opacity: 0.6,
            cursor: "pointer",
            userSelect: "none",
            borderTop: "1px solid var(--sgp-border)",
            background: "rgba(0,0,0,0.1)",
            zIndex: 100
          }}
        >
          Nexus SGP v1.0.0 {isDeveloperMode && "🛠️"}
        </div>
      </div>
    </>
  );
};

export default Sidebar;
