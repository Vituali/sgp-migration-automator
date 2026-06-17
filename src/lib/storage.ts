import type { MigrationData } from "../types/migration";
import type { ServicosData } from "../types/servicos";

const getTabKey = (tabId: number) => `sgp_migration_${tabId}`;
const MIGRATION_COUNT = "sgp_migration_count";
const UI_SETTINGS = "sgp_ui_settings";

export type WorkMode = "migration" | "comodato" | "servicos" | "menu";

export interface UiSettings {
  isStepsVisible: boolean;
  isStatusVisible: boolean;
  opacity: number;
  isEnabled: boolean;
  isMasterEnabled: boolean;
  isFullyAutomatic: boolean;
  isDeveloperMode: boolean;
  isSimulationMode: boolean;
  showDataPreview: boolean;
  disableOltAltoAlert: boolean;
  showWorkPace: boolean;
  disableAutoStartTimer: boolean;
  autoNextInQueue: boolean;
  autoConfirm: boolean;
  autoSkipOfflineAndMigrated: boolean;
  currentMode: WorkMode;
  comodatoOption: string | null;
  autoSkipCompletedComodato?: boolean;
  autoSkipIfComodatoLaunched?: boolean;
  skipResetOnu?: boolean;
  showHistory?: boolean;
  sidebarWidth?: "compact" | "default" | "expanded";
}

export interface MigrationStats {
  totalSeconds: number;
  count: number;
}

export interface MigrationHistoryItem {
  login: string;
  nome: string;
  timestamp: number;
}

export interface WorkSettings {
  startTime: string;
  endTime: string;
  lunchStart: string;
  lunchEnd: string;
  dailyGoal: number;
  isLunchTaken: boolean;
}

export const storage = {
  getMigrationData: async (): Promise<MigrationData | null> => {
    const tabId = await getCurrentTabId();
    if (!tabId) return null;
    const result = await chrome.storage.local.get(getTabKey(tabId));
    return (result[getTabKey(tabId)] as MigrationData | undefined) || null;
  },

  setMigrationData: async (data: MigrationData): Promise<void> => {
    const tabId = await getCurrentTabId();
    if (!tabId) return;
    await chrome.storage.local.set({ [getTabKey(tabId)]: data });
  },

  clearMigrationData: async (): Promise<void> => {
    const tabId = await getCurrentTabId();
    if (!tabId) return;
    await chrome.storage.local.remove(getTabKey(tabId));
  },

  getServicosData: async (): Promise<ServicosData | null> => {
    const tabId = await getCurrentTabId();
    if (!tabId) return null;
    const key = `sgp_servicos_${tabId}`;
    const result = await chrome.storage.local.get(key);
    return (result[key] as ServicosData | undefined) || null;
  },

  setServicosData: async (data: ServicosData): Promise<void> => {
    const tabId = await getCurrentTabId();
    if (!tabId) return;
    const key = `sgp_servicos_${tabId}`;
    await chrome.storage.local.set({ [key]: data });
  },

  clearServicosData: async (): Promise<void> => {
    const tabId = await getCurrentTabId();
    if (!tabId) return;
    const key = `sgp_servicos_${tabId}`;
    await chrome.storage.local.remove(key);
  },

  getMigrationCount: async (): Promise<number> => {
    const result = await chrome.storage.local.get(MIGRATION_COUNT);
    return (result[MIGRATION_COUNT] as number | undefined) || 0;
  },

  setMigrationCount: async (count: number): Promise<void> => {
    await chrome.storage.local.set({ [MIGRATION_COUNT]: count });
  },

  resetMigrationCount: async (): Promise<void> => {
    await chrome.storage.local.set({ [MIGRATION_COUNT]: 0 });
    await storage.resetMigrationStats();
  },

  getMigrationStats: async (): Promise<MigrationStats> => {
    const result = await chrome.storage.local.get("sgp_migration_stats");
    return (
      (result["sgp_migration_stats"] as MigrationStats | undefined) || {
        totalSeconds: 0,
        count: 0,
      }
    );
  },

  setMigrationStats: async (stats: MigrationStats): Promise<void> => {
    await chrome.storage.local.set({ sgp_migration_stats: stats });
  },

  resetMigrationStats: async (): Promise<void> => {
    await chrome.storage.local.remove("sgp_migration_stats");
  },

  getMigrationHistory: async (): Promise<MigrationHistoryItem[]> => {
    const result = await chrome.storage.local.get("sgp_migration_history");
    return (
      (result["sgp_migration_history"] as MigrationHistoryItem[] | undefined) ||
      []
    );
  },

  addMigrationHistoryItem: async (
    item: MigrationHistoryItem
  ): Promise<void> => {
    const history = await storage.getMigrationHistory();
    // Evita duplicata exata no topo (mesmo login)
    if (history.length > 0 && history[0].login === item.login) return;

    const newHistory = [item, ...history].slice(0, 10);
    await chrome.storage.local.set({ sgp_migration_history: newHistory });
  },

  clearMigrationHistory: async (): Promise<void> => {
    await chrome.storage.local.remove("sgp_migration_history");
  },

  isAlreadyMigratedOrActive: async (
    login: string,
    currentTabId?: number | null
  ): Promise<{ migrated: boolean; active: boolean; otherTabId?: number }> => {
    if (!login) return { migrated: false, active: false };

    const normLogin = login.trim().toLowerCase();

    // 1. Verificar histórico de migrações concluídas
    const history = await storage.getMigrationHistory();
    const isMigrated = history.some((item) => {
      const hLogin = (item.login || "").trim().toLowerCase();
      return (
        hLogin === normLogin ||
        hLogin === normLogin + "1" ||
        (normLogin.endsWith("1") && hLogin === normLogin.slice(0, -1))
      );
    });

    if (isMigrated) {
      return { migrated: true, active: false };
    }

    // 2. Verificar se está ativa em outra aba
    const all = await chrome.storage.local.get(null);
    const selfTabId = currentTabId || (await getCurrentTabId());

    for (const key of Object.keys(all)) {
      if (key.startsWith("sgp_migration_")) {
        const tabIdStr = key.replace("sgp_migration_", "");
        const tabId = parseInt(tabIdStr, 10);

        if (isNaN(tabId)) continue;
        if (selfTabId && tabId === selfTabId) continue;

        const otherData = all[key] as MigrationData;
        if (otherData && otherData.status !== "idle") {
          const otherOrig = (otherData.loginOriginal || "")
            .trim()
            .toLowerCase();
          const otherAlt = (otherData.loginAlterado || "").trim().toLowerCase();

          if (
            otherOrig === normLogin ||
            otherAlt === normLogin ||
            otherOrig + "1" === normLogin ||
            otherOrig === normLogin + "1"
          ) {
            return { migrated: false, active: true, otherTabId: tabId };
          }
        }
      }
    }

    return { migrated: false, active: false };
  },

  getUiSettings: async (): Promise<UiSettings> => {
    const result = await chrome.storage.local.get(UI_SETTINGS);
    const defaults = {
      isStepsVisible: false,
      isStatusVisible: false,
      opacity: 0.95,
      isEnabled: true,
      isMasterEnabled: true,
      isFullyAutomatic: false,
      isDeveloperMode: false,
      isSimulationMode: false,
      showDataPreview: true,
      disableOltAltoAlert: false,
      showWorkPace: false,
      disableAutoStartTimer: false,
      autoNextInQueue: false,
      autoConfirm: false,
      autoSkipOfflineAndMigrated: true,
      currentMode: "menu" as WorkMode,
      comodatoOption: null,
      autoSkipCompletedComodato: true,
      autoSkipIfComodatoLaunched: true,
      skipResetOnu: true,
      sidebarWidth: "default" as "compact" | "default",
    };
    return { ...defaults, ...(result[UI_SETTINGS] as UiSettings | undefined) };
  },

  setUiSettings: async (settings: Partial<UiSettings>): Promise<void> => {
    const current = await storage.getUiSettings();
    await chrome.storage.local.set({
      [UI_SETTINGS]: { ...current, ...settings },
    });
  },

  getWorkSettings: async (): Promise<WorkSettings> => {
    const result = await chrome.storage.local.get("sgp_work_settings");
    const defaults: WorkSettings = {
      startTime: "08:00",
      endTime: "18:00",
      lunchStart: "12:00",
      lunchEnd: "13:00",
      dailyGoal: 100,
      isLunchTaken: false,
    };
    return {
      ...defaults,
      ...(result["sgp_work_settings"] as WorkSettings | undefined),
    };
  },

  setWorkSettings: async (settings: Partial<WorkSettings>): Promise<void> => {
    const current = await storage.getWorkSettings();
    await chrome.storage.local.set({
      sgp_work_settings: { ...current, ...settings },
    });
  },

  getCurrentTabId: async (): Promise<number | null> => {
    return getCurrentTabId();
  },

  getGlobalQueue: async (): Promise<{
    queue: string[];
    index: number;
    statuses?: Record<string, string>;
    tabAssignments?: Record<number, string>;
    contractToTaskMap?: Record<string, string>; // Novo: Mapeia ID de contrato para um ID único de tarefa
  } | null> => {
    const result = await chrome.storage.local.get("sgp_migration_queue");
    return (
      (result["sgp_migration_queue"] as {
        queue: string[];
        index: number;
        statuses?: Record<string, string>;
        tabAssignments?: Record<number, string>;
        contractToTaskMap?: Record<string, string>;
      }) || null
    );
  },

  setGlobalQueue: async (
    queue: string[],
    index: number,
    statuses?: Record<string, string>,
    tabAssignments?: Record<number, string>,
    contractToTaskMap?: Record<string, string>
  ): Promise<void> => {
    await chrome.storage.local.set({
      sgp_migration_queue: {
        queue,
        index,
        statuses: statuses || {},
        tabAssignments: tabAssignments || {},
        contractToTaskMap: contractToTaskMap || {},
      },
    });
  },

  clearGlobalQueue: async (): Promise<void> => {
    await chrome.storage.local.remove("sgp_migration_queue");
  },
};

let cachedTabId: number | null = null;

async function getCurrentTabId(): Promise<number | null> {
  if (cachedTabId !== null) return cachedTabId;

  return new Promise((resolve) => {
    try {
      chrome.runtime.sendMessage({ type: "GET_TAB_ID" }, (response) => {
        if (chrome.runtime.lastError) {
          resolve(null);
          return;
        }
        const tabId = response?.tabId ?? null;
        if (tabId !== null) {
          cachedTabId = tabId;
        }
        resolve(tabId);
      });
    } catch {
      resolve(null);
    }
  });
}
