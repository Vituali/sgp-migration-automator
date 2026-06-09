import type { MigrationData } from '../types/migration';

const getTabKey = (tabId: number) => `sgp_migration_${tabId}`;
const MIGRATION_COUNT = 'sgp_migration_count';
const UI_SETTINGS = 'sgp_ui_settings';

<<<<<<< Updated upstream
export type WorkMode = 'migration' | 'comodato' | 'menu';
=======
export type WorkMode = 'migration' | 'migration_auto' | 'comodato' | 'servicos' | 'menu';
>>>>>>> Stashed changes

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
  currentMode: WorkMode;
  comodatoOption: string | null;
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
      isSimulationMode: false,
      showDataPreview: true,
      disableOltAltoAlert: false,
      showWorkPace: false,
      disableAutoStartTimer: false,
      autoNextInQueue: false,
      autoConfirm: false,
      currentMode: 'menu' as WorkMode,
      comodatoOption: null
    };
    return { ...defaults, ...(result[UI_SETTINGS] as UiSettings | undefined) };
  },

  setUiSettings: async (settings: Partial<UiSettings>): Promise<void> => {
    const current = await storage.getUiSettings();
    await chrome.storage.local.set({ [UI_SETTINGS]: { ...current, ...settings } });
  },

  getWorkSettings: async (): Promise<WorkSettings> => {
    const result = await chrome.storage.local.get('sgp_work_settings');
    const defaults: WorkSettings = {
      startTime: '08:00',
      endTime: '18:00',
      lunchStart: '12:00',
      lunchEnd: '13:00',
      dailyGoal: 100,
      isLunchTaken: false
    };
    return { ...defaults, ...(result['sgp_work_settings'] as WorkSettings | undefined) };
  },

  setWorkSettings: async (settings: Partial<WorkSettings>): Promise<void> => {
    const current = await storage.getWorkSettings();
    await chrome.storage.local.set({ 'sgp_work_settings': { ...current, ...settings } });
  },

  getCurrentTabId: async (): Promise<number | null> => {
    return getCurrentTabId();
  },

  getGlobalQueue: async (): Promise<{ queue: string[], index: number } | null> => {
    const result = await chrome.storage.local.get('sgp_migration_queue');
    return (result['sgp_migration_queue'] as { queue: string[], index: number } | undefined) || null;
  },

  setGlobalQueue: async (queue: string[], index: number): Promise<void> => {
    await chrome.storage.local.set({ 'sgp_migration_queue': { queue, index } });
  },

  clearGlobalQueue: async (): Promise<void> => {
    await chrome.storage.local.remove('sgp_migration_queue');
  },

  getCompletedReports: async (): Promise<CompletedReportItem[]> => {
    const result = await chrome.storage.local.get('sgp_completed_reports');
    return (result['sgp_completed_reports'] as CompletedReportItem[] | undefined) || [];
  },

  addCompletedReportItem: async (item: CompletedReportItem): Promise<void> => {
    const reports = await storage.getCompletedReports();
    if (reports.some(r => r.contratoId === item.contratoId)) return;
    const newReports = [...reports, item];
    await chrome.storage.local.set({ 'sgp_completed_reports': newReports });
  },

  clearCompletedReports: async (): Promise<void> => {
    await chrome.storage.local.remove('sgp_completed_reports');
  }
};

<<<<<<< Updated upstream
=======
export interface CompletedReportItem {
  contratoId: string;
  nome: string;
  status: string;
  vencimento: string;
  statusMigracao: string;
  timestamp: number;
}

let cachedTabId: number | null = null;

>>>>>>> Stashed changes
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
