import React from "react";

import type { UseSidebarSettings } from "../hooks/useSidebarSettings";
import {
  GeneralSettings,
  MigrationSettings,
  AutomationSettings,
  ComodatoSettings,
  ServicosSettings,
  DeveloperSettings,
} from "./settings";

interface SidebarSettingsProps {
  showSettings: boolean;
  setShowSettings: (val: boolean) => void;
  toggleSimulation: () => void;
  isDeveloperMode: boolean;
  settings: UseSidebarSettings;
}

export const SidebarSettings: React.FC<SidebarSettingsProps> = ({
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
    <div
      className="animate-fade sgp-settings-panel"
      style={{
        maxHeight: "75vh",
        overflowY: "auto",
        scrollbarWidth: "thin",
        borderBottom: "1px solid var(--sgp-border)",
        boxShadow: "0 10px 20px rgba(0,0,0,0.3)",
      }}
    >
      {/* Header do Painel */}
      <div
        className="popup-settings-row"
        style={{
          borderBottom: "1px solid rgba(255, 255, 255, 0.1)",
          paddingBottom: "8px",
          marginBottom: "12px",
        }}
      >
        <span
          className="sgp-settings-header-label"
          style={{
            fontSize: "0.75rem",
            fontWeight: "bold",
            letterSpacing: "0.5px",
            color: "var(--sgp-accent)",
          }}
        >
          ⚙️ CONFIGURAÇÕES DA SIDEBAR
        </span>
        <button
          onClick={() => setShowSettings(false)}
          className="sgp-settings-close-btn"
          style={{
            padding: "4px 10px",
            fontSize: "0.7rem",
          }}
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
};
