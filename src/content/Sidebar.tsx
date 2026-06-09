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
import { storage, type UiSettings, type MigrationStats, type MigrationHistoryItem, type WorkMode } from "../lib/storage";
import { sgp, clickOrSimulate } from "../lib/sgp";
import { toast } from "../lib/toast";
import { SELECTORS } from "../lib/selectors";
import type { MigrationData, StepId } from "../types/migration";
import { SidebarSettings, SidebarQueue } from "./components";
import { useDeveloperMode, useMigrationQueue, useMigrationAutomation, usePollingLoop } from "./hooks";

// Módulos principais importados estaticamente para evitar erros de caminhos 404 em scripts de conteúdo
import ComodatoModule from "../modules/comodato/ComodatoModule";
import MigrationModule from "../modules/migracao/MigrationModule";
import ServicosModule from "../modules/servicos/ServicosModule";

import { INITIAL_DATA } from "../lib/constants";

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
  const [autoSkipOfflineAndMigrated, setAutoSkipOfflineAndMigrated] = useState(true);
  const [autoSkipCompletedComodato, setAutoSkipCompletedComodato] = useState(true);
  const [skipResetOnu, setSkipResetOnu] = useState(true);
  const [isLinkedContractDetected, setIsLinkedContractDetected] = useState(false);
  const [currentServiceStatus, setCurrentServiceStatus] = useState("");
  const [isReady, setIsReady] = useState(false);
  const [workMode, setWorkMode] = useState<WorkMode>('menu');

  const lastHref = React.useRef(window.location.href);
  const lastFinishedUrl = React.useRef<string | null>(null);
  const cachedTabId = React.useRef<number | null>(null);
  const lastRedirect = React.useRef({ url: '', time: 0 });

  // Auto-minimizar no servidor .35 quando estiver no modo comodato
  /* useEffect(() => {
     if (workMode === 'comodato' && window.location.host.includes("35")) {
       setIsMinimized(true);
     }
   }, [workMode]); */

  const screen = detectScreen();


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
    lastFinishedUrl
  });

  const handleConfirmGathered = useCallback(async () => {
    const newSteps = Array.from(new Set([...data.completedSteps, "collect"])) as StepId[];

    await updateData({
      status: "confirming",
      completedSteps: Array.from(new Set(newSteps)) as StepId[],
      timestamp: Date.now()
    });
  }, [data.completedSteps, updateData]);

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
      setIsFullyAutomatic(!!uiSettings.isFullyAutomatic);
      setIsSimulationMode(!!uiSettings.isSimulationMode);
      setDisableOltAltoAlert(!!uiSettings.disableOltAltoAlert);
      setShowWorkPace(!!uiSettings.showWorkPace);
      setDisableAutoStartTimer(!!uiSettings.disableAutoStartTimer);
      setAutoNextInQueue(!!uiSettings.autoNextInQueue);
      setAutoConfirm(!!uiSettings.autoConfirm);
      setAutoSkipOfflineAndMigrated(uiSettings.autoSkipOfflineAndMigrated !== false);
      setAutoSkipCompletedComodato(uiSettings.autoSkipCompletedComodato !== false);
      setSkipResetOnu(uiSettings.skipResetOnu !== false);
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

    // (MOVED para usePollingLoop.ts) Busca automática via URL (?ext_search_login=...)
    // Agora é tratada pelo polling loop na seção `origem_servico_list` para eliminar
    // a condição de corrida entre o setTimeout do init() e o loop de polling.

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
          setIsFullyAutomatic(!!nextUi.isFullyAutomatic);
          setIsSimulationMode(!!nextUi.isSimulationMode);
          setDisableOltAltoAlert(!!nextUi.disableOltAltoAlert);
          setIsDeveloperMode(!!nextUi.isDeveloperMode);
          setShowWorkPace(!!nextUi.showWorkPace);
          setDisableAutoStartTimer(!!nextUi.disableAutoStartTimer);
          setAutoNextInQueue(!!nextUi.autoNextInQueue);
          setAutoConfirm(!!nextUi.autoConfirm);
          setAutoSkipOfflineAndMigrated(nextUi.autoSkipOfflineAndMigrated !== false);
          setAutoSkipCompletedComodato(nextUi.autoSkipCompletedComodato !== false);
          setSkipResetOnu(nextUi.skipResetOnu !== false);
          setShowDataPreview(!!nextUi.showDataPreview);
          setWorkMode(nextUi.currentMode || 'menu');
        }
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

  const toggleSimulation = async () => {
    const next = !isSimulationMode;
    setIsSimulationMode(next);
    await storage.setUiSettings({ isSimulationMode: next });
    if (next) toast.warning("Modo Simulação Ativado: botões de envio foram bloqueados.");
    else toast.success("Modo Simulação Desativado.");
  };

  // Listener para aguardar confirmação de sessão desconectada
  useEffect(() => {
    const handleSessionDisconnected = () => {
      console.log("[Sidebar] SGP_SESSION_DISCONNECTED_CONFIRMED recebido!");
      toast.success("Sessão desconectada com sucesso no SGP!");
      updateData({ session_disconnected: true });
    };

    window.addEventListener("SGP_SESSION_DISCONNECTED_CONFIRMED", handleSessionDisconnected);
    return () => {
      window.removeEventListener("SGP_SESSION_DISCONNECTED_CONFIRMED", handleSessionDisconnected);
    };
  }, [updateData]);

  // Monitor especial de OLT
  useEffect(() => {
    if (!disableOltAltoAlert && data.oltNome === "OLT NOKIA ALTO - 192.168.140.10" && data.serial?.startsWith("ALCL")) {
      toast.warning("Atenção: OLT NOKIA ALTO Detectada!", 10000);
    }
  }, [data.oltNome, data.serial, disableOltAltoAlert]);

  // =========================================================================
  // 🔄 LOOP DE MONITORAMENTO GLOBAL (POLLING DE 500MS)
  // =========================================================================
  // Extraído para o hook usePollingLoop — Sidebar.tsx foca apenas em UI.
  usePollingLoop({
    isMasterEnabled,
    isEnabled,
    isReady,
    isFullyAutomatic,
    autoConfirm,
    autoNextInQueue,
    autoSkipOfflineAndMigrated,
    disableAutoStartTimer,
    skipResetOnu,
    workMode,
    data,
    queue,
    queueIndex,
    screen,
    currentServiceStatus,
    provisionCountdown,
    hasSignal,
    hasTerminalError,
    hasOpticsData,
    startMigrationCountdown,
    refreshCountdown,
    isLinkedContractDetected,
    isOffline,
    isMigrated,
    isSgpLoadingPower,
    setCurrentServiceStatus,
    setProvisionCountdown,
    setHasSignal,
    setHasTerminalError,
    setHasOpticsData,
    setStartMigrationCountdown,
    setRefreshCountdown,
    setIsLinkedContractDetected,
    setIsOffline,
    setIsMigrated,
    setIsSgpLoadingPower,
    isProcessing,
    vigiaTimer,
    lastHref,
    lastFinishedUrl,
    lastRedirect,
    updateData,
    setData,
    updateQueueStatus,
    getMyQueueId,
    handleNextInQueue,
    handleCollectOnu,
    handleGoToCancel,
    handleCancel,
    handleChangeLogin,
    handleDeauth,
    handleActivate,
    handleStartMigration,
    handleConfirmGathered,
    handleProvision,
    handleSearchOnu,
    handleSetFixedIp,
  });


  // Listener para Atalhos de Teclado
  useEffect(() => {
    const handleKeydown = async (e: KeyboardEvent) => {
      // Log de depuração básico de tecla pressionada
      const activeEl = document.activeElement;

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

      // Evitar atalhos se o foco estiver em campos de texto, inputs ou select
      if (activeEl && (
        activeEl.tagName === 'INPUT' ||
        activeEl.tagName === 'TEXTAREA' ||
        activeEl.tagName === 'SELECT' ||
        activeEl.getAttribute('contenteditable') === 'true'
      )) {
        console.log(`[Shortcut Debug] Tecla "${e.key}" ignorada pois o elemento ativo é um input/textarea:`, activeEl);
        return;
      }

      // 2. Atalhos Numéricos (1 a 9)
      if (!e.altKey && !e.ctrlKey && !e.metaKey && e.key >= '1' && e.key <= '9') {
        const digit = e.key;
        console.log(`[Shortcut Debug] Tecla numérica detectada: "${digit}". Iniciando busca de botões...`);

        const host = document.querySelector('#sgp-migration-ext-root');
        const root = host?.shadowRoot;
        if (!root) {
          console.error("[Shortcut Debug] ShadowRoot de '#sgp-migration-ext-root' não encontrado!");
          return;
        }

        const buttons = Array.from(root.querySelectorAll('button')) as HTMLButtonElement[];
        console.log(`[Shortcut Debug] Encontrados ${buttons.length} botões no sidebar:`, buttons.map(b => b.textContent?.trim()));

        const targetBtn = buttons.find(btn => {
          const txt = btn.textContent || "";
          // Verifica se contém o número seguido de ponto (Ex: "1.", "2.", "3.")
          const match = txt.includes(`${digit}.`) || txt.includes(`${digit} .`);
          if (match) {
            console.log(`[Shortcut Debug] Match encontrado no botão: "${txt}" (Dígito: ${digit})`);
          }
          return match;
        });

        if (targetBtn) {
          if (targetBtn.disabled) {
            console.warn(`[Shortcut Debug] Botão encontrado para a tecla ${digit} está DESABILITADO:`, targetBtn.textContent);
          } else {
            console.log(`[Shortcut Debug] ✅ EXECUTANDO CLICK na tecla ${digit}:`, targetBtn.textContent);
            e.preventDefault();
            targetBtn.click();
          }
        } else {
          console.log(`[Shortcut Debug] Nenhum botão correspondente ao dígito "${digit}." encontrado.`);
        }
      }
    };

    window.addEventListener('keydown', handleKeydown);
    return () => window.removeEventListener('keydown', handleKeydown);
  }, [screen, data.status, data.completedSteps, provisionCountdown, handleConfirmGathered, updateData]);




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
          right: isMinimized ? 0 : 350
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
            className={`sgp-emergency-btn ${isEnabled ? 'stop' : 'run'}`}
            title={isEnabled ? "PARAR TUDO (EMERGÊNCIA)" : "ATIVAR AUTOMAÇÃO"}
          >
            {isEnabled ? "STOP" : "RUN"}
          </button>

          <button
            onClick={() => setShowSettings(!showSettings)}
            className={`sgp-settings-toggle-btn ${showSettings ? 'active' : ''}`}
            title="Configurações Extras"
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
          {workMode === 'menu' && (
            <div className="sgp-menu sgp-menu-container animate-fade">
              <div className="sgp-menu-header">
                <h3>NEXUS SGP</h3>
                <p>Selecione o módulo de trabalho</p>
              </div>

              <div className="sgp-menu-list">
                <button
                  className="sgp-btn sgp-menu-btn-large primary"
                  onClick={async () => {
                    setWorkMode('migration');
                    await storage.setUiSettings({ currentMode: 'migration' });
                  }}
                >
                  <span className="sgp-menu-btn-large-icon">🚀</span>
                  Migração de Login (.35 ➔ .53)
                </button>

                <button
                  className="sgp-btn sgp-menu-btn-large secondary"
                  onClick={async () => {
                    setWorkMode('comodato');
                    await storage.setUiSettings({ currentMode: 'comodato' });
                  }}
                >
                  <span className="sgp-menu-btn-large-icon">📦</span>
                  Módulo de Comodato
                </button>

                <button
                  className="sgp-btn sgp-menu-btn-large tertiary"
                  style={{
                    background: 'linear-gradient(135deg, rgba(98,182,203,0.15) 0%, rgba(53,143,159,0.15) 100%)',
                    border: '1px solid rgba(98,182,203,0.3)',
                    color: '#fff',
                    marginTop: '8px'
                  }}
                  onClick={async () => {
                    setWorkMode('servicos');
                    await storage.setUiSettings({ currentMode: 'servicos' });
                  }}
                >
                  <span className="sgp-menu-btn-large-icon">🌐</span>
                  Módulo de Serviços Digitais
                </button>
              </div>

              <div className="sgp-menu-hint-box">
                💡 Você pode alternar entre os módulos a qualquer momento através do menu.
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
          {workMode === 'servicos' && (
            <ServicosModule
              setWorkMode={setWorkMode}
            />
          )}

          {/* 
            📦 MÓDULO DE COMODATO
            Renderizado quando workMode === 'comodato'.
          */}
          {workMode === 'comodato' && (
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
          {workMode === 'migration' && (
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
              showWorkPace={showWorkPace}
              isStatusVisible={isStatusVisible}
              isOffline={isOffline}
              isMigrated={isMigrated}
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

        <div className="sgp-version-footer-row" style={{ justifyContent: 'center' }}>
          <div
            onClick={handleVersionClick}
            className="sgp-version-footer"
            style={{ flex: 1, textAlign: 'center' }}
          >
            Nexus SGP v1.0.0 {isDeveloperMode && "🛠️"}
          </div>
        </div>
      </div>
    </>
  );
};

export default Sidebar;
