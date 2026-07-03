import type React from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { detectScreen } from "../lib/detect";
import { Icon } from "../lib/Icon";
import { sgp } from "../lib/sgp";
import { storage, type UiSettings, type WorkMode } from "../lib/storage";
import { toast } from "../lib/toast";
import { ComodatoModule } from "../modules/comodato/ComodatoModule";
import { MigrationContainer } from "../modules/migracao/MigrationContainer";
import { ServicosModule } from "../modules/servicos/ServicosModule";
import type { BackgroundRequest, BackgroundResponse } from "../types/messages";
import type { MigrationData } from "../types/migration";
import { INITIAL_MIGRATION_DATA } from "../types/migration";
import { SidebarMenu, SidebarQueue, SidebarSettings } from "./components";
import {
  useDeveloperMode,
  useMigrationQueue,
  useSidebarSettings,
} from "./hooks";

const Sidebar: React.FC = () => {
  const [isInitialized, setIsInitialized] = useState(false);
  const [isMinimized, setIsMinimized] = useState(() => {
    return /\/admin\/atendimento\/cliente\/\d+\/ocorrencias\/?/.test(
      window.location.href
    );
  });
  const [opacity, setOpacity] = useState(0.95);
  const [showSettings, setShowSettings] = useState(false);
  const [isMasterEnabled, setIsMasterEnabled] = useState(true);
  const [isEnabled, setIsEnabled] = useState(true);
  const [data, setData] = useState<MigrationData>(INITIAL_MIGRATION_DATA);
  const [workMode, setWorkMode] = useState<WorkMode>("menu");
  const { isDeveloperMode, handleVersionClick, setIsDeveloperMode } =
    useDeveloperMode();
  const settings = useSidebarSettings();
  const {
    isSimulationMode,
    setIsSimulationMode,
    applyUiSettings,
    sidebarWidth,
  } = settings;
  const cachedTabId = useRef<number | null>(null);
  const dataRef = useRef(data);
  dataRef.current = data;

  const updateData = useCallback(async (newData: Partial<MigrationData>) => {
    try {
      if (!cachedTabId.current)
        cachedTabId.current = await storage.getCurrentTabId();
      const saved = await storage.getMigrationData();
      const updated = { ...(saved || INITIAL_MIGRATION_DATA), ...newData };
      if (
        newData.completedSteps &&
        newData.completedSteps.length > (saved?.completedSteps || []).length
      ) {
        updated.retryCount = 0;
        updated.lastAttemptStep = "";
      }
      await storage.setMigrationData(updated);
      if (updated.searchContractId) {
        await chrome.storage.local.set({
          [`sgp_migration_backup_${updated.searchContractId}`]: updated,
        });
      }
      setData(updated);
      return updated;
    } catch (e) {
      console.error("[Sidebar] Erro em updateData, usando estado local:", e);
      const updated = { ...dataRef.current, ...newData };
      setData(updated);
      return updated;
    }
  }, []);

  const isProcessingRef = useRef(false);
  const [isProcessingVal, setIsProcessingVal] = useState(false);
  const isProcessing = useMemo(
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

  const q = useMigrationQueue({
    updateData,
    initialData: INITIAL_MIGRATION_DATA,
    isProcessing,
  });
  const screen = detectScreen();

  const toggleSimulation = useCallback(async () => {
    const next = !isSimulationMode;
    setIsSimulationMode(next);
    await storage.setUiSettings({ isSimulationMode: next });
    toast[next ? "warning" : "success"](
      next
        ? "Modo Simulação Ativado: envio bloqueado."
        : "Modo Simulação Desativado."
    );
  }, [isSimulationMode, setIsSimulationMode]);

  const handleReset = useCallback(async () => {
    if (
      window.confirm(
        "Deseja realmente limpar todos os dados e reiniciar o fluxo?"
      )
    ) {
      const currentData = await storage.getMigrationData();
      if (currentData?.searchContractId) {
        await storage.removeBackup(currentData.searchContractId);
      }
      await storage.clearMigrationData();
      setData(INITIAL_MIGRATION_DATA);
      isProcessing.current = false;
      toast.info("Fluxo reiniciado com sucesso.");
    }
  }, [isProcessing]);

  useEffect(() => {
    let isMounted = true;
    chrome.runtime.sendMessage<BackgroundRequest, BackgroundResponse>(
      { type: "GET_TAB_ID" },
      (response) => {
        if (response && "tabId" in response && response.tabId)
          cachedTabId.current = response.tabId;
      }
    );

    async function init() {
      const saved = await storage.getMigrationData();
      const ui = await storage.getUiSettings();
      if (!isMounted) return;
      setOpacity(ui.opacity || 0.95);
      setIsMasterEnabled(ui.isMasterEnabled !== false);
      setIsEnabled(ui.isEnabled !== false);
      setWorkMode(ui.currentMode || "menu");
      setIsDeveloperMode(!!ui.isDeveloperMode);
      applyUiSettings(ui);
      if (saved) {
        if (Date.now() - saved.timestamp > 2 * 60 * 60 * 1000) {
          if (saved.searchContractId) {
            await storage.removeBackup(saved.searchContractId);
          }
          await storage.clearMigrationData();
          setData(INITIAL_MIGRATION_DATA);
        } else setData(saved);
      }
      setIsInitialized(true);
    }
    init();

    const urlParams = new URLSearchParams(window.location.search);
    const extSearch = urlParams.get("ext_search_login");
    if (extSearch) {
      const cleanSearch = extSearch.trim();
      if (cleanSearch) {
        setTimeout(() => {
          if (!Number.isNaN(Number(cleanSearch))) {
            sgp.autoSearchContract(cleanSearch);
          } else {
            sgp.autoSearchLogin(cleanSearch);
          }
        }, 1000);
      }
    }

    const onChange = (
      changes: Record<string, chrome.storage.StorageChange>,
      area: string
    ) => {
      if (area !== "local") return;
      if (changes.sgp_ui_settings) {
        const n = changes.sgp_ui_settings.newValue as UiSettings;
        if (!n) return;
        setIsMasterEnabled(n.isMasterEnabled !== false);
        setIsEnabled(n.isEnabled !== false);
        setWorkMode(n.currentMode || "menu");
        setIsDeveloperMode(!!n.isDeveloperMode);
        setOpacity(n.opacity !== undefined ? n.opacity : 0.95);
        applyUiSettings(n);
      }
      const tabKey = `sgp_migration_${cachedTabId.current}`;
      if (cachedTabId.current && changes[tabKey]) {
        const nv = changes[tabKey].newValue as MigrationData | undefined;
        if (!nv) {
          setData(INITIAL_MIGRATION_DATA);
        } else if (
          JSON.stringify(nv) !== JSON.stringify(changes[tabKey].oldValue)
        ) {
          setData(nv);
        }
      }
    };
    chrome.storage.onChanged.addListener(onChange);

    const onMessage = async (
      msg: { type: string; contractId?: string },
      _sender: chrome.runtime.MessageSender
    ) => {
      if (msg.type === "SGP_START_NEXT_CONTRACT" && msg.contractId) {
        const contractId: string = msg.contractId;
        await storage.setMigrationData({
          ...INITIAL_MIGRATION_DATA,
          searchContractId: contractId,
          status: "idle",
          timestamp: Date.now(),
          hasSearchedSuggestion: false,
        });
        setTimeout(() => {
          sgp.autoSearchContract(contractId);
        }, 500);
      }
    };
    chrome.runtime.onMessage.addListener(onMessage);

    return () => {
      isMounted = false;
      chrome.storage.onChanged.removeListener(onChange);
      chrome.runtime.onMessage.removeListener(onMessage);
    };
  }, [setIsDeveloperMode, applyUiSettings]);

  // Listener global para atalhos numéricos (1 a 9)
  useEffect(() => {
    const ac = new AbortController();

    const handleGlobalKeydown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement;

      if (
        activeEl &&
        (activeEl.tagName === "INPUT" ||
          activeEl.tagName === "TEXTAREA" ||
          activeEl.tagName === "SELECT" ||
          activeEl.getAttribute("contenteditable") === "true")
      ) {
        return;
      }

      if (
        !e.altKey &&
        !e.ctrlKey &&
        !e.metaKey &&
        e.key >= "1" &&
        e.key <= "9"
      ) {
        const digit = e.key;
        const host = document.querySelector("#sgp-migration-ext-root");
        const root = host?.shadowRoot;
        if (!root) return;

        const buttons = Array.from(
          root.querySelectorAll("button")
        ) as HTMLButtonElement[];

        const targetBtn = buttons.find((btn) => {
          const txt = btn.textContent || "";
          return txt.includes(`${digit}.`) || txt.includes(`${digit} .`);
        });

        if (targetBtn && !targetBtn.disabled) {
          e.preventDefault();
          targetBtn.click();
        }
      }
    };

    window.addEventListener("keydown", handleGlobalKeydown, {
      signal: ac.signal,
    });
    return () => ac.abort();
  }, []);

  const queueProps = useMemo(
    () => ({
      queue: q.queue,
      queueIndex: q.queueIndex,
      queueStatuses: q.queueStatuses,
      queueTabAssignments: q.queueTabAssignments,
      showQueueStatus: q.showQueueStatus,
      setShowQueueStatus: q.setShowQueueStatus,
      setShowQueueModal: q.setShowQueueModal,
      handleNextInQueue: q.handleNextInQueue,
      handleClearQueue: q.handleClearQueue,
      updateQueueStatus: q.updateQueueStatus,
    }),
    [
      q.queue,
      q.queueIndex,
      q.queueStatuses,
      q.queueTabAssignments,
      q.showQueueStatus,
      q.setShowQueueStatus,
      q.setShowQueueModal,
      q.handleNextInQueue,
      q.handleClearQueue,
      q.updateQueueStatus,
    ]
  );

  if (!isInitialized) return null;
  if (!isMasterEnabled) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setIsMinimized(!isMinimized)}
        className="sgp-minimize-handle"
        style={{
          right: isMinimized
            ? 0
            : sidebarWidth === "compact"
              ? 300
              : sidebarWidth === "expanded"
                ? 400
                : 350,
        }}
        title={isMinimized ? "Expandir" : "Recolher"}
      >
        {isMinimized ? <Icon name="◀" /> : <Icon name="▶" />}
      </button>

      <div
        id="sgp-migration-root"
        style={
          {
            transform: isMinimized ? "translateX(100%)" : "none",
            opacity: isMinimized ? 0 : opacity,
            "--sgp-sidebar-width":
              sidebarWidth === "compact"
                ? "300px"
                : sidebarWidth === "expanded"
                  ? "400px"
                  : "350px",
          } as React.CSSProperties
        }
      >
        <div className="sgp-sidebar-header">
          <button
            type="button"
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
          <h1
            className={`sgp-sidebar-title ${settings.isFullyAutomatic ? "sgp-sidebar-title-auto" : ""}`}
            style={{ opacity: isEnabled ? 1 : 0.5 }}
          >
            Nexus SGP{" "}
            {settings.isFullyAutomatic && (
              <Icon name="🚀" size={14} className="sgp-icon-inline" />
            )}
          </h1>
          <button
            type="button"
            onClick={() => setShowSettings(!showSettings)}
            className={`sgp-settings-toggle-btn ${showSettings ? "active" : ""}`}
          >
            <Icon name="⚙️" />
          </button>
        </div>

        <SidebarSettings
          showSettings={showSettings}
          setShowSettings={setShowSettings}
          toggleSimulation={toggleSimulation}
          isDeveloperMode={isDeveloperMode}
          settings={settings}
        />

        {isSimulationMode && (
          <div className="sgp-simulation-banner">
            <Icon name="⚠️" size={14} /> MODO SIMULAÇÃO: ENVIO BLOQUEADO
          </div>
        )}

        <div className="sgp-sidebar-content">
          {workMode === "menu" && <SidebarMenu setWorkMode={setWorkMode} />}
          {workMode === "servicos" && (
            <ServicosModule setWorkMode={setWorkMode} />
          )}
          {workMode === "comodato" && (
            <ComodatoModule
              data={data}
              setWorkMode={setWorkMode}
              screen={screen}
              {...queueProps}
              handleReset={handleReset}
            />
          )}
          {workMode === "migration" && (
            <MigrationContainer
              setWorkMode={setWorkMode}
              screen={screen}
              data={data}
              setData={setData}
              updateData={updateData}
              initialData={INITIAL_MIGRATION_DATA}
              isMasterEnabled={isMasterEnabled}
              isEnabled={isEnabled}
              setIsEnabled={setIsEnabled}
              isProcessingRef={isProcessing}
              isProcessingVal={isProcessingVal}
              handleReset={handleReset}
              settings={settings}
              {...queueProps}
              queueInput={q.queueInput}
              setQueueInput={q.setQueueInput}
              queueLogins={q.queueLogins}
              updateQueueStatus={q.updateQueueStatus}
              getMyQueueId={q.getMyQueueId}
            />
          )}

          <SidebarQueue
            showQueueModal={q.showQueueModal}
            setShowQueueModal={q.setShowQueueModal}
            queueInput={q.queueInput}
            setQueueInput={q.setQueueInput}
            handleStartQueue={q.handleStartQueue}
          />
        </div>

        <div className="sgp-version-footer-row sgp-flex-justify-center">
          <button
            type="button"
            onClick={handleVersionClick}
            className="sgp-version-footer sgp-version-footer-btn"
          >
            Nexus SGP v1.0.0{" "}
            {isDeveloperMode && (
              <Icon name="🛠️" size={14} className="sgp-icon-inline" />
            )}
          </button>
        </div>
      </div>
    </>
  );
};

export default Sidebar;
