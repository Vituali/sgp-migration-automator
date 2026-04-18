import type { MigrationData } from '../types/migration';

const getTabKey = (tabId: number) => `sgp_migration_${tabId}`;
const MIGRATION_COUNT = 'sgp_migration_count';
const UI_SETTINGS = 'sgp_ui_settings';

export interface UiSettings {
  isStepsVisible: boolean;
  isStatusVisible: boolean;
  opacity: number;
  isEnabled: boolean;
  isMasterEnabled: boolean;
  isFullyAutomatic: boolean;
  isDeveloperMode: boolean;
  isSimulationMode: boolean;
  showDataPreview: boolean; // NOVO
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
    const result = await chrome.storage.local.get('sgp_migration_stats');
    return (result['sgp_migration_stats'] as MigrationStats | undefined) || { totalSeconds: 0, count: 0 };
  },

  setMigrationStats: async (stats: MigrationStats): Promise<void> => {
    await chrome.storage.local.set({ 'sgp_migration_stats': stats });
  },

  resetMigrationStats: async (): Promise<void> => {
    await chrome.storage.local.remove('sgp_migration_stats');
  },

  getMigrationHistory: async (): Promise<MigrationHistoryItem[]> => {
    const result = await chrome.storage.local.get('sgp_migration_history');
    return (result['sgp_migration_history'] as MigrationHistoryItem[] | undefined) || [];
  },

  addMigrationHistoryItem: async (item: MigrationHistoryItem): Promise<void> => {
    const history = await storage.getMigrationHistory();
    // Evita duplicata exata no topo (mesmo login)
    if (history.length > 0 && history[0].login === item.login) return;
    
    const newHistory = [item, ...history].slice(0, 10);
    await chrome.storage.local.set({ 'sgp_migration_history': newHistory });
  },

  clearMigrationHistory: async (): Promise<void> => {
    await chrome.storage.local.remove('sgp_migration_history');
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
      isSimulationMode: false, // Default desligado
      showDataPreview: false // Default desligado
    };
    return { ...defaults, ...(result[UI_SETTINGS] as UiSettings | undefined) };
  },

  setUiSettings: async (settings: Partial<UiSettings>): Promise<void> => {
    const current = await storage.getUiSettings();
    await chrome.storage.local.set({ [UI_SETTINGS]: { ...current, ...settings } });
  },
  getCurrentTabId: async (): Promise<number | null> => {
    return getCurrentTabId();
  }
};

async function getCurrentTabId(): Promise<number | null> {
  return new Promise((resolve) => {
    try {
      chrome.runtime.sendMessage({ type: 'GET_TAB_ID' }, (response) => {
        if (chrome.runtime.lastError) {
          resolve(null);
          return;
        }
        resolve(response?.tabId ?? null);
      });
    } catch (e) {
      resolve(null);
    }
  });
}
