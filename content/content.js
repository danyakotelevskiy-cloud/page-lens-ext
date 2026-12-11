(() => {
  const HOST_ID = 'page-lens-host';

  const widgetState = {
    visible: true,
    collapsed: false,
    highlightHeadings: false,
    highlightMissingAlt: false,
  };

  let hostEl = null;
  let refs = null;

  function collectPageStats() {
    const rawText = document.body ? document.body.innerText : '';
    const words = rawText.trim() ? rawText.trim().split(/\s+/).filter(Boolean) : [];
    const wordCount = words.length;
    const readingTimeMin = Math.max(1, Math.ceil(wordCount / 200));

    const headingsCount = document.querySelectorAll('h1, h2, h3').length;

    const links = document.querySelectorAll('a[href]');
    const linksCount = links.length;
    let externalLinksCount = 0;

    for (const link of links) {
      const href = link.getAttribute('href');
      if (!href || href.startsWith('#')) continue;
      try {
        const url = new URL(href, location.href);
        const isHttp = url.protocol === 'http:' || url.protocol === 'https:';
        if (isHttp && url.hostname !== location.hostname) {
          externalLinksCount += 1;
        }
      } catch {
        // Некорректный URL пропускаем
      }
    }

    const images = document.querySelectorAll('img');
    let imagesWithoutAlt = 0;
    for (const img of images) {
      const alt = img.getAttribute('alt');
      if (alt === null || alt.trim() === '') {
        imagesWithoutAlt += 1;
      }
    }

    return {
      title: document.title || '(без заголовка)',
      hostname: location.hostname,
      wordCount,
      readingTimeMin,
      headingsCount,
      linksCount,
      externalLinksCount,
      imagesWithoutAlt,
    };
  }

  function setHeadingsHighlight(enabled) {
    widgetState.highlightHeadings = enabled;

    if (enabled) {
      const headings = document.querySelectorAll('h1, h2, h3');
      for (const el of headings) {
        if (!el.dataset.plHeadingMarked) {
          el.dataset.plPrevOutline = el.style.outline;
          el.dataset.plHeadingMarked = '1';
        }
        el.style.outline = '2px solid #2563eb';
      }
    } else {
      const marked = document.querySelectorAll('[data-pl-heading-marked="1"]');
      for (const el of marked) {
        el.style.outline = el.dataset.plPrevOutline || '';
        delete el.dataset.plPrevOutline;
        delete el.dataset.plHeadingMarked;
      }
    }

    if (refs) {
      refs.headingsCheckbox.checked = enabled;
    }
  }

  function setImagesHighlight(enabled) {
    widgetState.highlightMissingAlt = enabled;

    if (enabled) {
      const images = document.querySelectorAll('img');
      for (const img of images) {
        const alt = img.getAttribute('alt');
        if (alt === null || alt.trim() === '') {
          if (!img.dataset.plAltMarked) {
            img.dataset.plPrevOutline = img.style.outline;
            img.dataset.plAltMarked = '1';
          }
          img.style.outline = '3px solid #dc2626';
        }
      }
    } else {
      const marked = document.querySelectorAll('img[data-pl-alt-marked="1"]');
      for (const img of marked) {
        img.style.outline = img.dataset.plPrevOutline || '';
        delete img.dataset.plPrevOutline;
        delete img.dataset.plAltMarked;
      }
    }

    if (refs) {
      refs.imagesCheckbox.checked = enabled;
    }
  }

  function renderStats() {
    if (!refs) return;
    const stats = collectPageStats();
    refs.wordsVal.textContent = String(stats.wordCount);
    refs.readTimeVal.textContent = `${stats.readingTimeMin} мин`;
    refs.headingsVal.textContent = String(stats.headingsCount);
    refs.linksVal.textContent = `${stats.linksCount} (внешних: ${stats.externalLinksCount})`;
    refs.imgAltVal.textContent = String(stats.imagesWithoutAlt);
  }

  function updateVisibility() {
    if (!hostEl) return;
    hostEl.style.display = widgetState.visible ? 'block' : 'none';
  }

  function updateCollapsedUI() {
    if (!refs) return;
    refs.body.style.display = widgetState.collapsed ? 'none' : 'block';
    refs.toggleCollapseBtn.textContent = widgetState.collapsed ? 'Развернуть' : 'Свернуть';
  }

  function loadDomainNote() {
    chrome.runtime.sendMessage(
      { type: 'GET_DOMAIN_NOTE', payload: { hostname: location.hostname } },
      (response) => {
        if (chrome.runtime.lastError || !response?.ok || !refs) return;
        refs.noteInput.value = response.note || '';
      }
    );
  }

  function makeStatRow(labelText) {
    const row = document.createElement('div');
    row.className = 'row';
    const label = document.createElement('span');
    label.textContent = labelText;
    const val = document.createElement('strong');
    row.append(label, val);
    return { row, val };
  }

  function mountWidget() {
    if (document.getElementById(HOST_ID) || !document.body) return;

    const host = document.createElement('div');
    host.id = HOST_ID;
    document.body.appendChild(host);
    hostEl = host;

    const shadow = host.attachShadow({ mode: 'open' });

    const style = document.createElement('style');
    style.textContent = `
      :host {
        all: initial;
        position: fixed;
        right: 16px;
        bottom: 16px;
        z-index: 2147483647;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        font-size: 13px;
        line-height: 1.4;
        color: #1f1f1f;
      }
      * {
        box-sizing: border-box;
      }
      .panel {
        width: 280px;
        background: #ffffff;
        border: 1px solid #cbd5e1;
        border-radius: 8px;
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.16);
        overflow: hidden;
      }
      .header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 10px 12px;
        background: #1e293b;
        color: #ffffff;
      }
      .title {
        font-weight: 600;
        font-size: 13px;
      }
      .body {
        padding: 10px 12px;
      }
      .section {
        margin-bottom: 10px;
        padding-bottom: 10px;
        border-bottom: 1px solid #e2e8f0;
      }
      .section:last-child {
        margin-bottom: 0;
        padding-bottom: 0;
        border-bottom: none;
      }
      .row {
        display: flex;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 4px;
        font-size: 12px;
      }
      .check {
        display: flex;
        align-items: center;
        gap: 6px;
        margin-bottom: 6px;
        font-size: 12px;
        cursor: pointer;
      }
      .check:last-child {
        margin-bottom: 0;
      }
      .note-label {
        display: block;
        font-size: 12px;
        font-weight: 600;
        margin-bottom: 4px;
      }
      textarea {
        width: 100%;
        min-height: 58px;
        padding: 6px 8px;
        border: 1px solid #cbd5e1;
        border-radius: 5px;
        font-family: inherit;
        font-size: 12px;
        resize: vertical;
        color: #1f1f1f;
        background: #ffffff;
      }
      .actions {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-top: 6px;
      }
      button {
        padding: 4px 10px;
        border-radius: 5px;
        border: 1px solid #cbd5e1;
        background: #f8fafc;
        color: #1f1f1f;
        font-family: inherit;
        font-size: 12px;
        cursor: pointer;
      }
      button:hover {
        background: #e2e8f0;
      }
      .btn-header {
        background: #334155;
        border-color: #475569;
        color: #ffffff;
      }
      .btn-header:hover {
        background: #475569;
      }
      .btn-primary {
        background: #2563eb;
        border-color: #2563eb;
        color: #ffffff;
      }
      .btn-primary:hover {
        background: #1d4ed8;
      }
      .status {
        font-size: 11px;
        color: #15803d;
      }
    `;

    const panel = document.createElement('div');
    panel.className = 'panel';

    const header = document.createElement('div');
    header.className = 'header';
    const titleEl = document.createElement('span');
    titleEl.className = 'title';
    titleEl.textContent = 'Page Lens';
    const toggleCollapseBtn = document.createElement('button');
    toggleCollapseBtn.type = 'button';
    toggleCollapseBtn.className = 'btn-header';
    toggleCollapseBtn.textContent = 'Свернуть';
    header.append(titleEl, toggleCollapseBtn);

    const body = document.createElement('div');
    body.className = 'body';

    // Секция статистики
    const statsSection = document.createElement('div');
    statsSection.className = 'section';

    const rWords = makeStatRow('Слов:');
    const rRead = makeStatRow('Время чтения:');
    const rHeadings = makeStatRow('Заголовки (H1-H3):');
    const rLinks = makeStatRow('Ссылки:');
    const rImgAlt = makeStatRow('Img без alt:');

    const refreshBtn = document.createElement('button');
    refreshBtn.type = 'button';
    refreshBtn.textContent = 'Обновить';
    refreshBtn.style.marginTop = '4px';

    statsSection.append(
      rWords.row,
      rRead.row,
      rHeadings.row,
      rLinks.row,
      rImgAlt.row,
      refreshBtn
    );

    // Секция подсветки
    const highlightSection = document.createElement('div');
    highlightSection.className = 'section';

    const hLabel = document.createElement('label');
    hLabel.className = 'check';
    const headingsCheckbox = document.createElement('input');
    headingsCheckbox.type = 'checkbox';
    const hSpan = document.createElement('span');
    hSpan.textContent = 'Подсветить заголовки (H1-H3)';
    hLabel.append(headingsCheckbox, hSpan);

    const imgLabel = document.createElement('label');
    imgLabel.className = 'check';
    const imagesCheckbox = document.createElement('input');
    imagesCheckbox.type = 'checkbox';
    const imgSpan = document.createElement('span');
    imgSpan.textContent = 'Показать img без alt';
    imgLabel.append(imagesCheckbox, imgSpan);

    highlightSection.append(hLabel, imgLabel);

    // Секция заметки
    const noteSection = document.createElement('div');
    noteSection.className = 'section';

    const noteLabel = document.createElement('label');
    noteLabel.className = 'note-label';
    noteLabel.textContent = `Заметка для ${location.hostname}`;

    const noteInput = document.createElement('textarea');
    noteInput.placeholder = 'Введите заметку для этого сайта...';

    const noteActions = document.createElement('div');
    noteActions.className = 'actions';

    const saveNoteBtn = document.createElement('button');
    saveNoteBtn.type = 'button';
    saveNoteBtn.className = 'btn-primary';
    saveNoteBtn.textContent = 'Сохранить';

    const noteStatus = document.createElement('span');
    noteStatus.className = 'status';

    noteActions.append(saveNoteBtn, noteStatus);
    noteSection.append(noteLabel, noteInput, noteActions);

    body.append(statsSection, highlightSection, noteSection);
    panel.append(header, body);
    shadow.append(style, panel);

    refs = {
      body,
      toggleCollapseBtn,
      wordsVal: rWords.val,
      readTimeVal: rRead.val,
      headingsVal: rHeadings.val,
      linksVal: rLinks.val,
      imgAltVal: rImgAlt.val,
      headingsCheckbox,
      imagesCheckbox,
      noteInput,
      noteStatus,
    };

    toggleCollapseBtn.addEventListener('click', () => {
      widgetState.collapsed = !widgetState.collapsed;
      updateCollapsedUI();
    });

    refreshBtn.addEventListener('click', renderStats);

    headingsCheckbox.addEventListener('change', () => {
      setHeadingsHighlight(headingsCheckbox.checked);
    });

    imagesCheckbox.addEventListener('change', () => {
      setImagesHighlight(imagesCheckbox.checked);
    });

    saveNoteBtn.addEventListener('click', () => {
      chrome.runtime.sendMessage(
        {
          type: 'SAVE_DOMAIN_NOTE',
          payload: {
            hostname: location.hostname,
            text: noteInput.value,
          },
        },
        (response) => {
          if (chrome.runtime.lastError || !response?.ok) return;
          noteStatus.textContent = response.deleted ? 'Удалено' : 'Сохранено';
          setTimeout(() => {
            if (refs) refs.noteStatus.textContent = '';
          }, 2000);
        }
      );
    });

    renderStats();
    loadDomainNote();
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message.type === 'GET_STATS') {
      sendResponse({
        ok: true,
        stats: collectPageStats(),
        state: { ...widgetState },
      });
      return;
    }

    if (message.type === 'TOGGLE_WIDGET') {
      widgetState.visible = !widgetState.visible;
      updateVisibility();
      sendResponse({ ok: true, state: { ...widgetState } });
      return;
    }

    if (message.type === 'SET_HIGHLIGHT') {
      const { target, enabled } = message.payload;
      if (target === 'headings') {
        setHeadingsHighlight(Boolean(enabled));
      } else if (target === 'images') {
        setImagesHighlight(Boolean(enabled));
      }
      sendResponse({ ok: true, state: { ...widgetState } });
      return;
    }

    if (message.type === 'SYNC_NOTE') {
      if (refs && message.payload.hostname === location.hostname) {
        refs.noteInput.value = message.payload.text || '';
        refs.noteStatus.textContent = '';
      }
      sendResponse({ ok: true });
    }
  });

  mountWidget();
})();
