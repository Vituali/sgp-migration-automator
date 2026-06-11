/**
 * 🛰️ NEXUS SGP - COMPONENTE PRINCIPAL (Sidebar.tsx)
 *
 * Este é o cérebro da interface da extensão. Ele gerencia o estado global,
 * coordena a comunicação com o Chrome Storage/Runtime, escuta atalhos de teclado,
 * e contém o loop de monitoramento de tela (vigia/polling) que executa a automação.
 *
 * CARACTERÍSTICAS PRINCIPAIS:
 * 1. Divisão de Código (Lazy Loading): Os módulos de Migração e Comodato
 *    são carregados de forma assíncrona com React.lazy/Suspense para máxima performance.
 * 2. Estado Sincronizado: Utiliza hooks customizados para persistir estados e filas
 *    no Chrome Storage, permitindo consistência entre abas.
 * 3. Loop de Monitoramento: Um interval recorrente de 500ms analisa a página do SGP ativa,
 *    identifica a tela e executa o passo correto do fluxo.
 *
 * GUIA DE MANUTENÇÃO (PARA HUMANOS E I.A.):
 * - Não use estilos inline (style={{...}}). Declare classes no arquivo 'sidebar.css'.
 * - Mantenha a lógica de automação de fluxo de baixo nível nos Hooks isolados em `src/content/hooks/`.
 * - Ao adicionar novos fluxos complexos, modularize sob `src/modules/` e use imports dinâmicos.
 */

import React, { useState, useEffect, useCallback } from "react";
import "./sidebar.css";
import { detectScreen } from "../lib/detect";
import {
  storage,
  type UiSettings,
  type MigrationStats,
  type MigrationHistoryItem,
  type WorkMode,
} from "../lib/storage";
import { sgp, clickOrSimulate } from "../lib/sgp";
import { toast } from "../lib/toast";
import { SELECTORS } from "../lib/selectors";
import type { MigrationData, StepId } from "../types/migration";
import { SidebarSettings, SidebarQueue } from "./components";
import {
  useDeveloperMode,
  useMigrationQueue,
  useMigrationAutomation,
} from "./hooks";

// Módulos principais importados estaticamente para evitar erros de caminhos 404 em scripts de conteúdo
import { ComodatoModule } from "../modules/comodato/ComodatoModule";
import { MigrationModule } from "../modules/migracao/MigrationModule";
import { ServicosModule } from "../modules/servicos/ServicosModule";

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
  session_disconnected: false,
  contratoIdOrigem: "",
  contratoIdDestino: "",
  nomeCliente: "",
  ip: "",
  clienteIdOrigem: "",
  documentoCliente: "",
  searchContractId: "",
  contratoInfoOrigem: undefined,
  isSaidaClicked: false,
  suggestedEquipment: null,
  hasSearchedSuggestion: false,
};

import {
  isOfflineElement,
  getServiceIssue,
  getTextDeep,
  findContractLink,
  isCorrectTab,
} from "../lib/domHelpers";
import { playNotificationSound } from "../lib/notifications";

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
  const isProcessingRef = React.useRef(false);
  const [isProcessingVal, setIsProcessingVal] = useState(false);
  const isProcessing = React.useMemo(
    () =>
      ({
        get current() {
          return isProcessingRef.current;
        },
        set current(val) {
          if (isProcessingRef.current !== val) {
            isProcessingRef.current = val;
            setIsProcessingVal(val);
          }
        },
      }) as React.MutableRefObject<boolean>,
    []
  );
  const vigiaTimer = React.useRef<number | null>(null);
  const [provisionCountdown, setProvisionCountdown] = useState(0);
  const [showDataPreview, setShowDataPreview] = useState(false);
  const [hasSignal, setHasSignal] = useState(false);
  const [isSgpLoadingPower, setIsSgpLoadingPower] = useState(false);
  const [refreshCountdown, setRefreshCountdown] = useState(0);
  const [startMigrationCountdown, setStartMigrationCountdown] = useState(0);
  const [isNavigatingToTl1, setIsNavigatingToTl1] = useState(false);
  const [hasTerminalError, setHasTerminalError] = useState(false);
  const [hasOpticsData, setHasOpticsData] = useState(false);
  const [activeTabs, setActiveTabs] = useState(0);
  const [finishedTabs, setFinishedTabs] = useState(0);
  const [disableOltAltoAlert, setDisableOltAltoAlert] = useState(false);
  const [disableAutoStartTimer, setDisableAutoStartTimer] = useState(false);
  const [autoNextInQueue, setAutoNextInQueue] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showWorkPace, setShowWorkPace] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [isMigrated, setIsMigrated] = useState(false);
  const [autoConfirm, setAutoConfirm] = useState(false);
  const [autoSkipOfflineAndMigrated, setAutoSkipOfflineAndMigrated] =
    useState(true);
  const [autoSkipCompletedComodato, setAutoSkipCompletedComodato] =
    useState(true);
  const [skipResetOnu, setSkipResetOnu] = useState(true);
  const [isLinkedContractDetected, setIsLinkedContractDetected] =
    useState(false);
  const [currentServiceStatus, setCurrentServiceStatus] = useState("");
  const [isReady, setIsReady] = useState(false);
  const [workMode, setWorkMode] = useState<WorkMode>("menu");

  const lastHref = React.useRef(window.location.href);
  const lastFinishedUrl = React.useRef<string | null>(null);
  const cachedTabId = React.useRef<number | null>(null);
  const lastRedirect = React.useRef({ url: "", time: 0 });

  // Auto-minimizar no servidor .35 quando estiver no modo comodato
  /* useEffect(() => {
     if (workMode === 'comodato' && window.location.host.includes("35")) {
       setIsMinimized(true);
     }
   }, [workMode]); */

  const screen = detectScreen();

  const formatLog = (msg: string) => `${new Date().toISOString()} ${msg}`;

  const updateData = useCallback(
    async (newData: Partial<MigrationData>) => {
      try {
        if (!cachedTabId.current) {
          cachedTabId.current = await storage.getCurrentTabId();
        }

        const saved = await storage.getMigrationData();
        const updated = { ...(saved || data), ...newData };

        // Se mudou o número de passos concluídos, reseta o contador de retentativas
        if (
          newData.completedSteps &&
          newData.completedSteps.length > (saved?.completedSteps || []).length
        ) {
          updated.retryCount = 0;
          updated.lastAttemptStep = "";
        }

        await storage.setMigrationData(updated);
        if (updated.searchContractId) {
          const backupKey = `sgp_migration_backup_${updated.searchContractId}`;
          await chrome.storage.local.set({ [backupKey]: updated });
        }
        setData(updated);
        return updated;
      } catch (e) {
        console.error("[Sidebar] Erro em updateData, usando estado local:", e);
        const updated = { ...data, ...newData };
        setData(updated);
        return updated;
      }
    },
    [data]
  );

  // Controle do modo desenvolvedor para desbloqueio de logs e testes
  const { isDeveloperMode, setIsDeveloperMode, handleVersionClick } =
    useDeveloperMode();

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
    queueLogins,
    updateQueueStatus,
    getMyQueueId,
    handleStartQueue,
    handleNextInQueue,
    handleClearQueue,
  } = useMigrationQueue({
    updateData,
    initialData: INITIAL_DATA,
    isProcessing,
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
    handleSearchOnu,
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
    let isMounted = true;
    let myTabIdLocal: number | null = null;

    chrome.runtime.sendMessage({ type: "GET_TAB_ID" }, (response) => {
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
      setIsFullyAutomatic(!!uiSettings.isFullyAutomatic);
      setIsSimulationMode(!!uiSettings.isSimulationMode);
      setDisableOltAltoAlert(!!uiSettings.disableOltAltoAlert);
      setShowWorkPace(!!uiSettings.showWorkPace);
      setDisableAutoStartTimer(!!uiSettings.disableAutoStartTimer);
      setAutoNextInQueue(!!uiSettings.autoNextInQueue);
      setAutoConfirm(!!uiSettings.autoConfirm);
      setAutoSkipOfflineAndMigrated(
        uiSettings.autoSkipOfflineAndMigrated !== false
      );
      setAutoSkipCompletedComodato(
        uiSettings.autoSkipCompletedComodato !== false
      );
      setSkipResetOnu(uiSettings.skipResetOnu !== false);
      setShowDataPreview(!!uiSettings.showDataPreview);
      setWorkMode(uiSettings.currentMode || "menu");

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
          const idMatch = path.match(
            /\/(?:internet|contrato|servicos|onu)\/(\d+)\//
          );
          if (idMatch && idMatch[1]) {
            const id = idMatch[1];
            if (
              path.includes("/contrato/") &&
              saved?.contratoIdDestino !== id
            ) {
              const updated = { ...baseData, contratoIdDestino: id };
              await storage.setMigrationData(updated);
              setData(updated);
            } else if (
              path.includes("/internet/") &&
              saved?.servicoIdDestino !== id
            ) {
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
      if (areaName !== "local") return;

      if (changes["sgp_ui_settings"]) {
        const nextUi = changes["sgp_ui_settings"].newValue as UiSettings;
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
          setAutoSkipOfflineAndMigrated(
            nextUi.autoSkipOfflineAndMigrated !== false
          );
          setAutoSkipCompletedComodato(
            nextUi.autoSkipCompletedComodato !== false
          );
          setSkipResetOnu(nextUi.skipResetOnu !== false);
          setShowDataPreview(!!nextUi.showDataPreview);
          setWorkMode(nextUi.currentMode || "menu");
        }
      }

      if (changes["sgp_migration_count"]) {
        setCount((changes["sgp_migration_count"].newValue as number) || 0);
      }

      if (changes["sgp_migration_stats"]) {
        const nextStats = changes["sgp_migration_stats"]
          .newValue as MigrationStats;
        setStats(nextStats || { totalSeconds: 0, count: 0 });
      }

      if (changes["sgp_migration_history"]) {
        const nextHistory =
          (changes["sgp_migration_history"]
            .newValue as MigrationHistoryItem[]) || [];
        setHistory(nextHistory);
      }

      const activeTabId = myTabIdLocal || cachedTabId.current;
      if (activeTabId) {
        const tabKey = `sgp_migration_${activeTabId}`;

        if (!changes[tabKey]) return;
        const newValue = changes[tabKey].newValue as MigrationData;
        const oldValue = changes[tabKey].oldValue as MigrationData;

        if (newValue) {
          const hasChanged =
            JSON.stringify(newValue) !== JSON.stringify(oldValue);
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
      if (message.type === "GET_AUTOMATION_STATUS") {
        // Definição mais ampla de concluído para os badges do header
        const steps = data.completedSteps || [];
        const isFinished = steps.includes("check_online");
        const isActive =
          data.status !== "idle" &&
          (data.loginOriginal || data.loginAlterado) &&
          !isFinished;

        if (isFinished) sendResponse({ status: "finished" });
        else if (isActive) sendResponse({ status: "running" });
        else sendResponse({ status: "idle" });
      }
    };
    chrome.runtime.onMessage.addListener(handleRuntimeMessage);
    return () => chrome.runtime.onMessage.removeListener(handleRuntimeMessage);
  }, [
    data.status,
    data.loginOriginal,
    data.loginAlterado,
    data.completedSteps,
  ]);

  // Monitor Global de Abas Ativas (para o header)
  useEffect(() => {
    const checkTabs = () => {
      chrome.runtime.sendMessage({ type: "COUNT_ACTIVE_TABS" }, (response) => {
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

  const toggleSimulation = async () => {
    const next = !isSimulationMode;
    setIsSimulationMode(next);
    await storage.setUiSettings({ isSimulationMode: next });
    if (next)
      toast.warning(
        "Modo Simulação Ativado: botões de envio foram bloqueados."
      );
    else toast.success("Modo Simulação Desativado.");
  };

  // Listener para aguardar confirmação de sessão desconectada
  useEffect(() => {
    const handleSessionDisconnected = () => {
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

  // Monitor especial de OLT
  useEffect(() => {
    if (
      !disableOltAltoAlert &&
      data.oltNome === "OLT NOKIA ALTO - 192.168.140.10" &&
      data.serial?.startsWith("ALCL")
    ) {
      toast.warning("Atenção: OLT NOKIA ALTO Detectada!", 10000);
    }
  }, [data.oltNome, data.serial, disableOltAltoAlert]);

  // =========================================================================
  // 🔄 LOOP DE MONITORAMENTO GLOBAL (POLLING DE 500MS)
  // =========================================================================
  // Esse loop analisa a página do SGP ativa de forma recorrente para capturar mudanças
  // de tela dinâmicas (como modais e tabelas DataTables AJAX), realizando
  // de forma transparente as automações tanto no servidor de origem (.35) quanto de destino (.53).
  useEffect(() => {
    // Usamos um intervalo pois o SGP carrega muitas tabelas via AJAX/DataTables
    // sem recarregar a página ou mudar a URL imediatamente.
    const interval = setInterval(async () => {
      // Detecta se a extensão foi atualizada/recarregada e o contexto foi invalidado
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
        clearInterval(interval);
        return;
      }

      // 1. Lógica Global: Rodar apenas se habilitado
      if (!isMasterEnabled || !isEnabled || !isReady) return;

      const activeScreen = detectScreen();

      // NOVO: Bloqueio Global p/ Idle - Se não houver migração ativa, ignora toda a lógica de automação de passos
      if (
        data.status === "idle" &&
        activeScreen !== "origem_servico" &&
        activeScreen !== "origem_servico_list" &&
        activeScreen !== "origem_cliente"
      ) {
        return;
      }
      const path = window.location.pathname;
      const idInUrl =
        path.match(
          /\/(?:internet|contrato|servicos|onu|cliente)\/(\d+)\//
        )?.[1] ||
        path.match(/\/cliente\/(\d+)/)?.[1] ||
        path.match(/\/contrato\/(\d+)/)?.[1];

      // Resetar trava se a URL mudou (navegação concluída)
      if (lastHref.current !== window.location.href) {
        lastHref.current = window.location.href;
        console.log("[Sidebar] URL mudou. Resetando trava de processamento.");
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

      // Se estamos na origem (.35), mas o estado já é de destino (destino_ready, destino_ativando, etc.)
      // ou se o descadastro (último passo da origem) já foi concluído (deauth_onu),
      // significa que as etapas de origem foram totalmente concluídas.
      // A automação deve avançar a fila na origem para o próximo cliente (independentemente de isFullyAutomatic para evitar travas no modo semi-automático/manual).
      const isOriginDone =
        data.status.startsWith("destino_") ||
        (data.completedSteps || []).includes("deauth_onu" as StepId);
      if (
        isOrigem &&
        isOriginDone &&
        autoNextInQueue &&
        queue &&
        queue.length > 0
      ) {
        if (!isProcessing.current) {
          isProcessing.current = true;
          const oldSearchId = data.searchContractId;
          console.log(
            "[Sidebar] Trabalho da origem concluído. Avançando a fila..."
          );
          if (oldSearchId) {
            await updateQueueStatus(oldSearchId, "concluido .35");
          }
          if (queueIndex < queue.length - 1) {
            toast.success(
              "Origem concluída! Carregando próximo cliente da fila...",
              3000
            );
            await storage.clearMigrationData();
            setData(INITIAL_DATA);
            isProcessing.current = false;
            handleNextInQueue();
          } else {
            toast.success(
              "Pronto! Fila de origem totalmente processada.",
              3000
            );
            await storage.clearMigrationData();
            setData(INITIAL_DATA);
            isProcessing.current = false;
          }
        }
        return;
      }

      // Bloqueio de Segurança: Não rodar automação se a aba não pertencer ao cliente atual
      if (
        data.status !== "idle" &&
        data.status !== "collecting" &&
        !isCorrectTab(data)
      ) {
        return;
      }

      // NOVO: Automação Total - Iniciar migração automaticamente na tela de serviço com timer
      if (
        isEnabled &&
        isMasterEnabled &&
        isFullyAutomatic &&
        activeScreen === "origem_servico" &&
        data.status === "idle" &&
        !isProcessing.current &&
        lastFinishedUrl.current !== window.location.href
      ) {
        const currentLogin =
          (
            document.querySelector(SELECTORS.origem.login) as HTMLElement
          )?.innerText.trim() || "";

        if (currentLogin.endsWith("1")) {
          if (!window._login_warned_1) {
            console.log(
              "[Sidebar] Login já termina com '1'. Ignorando automação total para segurança."
            );
            window._login_warned_1 = true;
            toast.warning("Automação pausada: Login já termina com '1'.", 5000);
          }
          return;
        }

        // VERIFICAR SE JÁ ESTÁ SENDO MIGRADO OU SE JÁ FOI CONCLUÍDO
        const checkResult =
          await storage.isAlreadyMigratedOrActive(currentLogin);
        if (checkResult.migrated) {
          if (!window._duplicate_migrated_warned) {
            window._duplicate_migrated_warned = true;
            toast.warning(
              `Cliente "${currentLogin}" já consta como MIGRADO no histórico.`,
              8000
            );

            // PULAR AUTOMATICAMENTE SE ESTIVER EM FILA E CONFIGURADO
            const searchId = await getMyQueueId();
            if (
              queue &&
              queue.length > 0 &&
              queueIndex < queue.length - 1 &&
              autoSkipOfflineAndMigrated
            ) {
              if (searchId)
                updateQueueStatus(searchId, "já migrado (pulo auto)");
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
            toast.warning(
              `Cliente "${currentLogin}" já está sendo migrado em OUTRA ABA (Tab: ${checkResult.otherTabId}).`,
              8000
            );
          }
          return;
        }

        // VERIFICAÇÃO DE STATUS ONLINE NO SGP
        const serviceIssue = getServiceIssue(document);
        const stepsCount = (data.completedSteps || []).length;

        if (isOffline !== (serviceIssue === "offline"))
          setIsOffline(serviceIssue === "offline");
        if (isMigrated !== (serviceIssue === "migrated"))
          setIsMigrated(serviceIssue === "migrated");

        // SÓ PULA AUTOMATICAMENTE SE: Estiver no início (idle) E não tiver nenhum passo concluído
        if (serviceIssue && data.status === "idle" && stepsCount === 0) {
          const isMigrated = serviceIssue === "migrated";
          if (!window._service_issue_warned) {
            console.log(
              `[Sidebar] Problema detectado: ${serviceIssue}. Cancelando automação automática.`
            );
            window._service_issue_warned = true;

            const errorMsg = isMigrated
              ? "Cliente JÁ MIGRADO!"
              : "Cliente OFFLINE!";
            const statusStr = isMigrated
              ? "já migrado (skipado)"
              : "offline (skipado)";

            toast.error(errorMsg, 10000);

            // PULAR AUTOMATICAMENTE SE ESTIVER EM FILA E CONFIGURADO
            const searchId = await getMyQueueId();
            if (
              queue &&
              queue.length > 0 &&
              queueIndex < queue.length - 1 &&
              autoSkipOfflineAndMigrated
            ) {
              if (searchId) updateQueueStatus(searchId, statusStr);
              toast.info(
                isMigrated
                  ? "Pulando cliente já migrado..."
                  : "Pulando cliente offline na fila...",
                3000
              );
              setTimeout(() => handleNextInQueue(), 2500);
            } else if (searchId) {
              await updateQueueStatus(searchId, statusStr);
            }
          }
          return;
        }

        if (disableAutoStartTimer) {
          console.log(
            "[Sidebar] Automação TOTAL: Timer desativado. Iniciando migração imediatamente..."
          );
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
            console.log(
              "[Sidebar] Automação TOTAL: Temporizador esgotado. Iniciando migração..."
            );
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

      // NOVO: Auto-entrar no contrato após busca por ID/Contrato (.35)
      if (
        activeScreen === "origem_servico_list" &&
        !isProcessing.current &&
        workMode === "migration"
      ) {
        const urlParams = new URLSearchParams(window.location.search);
        const shouldAutoEnter = urlParams.get("ext_auto_enter") === "true";
        const searchId =
          urlParams.get("id") ||
          urlParams.get("contrato") ||
          data.searchContractId;

        if (shouldAutoEnter || searchId) {
          const links = Array.from(
            document.querySelectorAll('a[href*="/admin/servicos/internet/"]')
          ) as HTMLElement[];
          const detailLinks = links.filter((l) =>
            l.getAttribute("href")?.match(/\/internet\/\d+\//)
          );

          if (detailLinks.length === 1) {
            const targetLink = detailLinks[0];
            const row = targetLink.closest("tr");

            // Verifica se este item específico na lista está offline ou migrado
            const serviceIssue = getServiceIssue(row);
            const stepsCount = (data.completedSteps || []).length;

            if (serviceIssue && data.status === "idle" && stepsCount === 0) {
              if (!window._offline_warned_list) {
                const isMigrated = serviceIssue === "migrated";
                console.log(
                  `[Sidebar] Cliente único encontrado na lista, mas está ${serviceIssue.toUpperCase()}. Ignorando auto-enter.`
                );
                window._offline_warned_list = true;
                const statusStr = isMigrated
                  ? "já migrado (skipado)"
                  : "offline (skipado)";
                if (searchId) await updateQueueStatus(searchId, statusStr);

                if (
                  autoSkipOfflineAndMigrated &&
                  isFullyAutomatic &&
                  queue &&
                  queueIndex < queue.length - 1
                ) {
                  toast.info(
                    isMigrated
                      ? "Pulando cliente já migrado..."
                      : "Pulando cliente offline na fila...",
                    2000
                  );
                  setTimeout(handleNextInQueue, 1500);
                } else {
                  toast.warning(
                    isMigrated
                      ? "Cliente único encontrado, mas já está MIGRADO."
                      : "Cliente único encontrado, mas está OFFLINE."
                  );
                }
              }
            } else {
              console.log(
                "[Sidebar] Resultado único encontrado após busca. Entrando automaticamente..."
              );
              isProcessing.current = true;
              targetLink.click();
            }
          } else if (detailLinks.length > 1 && searchId) {
            const exactMatch = detailLinks.find((l) =>
              l.getAttribute("href")?.includes(`/${searchId}/`)
            );
            if (exactMatch) {
              const row = exactMatch.closest("tr");
              const serviceIssue = getServiceIssue(row);
              const stepsCount = (data.completedSteps || []).length;

              if (serviceIssue && data.status === "idle" && stepsCount === 0) {
                if (!window._offline_warned_list) {
                  const isMigrated = serviceIssue === "migrated";
                  window._offline_warned_list = true;
                  const statusStr = isMigrated
                    ? "já migrado (skipado)"
                    : "offline (skipado)";
                  if (searchId) await updateQueueStatus(searchId, statusStr);

                  if (
                    autoSkipOfflineAndMigrated &&
                    isFullyAutomatic &&
                    queue &&
                    queueIndex < queue.length - 1
                  ) {
                    toast.info(
                      isMigrated
                        ? "Pulando cliente já migrado..."
                        : "Pulando cliente offline na fila...",
                      2000
                    );
                    setTimeout(handleNextInQueue, 1500);
                  } else {
                    toast.warning(
                      isMigrated
                        ? "Contrato encontrado, mas já está MIGRADO."
                        : "Contrato encontrado, mas está OFFLINE."
                    );
                  }
                }
              } else {
                console.log(
                  "[Sidebar] Resultado exato encontrado. Entrando..."
                );
                isProcessing.current = true;
                exactMatch.click();
              }
            }
          }
        }
      }

      // NOVO: Auto-clicar na aba Contratos e entrar no contrato correto (.35)
      if (
        activeScreen === "origem_cliente" &&
        !isProcessing.current &&
        workMode === "migration"
      ) {
        const urlParams = new URLSearchParams(window.location.search);
        const searchId =
          urlParams.get("id") ||
          urlParams.get("contrato") ||
          data.searchContractId;

        if (searchId) {
          const tabContratos = document.querySelector(
            'a#contratosdo, a[href="#contratos"]'
          ) as HTMLElement;
          if (tabContratos) {
            const li = tabContratos.closest("li");
            const isTabActive =
              li?.classList.contains("ui-tabs-active") ||
              li?.classList.contains("ui-state-active");

            if (!isTabActive) {
              console.log("[Sidebar] Clicando na aba Contratos...");
              tabContratos.click();
            } else {
              const rows = Array.from(
                document.querySelectorAll(
                  "#contratos table tbody tr, #contratos tbody tr"
                )
              ) as HTMLElement[];
              const targetRow = rows.find((row) => {
                const cells = Array.from(row.querySelectorAll("td"));
                return cells.some(
                  (cell) => cell.textContent?.trim() === String(searchId)
                );
              });

              if (targetRow) {
                // Verifica se há contrato vinculado (Bloqueio solicitado pelo usuário)
                const hasLinkedContract =
                  targetRow.textContent?.includes("Contrato:");
                if (hasLinkedContract) {
                  if (!isLinkedContractDetected)
                    setIsLinkedContractDetected(true);
                  if (!window._linked_warned) {
                    window._linked_warned = true;
                    toast.error(
                      "⚠️ ALERTA: Contrato VINCULADO detectado! Verifique antes de prosseguir.",
                      10000
                    );
                  }
                  return; // BLOQUEIA AUTOMAÇÃO
                } else if (isLinkedContractDetected) {
                  setIsLinkedContractDetected(false);
                }

                // Verifica se este contrato específico na tabela está offline ou migrado
                const serviceIssue = getServiceIssue(targetRow);
                const stepsCount = (data.completedSteps || []).length;

                if (
                  serviceIssue &&
                  data.status === "idle" &&
                  stepsCount === 0
                ) {
                  if (!window._offline_warned_list) {
                    const isMigrated = serviceIssue === "migrated";
                    console.log(
                      `[Sidebar] Contrato encontrado na tabela, mas está ${serviceIssue.toUpperCase()}. Ignorando auto-enter.`
                    );
                    window._offline_warned_list = true;
                    const statusStr = isMigrated
                      ? "já migrado (skipado)"
                      : "offline (skipado)";
                    if (searchId) await updateQueueStatus(searchId, statusStr);

                    if (
                      autoSkipOfflineAndMigrated &&
                      isFullyAutomatic &&
                      queue &&
                      queueIndex < queue.length - 1
                    ) {
                      toast.info(
                        isMigrated
                          ? "Pulando cliente já migrado..."
                          : "Pulando cliente offline na fila...",
                        2000
                      );
                      setTimeout(handleNextInQueue, 1500);
                    } else {
                      toast.warning(
                        isMigrated
                          ? "Contrato encontrado, mas já está MIGRADO no servidor .35."
                          : "Contrato encontrado, mas está OFFLINE no servidor .35."
                      );
                    }
                  }
                } else {
                  const link = targetRow.querySelector(
                    'a[href*="/admin/servicos/internet/"]'
                  ) as HTMLElement;
                  if (link) {
                    console.log(
                      "[Sidebar] Contrato encontrado na tabela. Acessando serviço..."
                    );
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
      if (
        activeScreen === "origem_servico" &&
        !(data.completedSteps || []).includes("change_login") &&
        (data.completedSteps || []).includes("cancel_contract")
      ) {
        const currentLoginOnPage =
          (
            document.querySelector(SELECTORS.origem.login) as HTMLElement
          )?.innerText.trim() || "";
        const expectedAlteredLogin = (data.loginOriginal || "") + "1";

        if (
          currentLoginOnPage === expectedAlteredLogin &&
          expectedAlteredLogin.length > 3
        ) {
          console.log(
            "[Sidebar] Detectado que o login já foi alterado. Sincronizando passo..."
          );
          const updatedStepsArr = Array.from(
            new Set([...(data.completedSteps || []), "change_login"])
          ) as StepId[];
          updateData({
            completedSteps: updatedStepsArr,
            loginAlterado: currentLoginOnPage,
          });
        }
      }

      // Auto-deteção de Edição de ONU na volta para a tela de serviço (.35)
      if (
        activeScreen === "origem_servico" &&
        !(data.completedSteps || []).includes("edit_onu") &&
        (data.completedSteps || []).includes("change_login")
      ) {
        // Se já temos dados internos da ONU (como login da ONU ou senha wifi) e estamos no serviço,
        // significa que o passo de edição/coleta já foi realizado com sucesso.
        if (data.onuLogin || data.wifiPassword || data.onuPassword) {
          console.log(
            "[Sidebar] Detectado que a ONU já foi editada/coletada. Sincronizando passo..."
          );
          const updatedStepsArr = Array.from(
            new Set([...(data.completedSteps || []), "edit_onu"])
          ) as StepId[];
          updateData({ completedSteps: updatedStepsArr });
        }
      }

      // Capturar IDs (Serviço ou Contrato) no destino (.53) para segurança
      if (
        window.location.host.includes("53") &&
        idInUrl &&
        isCorrectTab(data)
      ) {
        if (path.includes("/servicos/internet/")) {
          if (data.servicoIdDestino !== idInUrl) {
            console.log(
              formatLog("[Sidebar] Capturado ID de Serviço Destino: " + idInUrl)
            );
            updateData({ servicoIdDestino: idInUrl });
          }
        } else if (path.includes("/contrato/")) {
          if (data.contratoIdDestino !== idInUrl) {
            console.log("[Sidebar] Capturado ID de Contrato Destino:", idInUrl);
            updateData({ contratoIdDestino: idInUrl });
          }
        }
      }

      if (
        isEnabled &&
        isMasterEnabled &&
        activeScreen === "origem_servico" &&
        (data.status === "confirming" || data.status === "origem_cancelando") &&
        !(data.completedSteps || []).includes("cancel_contract")
      ) {
        if (!isProcessing.current) {
          console.log(
            "[Sidebar] Automação: Indo para a tela de cancelamento..."
          );
          isProcessing.current = true;
          handleGoToCancel();
          setTimeout(() => {
            isProcessing.current = false;
          }, 3000);
        }
      }

      // Capturar ID do serviço no destino para travar as abas corretamente
      // Segurança: Só captura se o login bater (isCorrectTab já roda antes no interval)
      if (activeScreen === "destino_servico" && !data.servicoIdDestino) {
        const id = window.location.pathname.match(/\/internet\/(\d+)\//)?.[1];
        if (id && isCorrectTab(data)) {
          console.log(
            formatLog(
              "[Sidebar] Capturado ID Destino validado por login: " + id
            )
          );
          updateData({ servicoIdDestino: id });
        }
      }

      if (activeScreen === "origem_servico" && data.status === "collecting") {
        if (!data.oltNome || !data.serial || !data.ponLabel) {
          const tab = (
            Array.from(
              document.querySelectorAll("a.ui-tabs-anchor")
            ) as HTMLElement[]
          ).find(
            (el) =>
              el.textContent?.includes("FTTx Detalhes") ||
              el.innerText.includes("FTTx Detalhes") ||
              el.innerHTML.includes("FTTx Detalhes")
          );

          if (tab) {
            const li = tab.closest("li");
            const isActive =
              li &&
              (li.classList.contains("ui-tabs-active") ||
                li.classList.contains("ui-state-active") ||
                tab.getAttribute("aria-selected") === "true" ||
                li.getAttribute("aria-selected") === "true");

            if (isEnabled && isMasterEnabled && !isActive) {
              console.log(
                "[Sidebar] Faltam dados. Clicando na aba FTTx Detalhes..."
              );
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

      if (
        activeScreen === "origem_onu_edit" &&
        !(data.completedSteps || []).includes("edit_onu")
      ) {
        console.log("[Sidebar] Tela de Edição detectada. Iniciando coleta...");
        handleCollectOnu();
        clearInterval(interval);
      }

      if (
        activeScreen === "origem_contrato_cancel" &&
        (data.status === "confirming" || data.status === "origem_cancelando")
      ) {
        const isAlreadyCancelled = (data.completedSteps || []).includes(
          "cancel_contract"
        );
        const bodyTextLow = document.body.innerText.toLowerCase();
        const hasFidelidadeWarning =
          bodyTextLow.includes("fidelidade") ||
          bodyTextLow.includes("plano de conta") ||
          bodyTextLow.includes("multa");

        if (!isAlreadyCancelled || hasFidelidadeWarning) {
          console.log(
            "[Sidebar] Tela de cancelamento detectada (ou aviso de fidelidade). Disparando handleCancel..."
          );
          handleCancel();
        }
      }

      if (
        activeScreen === "origem_login_change" &&
        (data.status === "confirming" ||
          data.status === "origem_login" ||
          data.status === "origem_cancelando") &&
        !(data.completedSteps || []).includes("change_login")
      ) {
        console.log(
          "[Sidebar] Tela de alteração de login detectada. Disparando handleChangeLogin..."
        );
        handleChangeLogin();
      }

      // Auto-abrir aba FTTx Detalhes e prosseguir com as ações da ONU (Editar / Descadastrar)
      if (
        activeScreen === "origem_servico" &&
        (data.completedSteps || []).includes("change_login") &&
        !(data.completedSteps || []).includes("deauth_onu")
      ) {
        // Sessão desconectada removida a pedido do usuário
        if (!data.session_disconnected) {
          updateData({ session_disconnected: true });
          return;
        }

        // Se a sessão já foi desconectada/verificada, prossegue para FTTx Detalhes normalmente
        const fttxTab = Array.from(
          document.querySelectorAll("a.ui-tabs-anchor")
        ).find((el) =>
          el.textContent?.includes("FTTx Detalhes")
        ) as HTMLElement;
        if (fttxTab) {
          const li = fttxTab.closest("li");
          const isInactive =
            li &&
            !li.classList.contains("ui-tabs-active") &&
            li.getAttribute("aria-selected") !== "true";
          if (isInactive) {
            console.log(
              "[Sidebar] Abrindo aba FTTx Detalhes automaticamente..."
            );
            fttxTab.click();
            // Não limpamos o interval aqui pois ainda podemos precisar de automações nesta tela
          } else {
            // A aba está ativa. Verificar se carregou os botões.
            const isFttxLoaded =
              document.querySelector(SELECTORS.origem.btnEditOnu) ||
              document.querySelector(SELECTORS.origemOnu.btnDeauth);

            if (isFttxLoaded && !isProcessing.current) {
              const needsEditOnu = !(
                data.serial &&
                ((data.serial || "").trim().toUpperCase().startsWith("FHTT") ||
                  (data.serial || "").trim().toUpperCase().startsWith("NBEL"))
              );

              if (
                isEnabled &&
                isMasterEnabled &&
                !(data.completedSteps || []).includes("edit_onu") &&
                needsEditOnu
              ) {
                if (data.status !== "origem_editando_onu" && isFullyAutomatic) {
                  console.log(
                    "[Sidebar] Automação (Full): Iniciando coleta (Editar ONU)..."
                  );
                  isProcessing.current = true;
                  updateData({ status: "origem_editando_onu" }).then(() => {
                    sgp.goToEditOnu();
                  });
                }
              } else if (
                isEnabled &&
                isMasterEnabled &&
                !(data.completedSteps || []).includes("deauth_onu")
              ) {
                if (
                  data.status !== "origem_descadastrando" &&
                  isFullyAutomatic
                ) {
                  console.log(
                    "[Sidebar] Automação (Full): Iniciando descadastro (Deauth ONU)..."
                  );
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
      if (
        window.location.host.includes("53") &&
        data.status === "origem_descadastrando"
      ) {
        console.log(
          "[Sidebar] Auto-correção: Ajustando status para destino_ready no servidor .53"
        );
        updateData({ status: "destino_ready" });
      }

      // Auto-deteção de "Encontrar Cliente" no destino
      // Só marcamos se o status já estiver indicando que estamos na fase de destino
      if (
        data.status?.startsWith("destino_") &&
        (activeScreen === "destino_servico" ||
          activeScreen === "destino_cliente" ||
          activeScreen === "destino_cliente_list") &&
        !(data.completedSteps || []).includes("find_client_destino")
      ) {
        console.log(
          formatLog(
            "[Sidebar] Cliente encontrado no destino. Marcando etapa como concluída."
          )
        );
        updateData({
          completedSteps: Array.from(
            new Set([...(data.completedSteps || []), "find_client_destino"])
          ) as StepId[],
        });
      }

      // Exclusividade: Apenas na tela de serviço (Internet) ou aba de contratos, após validação de login e após encontrar o cliente
      if (
        data.status?.startsWith("destino_") &&
        (activeScreen === "destino_servico" ||
          activeScreen === "destino_servico_info" ||
          activeScreen === "destino_cliente" ||
          activeScreen === "destino_cliente_list") &&
        (data.completedSteps || []).includes("find_client_destino") &&
        !(data.completedSteps || []).includes("activate_client")
      ) {
        // Se estiver na tela de CLIENTE (aba contratos), tenta entrar no contrato de internet
        if (
          isEnabled &&
          isMasterEnabled &&
          (activeScreen === "destino_cliente" ||
            activeScreen === "destino_cliente_list") &&
          !isProcessing.current
        ) {
          const links = Array.from(
            document.querySelectorAll(
              'a[href*="/admin/servicos/internet/"], a[href*="/admin/servicos/internet/detail/"], a[href*="/admin/contrato/"]'
            )
          ) as HTMLElement[];
          const targetLink = findContractLink(links, data);
          if (targetLink) {
            console.log(
              formatLog(
                "[Sidebar] Automação: Entrando no contrato de internet encontrado..."
              )
            );
            isProcessing.current = true;
            targetLink.click();
            return; // Sai desta execução do interval para esperar a nova página
          }
        }

        // Se estiver na tela de SERVIÇO, verifica se já está ativo ou clica para ativar
        if (
          activeScreen === "destino_servico" ||
          activeScreen === "destino_servico_info"
        ) {
          const statusText = currentServiceStatus;

          if (statusText === "inativo" || statusText === "desativado") {
            if (!window._status_warned) {
              window._status_warned = true;
              toast.warning(
                "⚠️ Atenção: Cliente INATIVO no destino. É necessário ativar antes de provisionar."
              );
            }
            // Auto-ativar se configurado
            if (
              isFullyAutomatic &&
              !isProcessing.current &&
              !(data.completedSteps || []).includes("activate_client")
            ) {
              const btn = document.querySelector(
                'a[href*="/status/add/"]'
              ) as HTMLElement;
              if (btn) {
                console.log("[AutoConfirm] Navegando para Ativação...");
                const contractMatch = btn
                  .getAttribute("href")
                  ?.match(/\/contrato\/(\d+)\//);
                const contratoId = contractMatch ? contractMatch[1] : "";
                if (contratoId) {
                  updateData({ contratoIdDestino: contratoId }).then(() => {
                    btn.click();
                  });
                } else {
                  btn.click();
                }
              }
            }
            return;
          }

          const btn =
            document.querySelector('a[href*="/status/add/"]') ||
            Array.from(
              document.querySelectorAll("a.button.green, a.button")
            ).find((el) => el.textContent?.includes("Status"));

          if (
            isEnabled &&
            isMasterEnabled &&
            btn &&
            !isProcessing.current &&
            isFullyAutomatic
          ) {
            console.log(
              formatLog(
                "[Sidebar] Automação (Full): Tela de serviço detectada. Iniciando ativação..."
              )
            );
            isProcessing.current = true;
            const contractMatch = btn
              .getAttribute("href")
              ?.match(/\/contrato\/(\d+)\//);
            const contratoId = contractMatch ? contractMatch[1] : "";
            updateData({
              status: "destino_ativando",
              ...(contratoId ? { contratoIdDestino: contratoId } : {}),
            }).then(async () => {
              await clickOrSimulate(
                btn as HTMLElement,
                "Iniciar Ativação",
                "a[href*='/status/add/']",
                isMasterEnabled
              );
            });
          }
        }
      }

      // Auto-ativação ao detectar a tela de Status ADD
      if (
        isEnabled &&
        isMasterEnabled &&
        activeScreen === "destino_status_add" &&
        !(data.completedSteps || []).includes("activate_client")
      ) {
        if (!isProcessing.current) {
          console.log(
            formatLog(
              "[Sidebar] Automação: Tela de ativação detectada. Chamando handleActivate..."
            )
          );
          handleActivate();
        }
      }

      // Temporizador de segurança (5 segundos) para a tela de Cadastro (Independente de modo)
      if (activeScreen === "destino_auth_onu") {
        if (!window._provision_timer_started) {
          window._provision_timer_started = Date.now();
          setProvisionCountdown(5);
        } else {
          const now = Date.now();
          const started = window._provision_timer_started;
          const elapsed = Math.floor((now - started) / 1000);
          const remaining = Math.max(0, 5 - elapsed);
          if (remaining !== provisionCountdown)
            setProvisionCountdown(remaining);
        }

        // Preenchimento automático: funciona em AMBOS os modos.
        // Em Full Auto → preenche E clica Salvar.
        // Em Manual    → apenas preenche; o usuário clica em Confirmar.
        if (
          isEnabled &&
          isMasterEnabled &&
          !isProcessing.current &&
          !(data.completedSteps || []).includes("auth_onu") &&
          !window._auth_fill_triggered
        ) {
          window._auth_fill_triggered = true;
          if (isFullyAutomatic) {
            console.log(
              "[Sidebar] Automação (Full): Iniciando provisionamento completo..."
            );
            handleProvision(); // marca auth_onu + preenche + clica Salvar
          } else {
            console.log(
              "[Sidebar] Automação (Manual): Preenchendo formulário (sem clicar Salvar)..."
            );
            isProcessing.current = true;
            sgp.fillAuthOnu(data, false).finally(() => {
              isProcessing.current = false;
            });
          }
        }
      } else {
        delete window._provision_timer_started;
        delete window._auth_fill_triggered;
        if (provisionCountdown !== 0) setProvisionCountdown(0);
      }

      // 1. MONITORAMENTO DE POTÊNCIA E DISPARO DE TL1 (.53)
      if (
        activeScreen === "destino_onu_tl1" ||
        activeScreen === "destino_fttx"
      ) {
        let deepText = getTextDeep(document.body);
        try {
          document.querySelectorAll("iframe").forEach((f) => {
            try {
              const doc = f.contentDocument || f.contentWindow?.document;
              if (doc) deepText += " " + getTextDeep(doc.body);
            } catch {
              // Ignorar erros de cross-origin iframe
            }
          });
        } catch {
          // Ignorar erro ao buscar iframes
        }

        const bodyTextTerminal = deepText;
        const lowText = bodyTextTerminal.toLowerCase();
        const tl1Done = (data.completedSteps || []).includes("tl1");

        // Analisa o sinal atual ou sucesso de comando
        const hasOpticsData_val =
          bodyTextTerminal.includes("optics table") ||
          bodyTextTerminal.includes("rx-signal-level") ||
          bodyTextTerminal.includes("optics count") ||
          bodyTextTerminal.includes("operational-data table") ||
          bodyTextTerminal.includes("ont-olt-distance") ||
          bodyTextTerminal.includes("COMPLD");

        const hasTerminalError_local =
          lowText.includes("deny") ||
          lowText.includes("sarb") ||
          lowText.includes("plna") ||
          lowText.includes("ipms") ||
          lowText.includes("sares") ||
          lowText.includes("eof") ||
          lowText.includes("falha");

        const hasOpticsData_local = hasOpticsData_val;

        const hasValidSignal =
          hasOpticsData_val &&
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
        if (
          (activeScreen === "destino_fttx" ||
            activeScreen === "destino_onu_tl1") &&
          !hasValidSignal &&
          !tl1Done
        ) {
          // Inicia ou atualiza o cronômetro de 15s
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
          // Reset do timer se mudar de tela ou achar sinal
          delete window._fttx_timer_started;
          if (refreshCountdown !== 0) setRefreshCountdown(0);
        }

        if (isSgpLoadingPower) setIsSgpLoadingPower(false);

        if (isFullyAutomatic && activeScreen === "destino_onu_tl1") {
          console.log(
            `[Sidebar] Monitor Terminal - COMPLD: ${bodyTextTerminal.includes("COMPLD")}, Signal: ${hasValidSignal}, Done: ${tl1Done}, Lock: ${isProcessing.current}`
          );
        }

        // Se estamos no terminal TL1 (.53) e carregou dados, marcamos como concluído
        if (
          activeScreen === "destino_onu_tl1" &&
          hasOpticsData &&
          !tl1Done &&
          !isProcessing.current
        ) {
          console.log(
            "[Sidebar] Terminal TL1 concluído com sucesso. Marcando passo..."
          );
          const newSteps = Array.from(
            new Set([...(data.completedSteps || []), "tl1"])
          ) as StepId[];
          updateData({ completedSteps: newSteps });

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

        // Lógica de Vigia e Clique (No FTTx Detalhes)
        if (
          activeScreen === "destino_fttx" &&
          !tl1Done &&
          (data.completedSteps || []).includes("auth_onu")
        ) {
          if (hasValidSignal) {
            // CANCELAR REFRESH SE O SINAL APARECEU!
            if (vigiaTimer.current) {
              console.log(
                "[Sidebar] Sinal encontrado! Cancelando refresh agendado..."
              );
              clearTimeout(vigiaTimer.current);
              vigiaTimer.current = null;
              isProcessing.current = false;
            }

            // TEM POTÊNCIA
            if (!(data.completedSteps || []).includes("check_signal")) {
              console.log("[Sidebar] Potência detectada!");
              const newSteps = Array.from(
                new Set([...(data.completedSteps || []), "check_signal"])
              ) as StepId[];
              await updateData({ completedSteps: newSteps });
              toast.success("Fibra detectada com sinal adequado!");
            }

            if (isFullyAutomatic) {
              const currentSerial = (data.serial || "").trim().toUpperCase();
              const isFHTT = currentSerial.startsWith("FHTT");
              const isNBEL = currentSerial.startsWith("NBEL");

              if (isFHTT) {
                if (skipResetOnu) {
                  console.log(
                    "[Sidebar] ONU FHTT detectada – Pula Reset ONU e segue fluxo (skipResetOnu ativo)."
                  );
                  const newSteps = Array.from(
                    new Set([...(data.completedSteps || []), "tl1"])
                  ) as StepId[];
                  updateData({ completedSteps: newSteps });
                } else {
                  const resetBtn = document.querySelector(
                    SELECTORS.resetOnu.btnReset
                  ) as HTMLElement;
                  if (resetBtn && !isProcessing.current) {
                    console.log(
                      "[Sidebar] ONU FHTT detectada – Disparando Reset ONU..."
                    );
                    isProcessing.current = true;
                    resetBtn.setAttribute("target", "_self");
                    resetBtn.click();
                  } else if (!resetBtn) {
                    console.log(
                      "[Sidebar] ONU FHTT detectada – Reset não disponível, avançando..."
                    );
                    const newSteps = Array.from(
                      new Set([...(data.completedSteps || []), "tl1"])
                    ) as StepId[];
                    updateData({ completedSteps: newSteps });
                  }
                }
              } else if (isNBEL) {
                console.log(
                  "[Sidebar] ONU NBEL detectada – Pula TL1 e segue fluxo."
                );
                const newSteps = Array.from(
                  new Set([...(data.completedSteps || []), "tl1"])
                ) as StepId[];
                updateData({ completedSteps: newSteps });
              } else if (!isProcessing.current) {
                // DISPARA TL1 AGORA (Apenas automático – Alcatel/outros)
                const tl1Btn = document.querySelector(
                  'a[href*="/tl1/cmd/"]'
                ) as HTMLElement;
                if (tl1Btn) {
                  console.log(
                    "[Sidebar] Potência favorável encontrada! Disparando Comando TL1..."
                  );
                  isProcessing.current = true;
                  tl1Btn.setAttribute("target", "_self");
                  tl1Btn.click();
                }
              }
            }
          } else if (
            isEnabled &&
            isMasterEnabled &&
            isFullyAutomatic &&
            activeScreen === "destino_fttx" &&
            !isProcessing.current
          ) {
            // SEM POTÊNCIA: FICA DE VIGIA (Refresh 15s) - APENAS SE FOR ALCATEL (Pois FHTT/NBEL pula direto)
            const serial = (data.serial || "").trim().toUpperCase();
            const isAlcatel = serial.startsWith("ALCL");

            if (isAlcatel) {
              console.log(
                `[Sidebar] Vigia: Aguardando sinal na tela ${activeScreen}... Atualizando em 15s.`
              );
              isProcessing.current = true;
              vigiaTimer.current = setTimeout(async () => {
                if (window.location.href.includes("53")) {
                  const newRetry = (data.retryCount || 0) + 1;
                  console.log(
                    `[Sidebar] Trava de segurança: incrementando retry para ${newRetry}/10`
                  );
                  await updateData({ retryCount: newRetry });
                  window.location.reload();
                } else {
                  isProcessing.current = false;
                  vigiaTimer.current = null;
                }
              }, 15000);
            } else if (serial.startsWith("FHTT")) {
              if (skipResetOnu) {
                console.log(
                  "[Sidebar] ONU FHTT (Vigia) – Pula Reset ONU e segue fluxo (skipResetOnu ativo)."
                );
                const newSteps = Array.from(
                  new Set([...(data.completedSteps || []), "tl1"])
                ) as StepId[];
                updateData({ completedSteps: newSteps });
              } else {
                // Para FHTT, tenta resetar se o botão estiver visível, senão aguarda sinal
                const resetBtn = document.querySelector(
                  SELECTORS.resetOnu.btnReset
                ) as HTMLElement;
                if (resetBtn && !isProcessing.current) {
                  console.log(
                    "[Sidebar] ONU FHTT (Vigia) – Reset disponível. Disparando..."
                  );
                  isProcessing.current = true;
                  resetBtn.setAttribute("target", "_self");
                  resetBtn.click();
                } else {
                  console.log(
                    "[Sidebar] ONU FHTT – Aguardando sinal ou Reset aparecer..."
                  );
                }
              }
            } else {
              // NBEL ou outros que não Alcatel/FHTT pulam direto
              console.log(
                "[Sidebar] ONU de outro modelo – Pula vigia de potência e segue fluxo."
              );
              const newSteps = Array.from(
                new Set([...(data.completedSteps || []), "tl1"])
              ) as StepId[];
              updateData({ completedSteps: newSteps });
            }
          }
        }

        // Lógica de Vigia do Terminal (TL1)
        if (
          isEnabled &&
          isMasterEnabled &&
          activeScreen === "destino_onu_tl1" &&
          isFullyAutomatic &&
          !isProcessing.current
        ) {
          // No terminal, lida com erros ou falta de dados
          if (hasTerminalError) {
            const isNokiaAlto =
              data.oltNome === "OLT NOKIA ALTO - 192.168.140.10";
            const retryTime = isNokiaAlto ? 30000 : 10000;
            const retryLabel = isNokiaAlto ? "30s" : "10s";

            console.log(
              `[Sidebar] Erro detectado no terminal (${lowText.includes("deny") ? "DENY" : "Erro"}). Reiniciando em ${retryLabel}...`
            );
            isProcessing.current = true;
            setTimeout(async () => {
              const newRetry = (data.retryCount || 0) + 1;
              console.log(
                `[Sidebar] Trava de segurança: incrementando retry para ${newRetry}/10`
              );
              await updateData({ retryCount: newRetry });
              window.location.reload();
            }, retryTime);
          } else if (!hasOpticsData) {
            // Se não tem NADA de dado em 30s, recarrega
            if (!window._tl1_wait_started) {
              window._tl1_wait_started = Date.now();
            } else if (Date.now() - (window._tl1_wait_started || 0) > 30000) {
              console.log(
                `[Sidebar] Terminal travado/sem resposta em 30s. Recarregando...`
              );
              isProcessing.current = true;
              window.location.reload();
            }
          } else {
            // Se tem dados, limpa o timer de espera
            delete window._tl1_wait_started;
          }
        }
      }

      // 2. VERIFICAÇÃO DE STATUS ONLINE (.53 - TAB 1)
      const isOnuAuthDone = (data.completedSteps || []).includes("auth_onu");
      const serialNorm = (data.serial || "").trim().toUpperCase();
      const isAlcatel = serialNorm.startsWith("ALCL");
      const isFHTT = serialNorm.startsWith("FHTT");
      // TL1 Concluído se: Alcatel com TL1 feito, FHTT com Reset feito (ou pulado), ou demais modelos que pulam TL1 (ex: NBEL)
      const isTl1Concluded =
        (data.completedSteps || []).includes("tl1") ||
        (!isAlcatel && (!isFHTT || skipResetOnu));

      // Se a ONU já foi autorizada e o Reset/TL1 foi pulado, marca 'tl1' como concluído
      if (
        isOnuAuthDone &&
        !(data.completedSteps || []).includes("tl1") &&
        !isAlcatel &&
        (!isFHTT || skipResetOnu)
      ) {
        console.log(
          "[Sidebar] Automação: Reset/TL1 pulado por configuração/modelo. Marcando 'tl1' como concluído."
        );
        const newSteps = Array.from(
          new Set([...(data.completedSteps || []), "tl1"])
        ) as StepId[];
        updateData({ completedSteps: newSteps });
      }

      // Só podemos vigiar o online se a ONU já foi autorizada
      // E o TL1 já foi feito (ou pulado p/ FHTT/NBEL)
      if (
        (activeScreen === "destino_servico" ||
          activeScreen === "destino_servico_info" ||
          activeScreen === "destino_fttx") &&
        isOnuAuthDone &&
        isTl1Concluded &&
        !(data.completedSteps || []).includes("check_online")
      ) {
        const statusConn = document.getElementById("statusconn");
        const onlineH1 = statusConn?.querySelector("h1");

        if (onlineH1 && onlineH1.innerText.toLowerCase().includes("online")) {
          console.log(
            "[Sidebar] Checkmate! Cliente ONLINE. Finalizando parte do .53."
          );
          const newSteps = Array.from(
            new Set([...(data.completedSteps || []), "check_online"])
          ) as StepId[];

          // Apenas atualiza o status local da aba. A aba mestre (.35) vai detectar isso
          // e atualizar a fila global.
          await updateData({
            completedSteps: newSteps,
            status: "done",
          });

          toast.success(
            "✨ CLIENTE ONLINE! Parte do destino concluída.",
            10000
          );

          if (vigiaTimer.current) {
            clearTimeout(vigiaTimer.current);
            vigiaTimer.current = null;
          }
        } else if (
          isEnabled &&
          isMasterEnabled &&
          activeScreen === "destino_servico_info" &&
          document.readyState === "complete"
        ) {
          // Já está na aba 1 mas não deu online: MONITORAR (Refresh 35s)
          if (!data.checkOnlineStartTime) {
            updateData({ checkOnlineStartTime: Date.now() });
          }
          if (!isProcessing.current && !vigiaTimer.current) {
            console.log(
              "[Sidebar] Aguardando conexão PPPoE subir... Refresh em 35s."
            );
            isProcessing.current = true;
            vigiaTimer.current = setTimeout(async () => {
              const newSteps =
                (await storage.getMigrationData())?.completedSteps || [];
              if (newSteps.includes("check_online")) {
                console.log(
                  "[Sidebar] Refresh cancelado: Cliente já está online."
                );
                vigiaTimer.current = null;
                isProcessing.current = false;
                return;
              }
              const newRetry = (data.retryCount || 0) + 1;
              console.log(
                `[Sidebar] Trava de segurança: incrementando retry para ${newRetry}/10`
              );
              await updateData({ retryCount: newRetry });
              window.location.reload();
            }, 35000);
          }
        } else if (
          isEnabled &&
          isMasterEnabled &&
          !isProcessing.current &&
          (activeScreen === "destino_servico" ||
            activeScreen === "destino_fttx")
        ) {
          // Vai para a aba 1 (Informações Técnicas) via URL automaticamente se TL1 foi concluído ou ignorado (não Alcatel)

          let targetUrl = "";
          if (data.servicoIdDestino) {
            targetUrl = `http://201.158.20.53:8000/admin/servicos/internet/${data.servicoIdDestino}/?tab=1`;
          } else {
            const currentUrl = window.location.href;
            const baseUrl = currentUrl.split("?")[0];
            targetUrl =
              baseUrl + (baseUrl.endsWith("/") ? "?tab=1" : "/?tab=1");
          }

          // Anti-loop: Só redireciona se a URL for diferente da última tentada OU se passou mais de 5s
          if (
            targetUrl &&
            (lastRedirect.current.url !== targetUrl ||
              Date.now() - lastRedirect.current.time > 5000)
          ) {
            console.log(
              "[Sidebar] TL1 Concluído/Desnecessário. Indo para aba 1 verificar conexao..."
            );
            isProcessing.current = true;
            lastRedirect.current = { url: targetUrl, time: Date.now() };
            updateData({ checkOnlineStartTime: Date.now() });
            window.location.href = targetUrl;
          }
        }
      }

      // Auto-retornar ao contrato na origem (.35) logo após cancelar se cairmos na página do cliente
      if (
        isEnabled &&
        isMasterEnabled &&
        activeScreen === "origem_cliente" &&
        (data.completedSteps || []).includes("cancel_contract") &&
        !(data.completedSteps || []).includes("change_login") &&
        data.loginOriginal
      ) {
        const links = Array.from(
          document.querySelectorAll('a[href*="/admin/servicos/internet/"]')
        ) as HTMLElement[];
        const targetLink = findContractLink(links, data);

        if (targetLink) {
          const href = targetLink.getAttribute("href");
          if (href) {
            console.log(
              "[SGP] Redirecionando automaticamente para alterar login..."
            );
            window.location.href =
              href + (href.endsWith("/") ? "login/change/" : "/login/change/");
            clearInterval(interval);
          }
        }
      }

      // Auto-retornar ao contrato se cairmos na página do cliente mas já alteramos login (!deauth)
      if (
        isEnabled &&
        isMasterEnabled &&
        activeScreen === "origem_cliente" &&
        (data.completedSteps || []).includes("change_login") &&
        !(data.completedSteps || []).includes("deauth_onu") &&
        data.loginOriginal
      ) {
        const links = Array.from(
          document.querySelectorAll('a[href*="/admin/servicos/internet/"]')
        ) as HTMLElement[];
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
      if (
        isEnabled &&
        isMasterEnabled &&
        activeScreen === "destino_status_add" &&
        data.status === "destino_ativando"
      ) {
        handleActivate();
        clearInterval(interval);
      }

      // Lógica de Título Dinâmico (Ajuda no controle visual das abas)
      if (data.status !== "idle") {
        const isDone = (data.completedSteps || []).includes("check_online");
        const isBlocked = (data.retryCount || 0) >= 10;
        let prefix = isDone
          ? "✅ CONCLUÍDO"
          : isBlocked
            ? "❌ BLOQUEADO"
            : "⏳ MIGRANDO";

        // NOVO: Verifica se está demorando muito no online (3 min)
        if (!isDone && data.checkOnlineStartTime) {
          const elapsedSeconds =
            (Date.now() - data.checkOnlineStartTime) / 1000;
          if (elapsedSeconds > 180) {
            prefix = "⚠️ ALERTA (3min+)";
          }
        }

        const targetTitle = `${prefix}: ${data.loginOriginal || data.nomeCliente || "..."}`;
        if (document.title !== targetTitle) {
          document.title = targetTitle;
        }
      }

      // Unificação de telas que representam "estamos dentro do serviço no destino"
      const isDentroDoServico =
        activeScreen === "destino_servico" ||
        activeScreen === "destino_servico_info" ||
        activeScreen === "destino_fttx";

      if (isDentroDoServico) {
        const pathSegments = window.location.pathname.split("/");
        const internetIdx = pathSegments.indexOf("internet");
        const serviceIdDestino =
          internetIdx !== -1 ? pathSegments[internetIdx + 1] : "";

        // SÓ ATUALIZA SE O NOME OU LOGIN BATER (Validação de Identidade)
        // Isso evita que uma aba de outro cliente aberta "sequestre" a migração atual
        const pageText = document.body.innerText.toLowerCase();
        const searchOrig = (data.loginOriginal || "").toLowerCase();
        const searchName = (data.nomeCliente || "").toLowerCase();

        const isCorrectClient =
          (searchOrig && pageText.includes(searchOrig)) ||
          (searchName &&
            searchName.length > 5 &&
            pageText.includes(searchName));

        if (isCorrectClient) {
          // Se o ID na URL for diferente do guardado, mas o NOME bate, atualizamos o ID (Correção dinâmica)
          if (serviceIdDestino && data.servicoIdDestino !== serviceIdDestino) {
            console.log(
              `[Sidebar] ID de destino atualizado para o cliente atual: ${serviceIdDestino}`
            );
            updateData({ servicoIdDestino: serviceIdDestino });
          }

          // Se estamos no serviço e o nome bate, o passo de encontrar cliente está definitivamente OK
          if (!(data.completedSteps || []).includes("find_client_destino")) {
            console.log(
              formatLog(
                "[Sidebar] Cliente identificado com sucesso no destino. Marcando passo..."
              )
            );
            const newSteps = Array.from(
              new Set([...(data.completedSteps || []), "find_client_destino"])
            ) as StepId[];
            updateData({
              completedSteps: newSteps,
              servicoIdDestino: serviceIdDestino,
            });
          }

          // NOVO: Auto-deteção de ativação agora com validação de identidade
          if (
            activeScreen === "destino_servico" &&
            !(data.completedSteps || []).includes("activate_client")
          ) {
            const statusEl = document.querySelector(
              SELECTORS.origem.serviceStatus
            );
            const statusText =
              statusEl?.textContent?.trim().toLowerCase() || "";

            if (statusText.includes("ativo") || statusText.includes("uso")) {
              console.log(
                formatLog(
                  "[SGP] Serviço detectado como ATIVO/EM USO no destino (Identidade OK)."
                )
              );
              const newSteps = Array.from(
                new Set([...data.completedSteps, "activate_client"])
              ) as StepId[];
              updateData({
                status: "destino_ready",
                completedSteps: newSteps,
              });
              if (isFullyAutomatic) {
                toast.success("Cliente ONLINE no destino!");
              }
            }
          }
          // Fallback: se o status já estiver como destino_ready mas a automação
          // não progrediu (por exemplo isProcessing travado), tentamos forçar
          // o início da ativação automaticamente. Logs adicionais ajudam
          // a diagnosticar quando isso acontecer.
          if (
            isFullyAutomatic &&
            data.status === "destino_ready" &&
            activeScreen === "destino_servico" &&
            !(data.completedSteps || []).includes("activate_client")
          ) {
            console.log(
              formatLog(
                "[Sidebar] Fallback: status=destino_ready detectado. Tentando iniciar ativação..."
              )
            );
            if (!isProcessing.current) {
              const btn =
                document.querySelector('a[href*="/status/add/"]') ||
                Array.from(
                  document.querySelectorAll("a.button.green, a.button")
                ).find((el) => el.textContent?.includes("Status"));
              if (btn) {
                try {
                  isProcessing.current = true;
                  const contractMatch = btn
                    .getAttribute("href")
                    ?.match(/\/contrato\/(\d+)\//);
                  const contratoId = contractMatch ? contractMatch[1] : "";
                  updateData({
                    status: "destino_ativando",
                    ...(contratoId ? { contratoIdDestino: contratoId } : {}),
                  }).then(async () => {
                    console.log(
                      formatLog(
                        "[Sidebar] Fallback: clicando no botão de ativação (fallback)."
                      )
                    );
                    await clickOrSimulate(
                      btn as HTMLElement,
                      "Iniciar Ativação (fallback)",
                      "a[href*='/status/add/']",
                      isMasterEnabled
                    );
                  });
                } catch (e) {
                  console.error(
                    new Date().toISOString(),
                    "[Sidebar] Fallback: erro ao tentar iniciar ativação",
                    e
                  );
                  isProcessing.current = false;
                }
              } else {
                console.log(
                  formatLog(
                    "[Sidebar] Fallback: botão de ativação não encontrado na página destino_servico"
                  )
                );
              }
            } else {
              console.log(
                formatLog(
                  "[Sidebar] Fallback: não iniciou ativação porque isProcessing.current está travado"
                )
              );
            }
          }
        }
      }

      if (
        isEnabled &&
        isMasterEnabled &&
        activeScreen === "origem_servico" &&
        data.status === "collecting"
      ) {
        const isOffline = isOfflineElement(document);
        if (isOffline && !window._offline_alert_played) {
          window._offline_alert_played = true;
          console.log(
            "[Sidebar] Alerta sonoro: Cliente Offline detectado na origem."
          );
          playNotificationSound("alert");
        }
      }

      if (
        (activeScreen === "destino_cliente_list" ||
          activeScreen === "destino_cliente") &&
        data.loginOriginal
      ) {
        // Soft Lock: Não entrar no contrato se já terminamos tudo (auth_onu feito)
        if (
          !isProcessing.current &&
          !(data.completedSteps || []).includes("auth_onu")
        ) {
          console.log(
            formatLog(
              "[Sidebar] Tentando entrar no contrato no destino (Necessário para ativação ou provisionamento)..."
            )
          );
          // Busca primeiro por links de contrato (internet), depois por links de cliente (para entrar no dashboard)
          const linkSelectors = [
            'a[href*="/admin/servicos/internet/"]',
            'a[href*="/admin/servicos/internet/detail/"]',
            'a[href*="/admin/contrato/"]',
            'a[href*="/admin/cadastro/contrato/"]',
            'a[href*="/admin/cliente/"]',
            'a[href*="/admin/cadastro/cliente/"]',
          ];

          let allLinks: HTMLElement[] = [];
          for (const selector of linkSelectors) {
            const found = Array.from(
              document.querySelectorAll(selector)
            ) as HTMLElement[];
            if (found.length > 0) {
              allLinks = [...allLinks, ...found];
            }
          }

          // Filtrar links duplicados por href
          const seenHrefs = new Set();
          const links = allLinks.filter((link) => {
            const href = link.getAttribute("href");
            if (!href || seenHrefs.has(href)) return false;
            // Evitar links de ação direta (como ativar/cancelar) para garantir que entramos na ficha técnica primeiro
            if (
              href.includes("/status/add/") ||
              href.includes("/change/") ||
              href.includes("/delete/") ||
              href.includes("/deauth/")
            )
              return false;
            seenHrefs.add(href);
            return true;
          });

          console.log(
            formatLog(`[Sidebar] Encontrados ${links.length} links potenciais.`)
          );
          const targetLink = findContractLink(links, data);

          if (targetLink) {
            console.log(
              "[SGP] Alvo encontrado para redirecionamento automático!"
            );
            isProcessing.current = true;

            const href = targetLink.getAttribute("href");
            if (href && !href.startsWith("javascript:")) {
              console.log("[SGP] Redirecionando automaticamente para:", href);
              window.location.href = href;
            } else {
              console.log(
                "[SGP] Alvo possui link javascript ou requer clique. Usando ponte..."
              );
              const selector = targetLink.id
                ? `#${targetLink.id}`
                : 'a[href*="/admin/servicos/internet/"]';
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
      if (
        (activeScreen === "destino_servico" ||
          activeScreen === "destino_servico_info") &&
        (data.completedSteps || []).includes("activate_client") &&
        !(data.completedSteps || []).includes("auth_onu")
      ) {
        const select = document.querySelector(
          SELECTORS.destino.oltSelect
        ) as HTMLSelectElement;
        const ajaxIndicator = document.querySelector("#ajax-indicator");
        const isAjaxLoading =
          ajaxIndicator &&
          (ajaxIndicator as HTMLElement).style.display !== "none";

        if (select && data.oltNome && !isAjaxLoading && !isProcessing.current) {
          // Verifica se a OLT selecionada no momento já bate com o nome coletado
          const selectedText = (
            select.options[select.selectedIndex]?.text || ""
          ).toUpperCase();
          const targetText = (data.oltNome || "").toUpperCase().trim();
          const isOltCorrect = selectedText.includes(targetText);

          if (!isOltCorrect) {
            if (isFullyAutomatic) {
              console.log(
                "[Sidebar] Automação (Full): Nome da OLT não bate. Selecionando OLT correta..."
              );
              isProcessing.current = true;
              sgp.autoSelectUnauthOnu(data).then(() => {
                isProcessing.current = false;
              });
            }
          } else {
            // OLT já está certa e o AJAX parou. Tenta buscar a ONU na tabela automaticamente no Modo Putaria.
            const table = document.querySelector(SELECTORS.destino.unauthTable);
            if (table && isFullyAutomatic) {
              console.log(
                "[Sidebar] Automação (Full): OLT Correta. Buscando ONU na tabela..."
              );
              isProcessing.current = true;
              sgp.searchAndClickOnu(data.serial || "").then(() => {
                // Se clicou, a página vai mudar. Senão, liberamos a trava em 4s para novo check.
                setTimeout(() => {
                  isProcessing.current = false;
                }, 4000);
              });
            }
          }
        }
      }

      // Preenchimento automático no provisionamento (.53) - REMOVIDO DUPLICIDADE (Lógica agora unificada no bloco acima)

      // Detectar status "Pendente" na origem e dar um "empurrão" (refresh)
      if (
        activeScreen === "origem_servico" &&
        (data.completedSteps || []).includes("change_login") &&
        !(data.completedSteps || []).includes("deauth_onu")
      ) {
        const statusEl = document.querySelector(SELECTORS.origem.serviceStatus);
        const statusText = statusEl?.textContent?.trim().toLowerCase();

        if (statusText === "pendente") {
          console.log(
            "[Sidebar] Status detectado como PENDENTE. Aguardando atualização do SGP..."
          );
          // Se estiver pendente por mais de 5 segundos nesta tela, dá um refresh para forçar atualização
          if (!window._pending_refresh_set) {
            window._pending_refresh_set = true;
            toast.info(
              "Serviço está PENDENTE. Atualizando página em 4s para sincronizar...",
              4000
            );
            setTimeout(() => {
              window.location.reload();
            }, 4000);
          }
        }
      }

      // AUTO-PRÓXIMO DA FILA: Redirecionamento da fila para o servidor .35 - LÓGICA MOVIDA PARA O INÍCIO DO LOOP PARA EVITAR SAFETY LOCKS

      if (autoConfirm && !isProcessing.current && data.status !== "idle") {
        if (screen === "origem_servico" && data.status === "collecting") {
          const hasRequiredData =
            data.loginOriginal &&
            data.serial &&
            data.oltNome &&
            data.templateNome;
          if (!hasRequiredData) {
            if (window._auto_confirm_timer) {
              delete window._auto_confirm_timer;
            }
            return;
          }
          if (!window._auto_confirm_timer) {
            window._auto_confirm_timer = true;
            toast.info("Auto-Confirmando dados em 3s...", 3000);
            setTimeout(() => {
              delete window._auto_confirm_timer;
              handleConfirmGathered();
            }, 3000);
          }
        } else if (
          screen === "destino_auth_onu" &&
          provisionCountdown === 0 &&
          !(data.completedSteps || []).includes("auth_onu")
        ) {
          const btn = document.querySelector(
            SELECTORS.destinoAuth.btnCadastrar
          ) as HTMLElement;
          if (btn) {
            console.log("[AutoConfirm] Clicando em Confirmar Cadastro...");
            const completed = Array.from(
              new Set([...(data.completedSteps || []), "auth_onu"])
            ) as StepId[];
            updateData({
              completedSteps: completed,
              status: "destino_provisionando",
            });
            await clickOrSimulate(
              btn,
              "Confirmar Cadastro",
              SELECTORS.destinoAuth.btnCadastrar
            );
          }
        } else if (
          screen === "destino_ip_add" &&
          data.ip &&
          (data.completedSteps || []).includes("activate_client") &&
          !(data.completedSteps || []).includes("set_fixed_ip")
        ) {
          // Auto-preenchimento de IP se estiver no modo auto-confirm
          console.log("[AutoConfirm] Preenchendo IP Fixo...");
          handleSetFixedIp();
        } else if (
          (screen === "destino_servico" ||
            screen === "destino_ip_add" ||
            screen === "destino_servico_info") &&
          autoConfirm &&
          !isProcessing.current &&
          (data.completedSteps || []).includes("activate_client") &&
          (!data.ip || (data.completedSteps || []).includes("set_fixed_ip")) &&
          !(data.completedSteps || []).includes("auth_onu")
        ) {
          // Após Ativar (e Setar IP se houver), inicia busca da OLT/Serial automaticamente
          console.log("[AutoConfirm] Iniciando busca OLT/Serial...");
          handleSearchOnu();
        } else if (
          (screen === "destino_servico" ||
            screen === "destino_ip_add" ||
            screen === "destino_servico_info") &&
          autoConfirm &&
          !isProcessing.current &&
          !(data.completedSteps || []).includes("activate_client")
        ) {
          // Auto-navegar para tela de Ativação no .53
          const btn = document.querySelector(
            'a[href*="/status/add/"]'
          ) as HTMLElement;
          if (btn) {
            await clickOrSimulate(
              btn,
              "Navegar para Ativação",
              'a[href*="/status/add/"]'
            );
          }
        } else if (
          screen === "destino_status_add" &&
          autoConfirm &&
          !isProcessing.current &&
          !(data.completedSteps || []).includes("activate_client")
        ) {
          // Auto-confirmar Ativação no .53
          console.log("[AutoConfirm] Executando Ativação automática...");
          handleActivate();
        }
      }
    }, 500);

    return () => clearInterval(interval);
  }, [
    autoConfirm,
    autoNextInQueue,
    autoSkipOfflineAndMigrated,
    currentServiceStatus,
    data,
    disableAutoStartTimer,
    getMyQueueId,
    handleActivate,
    handleCancel,
    handleChangeLogin,
    handleCollectOnu,
    handleConfirmGathered,
    handleDeauth,
    handleGoToCancel,
    handleNextInQueue,
    handleProvision,
    handleSearchOnu,
    handleSetFixedIp,
    handleStartMigration,
    hasOpticsData,
    hasSignal,
    hasTerminalError,
    isEnabled,
    isFullyAutomatic,
    isLinkedContractDetected,
    isMasterEnabled,
    isMigrated,
    isOffline,
    isProcessing,
    isReady,
    isSimulationMode,
    isSgpLoadingPower,
    provisionCountdown,
    queue,
    queueIndex,
    refreshCountdown,
    screen,
    skipResetOnu,
    startMigrationCountdown,
    updateData,
    updateQueueStatus,
    workMode,
  ]);

  // Listener para Atalhos de Teclado
  useEffect(() => {
    const handleKeydown = async (e: KeyboardEvent) => {
      // Log de depuração básico de tecla pressionada
      const activeEl = document.activeElement;

      // 1. Alt + Enter para Confirmar Dados (Origem ou Destino)
      if (e.altKey && e.key === "Enter") {
        if (screen === "origem_servico" && data.status === "collecting") {
          console.log("[Shortcut] Confirmando dados da coleta (Alt+Enter)...");
          handleConfirmGathered();
        } else if (screen === "destino_auth_onu" && provisionCountdown === 0) {
          console.log(
            "[Shortcut] Confirmando cadastro no destino (Alt+Enter)..."
          );
          const btn = document.querySelector(
            SELECTORS.destinoAuth.btnCadastrar
          ) as HTMLElement;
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

      // Evitar atalhos se o foco estiver em campos de texto, inputs ou select
      if (
        activeEl &&
        (activeEl.tagName === "INPUT" ||
          activeEl.tagName === "TEXTAREA" ||
          activeEl.tagName === "SELECT" ||
          activeEl.getAttribute("contenteditable") === "true")
      ) {
        console.log(
          `[Shortcut Debug] Tecla "${e.key}" ignorada pois o elemento ativo é um input/textarea:`,
          activeEl
        );
        return;
      }

      // 2. Atalhos Numéricos (1 a 9)
      if (
        !e.altKey &&
        !e.ctrlKey &&
        !e.metaKey &&
        e.key >= "1" &&
        e.key <= "9"
      ) {
        const digit = e.key;
        console.log(
          `[Shortcut Debug] Tecla numérica detectada: "${digit}". Iniciando busca de botões...`
        );

        const host = document.querySelector("#sgp-migration-ext-root");
        const root = host?.shadowRoot;
        if (!root) {
          console.error(
            "[Shortcut Debug] ShadowRoot de '#sgp-migration-ext-root' não encontrado!"
          );
          return;
        }

        const buttons = Array.from(
          root.querySelectorAll("button")
        ) as HTMLButtonElement[];
        console.log(
          `[Shortcut Debug] Encontrados ${buttons.length} botões no sidebar:`,
          buttons.map((b) => b.textContent?.trim())
        );

        const targetBtn = buttons.find((btn) => {
          const txt = btn.textContent || "";
          // Verifica se contém o número seguido de ponto (Ex: "1.", "2.", "3.")
          const match = txt.includes(`${digit}.`) || txt.includes(`${digit} .`);
          if (match) {
            console.log(
              `[Shortcut Debug] Match encontrado no botão: "${txt}" (Dígito: ${digit})`
            );
          }
          return match;
        });

        if (targetBtn) {
          if (targetBtn.disabled) {
            console.warn(
              `[Shortcut Debug] Botão encontrado para a tecla ${digit} está DESABILITADO:`,
              targetBtn.textContent
            );
          } else {
            console.log(
              `[Shortcut Debug] ✅ EXECUTANDO CLICK na tecla ${digit}:`,
              targetBtn.textContent
            );
            e.preventDefault();
            targetBtn.click();
          }
        } else {
          console.log(
            `[Shortcut Debug] Nenhum botão correspondente ao dígito "${digit}." encontrado.`
          );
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

  const handleToggleStep = async (id: StepId) => {
    const isDone = (data.completedSteps || []).includes(id);
    let newSteps: StepId[];
    let newStatus = data.status;

    if (isDone) {
      newSteps = (data.completedSteps || []).filter((s) => s !== id);
      // Sincronização de Status ao desmarcar
      if (id === "collect") newStatus = "idle";
      if (id === "activate_client") newStatus = "destino_ready";
      if (id === "auth_onu") newStatus = "destino_ready";
    } else {
      newSteps = [...(data.completedSteps || []), id];
      // Sincronização de Status ao marcar manualmente
      if (id === "collect") newStatus = "collecting";
      if (id === "auth_onu") newStatus = "destino_provisionando";
    }

    await updateData({
      completedSteps: Array.from(new Set(newSteps)) as StepId[],
      status: newStatus,
    });
  };

  const handleReset = async () => {
    if (
      window.confirm(
        "Deseja realmente limpar todos os dados e reiniciar o fluxo?"
      )
    ) {
      await storage.clearMigrationData();
      setData(INITIAL_DATA);
      isProcessing.current = false;
      toast.info("Fluxo reiniciado com sucesso.");
    }
  };

  const handleIncrement = async (recordInHistory = false) => {
    void recordInHistory;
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
    toast.success("🚀 Migração concluída com sucesso!", 3000);

    // Busca ID da fila desta aba (mesmo se data.searchContractId já foi limpo)
    const myQueueId = await getMyQueueId();
    if (myQueueId) {
      await updateQueueStatus(myQueueId, "concluido full");
    }

    await storage.clearMigrationData();
    setData(INITIAL_DATA);
    isProcessing.current = false;

    if (shouldClose) {
      setTimeout(() => {
        chrome.runtime.sendMessage({ type: "CLOSE_TAB" });
      }, 1500);
    }
  };

  const handleFinishAndGoToComodato = async () => {
    // Calcular tempo decorrido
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
    toast.success(
      "🚀 Migração concluída com sucesso! Carregando Comodato...",
      3000
    );

    // Busca ID da fila desta aba (mesmo se data.searchContractId já foi limpo)
    const myQueueId = await getMyQueueId();
    if (myQueueId) {
      await updateQueueStatus(myQueueId, "concluido full");
    }

    // Mudar modo para 'comodato' nas configurações
    await storage.setUiSettings({ currentMode: "comodato" });
    setWorkMode("comodato");

    const baseUrlDestino = "http://201.158.20.53:8000";
    let clientIdDestino: string | null = null;

    // Método 1: Tentar puxar direto do DOM
    const clienteLink = document.querySelector(
      'a[href*="/admin/cliente/"]'
    ) as HTMLAnchorElement;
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
      if (
        !isNaN(origClientId) &&
        !isNaN(origContractId) &&
        origContractId < 20500
      ) {
        clientIdDestino = String(origClientId + 119899);
      }
    }

    // Método 3: Fazer busca rápida por autocomplete
    if (!clientIdDestino) {
      let search = "";
      const rawDoc = (data.documentoCliente || "").trim();
      const rawLogin = (data.loginOriginal || data.loginAlterado || "").trim();
      const cpfRegex = new RegExp(
        "(\\d{2}[.\\-/\\s]?\\d{3}[.\\-/\\s]?\\d{3}[.\\-/\\s]?\\d{4}[.\\-/\\s]?\\d{2})|(\\d{3}[.\\-/\\s]?\\d{3}[.\\-/\\s]?\\d{3}[.\\-/\\s]?\\d{2})"
      );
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
      status: "idle" as const,
      completedSteps: [],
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
  if (!isMasterEnabled) return null;

  return (
    <>
      {/* Botão de Minimizar (Sempre fora para ser clicável) */}
      <button
        onClick={() => setIsMinimized(!isMinimized)}
        className="sgp-minimize-handle"
        style={{
          right: isMinimized ? 0 : 350,
        }}
        title={isMinimized ? "Expandir" : "Recolher"}
      >
        {isMinimized ? "◀" : "▶"}
      </button>

      <div
        id="sgp-migration-root"
        style={{
          transform: isMinimized ? "translateX(100%)" : "none",
          opacity: isMinimized ? 0 : opacity,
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
            className={`sgp-emergency-btn ${isEnabled ? "stop" : "run"}`}
            title={isEnabled ? "PARAR TUDO (EMERGÊNCIA)" : "ATIVAR AUTOMAÇÃO"}
          >
            {isEnabled ? "STOP" : "RUN"}
          </button>

          <button
            onClick={() => setShowSettings(!showSettings)}
            className={`sgp-settings-toggle-btn ${showSettings ? "active" : ""}`}
            title="Configurações Extras"
          >
            ⚙️
          </button>

          <h1
            className={`sgp-sidebar-title ${isFullyAutomatic ? "sgp-sidebar-title-auto" : ""}`}
            style={{ opacity: isEnabled ? 1 : 0.5 }}
          >
            Nexus SGP {isFullyAutomatic && "🚀"}
          </h1>

          {(activeTabs > 0 || finishedTabs > 0) && (
            <div className="sgp-header-badges-container">
              {activeTabs > 0 && (
                <div className="sgp-header-badge-active">
                  <span className="sgp-dot-active"></span>
                  MIGRANDO: {activeTabs}
                </div>
              )}
              {finishedTabs > 0 && (
                <div className="sgp-header-badge-finished">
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
          autoSkipOfflineAndMigrated={autoSkipOfflineAndMigrated}
          setAutoSkipOfflineAndMigrated={setAutoSkipOfflineAndMigrated}
          autoSkipCompletedComodato={autoSkipCompletedComodato}
          setAutoSkipCompletedComodato={setAutoSkipCompletedComodato}
          skipResetOnu={skipResetOnu}
          setSkipResetOnu={setSkipResetOnu}
        />

        {isSimulationMode && (
          <div className="sgp-simulation-banner">
            ⚠️ MODO SIMULAÇÃO: ENVIO BLOQUEADO
          </div>
        )}

        <div className="sgp-sidebar-content">
          {workMode === "menu" && (
            <div className="sgp-menu sgp-menu-container animate-fade">
              <div className="sgp-menu-header">
                <h3>NEXUS SGP</h3>
                <p>Selecione o módulo de trabalho</p>
              </div>

              <div className="sgp-menu-list">
                <button
                  className="sgp-btn sgp-menu-btn-large primary"
                  onClick={async () => {
                    setWorkMode("migration");
                    await storage.setUiSettings({ currentMode: "migration" });
                  }}
                >
                  <span className="sgp-menu-btn-large-icon">🚀</span>
                  Migração de Login (.35 ➔ .53)
                </button>

                <button
                  className="sgp-btn sgp-menu-btn-large secondary"
                  onClick={async () => {
                    setWorkMode("comodato");
                    await storage.setUiSettings({ currentMode: "comodato" });
                  }}
                >
                  <span className="sgp-menu-btn-large-icon">📦</span>
                  Módulo de Comodato
                </button>

                <button
                  className="sgp-btn sgp-menu-btn-large tertiary"
                  style={{
                    background:
                      "linear-gradient(135deg, rgba(98,182,203,0.15) 0%, rgba(53,143,159,0.15) 100%)",
                    border: "1px solid rgba(98,182,203,0.3)",
                    color: "#fff",
                    marginTop: "8px",
                  }}
                  onClick={async () => {
                    setWorkMode("servicos");
                    await storage.setUiSettings({ currentMode: "servicos" });
                  }}
                >
                  <span className="sgp-menu-btn-large-icon">🌐</span>
                  Módulo de Serviços Digitais
                </button>
              </div>

              <div className="sgp-menu-hint-box">
                💡 Você pode alternar entre os módulos a qualquer momento
                através do menu.
              </div>
            </div>
          )}

          {/* 
            📦 MÓDULO DE COMODATO
            Renderizado quando workMode === 'comodato'.
          */}
          {/* 
            🌐 MÓDULO DE SERVIÇOS DIGITAIS
            Renderizado quando workMode === 'servicos'.
          */}
          {workMode === "servicos" && (
            <ServicosModule setWorkMode={setWorkMode} />
          )}

          {/* 
            📦 MÓDULO DE COMODATO
            Renderizado quando workMode === 'comodato'.
          */}
          {workMode === "comodato" && (
            <ComodatoModule
              data={data}
              setWorkMode={setWorkMode}
              screen={screen}
              queue={queue}
              queueIndex={queueIndex}
              queueStatuses={queueStatuses}
              queueTabAssignments={queueTabAssignments}
              showQueueStatus={showQueueStatus}
              setShowQueueStatus={setShowQueueStatus}
              setShowQueueModal={setShowQueueModal}
              handleNextInQueue={handleNextInQueue}
              handleClearQueue={handleClearQueue}
              handleReset={handleReset}
            />
          )}

          {/* 
            🚀 MÓDULO DE MIGRAÇÃO
            Renderizado quando workMode === 'migration'.
          */}
          {workMode === "migration" && (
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
              isOffline={isOffline}
              isMigrated={isMigrated}
              startMigrationCountdown={startMigrationCountdown}
              provisionCountdown={provisionCountdown}
              showDataPreview={showDataPreview}
              isProcessing={isProcessingVal}
              isProcessingRef={isProcessing}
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
              // Handlers
              handleDecrement={handleDecrement}
              handleIncrement={handleIncrement}
              handleResetCount={handleResetCount}
              handleNextInQueue={handleNextInQueue}
              handleClearQueue={handleClearQueue}
              handleToggleStep={handleToggleStep}
              handleStartMigration={handleStartMigration}
              handleConfirmGathered={handleConfirmGathered}
              handleReset={handleReset}
              handleGoToCancel={handleGoToCancel}
              handleGoToChangeLogin={handleGoToChangeLogin}
              handleDeauth={handleDeauth}
              handleOpenDestinoSearch={handleOpenDestinoSearch}
              handleCancel={handleCancel}
              handleChangeLogin={handleChangeLogin}
              handleSetFixedIp={handleSetFixedIp}
              handleSearchOnu={handleSearchOnu}
              handleProvision={handleProvision}
              handleActivate={handleActivate}
              handleFinishAndReset={handleFinishAndReset}
              handleFinishAndGoToComodato={handleFinishAndGoToComodato}
            />
          )}

          {/* MODAL PARA IMPORTAR FILA (Disponível Globalmente) */}
          <SidebarQueue
            showQueueModal={showQueueModal}
            setShowQueueModal={setShowQueueModal}
            queueInput={queueInput}
            setQueueInput={setQueueInput}
            handleStartQueue={handleStartQueue}
          />
        </div>

        <div
          className="sgp-version-footer-row"
          style={{ justifyContent: "center" }}
        >
          <div
            onClick={handleVersionClick}
            className="sgp-version-footer"
            style={{ flex: 1, textAlign: "center" }}
          >
            Nexus SGP v1.0.0 {isDeveloperMode && "🛠️"}
          </div>
        </div>
      </div>
    </>
  );
};

export default Sidebar;
