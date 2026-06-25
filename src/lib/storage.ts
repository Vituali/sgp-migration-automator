import type { MigrationData } from "../types/migration";
import type { ServicosData } from "../types/servicos";
import type { BackgroundRequest, BackgroundResponse } from "../types/messages";
import {
  MigrationDataSchema,
  ServicosDataSchema,
  UiSettingsSchema,
  MigrationStatsSchema,
  MigrationHistoryItemSchema,
  WorkSettingsSchema,
  GlobalQueueSchema,
} from "./schemas";

const getTabKey = (tabId: number) => `sgp_migration_${tabId}`;
const MIGRATION_COUNT = "sgp_migration_count";
const UI_SETTINGS = "sgp_ui_settings";

export type WorkMode =
  | "migration"
  | "comodato"
  | "servicos"
  | "menu"
  | "migration_sva";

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

interface CheckCacheEntry {
  login: string;
  result: { migrated: boolean; active: boolean; otherTabId?: number };
  time: number;
}

export const storage = {
  getMigrationData: async (): Promise<MigrationData | null> => {
    const tabId = await getCurrentTabId();
    if (!tabId) return null;
    const result = await chrome.storage.local.get(getTabKey(tabId));
    const raw = result[getTabKey(tabId)];
    if (!raw) return null;
    const parsed = MigrationDataSchema.safeParse(raw);
    if (!parsed.success) {
      console.error(
        "[Storage] MigrationData corrompido, limpando:",
        parsed.error
      );
      await storage.clearMigrationData();
      return null;
    }
    return parsed.data as MigrationData;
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
    const raw = result[key];
    if (!raw) return null;
    const parsed = ServicosDataSchema.safeParse(raw);
    if (!parsed.success) {
      console.error(
        "[Storage] ServicosData corrompido, limpando:",
        parsed.error
      );
      await storage.clearServicosData();
      return null;
    }
    return parsed.data as ServicosData;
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
    const parsed = MigrationStatsSchema.safeParse(
      result["sgp_migration_stats"]
    );
    if (!parsed.success) {
      console.warn("[Storage] MigrationStats corrompido:", parsed.error);
    }
    return parsed.data as MigrationStats;
  },

  setMigrationStats: async (stats: MigrationStats): Promise<void> => {
    await chrome.storage.local.set({ sgp_migration_stats: stats });
  },

  resetMigrationStats: async (): Promise<void> => {
    await chrome.storage.local.remove("sgp_migration_stats");
  },

  getMigrationHistory: async (): Promise<MigrationHistoryItem[]> => {
    const result = await chrome.storage.local.get("sgp_migration_history");
    const raw = result["sgp_migration_history"];
    if (!Array.isArray(raw)) return [];
    return raw
      .map((item: unknown) => {
        const parsed = MigrationHistoryItemSchema.safeParse(item);
        if (!parsed.success) {
          console.warn(
            "[Storage] MigrationHistoryItem inválido:",
            parsed.error
          );
          return null;
        }
        return parsed.data as MigrationHistoryItem;
      })
      .filter(Boolean) as MigrationHistoryItem[];
  },

  addMigrationHistoryItem: async (
    item: MigrationHistoryItem
  ): Promise<void> => {
    const history = await storage.getMigrationHistory();
    if (history.some((h) => h.login === item.login)) return;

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

    const now = Date.now();
    if (
      checkCache &&
      checkCache.login === normLogin &&
      now - checkCache.time < 3000
    ) {
      return checkCache.result;
    }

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
      const result = { migrated: true, active: false };
      checkCache = { login: normLogin, result, time: Date.now() };
      return result;
    }

    // 2. Verificar se está ativa em outra aba
    const keys = await chrome.storage.local.get(null);
    const selfTabId = currentTabId || (await getCurrentTabId());

    for (const key of Object.keys(keys)) {
      if (key.startsWith("sgp_migration_")) {
        const tabIdStr = key.replace("sgp_migration_", "");
        const tabId = parseInt(tabIdStr, 10);

        if (isNaN(tabId)) continue;
        if (selfTabId && tabId === selfTabId) continue;

        const otherData = keys[key] as MigrationData;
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
            const result = { migrated: false, active: true, otherTabId: tabId };
            checkCache = { login: normLogin, result, time: Date.now() };
            return result;
          }
        }
      }
    }

    const result = { migrated: false, active: false };
    checkCache = { login: normLogin, result, time: Date.now() };
    return result;
  },

  getUiSettings: async (): Promise<UiSettings> => {
    const result = await chrome.storage.local.get(UI_SETTINGS);
    const parsed = UiSettingsSchema.safeParse(result[UI_SETTINGS]);
    if (!parsed.success) {
      console.warn(
        "[Storage] UiSettings corrompido, usando defaults:",
        parsed.error
      );
    }
    return parsed.data as UiSettings;
  },

  setUiSettings: async (settings: Partial<UiSettings>): Promise<void> => {
    const current = await storage.getUiSettings();
    await chrome.storage.local.set({
      [UI_SETTINGS]: { ...current, ...settings },
    });
  },

  getWorkSettings: async (): Promise<WorkSettings> => {
    const result = await chrome.storage.local.get("sgp_work_settings");
    const parsed = WorkSettingsSchema.safeParse(result["sgp_work_settings"]);
    if (!parsed.success) {
      console.warn("[Storage] WorkSettings corrompido:", parsed.error);
    }
    return parsed.data as WorkSettings;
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
    contractToTaskMap?: Record<string, string>;
  } | null> => {
    const result = await chrome.storage.local.get("sgp_migration_queue");
    const raw = result["sgp_migration_queue"];
    if (!raw) return null;
    const parsed = GlobalQueueSchema.safeParse(raw);
    if (!parsed.success) {
      console.error("[Storage] GlobalQueue corrompido:", parsed.error);
      return null;
    }
    return parsed.data as {
      queue: string[];
      index: number;
      statuses?: Record<string, string>;
      tabAssignments?: Record<number, string>;
      contractToTaskMap?: Record<string, string>;
    };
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
let checkCache: CheckCacheEntry | null = null;

async function getCurrentTabId(): Promise<number | null> {
  if (cachedTabId !== null) return cachedTabId;

  return new Promise((resolve) => {
    try {
      chrome.runtime.sendMessage<BackgroundRequest, BackgroundResponse>(
        { type: "GET_TAB_ID" },
        (response) => {
          if (chrome.runtime.lastError) {
            resolve(null);
            return;
          }
          const tabId = response && "tabId" in response ? response.tabId : null;
          if (tabId !== null) {
            cachedTabId = tabId;
          }
          resolve(tabId);
        }
      );
    } catch {
      resolve(null);
    }
  });
}
