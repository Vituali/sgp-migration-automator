console.log('[SGP Extension] Background service worker loaded.');

chrome.runtime.onInstalled.addListener(() => {
  console.log('[SGP Extension] Extension installed!');
});

// Listener for potential messages between tabs or popup
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === 'PING') {
    sendResponse({ status: 'PONG' });
  }
  return true;
});
