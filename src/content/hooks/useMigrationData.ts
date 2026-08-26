import { useCallback, useEffect, useRef, useState } from "react";
import { storage } from "../../lib/storage";
import { toast } from "../../lib/toast";
import type { BackgroundRequest, BackgroundResponse } from "../../types/messages";
import { INITIAL_MIGRATION_DATA, type MigrationData } from "../../types/migration";

interface UseMigrationDataOptions {
  isProcessing: React.MutableRefObject<boolean>;
}

export function useMigrationData({ isProcessing }: UseMigrationDataOptions) {
  const [data, setData] = useState<MigrationData>(INITIAL_MIGRATION_DATA);
  const [isLoaded, setIsLoaded] = useState(false);
  const cachedTabId = useRef<number | null>(null);
  const dataRef = useRef(data);
  dataRef.current = data;

  const updateData = useCallback(async (newData: Partial<MigrationData>) => {
    try {
      if (!cachedTabId.current) cachedTabId.current = await storage.getCurrentTabId();
      const saved = await storage.getMigrationData();
      const isNewContract = newData.searchContractId && saved?.searchContractId && newData.searchContractId !== saved.searchContractId;

      const base = isNewContract ? INITIAL_MIGRATION_DATA : saved || INITIAL_MIGRATION_DATA;

      const updated = { ...base, ...newData };
      if (newData.completedSteps && newData.completedSteps.length > (saved?.completedSteps || []).length) {
        updated.retryCount = 0;
        updated.lastAttemptStep = "";
      }
      await storage.setMigrationData(updated);
      if (updated.searchContractId) {
        await chrome.storage.local.set({
          [`sgp_migration_backup_${updated.searchContractId}`]: updated,
        });
      }
      setData(updated);
      return updated;
    } catch (e) {
      console.error("[useMigrationData] Erro em updateData, usando estado local:", e);
      const localUpdated = { ...dataRef.current, ...newData };
      setData(localUpdated);
      return localUpdated;
    }
  }, []);

  const handleReset = useCallback(async () => {
    if (window.confirm("Deseja realmente limpar todos os dados e reiniciar o fluxo?")) {
      const currentData = await storage.getMigrationData();
      if (currentData?.searchContractId) {
        await storage.removeBackup(currentData.searchContractId);
      }
      await storage.clearMigrationData();
      setData(INITIAL_MIGRATION_DATA);
      isProcessing.current = false;
      toast.info("Fluxo reiniciado com sucesso.");
    }
  }, [isProcessing]);

  useEffect(() => {
    let isMounted = true;
    chrome.runtime.sendMessage<BackgroundRequest, BackgroundResponse>({ type: "GET_TAB_ID" }, (response) => {
      if (response && "tabId" in response && response.tabId) cachedTabId.current = response.tabId;
    });

    async function init() {
      const saved = await storage.getMigrationData();
      if (!isMounted) return;
      if (saved) {
        if (Date.now() - saved.timestamp > 2 * 60 * 60 * 1000) {
          if (saved.searchContractId) {
            await storage.removeBackup(saved.searchContractId);
          }
          await storage.clearMigrationData();
          setData(INITIAL_MIGRATION_DATA);
        } else setData(saved);
      }
      setIsLoaded(true);
    }
    init();

    const onChange = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area !== "local") return;
      const tabKey = `sgp_migration_${cachedTabId.current}`;
      if (cachedTabId.current && changes[tabKey]) {
        const nv = changes[tabKey].newValue as MigrationData | undefined;
        if (!nv) {
          setData(INITIAL_MIGRATION_DATA);
        } else if (JSON.stringify(nv) !== JSON.stringify(changes[tabKey].oldValue)) {
          setData(nv);
        }
      }
    };
    chrome.storage.onChanged.addListener(onChange);

    return () => {
      isMounted = false;
      chrome.storage.onChanged.removeListener(onChange);
    };
  }, []);

  return { data, setData, updateData, handleReset, isLoaded };
}
