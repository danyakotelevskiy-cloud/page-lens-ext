chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === 'GET_DOMAIN_NOTE') {
    (async () => {
      const { domainNotes = {} } = await chrome.storage.local.get({ domainNotes: {} });
      const entry = domainNotes[message.payload.hostname];
      sendResponse({
        ok: true,
        note: entry ? entry.text : '',
        updatedAt: entry ? entry.updatedAt : null,
      });
    })();
    return true;
  }

  if (message.type === 'SAVE_DOMAIN_NOTE') {
    (async () => {
      const { hostname, text } = message.payload;
      const { domainNotes = {} } = await chrome.storage.local.get({ domainNotes: {} });
      const trimmed = (text || '').trim();

      if (!trimmed) {
        delete domainNotes[hostname];
        await chrome.storage.local.set({ domainNotes });
        sendResponse({ ok: true, deleted: true });
        return;
      }

      const updatedAt = new Date().toISOString();
      domainNotes[hostname] = { text: trimmed, updatedAt };
      await chrome.storage.local.set({ domainNotes });
      sendResponse({ ok: true, deleted: false, updatedAt });
    })();
    return true;
  }

  if (message.type === 'GET_ALL_NOTES') {
    (async () => {
      const { domainNotes = {} } = await chrome.storage.local.get({ domainNotes: {} });
      const notes = Object.entries(domainNotes).map(([hostname, entry]) => ({
        hostname,
        text: entry.text,
        updatedAt: entry.updatedAt,
      }));
      sendResponse({ ok: true, notes });
    })();
    return true;
  }
});
