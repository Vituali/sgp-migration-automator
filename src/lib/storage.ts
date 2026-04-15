import type { MigrationData } from '../types/migration';

const getTabKey = (tabId: number) => `sgp_migration_${tabId}`;
const MIGRATION_COUNT = 'sgp_migration_count';
const UI_SETTINGS = 'sgp_ui_settings';

export interface UiSettings {
  isStepsVisible: boolean;
  opacity: number;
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

  getUiSettings: async (): Promise<UiSettings> => {
    const result = await chrome.storage.local.get(UI_SETTINGS);
    return (result[UI_SETTINGS] as UiSettings | undefined) || { isStepsVisible: true, opacity: 0.95 };
  },

  setUiSettings: async (settings: Partial<UiSettings>): Promise<void> => {
    const current = await storage.getUiSettings();
    await chrome.storage.local.set({ [UI_SETTINGS]: { ...current, ...settings } });
  },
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
