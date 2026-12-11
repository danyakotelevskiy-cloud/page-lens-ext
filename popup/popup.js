const hostLabelEl = document.getElementById('host-label');
const unavailableBoxEl = document.getElementById('unavailable-box');
const inspectorSectionEl = document.getElementById('inspector-section');

const pageTitleEl = document.getElementById('page-title');
const statWordsEl = document.getElementById('stat-words');
const statTimeEl = document.getElementById('stat-time');
const statHeadingsEl = document.getElementById('stat-headings');
const statLinksEl = document.getElementById('stat-links');
const statImgAltEl = document.getElementById('stat-img-alt');

const toggleWidgetBtn = document.getElementById('toggle-widget-btn');
const headingsCheckEl = document.getElementById('popup-headings-check');
const imagesCheckEl = document.getElementById('popup-images-check');
const notesListEl = document.getElementById('notes-list');

let activeTabHostname = null;

async function getActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab || null;
}

async function sendToActiveTab(message) {
  const tab = await getActiveTab();
  if (!tab?.id) {
    throw new Error('Активная вкладка не найдена');
  }
  return await chrome.tabs.sendMessage(tab.id, message);
}

function sendRuntimeMessage(message) {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage(message, (response) => {
      if (chrome.runtime.lastError) {
        resolve(null);
        return;
      }
      resolve(response);
    });
  });
}

function applyWidgetStateToPopup(state) {
  if (!state) return;
  toggleWidgetBtn.textContent = state.visible
    ? 'Скрыть виджет на странице'
    : 'Показать виджет на странице';
  headingsCheckEl.checked = Boolean(state.highlightHeadings);
  imagesCheckEl.checked = Boolean(state.highlightMissingAlt);
}

async function loadActiveTabStats() {
  try {
    const tab = await getActiveTab();
    if (tab?.url) {
      try {
        activeTabHostname = new URL(tab.url).hostname || null;
      } catch {
        activeTabHostname = null;
      }
    }

    const response = await sendToActiveTab({ type: 'GET_STATS' });
    if (!response?.ok) {
      throw new Error('Не удалось получить статистику');
    }

    const { stats, state } = response;
    hostLabelEl.textContent = stats.hostname;
    pageTitleEl.textContent = stats.title;
    statWordsEl.textContent = String(stats.wordCount);
    statTimeEl.textContent = `${stats.readingTimeMin} мин`;
    statHeadingsEl.textContent = String(stats.headingsCount);
    statLinksEl.textContent = `${stats.linksCount} (внешних: ${stats.externalLinksCount})`;
    statImgAltEl.textContent = String(stats.imagesWithoutAlt);

    applyWidgetStateToPopup(state);
    unavailableBoxEl.hidden = true;
    inspectorSectionEl.hidden = false;
  } catch {
    hostLabelEl.textContent = activeTabHostname || 'системная вкладка';
    inspectorSectionEl.hidden = true;
    unavailableBoxEl.hidden = false;
  }
}

async function loadAllNotes() {
  const response = await sendRuntimeMessage({ type: 'GET_ALL_NOTES' });
  const notes = response?.ok ? response.notes : [];

  notesListEl.innerHTML = '';
  if (notes.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty';
    empty.textContent = 'Заметок пока нет.';
    notesListEl.appendChild(empty);
    return;
  }

  for (const item of notes) {
    const card = document.createElement('div');
    card.className = 'note-item';

    const top = document.createElement('div');
    top.className = 'note-top';

    const domainBtn = document.createElement('button');
    domainBtn.type = 'button';
    domainBtn.className = 'note-domain';
    domainBtn.textContent = item.hostname;
    domainBtn.addEventListener('click', () => {
      chrome.tabs.create({ url: `https://${item.hostname}` });
    });

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn btn-danger';
    delBtn.textContent = 'Удалить';
    delBtn.addEventListener('click', async () => {
      await sendRuntimeMessage({
        type: 'SAVE_DOMAIN_NOTE',
        payload: { hostname: item.hostname, text: '' },
      });

      // Если удалена заметка открытого сайта — очищаем поле в виджете
      if (activeTabHostname === item.hostname) {
        try {
          await sendToActiveTab({
            type: 'SYNC_NOTE',
            payload: { hostname: item.hostname, text: '' },
          });
        } catch {
          // Системная вкладка или недоступный content script
        }
      }

      await loadAllNotes();
    });

    top.append(domainBtn, delBtn);

    const textEl = document.createElement('div');
    textEl.className = 'note-text';
    textEl.textContent = item.text;

    card.append(top, textEl);
    notesListEl.appendChild(card);
  }
}

toggleWidgetBtn.addEventListener('click', async () => {
  try {
    const response = await sendToActiveTab({ type: 'TOGGLE_WIDGET' });
    if (response?.ok) {
      applyWidgetStateToPopup(response.state);
    }
  } catch {
    unavailableBoxEl.hidden = false;
  }
});

headingsCheckEl.addEventListener('change', async () => {
  try {
    const response = await sendToActiveTab({
      type: 'SET_HIGHLIGHT',
      payload: { target: 'headings', enabled: headingsCheckEl.checked },
    });
    if (response?.ok) {
      applyWidgetStateToPopup(response.state);
    }
  } catch {
    unavailableBoxEl.hidden = false;
  }
});

imagesCheckEl.addEventListener('change', async () => {
  try {
    const response = await sendToActiveTab({
      type: 'SET_HIGHLIGHT',
      payload: { target: 'images', enabled: imagesCheckEl.checked },
    });
    if (response?.ok) {
      applyWidgetStateToPopup(response.state);
    }
  } catch {
    unavailableBoxEl.hidden = false;
  }
});

loadActiveTabStats();
loadAllNotes();
