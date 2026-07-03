import { storage } from "./storage";

export async function setQueueIndexToContract(
  contractId: string
): Promise<void> {
  const globalQ = await storage.getGlobalQueue();
  if (!globalQ) return;
  const idx = globalQ.queue.indexOf(contractId);
  if (idx === -1) return;
  await storage.setGlobalQueue(
    globalQ.queue,
    idx,
    globalQ.statuses,
    globalQ.tabAssignments,
    globalQ.contractToTaskMap
  );
}

export async function registerTabForQueueId(
  queueId: string,
  logLabel?: string
): Promise<void> {
  const tabId = await storage.getCurrentTabId();
  if (!tabId || !queueId) return;
  const globalQ = await storage.getGlobalQueue();
  if (!globalQ) return;
  if (globalQ.tabAssignments?.[tabId] === String(queueId)) return;
  const newAssignments = {
    ...(globalQ.tabAssignments || {}),
    [tabId]: String(queueId),
  };
  await storage.setGlobalQueue(
    globalQ.queue,
    globalQ.index,
    globalQ.statuses,
    newAssignments,
    globalQ.contractToTaskMap
  );
  if (logLabel) {
    console.log(
      `[${logLabel}] Tab registrada: tabId=${tabId}, queueId=${queueId}`
    );
  }
}

export async function updateQueueStatusOnly(
  id: string,
  status: string,
  setter?: (
    fn: (prev: Record<string, string>) => Record<string, string>
  ) => void
): Promise<void> {
  if (!id) return;
  setter?.((prev) => ({ ...prev, [id]: status }));
  const globalQ = await storage.getGlobalQueue();
  if (!globalQ) return;
  const newStatuses = { ...(globalQ.statuses || {}), [id]: status };
  await storage.setGlobalQueue(
    globalQ.queue,
    globalQ.index,
    newStatuses,
    globalQ.tabAssignments,
    globalQ.contractToTaskMap
  );
}

export async function updateQueueStatusAndAdvance(
  id: string,
  status: string
): Promise<string | null> {
  if (!id) return null;
  const globalQ = await storage.getGlobalQueue();
  if (!globalQ) return null;
  const newStatuses = { ...(globalQ.statuses || {}), [id]: status };
  const skipStatuses = new Set(["concluido", "concluido full", "já lançado"]);
  let nextIndex = globalQ.index;

  if (globalQ.queue[globalQ.index] === id) {
    // Caminho normal: index da fila aponta para o contrato atual
    nextIndex = globalQ.index + 1;
    while (
      nextIndex < globalQ.queue.length &&
      skipStatuses.has(newStatuses[globalQ.queue[nextIndex]])
    ) {
      nextIndex++;
    }
  } else {
    // Index desincronizado: localizar o contrato na fila e avançar a partir dele
    const idxOfId = globalQ.queue.indexOf(id);
    console.log(
      `[Queue] Index desincronizado para contrato ${id}. Index atual: ${globalQ.index}, posição na fila: ${idxOfId}`
    );
    if (idxOfId !== -1) {
      nextIndex = idxOfId + 1;
      while (
        nextIndex < globalQ.queue.length &&
        skipStatuses.has(newStatuses[globalQ.queue[nextIndex]])
      ) {
        nextIndex++;
      }
    }
    // Se não encontrou na fila, mantém o index atual (não regressamos)
  }

  await storage.setGlobalQueue(
    globalQ.queue,
    nextIndex,
    newStatuses,
    globalQ.tabAssignments,
    globalQ.contractToTaskMap
  );
  return nextIndex < globalQ.queue.length ? globalQ.queue[nextIndex] : null;
}
