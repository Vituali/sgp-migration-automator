import { DESTINO, ORIGEM } from "../lib/constants";
import type { BackgroundRequest, BackgroundResponse } from "../types/messages";
import type { MigrationData } from "../types/migration";

console.log("[SGP Extension] Background service worker loaded.");

chrome.runtime.onInstalled.addListener(() => {
  console.log("[SGP Extension] Extension installed!");
});

// Listener for potential messages between tabs or popup
chrome.runtime.onMessage.addListener((message: BackgroundRequest, _sender, sendResponse: (response: BackgroundResponse) => void) => {
  if (message.type === "PING") {
    sendResponse({ status: "PONG" });
  } else if (message.type === "GET_TAB_ID") {
    sendResponse({ tabId: _sender.tab?.id ?? null });
  } else if (message.type === "OPEN_TAB") {
    const oldTabId = _sender.tab?.id;
    const windowId = _sender.tab?.windowId;

    const createParams: chrome.tabs.CreateProperties = {
      url: message.url,
      active: message.active ?? false,
    };
    if (windowId) {
      createParams.windowId = windowId;
    }

    chrome.tabs.create(createParams, (newTab) => {
      if (oldTabId && newTab.id) {
        const newKey = `sgp_migration_${newTab.id}`;

        // Se os dados foram passados na mensagem, usa eles (mais seguro contra race condition)
        if (message.data) {
          chrome.storage.local.set({ [newKey]: message.data });
          console.log(`[Background] Cloned state from message to tab ${newTab.id}. Contract ID: ${message.data.searchContractId || "NENHUM"}`);
        } else {
          // Fallback para buscar do storage da aba antiga
          const oldKey = `sgp_migration_${oldTabId}`;
          chrome.storage.local.get(oldKey, (result) => {
            if (result[oldKey]) {
              chrome.storage.local.set({ [newKey]: result[oldKey] });
              console.log(`[Background] Cloned state from storage tab ${oldTabId} to ${newTab.id}`);
            }
          });
        }
      }
    });
    sendResponse({ status: "OPENED" });
  } else if (message.type === "CLOSE_TAB") {
    const closingTabId = _sender.tab?.id;
    if (closingTabId) {
      chrome.tabs.remove(closingTabId);
    }
    if (message.nextContractId) {
      const nextId = message.nextContractId;
      chrome.tabs.query({ url: [`${ORIGEM}/*`] }, (tabs) => {
        const origemTab = tabs.find((t) => t.id && t.id !== closingTabId);
        const origemTabId = origemTab?.id;
        if (origemTabId) {
          chrome.tabs.sendMessage(
            origemTabId,
            {
              type: "TRIGGER_SEARCH_CONTRACT",
              contractId: nextId,
            },
            (response) => {
              if (chrome.runtime.lastError || !response?.success) {
                chrome.tabs.update(origemTabId, {
                  url: `${ORIGEM}/admin/servicos/internet/?ext_search_login=${nextId}`,
                  active: true,
                });
              } else {
                chrome.tabs.update(origemTabId, { active: true });
              }
            }
          );
        }
      });
    }
    sendResponse({ status: "CLOSED" });
  } else if (message.type === "FETCH_AUTOCOMPLETE") {
    fetch(message.url, {
      credentials: "include",
    })
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((data) => sendResponse({ success: true, data }))
      .catch((err) => {
        console.error("[Background] Autocomplete fetch failed:", err);
        sendResponse({ success: false, error: err.message });
      });
  } else if (message.type === "FETCH_TEXT") {
    fetch(message.url, {
      credentials: "include",
    })
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.text();
      })
      .then((data) => sendResponse({ success: true, data }))
      .catch((err) => {
        console.log("[Background] Text fetch failed:", err);
        sendResponse({ success: false, error: err.message });
      });
  } else if (message.type === "COUNT_ACTIVE_TABS") {
    chrome.tabs.query({ url: [`${DESTINO}/*`, `${ORIGEM}/*`] }, (tabs) => {
      const keys = tabs.map((tab) => `sgp_migration_${tab.id}`).filter(Boolean) as string[];
      chrome.storage.local.get(keys, (storageResult) => {
        let activeCount = 0;
        let finishedCount = 0;

        tabs.forEach((tab) => {
          if (!tab.id) return;
          const data = storageResult[`sgp_migration_${tab.id}`] as MigrationData | undefined;
          if (data) {
            const steps = data.completedSteps || [];
            const isFinished = steps.includes("check_online");
            const isActive = data.status !== "idle" && (data.loginOriginal || data.loginAlterado) && !isFinished;

            if (isFinished) {
              finishedCount++;
            } else if (isActive) {
              activeCount++;
            }
          }
        });

        sendResponse({
          count: activeCount,
          finished: finishedCount,
          totalTabs: tabs.length,
        });
      });
    });
    return true;
  } else if (message.type === "CHECK_ACTIVE_MIGRATION") {
    const normLogin = message.login.trim().toLowerCase();
    const excludeTabId = message.excludeTabId ?? _sender.tab?.id;
    chrome.tabs.query({ url: [`${DESTINO}/*`, `${ORIGEM}/*`] }, (tabs) => {
      const keys = tabs.map((tab) => `sgp_migration_${tab.id}`).filter(Boolean) as string[];
      chrome.storage.local.get(keys, (storageResult) => {
        let foundActive = false;
        let otherTabId: number | undefined;

        for (const tab of tabs) {
          if (!tab.id) continue;
          if (excludeTabId && tab.id === excludeTabId) continue;

          const data = storageResult[`sgp_migration_${tab.id}`] as MigrationData | undefined;
          if (data && data.status !== "idle" && data.status !== "done") {
            const tabLoginOrig = (data.loginOriginal || "").trim().toLowerCase();
            const tabLoginAlt = (data.loginAlterado || "").trim().toLowerCase();
            if (tabLoginOrig === normLogin || tabLoginAlt === normLogin) {
              foundActive = true;
              otherTabId = tab.id;
              break;
            }
          }
        }

        sendResponse({
          migrated: false,
          active: foundActive,
          otherTabId,
        });
      });
    });
    return true;
  }
  return true;
});

// Listener para limpeza de storage ao fechar aba
chrome.tabs.onRemoved.addListener((tabId) => {
  chrome.storage.local.remove(`sgp_migration_${tabId}`);
});

// Listener global para atualizar a fila quando a aba .53 conclui a migração
chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== "local") return;

  Object.keys(changes).forEach(async (key) => {
    if (key.startsWith("sgp_migration_") && key !== "sgp_migration_history" && key !== "sgp_migration_queue" && key !== "sgp_migration_stats") {
      const newVal = changes[key].newValue as Pick<MigrationData, "status" | "searchContractId"> | undefined;
      const oldVal = changes[key].oldValue as Pick<MigrationData, "status" | "searchContractId"> | undefined;

      if (newVal?.status === "done" && oldVal?.status !== "done") {
        const targetContractId = newVal?.searchContractId;

        console.log(`[Cérebro Central] Conclusão detectada: ${key}, contrato: ${targetContractId || "N/A"}`);

        if (targetContractId) {
          chrome.storage.local.get("sgp_migration_queue", (result) => {
            const globalQ = result.sgp_migration_queue as
              | {
                  statuses?: Record<string, string>;
                  [key: string]: unknown;
                }
              | undefined;

            if (globalQ) {
              const newStatuses = {
                ...(globalQ.statuses || {}),
                [targetContractId]: "concluido full",
              };
              chrome.storage.local.set({
                sgp_migration_queue: {
                  ...globalQ,
                  statuses: newStatuses,
                },
              });
            }
          });
        }
      }
    }
  });
});
