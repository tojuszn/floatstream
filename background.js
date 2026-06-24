// FloatStream background service worker

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: 'floatstream-pop',
    title: '▶ Float this video',
    contexts: ['video', 'page', 'frame'],
  });
});

// Safe send — swallows "receiving end does not exist" errors
function safeSend(tabId, msg) {
  chrome.tabs.sendMessage(tabId, msg).catch(() => {
    // Content script not ready, inject it then retry once
    chrome.scripting.executeScript({ target: { tabId }, files: ['content.js'] })
      .then(() => chrome.scripting.insertCSS({ target: { tabId }, files: ['content.css'] }))
      .then(() => setTimeout(() => chrome.tabs.sendMessage(tabId, msg).catch(() => {}), 250))
      .catch(() => {}); // chrome:// pages can't be injected — silently ignore
  });
}

// Context menu
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === 'floatstream-pop' && tab?.id) {
    safeSend(tab.id, { action: 'float', source: 'contextmenu' });
  }
});

// Keyboard shortcut
chrome.commands.onCommand.addListener((command) => {
  if (command === 'float-video') {
    chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
      if (tab?.id) safeSend(tab.id, { action: 'float', source: 'keybind' });
    });
  }
});

// Toolbar icon click
chrome.action.onClicked.addListener((tab) => {
  if (tab?.id) safeSend(tab.id, { action: 'float', source: 'toolbar' });
});
