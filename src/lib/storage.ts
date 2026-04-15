import type { MigrationData } from '../types/migration';

const STORAGE_KEYS = {
  MIGRATION_DATA: 'sgp_migration_data',
  CURRENT_STEP: 'sgp_current_step',
} as const;

export const storage = {
  getMigrationData: async (): Promise<MigrationData | null> => {
    const result = await chrome.storage.local.get(STORAGE_KEYS.MIGRATION_DATA);
    return (result[STORAGE_KEYS.MIGRATION_DATA] as MigrationData | undefined) || null;
  },

  setMigrationData: async (data: MigrationData): Promise<void> => {
    await chrome.storage.local.set({ [STORAGE_KEYS.MIGRATION_DATA]: data });
  },

  clearMigrationData: async (): Promise<void> => {
    await chrome.storage.local.remove([STORAGE_KEYS.MIGRATION_DATA, STORAGE_KEYS.CURRENT_STEP]);
  },

  getCurrentStep: async (): Promise<string | null> => {
    const result = await chrome.storage.local.get(STORAGE_KEYS.CURRENT_STEP);
    return (result[STORAGE_KEYS.CURRENT_STEP] as string | undefined) || null;
  },

  setCurrentStep: async (stepId: string): Promise<void> => {
    await chrome.storage.local.set({ [STORAGE_KEYS.CURRENT_STEP]: stepId });
  },
};
