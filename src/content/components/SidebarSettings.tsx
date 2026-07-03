import { memo } from "react";
import { Icon } from "../../lib/Icon";

import type { UseSidebarSettings } from "../hooks/useSidebarSettings";
import {
  AutomationSettings,
  ComodatoSettings,
  DeveloperSettings,
  GeneralSettings,
  MigrationSettings,
  ServicosSettings,
} from "./settings";

interface SidebarSettingsProps {
  showSettings: boolean;
  setShowSettings: (val: boolean) => void;
  toggleSimulation: () => void;
  isDeveloperMode: boolean;
  settings: UseSidebarSettings;
}

export const SidebarSettings = memo<SidebarSettingsProps>(
  ({
    showSettings,
    setShowSettings,
    toggleSimulation,
    isDeveloperMode,
    settings: {
      isSimulationMode,
      disableOltAltoAlert,
      setDisableOltAltoAlert,
      showDataPreview,
      setShowDataPreview,
      showWorkPace,
      setShowWorkPace,
      isFullyAutomatic,
      setIsFullyAutomatic,
      disableAutoStartTimer,
      setDisableAutoStartTimer,
      autoNextInQueue,
      setAutoNextInQueue,
      autoConfirm,
      setAutoConfirm,
      autoSkipOfflineAndMigrated,
      setAutoSkipOfflineAndMigrated,
      autoSkipCompletedComodato,
      setAutoSkipCompletedComodato,
      autoSkipIfComodatoLaunched,
      setAutoSkipIfComodatoLaunched,
      skipResetOnu,
      setSkipResetOnu,
      sidebarWidth,
      setSidebarWidth,
      showHistory,
      setShowHistory,
    },
  }) => {
    if (!showSettings) return null;

    return (
      <div className="animate-fade sgp-settings-panel">
        {/* Header do Painel */}
        <div className="sgp-settings-panel-header popup-settings-row">
          <span className="sgp-settings-header-label sgp-text-accent">
            <Icon name="⚙️" /> CONFIGURAÇÕES DA SIDEBAR
          </span>
          <button
            onClick={() => setShowSettings(false)}
            className="sgp-settings-close-btn"
          >
            Fechar
          </button>
        </div>

        <GeneralSettings
          isSimulationMode={isSimulationMode}
          toggleSimulation={toggleSimulation}
          sidebarWidth={sidebarWidth}
          setSidebarWidth={setSidebarWidth}
        />

        <MigrationSettings
          showDataPreview={showDataPreview}
          setShowDataPreview={setShowDataPreview}
          disableOltAltoAlert={disableOltAltoAlert}
          setDisableOltAltoAlert={setDisableOltAltoAlert}
          skipResetOnu={skipResetOnu}
          setSkipResetOnu={setSkipResetOnu}
          showWorkPace={showWorkPace}
          setShowWorkPace={setShowWorkPace}
          isDeveloperMode={isDeveloperMode}
        />

        {isDeveloperMode && (
          <AutomationSettings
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
          />
        )}

        <ComodatoSettings
          autoSkipCompletedComodato={autoSkipCompletedComodato}
          setAutoSkipCompletedComodato={setAutoSkipCompletedComodato}
          autoSkipIfComodatoLaunched={autoSkipIfComodatoLaunched}
          setAutoSkipIfComodatoLaunched={setAutoSkipIfComodatoLaunched}
        />

        <ServicosSettings />

        {isDeveloperMode && (
          <DeveloperSettings
            showHistory={showHistory}
            setShowHistory={setShowHistory}
          />
        )}
      </div>
    );
  }
);
