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
    chrome.tabs.create({ url: message.url, active: true }, (newTab) => {
      if (oldTabId && newTab.id) {
        const oldKey = `sgp_migration_${oldTabId}`;
        const newKey = `sgp_migration_${newTab.id}`;
        
        chrome.storage.local.get(oldKey, (result) => {
          if (result[oldKey]) {
            chrome.storage.local.set({ [newKey]: result[oldKey] });
            console.log(`[Background] Cloned state from tab ${oldTabId} to ${newTab.id}`);
          }
        });
      }
    });
    sendResponse({ status: 'OPENED' });
  } else if (message.type === 'CLOSE_TAB') {
    if (_sender.tab?.id) {
      chrome.tabs.remove(_sender.tab.id);
    }
    sendResponse({ status: 'CLOSED' });
  }
  return true;
});
