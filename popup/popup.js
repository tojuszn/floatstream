document.addEventListener('DOMContentLoaded', () => {
  const isMac = /^Mac/i.test(navigator.userAgentData?.platform || navigator.platform);
  if (isMac) document.getElementById('shortcutHint').textContent = '⌘+Shift+F';

  const platforms = ['twitch', 'youtube', 'kick', 'other'];

  // ── Platform toggles ─────────────────────────────────────────
  chrome.storage.local.get('enabledPlatforms', (data) => {
    const enabled = data.enabledPlatforms || { twitch: true, youtube: true, kick: true, other: true };
    platforms.forEach(p => {
      const el = document.getElementById(`toggle-${p}`);
      if (el) el.checked = enabled[p] !== false;
    });
  });

  platforms.forEach(p => {
    const el = document.getElementById(`toggle-${p}`);
    if (!el) return;
    el.addEventListener('change', () => {
      chrome.storage.local.get('enabledPlatforms', (data) => {
        const enabled = data.enabledPlatforms || { twitch: true, youtube: true, kick: true, other: true };
        enabled[p] = el.checked;
        chrome.storage.local.set({ enabledPlatforms: enabled });
      });
    });
  });

  // ── Float current tab ───────────────────────────────────────
  document.getElementById('floatBtn').addEventListener('click', async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) return;
    try {
      await chrome.tabs.sendMessage(tab.id, { action: 'float', source: 'popup' });
    } catch (e) {
      try {
        await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] });
        await chrome.scripting.insertCSS({ target: { tabId: tab.id }, files: ['content.css'] });
        await new Promise(r => setTimeout(r, 300));
        await chrome.tabs.sendMessage(tab.id, { action: 'float', source: 'popup' });
      } catch (err) {}
    }
    window.close();
  });
});
