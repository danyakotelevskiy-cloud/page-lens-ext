# Page Lens

Расширение для Chrome (Manifest V3), которое добавляет на веб-страницу плавающий виджет в Shadow DOM, собирает статистику DOM, подсвечивает заголовки и картинки без `alt`, а также сохраняет заметки по доменам.

## Структура

- `manifest.json` — манифест MV3 (`storage`, `activeTab`, `content_scripts`).
- `background.js` — Service Worker для работы с `chrome.storage.local` (`GET_DOMAIN_NOTE`, `SAVE_DOMAIN_NOTE`, `GET_ALL_NOTES`).
- `content/content.js` — сбор статистики страницы, виджет в Shadow DOM (`:host { all: initial; }`), подсветка `h1-h3` и `img` без `alt`.
- `popup/popup.html`, `popup/popup.css`, `popup/popup.js` — управление виджетом на активной вкладке и список заметок по доменам.
- `icons/icon.png` — иконка расширения.

## Установка

1. Откройте `chrome://extensions` в браузере.
2. Включите «Режим разработчика».
3. Нажмите «Загрузить распакованное расширение» и выберите папку `page-lens-ext`.
