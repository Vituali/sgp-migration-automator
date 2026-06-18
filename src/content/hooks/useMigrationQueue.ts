import { useState, useEffect, useCallback } from "react";
import { storage } from "../../lib/storage";
import { sgp } from "../../lib/sgp";
import { toast } from "../../lib/toast";
import type { MigrationData } from "../../types/migration";

interface UseMigrationQueueProps {
  updateData: (newData: Partial<MigrationData>) => Promise<MigrationData>;
  initialData: MigrationData;
  isProcessing: React.MutableRefObject<boolean>;
}

export function useMigrationQueue({
  updateData,
  initialData,
  isProcessing,
}: UseMigrationQueueProps) {
  const [queueInput, setQueueInput] = useState("");
  const [showQueueModal, setShowQueueModal] = useState(false);
  const [queue, setQueue] = useState<string[]>([]);
  const [queueIndex, setQueueIndex] = useState(0);
  const [queueStatuses, setQueueStatuses] = useState<Record<string, string>>(
    {}
  );
  const [queueTabAssignments, setQueueTabAssignments] = useState<
    Record<number, string>
  >({});
  const [showQueueStatus, setShowQueueStatus] = useState(false);
  const [queueLogins, setQueueLogins] = useState<Record<string, string>>({});

  // Load from storage on mount
  useEffect(() => {
    let isMounted = true;
    async function loadQueue() {
      const globalQueue = await storage.getGlobalQueue();
      if (isMounted && globalQueue) {
        setQueue(globalQueue.queue);
        setQueueIndex(globalQueue.index);
        setQueueStatuses(globalQueue.statuses || {});
        setQueueTabAssignments(globalQueue.tabAssignments || {});
      }
    }
    loadQueue();

    const handleStorageChange = (
      changes: { [key: string]: chrome.storage.StorageChange },
      areaName: string
    ) => {
      if (areaName !== "local") return;
      if (changes["sgp_migration_queue"]) {
        const nextQueue = changes["sgp_migration_queue"].newValue as
          | {
              queue: string[];
              index: number;
              statuses?: Record<string, string>;
              tabAssignments?: Record<number, string>;
            }
          | undefined;
        if (isMounted) {
          if (nextQueue) {
            setQueue(nextQueue.queue);
            setQueueIndex(nextQueue.index);
            setQueueStatuses(nextQueue.statuses || {});
            setQueueTabAssignments(nextQueue.tabAssignments || {});
          } else {
            setQueue([]);
            setQueueIndex(0);
            setQueueStatuses({});
            setQueueTabAssignments({});
          }
        }
      }

      Object.keys(changes).forEach((key) => {
        if (key.startsWith("sgp_migration_backup_")) {
          const contractId = key.replace("sgp_migration_backup_", "");
          const val = changes[key].newValue as MigrationData | undefined;
          if (val && val.loginOriginal && isMounted) {
            setQueueLogins((prev) => ({
              ...prev,
              [contractId]: val.loginOriginal || "",
            }));
          }
        }
      });
    };
    chrome.storage.onChanged.addListener(handleStorageChange);

    return () => {
      isMounted = false;
      chrome.storage.onChanged.removeListener(handleStorageChange);
    };
  }, []);

  // Load logins whenever queue changes
  useEffect(() => {
    let isMounted = true;
    async function loadLogins() {
      if (queue.length === 0) {
        if (isMounted) {
          setQueueLogins({});
        }
        return;
      }
      const keys = queue.map((id) => `sgp_migration_backup_${id}`);
      const result = await chrome.storage.local.get(keys);
      const logins: Record<string, string> = {};
      queue.forEach((id) => {
        const backup = result[`sgp_migration_backup_${id}`] as
          | MigrationData
          | undefined;
        if (backup && backup.loginOriginal) {
          logins[id] = backup.loginOriginal;
        }
      });
      if (isMounted) {
        setQueueLogins(logins);
      }
    }
    loadLogins();
    return () => {
      isMounted = false;
    };
  }, [queue]);

  const updateQueueStatus = useCallback(
    async (id: string, statusStr: string) => {
      if (!id) return;

      // 1. Atualiza estado local IMEDIATAMENTE
      setQueueStatuses((prev) => ({ ...prev, [id]: statusStr }));

      // 2. Persiste no storage para outras abas
      const globalQ = await storage.getGlobalQueue();
      if (globalQ) {
        const newStatuses = { ...(globalQ.statuses || {}), [id]: statusStr };
        await storage.setGlobalQueue(
          globalQ.queue,
          globalQ.index,
          newStatuses,
          globalQ.tabAssignments,
          globalQ.contractToTaskMap
        );
      }
    },
    []
  );

  const registerTabForQueueId = useCallback(async (queueId: string) => {
    const tabId = await storage.getCurrentTabId();
    if (!tabId || !queueId) return;
    const globalQ = await storage.getGlobalQueue();
    if (globalQ) {
      const newAssignments = {
        ...(globalQ.tabAssignments || {}),
        [tabId]: queueId,
      };
      await storage.setGlobalQueue(
        globalQ.queue,
        globalQ.index,
        globalQ.statuses,
        newAssignments,
        globalQ.contractToTaskMap
      );
    }
  }, []);

  const getMyQueueId = useCallback(
    async (currentData?: MigrationData): Promise<string | null> => {
      if (currentData?.searchContractId) return currentData.searchContractId;

      const tabId = await storage.getCurrentTabId();
      const globalQ = await storage.getGlobalQueue();
      if (tabId && globalQ?.tabAssignments?.[tabId]) {
        return globalQ.tabAssignments[tabId];
      }

      return null;
    },
    []
  );

  const handleStartQueue = useCallback(async () => {
    const ids = queueInput
      .split(/[\n, ]+/)
      .map((id) => id.trim())
      .filter((id) => id.length > 0);
    if (ids.length === 0) {
      toast.error("Insira ao menos um contrato válido.");
      return;
    }

    console.log("[Queue] Iniciando fila global com", ids.length, "clientes.");
    sessionStorage.clear();
    await storage.setGlobalQueue(ids, 0, {}, {}, {});
    setQueue(ids);
    setQueueIndex(0);
    setQueueStatuses({});

    await updateData({
      ...initialData,
      searchContractId: ids[0],
    });
    setQueueInput("");
    setShowQueueModal(false);

    await registerTabForQueueId(ids[0]);
    sgp.autoSearchContract(ids[0]);
  }, [queueInput, initialData, updateData, registerTabForQueueId]);

  const handleNextInQueue = useCallback(async () => {
    if (isProcessing.current) return;

    if (queue && queueIndex + 1 < queue.length) {
      const nextIndex = queueIndex + 1;
      const nextId = queue[nextIndex];
      console.log("[Queue] Indo para o próximo contrato (Global):", nextId);

      const globalQ = await storage.getGlobalQueue();
      await storage.setGlobalQueue(
        queue,
        nextIndex,
        globalQ?.statuses || {},
        globalQ?.tabAssignments || {},
        globalQ?.contractToTaskMap || {}
      );
      setQueueIndex(nextIndex);

      await updateData({
        ...initialData,
        searchContractId: nextId,
        status: "idle",
        completedSteps: [],
      });

      await registerTabForQueueId(nextId);
      sgp.autoSearchContract(nextId);
    } else {
      toast.success("Fila finalizada! Parabéns pelo trabalho. 🚀");
    }
  }, [
    queue,
    queueIndex,
    initialData,
    updateData,
    registerTabForQueueId,
    isProcessing,
  ]);

  const handleClearQueue = useCallback(async () => {
    sessionStorage.clear();
    await storage.clearGlobalQueue();
    // Limpa também os dados do cliente coletado para resetar o módulo completamente.
    // Sem isso, `collectedData` fica preenchido mesmo sem fila, travando a UI
    // e impedindo a adição de novos clientes ou nova busca.
    await storage.clearMigrationData();
    setQueue([]);
    setQueueIndex(0);
    setQueueStatuses({});
    toast.info("Fila limpa.");
  }, []);

  return {
    queueInput,
    setQueueInput,
    showQueueModal,
    setShowQueueModal,
    queue,
    setQueue,
    queueIndex,
    setQueueIndex,
    queueStatuses,
    setQueueStatuses,
    queueTabAssignments,
    setQueueTabAssignments,
    showQueueStatus,
    setShowQueueStatus,
    queueLogins,
    updateQueueStatus,
    registerTabForQueueId,
    getMyQueueId,
    handleStartQueue,
    handleNextInQueue,
    handleClearQueue,
  };
}
