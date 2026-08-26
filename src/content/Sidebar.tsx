import type React from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { detectScreen } from "../lib/detect";
import { Icon } from "../lib/Icon";
import { setQueueIndexToContract } from "../lib/queueUtils";
import { sgp } from "../lib/sgp";
import { storage, type UiSettings, type WorkMode } from "../lib/storage";
import { toast } from "../lib/toast";
import { ComodatoModule } from "../modules/comodato/ComodatoModule";
import { MigrationContainer } from "../modules/migracao/MigrationContainer";
import { ServicosModule } from "../modules/servicos/ServicosModule";
import { INITIAL_MIGRATION_DATA } from "../types/migration";
import { SidebarMenu, SidebarQueue, SidebarSettings } from "./components";
import { useDeveloperMode, useMigrationData, useMigrationQueue, useSidebarSettings } from "./hooks";

const Sidebar: React.FC = () => {
  const [isMinimized, setIsMinimized] = useState(() => {
    return /\/admin\/atendimento\/cliente\/\d+\/ocorrencias\/?/.test(window.location.href);
  });
  const [opacity, setOpacity] = useState(0.95);
  const [showSettings, setShowSettings] = useState(false);
  const [isMasterEnabled, setIsMasterEnabled] = useState(true);
  const [isEnabled, setIsEnabled] = useState(true);
  const [workMode, setWorkMode] = useState<WorkMode>("menu");
  const { isDeveloperMode, handleVersionClick, setIsDeveloperMode } = useDeveloperMode();
  const settings = useSidebarSettings();
  const { isSimulationMode, setIsSimulationMode, applyUiSettings, sidebarWidth } = settings;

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

  const { data, setData, updateData, handleReset, isLoaded } = useMigrationData({ isProcessing });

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
    toast[next ? "warning" : "success"](next ? "Modo Simulação Ativado: envio bloqueado." : "Modo Simulação Desativado.");
  }, [isSimulationMode, setIsSimulationMode]);

  useEffect(() => {
    let isMounted = true;

    async function init() {
      const ui = await storage.getUiSettings();
      if (!isMounted) return;
      setOpacity(ui.opacity || 0.95);
      setIsMasterEnabled(ui.isMasterEnabled !== false);
      setIsEnabled(ui.isEnabled !== false);
      setWorkMode(ui.currentMode || "menu");
      setIsDeveloperMode(!!ui.isDeveloperMode);
      applyUiSettings(ui);
    }
    init();

    const onChange = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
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
    };
    chrome.storage.onChanged.addListener(onChange);

    return () => {
      isMounted = false;
      chrome.storage.onChanged.removeListener(onChange);
    };
  }, [setIsDeveloperMode, applyUiSettings]);

  // Listener para acionar busca automática quando a aba do .53 conclui
  useEffect(() => {
    const handleMessage = (msg: { type: string; contractId?: string }, _sender: unknown, sendResponse: (res: { success: boolean }) => void) => {
      if (msg.type === "TRIGGER_SEARCH_CONTRACT" && msg.contractId) {
        const nextId = msg.contractId;
        console.log("[Sidebar] Recebido TRIGGER_SEARCH_CONTRACT para contrato:", nextId);
        (async () => {
          if (nextId) await storage.removeBackup(nextId);
          await storage.clearMigrationData();
          await updateData({
            ...INITIAL_MIGRATION_DATA,
            searchContractId: nextId,
            status: "idle",
            completedSteps: [],
          });
          await setQueueIndexToContract(nextId);
          sgp.autoSearchContract(nextId);
        })();
        sendResponse({ success: true });
        return true;
      }
    };

    chrome.runtime.onMessage.addListener(handleMessage);
    return () => {
      chrome.runtime.onMessage.removeListener(handleMessage);
    };
  }, [updateData]);

  // Listener global para atalhos numéricos (1 a 9)
  useEffect(() => {
    const ac = new AbortController();

    const handleGlobalKeydown = (e: KeyboardEvent) => {
      const path = e.composedPath ? e.composedPath() : [e.target];
      const isTyping = path.some((el) => {
        if (!(el instanceof HTMLElement)) return false;
        const tag = el.tagName;
        return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable;
      });

      if (isTyping) {
        return;
      }

      if (!e.altKey && !e.ctrlKey && !e.metaKey && e.key >= "1" && e.key <= "9") {
        const digit = e.key;
        const host = document.querySelector("#sgp-migration-ext-root");
        const root = host?.shadowRoot;
        if (!root) return;

        const buttons = Array.from(root.querySelectorAll("button")) as HTMLButtonElement[];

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
    [q.queue, q.queueIndex, q.queueStatuses, q.queueTabAssignments, q.showQueueStatus, q.setShowQueueStatus, q.setShowQueueModal, q.handleNextInQueue, q.handleClearQueue, q.updateQueueStatus]
  );

  if (!isLoaded) return null;
  if (!isMasterEnabled) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setIsMinimized(!isMinimized)}
        className="sgp-minimize-handle"
        style={{
          right: isMinimized ? 0 : sidebarWidth === "compact" ? 300 : sidebarWidth === "expanded" ? 400 : 350,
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
            "--sgp-sidebar-width": sidebarWidth === "compact" ? "300px" : sidebarWidth === "expanded" ? "400px" : "350px",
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
          <h1 className={`sgp-sidebar-title ${settings.isFullyAutomatic ? "sgp-sidebar-title-auto" : ""}`} style={{ opacity: isEnabled ? 1 : 0.5 }}>
            Nexus SGP {settings.isFullyAutomatic && <Icon name="🚀" size={14} className="sgp-icon-inline" />}
          </h1>
          <button type="button" onClick={() => setShowSettings(!showSettings)} className={`sgp-settings-toggle-btn ${showSettings ? "active" : ""}`}>
            <Icon name="⚙️" />
          </button>
        </div>

        <SidebarSettings showSettings={showSettings} setShowSettings={setShowSettings} toggleSimulation={toggleSimulation} isDeveloperMode={isDeveloperMode} settings={settings} />

        {isSimulationMode && (
          <div className="sgp-simulation-banner">
            <Icon name="⚠️" size={14} /> MODO SIMULAÇÃO: ENVIO BLOQUEADO
          </div>
        )}

        <div className="sgp-sidebar-content">
          {workMode === "menu" && <SidebarMenu setWorkMode={setWorkMode} />}
          {workMode === "servicos" && <ServicosModule setWorkMode={setWorkMode} />}
          {workMode === "comodato" && <ComodatoModule data={data} setWorkMode={setWorkMode} screen={screen} {...queueProps} handleReset={handleReset} />}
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
              queueLogins={q.queueLogins}
              updateQueueStatus={q.updateQueueStatus}
              getMyQueueId={q.getMyQueueId}
            />
          )}

          <SidebarQueue showQueueModal={q.showQueueModal} setShowQueueModal={q.setShowQueueModal} queueInput={q.queueInput} setQueueInput={q.setQueueInput} handleStartQueue={q.handleStartQueue} />
        </div>

        <div className="sgp-version-footer-row sgp-flex-justify-center">
          <button type="button" onClick={handleVersionClick} className="sgp-version-footer sgp-version-footer-btn">
            Nexus SGP v1.0.0 {isDeveloperMode && <Icon name="🛠️" size={14} className="sgp-icon-inline" />}
          </button>
        </div>
      </div>
    </>
  );
};

export default Sidebar;
