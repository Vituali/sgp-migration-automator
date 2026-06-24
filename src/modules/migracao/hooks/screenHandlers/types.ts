import type React from "react";
import type { MigrationData } from "../../../../types/migration";
import type { WorkMode } from "../../../../lib/storage";
import type { SGPScreen } from "../../../../lib/detect";

export interface AutomationApi {
  isSearchingOnu: boolean;
  handleCollectOnu: () => Promise<void>;
  handleGoToCancel: () => Promise<void>;
  handleGoToChangeLogin: () => Promise<void>;
  handleCancel: () => Promise<void>;
  handleChangeLogin: () => Promise<void>;
  handleActivate: () => Promise<void>;
  handleStartMigration: (force?: boolean) => Promise<void>;
  handleOpenDestinoSearch: (
    isDone: boolean,
    autoOpen: boolean,
    backupData: MigrationData
  ) => Promise<void>;
  handleDeauth: () => Promise<void>;
  handleProvision: () => Promise<void>;
  handleSetFixedIp: () => Promise<void>;
  handleSearchOnu: () => Promise<void>;
}

export interface ScreenHandlerContext {
  data: MigrationData;
  setData: React.Dispatch<React.SetStateAction<MigrationData>>;
  updateData: (partial: Partial<MigrationData>) => Promise<MigrationData>;
  screen: SGPScreen;
  isEnabled: boolean;
  isMasterEnabled: boolean;
  lastHref: React.MutableRefObject<string>;
  lastFinishedUrl: React.MutableRefObject<string | null>;
  lastRedirect: React.MutableRefObject<{ url: string; time: number }>;
  vigiaTimer: React.MutableRefObject<number | null>;
  isProcessing: React.MutableRefObject<boolean>;
  currentServiceStatus: string;
  setCurrentServiceStatus: React.Dispatch<React.SetStateAction<string>>;
  setIsOffline: React.Dispatch<React.SetStateAction<boolean>>;
  setIsMigrated: React.Dispatch<React.SetStateAction<boolean>>;
  isLinkedContractDetected: boolean;
  setIsLinkedContractDetected: React.Dispatch<React.SetStateAction<boolean>>;
  setStartMigrationCountdown: React.Dispatch<React.SetStateAction<number>>;
  provisionCountdown: number;
  setProvisionCountdown: React.Dispatch<React.SetStateAction<number>>;
  setRefreshCountdown: React.Dispatch<React.SetStateAction<number>>;
  setHasTerminalError: React.Dispatch<React.SetStateAction<boolean>>;
  setHasOpticsData: React.Dispatch<React.SetStateAction<boolean>>;
  setIsNavigatingToTl1: React.Dispatch<React.SetStateAction<boolean>>;
  isFullyAutomatic: boolean;
  autoSkipOfflineAndMigrated: boolean;
  autoNextInQueue: boolean;
  disableAutoStartTimer: boolean;
  autoConfirm: boolean;
  isSimulationMode: boolean;
  skipResetOnu: boolean;
  queue: string[];
  queueIndex: number;
  workMode: WorkMode;
  initialData: MigrationData;
  updateQueueStatus: (id: string, status: string) => Promise<void>;
  getMyQueueId: () => Promise<string | null>;
  handleNextInQueue: () => Promise<void>;
  handleConfirmGathered: () => Promise<void>;
  automation: AutomationApi;
  interval: number;
  clearPolling: () => void;
}

export type ScreenHandler = (ctx: ScreenHandlerContext) => Promise<void>;
