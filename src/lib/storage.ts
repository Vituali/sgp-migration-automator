import type { BackgroundRequest, BackgroundResponse } from "../types/messages";
import type { MigrationData } from "../types/migration";
import type { ServicosData, ServicosSavedConfig } from "../types/servicos";
import { GlobalQueueSchema, MigrationDataSchema, MigrationHistoryItemSchema, MigrationStatsSchema, ServicosDataSchema, ServicosSavedConfigSchema, UiSettingsSchema, WorkSettingsSchema } from "./schemas";

const getTabKey = (tabId: number) => `sgp_migration_${tabId}`;
const MIGRATION_COUNT = "sgp_migration_count";
const UI_SETTINGS = "sgp_ui_settings";
const SERVICOS_SAVED_CONFIG = "sgp_servicos_saved_config";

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
      console.error("[Storage] MigrationData corrompido, limpando:", parsed.error);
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
      console.error("[Storage] ServicosData corrompido, limpando:", parsed.error);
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

  getServicosSavedConfig: async (): Promise<ServicosSavedConfig> => {
    const result = await chrome.storage.local.get(SERVICOS_SAVED_CONFIG);
    const parsed = ServicosSavedConfigSchema.safeParse(result[SERVICOS_SAVED_CONFIG]);
    if (!parsed.success) {
      return {
        selectedPresetId: "",
        selectedServices: [],
        changePlan: false,
        contractTemplate: "",
        internetPlan: "",
      };
    }
    return parsed.data as ServicosSavedConfig;
  },

  setServicosSavedConfig: async (config: Partial<ServicosSavedConfig>): Promise<void> => {
    const current = await storage.getServicosSavedConfig();
    await chrome.storage.local.set({
      [SERVICOS_SAVED_CONFIG]: { ...current, ...config },
    });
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
    const parsed = MigrationStatsSchema.safeParse(result.sgp_migration_stats);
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
    const raw = result.sgp_migration_history;
    if (!Array.isArray(raw)) return [];
    return raw
      .map((item: unknown) => {
        const parsed = MigrationHistoryItemSchema.safeParse(item);
        if (!parsed.success) {
          console.warn("[Storage] MigrationHistoryItem inválido:", parsed.error);
          return null;
        }
        return parsed.data as MigrationHistoryItem;
      })
      .filter(Boolean) as MigrationHistoryItem[];
  },

  addMigrationHistoryItem: async (item: MigrationHistoryItem): Promise<void> => {
    const history = await storage.getMigrationHistory();
    if (history.some((h) => h.login === item.login)) return;

    const newHistory = [item, ...history].slice(0, 10);
    await chrome.storage.local.set({ sgp_migration_history: newHistory });
  },

  clearMigrationHistory: async (): Promise<void> => {
    await chrome.storage.local.remove("sgp_migration_history");
  },

  isAlreadyMigratedOrActive: async (login: string, currentTabId?: number | null): Promise<{ migrated: boolean; active: boolean; otherTabId?: number }> => {
    if (!login) return { migrated: false, active: false };

    const normLogin = login.trim().toLowerCase();

    const now = Date.now();
    if (checkCache && checkCache.login === normLogin && now - checkCache.time < 3000) {
      return checkCache.result;
    }

    // 1. Verificar histórico de migrações concluídas
    const history = await storage.getMigrationHistory();
    const isMigrated = history.some((item) => {
      const hLogin = (item.login || "").trim().toLowerCase();
      return hLogin === normLogin || hLogin === `${normLogin}1` || (normLogin.endsWith("1") && hLogin === normLogin.slice(0, -1));
    });

    if (isMigrated) {
      const result = { migrated: true, active: false };
      checkCache = { login: normLogin, result, time: Date.now() };
      return result;
    }

    // 2. Verificar se está ativa em outra aba
    // Delega ao background script que tem acesso a chrome.tabs e evita
    // carregar chrome.storage.local.get(null) no content script
    const result = await new Promise<BackgroundResponse>((resolve) => {
      chrome.runtime.sendMessage<BackgroundRequest, BackgroundResponse>(
        {
          type: "CHECK_ACTIVE_MIGRATION",
          login: normLogin,
          excludeTabId: currentTabId,
        },
        (response) => resolve(response)
      );
    });

    if (result && "active" in result) {
      checkCache = {
        login: normLogin,
        result: {
          migrated: result.migrated || false,
          active: result.active,
          otherTabId: result.otherTabId,
        },
        time: Date.now(),
      };
      return checkCache.result;
    }

    const fallback = { migrated: false, active: false };
    checkCache = { login: normLogin, result: fallback, time: Date.now() };
    return fallback;
  },

  getUiSettings: async (): Promise<UiSettings> => {
    const result = await chrome.storage.local.get(UI_SETTINGS);
    const parsed = UiSettingsSchema.safeParse(result[UI_SETTINGS]);
    if (!parsed.success) {
      console.warn("[Storage] UiSettings corrompido, usando defaults:", parsed.error);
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
    const parsed = WorkSettingsSchema.safeParse(result.sgp_work_settings);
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
    const raw = result.sgp_migration_queue;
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

  setGlobalQueue: async (queue: string[], index: number, statuses?: Record<string, string>, tabAssignments?: Record<number, string>, contractToTaskMap?: Record<string, string>): Promise<void> => {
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

  clearAllBackups: async (): Promise<void> => {
    const all = await chrome.storage.local.get(null);
    const backupKeys = Object.keys(all).filter((k) => k.startsWith("sgp_migration_backup_"));
    if (backupKeys.length > 0) {
      await chrome.storage.local.remove(backupKeys);
      console.log(`[Storage] Limpos ${backupKeys.length} backups antigos (${backupKeys.join(", ")})`);
    }
  },

  removeBackup: async (contractId: string): Promise<void> => {
    await chrome.storage.local.remove(`sgp_migration_backup_${contractId}`);
  },
};

let cachedTabId: number | null = null;
let checkCache: CheckCacheEntry | null = null;

async function getCurrentTabId(): Promise<number | null> {
  if (cachedTabId !== null) return cachedTabId;

  return new Promise((resolve) => {
    try {
      chrome.runtime.sendMessage<BackgroundRequest, BackgroundResponse>({ type: "GET_TAB_ID" }, (response) => {
        if (chrome.runtime.lastError) {
          resolve(null);
          return;
        }
        const tabId = response && "tabId" in response ? response.tabId : null;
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
