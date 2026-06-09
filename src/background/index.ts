console.log('[SGP Extension] Background service worker loaded.');

chrome.runtime.onInstalled.addListener(() => {
  console.log('[SGP Extension] Extension installed!');
});

// Listener for potential messages between tabs or popup
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === 'PING') {
    sendResponse({ status: 'PONG' });
  } else if (message.type === 'GET_TAB_ID') {
    sendResponse({ tabId: _sender.tab?.id ?? null });
  } else if (message.type === 'OPEN_TAB' && message.url) {
    const oldTabId = _sender.tab?.id;
    const windowId = _sender.tab?.windowId;
    
    const createParams: chrome.tabs.CreateProperties = {
      url: message.url,
      active: message.active ?? false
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
          console.log(`[Background] Cloned state from message to tab ${newTab.id}`);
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
    sendResponse({ status: 'OPENED' });
  } else if (message.type === 'CLOSE_TAB') {
    if (_sender.tab?.id) {
      chrome.tabs.remove(_sender.tab.id);
    }
    sendResponse({ status: 'CLOSED' });
  } else if (message.type === 'FETCH_AUTOCOMPLETE' && message.url) {
    fetch(message.url, { 
      credentials: 'include'
    })
      .then(r => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then(data => sendResponse({ success: true, data }))
      .catch(err => {
        console.error("[Background] Autocomplete fetch failed:", err);
        sendResponse({ success: false, error: err.message });
      });
  } else if (message.type === 'FETCH_GENERIC' && message.url) {
    fetch(message.url, { credentials: 'include' })
      .then(r => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.text();
      })
      .then(text => sendResponse({ success: true, data: text }))
      .catch(err => {
        console.error("[Background] Generic fetch failed:", err);
        sendResponse({ success: false, error: err.message });
      });
    return true;
  } else if (message.type === 'COUNT_ACTIVE_TABS') {
    chrome.tabs.query({ url: ["http://201.158.20.53:8000/*", "http://201.158.20.35:8000/*"] }, (tabs) => {
        // Para cada aba, precisamos saber se está "running" ou "finished"
        const promises = tabs.map(tab => {
            return new Promise((resolve) => {
                if (!tab.id) return resolve({ status: 'idle' });
                chrome.tabs.sendMessage(tab.id, { type: 'GET_AUTOMATION_STATUS' }, (response) => {
                    if (chrome.runtime.lastError) return resolve({ status: 'idle' });
                    resolve(response || { status: 'idle' });
                });
            });
        });

        Promise.all(promises).then(results => {
            const activeCount = results.filter((r: any) => r.status === 'running').length;
            const finishedCount = results.filter((r: any) => r.status === 'finished').length;
            sendResponse({ count: activeCount, finished: finishedCount, totalTabs: tabs.length });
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
