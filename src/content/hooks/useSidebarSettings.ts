import { useCallback, useState } from "react";
import type { UiSettings } from "../../lib/storage";

export type UseSidebarSettings = {
  isFullyAutomatic: boolean;
  setIsFullyAutomatic: (v: boolean) => void;
  isSimulationMode: boolean;
  setIsSimulationMode: (v: boolean) => void;
  disableOltAltoAlert: boolean;
  setDisableOltAltoAlert: (v: boolean) => void;
  showDataPreview: boolean;
  setShowDataPreview: (v: boolean) => void;
  showWorkPace: boolean;
  setShowWorkPace: (v: boolean) => void;
  disableAutoStartTimer: boolean;
  setDisableAutoStartTimer: (v: boolean) => void;
  autoNextInQueue: boolean;
  setAutoNextInQueue: (v: boolean) => void;
  autoConfirm: boolean;
  setAutoConfirm: (v: boolean) => void;
  autoSkipOfflineAndMigrated: boolean;
  setAutoSkipOfflineAndMigrated: (v: boolean) => void;
  autoSkipCompletedComodato: boolean;
  setAutoSkipCompletedComodato: (v: boolean) => void;
  autoSkipIfComodatoLaunched: boolean;
  setAutoSkipIfComodatoLaunched: (v: boolean) => void;
  skipResetOnu: boolean;
  setSkipResetOnu: (v: boolean) => void;
  isStepsVisible: boolean;
  setIsStepsVisible: (v: boolean) => void;
  isStatusVisible: boolean;
  setIsStatusVisible: (v: boolean) => void;
  showHistory: boolean;
  setShowHistory: (v: boolean) => void;
  sidebarWidth: "compact" | "default" | "expanded";
  setSidebarWidth: (v: "compact" | "default" | "expanded") => void;
  applyUiSettings: (ui: UiSettings) => void;
};

export function useSidebarSettings() {
  const [isFullyAutomatic, setIsFullyAutomatic] = useState(false);
  const [isSimulationMode, setIsSimulationMode] = useState(false);
  const [disableOltAltoAlert, setDisableOltAltoAlert] = useState(false);
  const [showDataPreview, setShowDataPreview] = useState(false);
  const [showWorkPace, setShowWorkPace] = useState(false);
  const [disableAutoStartTimer, setDisableAutoStartTimer] = useState(false);
  const [autoNextInQueue, setAutoNextInQueue] = useState(false);
  const [autoConfirm, setAutoConfirm] = useState(false);
  const [autoSkipOfflineAndMigrated, setAutoSkipOfflineAndMigrated] =
    useState(true);
  const [autoSkipCompletedComodato, setAutoSkipCompletedComodato] =
    useState(true);
  const [autoSkipIfComodatoLaunched, setAutoSkipIfComodatoLaunched] =
    useState(true);
  const [skipResetOnu, setSkipResetOnu] = useState(true);
  const [isStepsVisible, setIsStepsVisible] = useState(false);
  const [isStatusVisible, setIsStatusVisible] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState<
    "compact" | "default" | "expanded"
  >("default");

  const applyUiSettings = useCallback((ui: UiSettings) => {
    setIsFullyAutomatic(!!ui.isFullyAutomatic);
    setIsSimulationMode(!!ui.isSimulationMode);
    setDisableOltAltoAlert(!!ui.disableOltAltoAlert);
    setShowDataPreview(!!ui.showDataPreview);
    setShowWorkPace(!!ui.showWorkPace);
    setDisableAutoStartTimer(!!ui.disableAutoStartTimer);
    setAutoNextInQueue(!!ui.autoNextInQueue);
    setAutoConfirm(!!ui.autoConfirm);
    setAutoSkipOfflineAndMigrated(ui.autoSkipOfflineAndMigrated !== false);
    setAutoSkipCompletedComodato(ui.autoSkipCompletedComodato !== false);
    setAutoSkipIfComodatoLaunched(ui.autoSkipIfComodatoLaunched !== false);
    setSkipResetOnu(ui.skipResetOnu !== false);
    setIsStepsVisible(ui.isStepsVisible !== false);
    setIsStatusVisible(ui.isStatusVisible !== false);
    setShowHistory(!!ui.showHistory);
    setSidebarWidth(ui.sidebarWidth || "default");
  }, []);

  return {
    isFullyAutomatic,
    setIsFullyAutomatic,
    isSimulationMode,
    setIsSimulationMode,
    disableOltAltoAlert,
    setDisableOltAltoAlert,
    showDataPreview,
    setShowDataPreview,
    showWorkPace,
    setShowWorkPace,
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
    isStepsVisible,
    setIsStepsVisible,
    isStatusVisible,
    setIsStatusVisible,
    showHistory,
    setShowHistory,
    sidebarWidth,
    setSidebarWidth,
    applyUiSettings,
  } as const;
}
