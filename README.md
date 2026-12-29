# AT_ONTOLOGY_FRONT

Веб-интерфейс базового сервиса `AT-ONTOLOGY`: управление моделями онтологий и
онтологиями (полный CRUD всех составляющих), импорт/экспорт YAML и архивов,
аутентификация через `AT_USER_NG` (токен).

Типы вершин/связей/данных для форм и фильтров загружаются с учётом импортов
онтологии (`?ontology=`) и семейства модели (`?include_imports=true`).

## Стек

Vite + React 19 + TypeScript + Ant Design 6 + Redux Toolkit + React Router.

## Требования

- Node.js 24, npm
- Docker (для сборки/запуска образа)
- Запущенный backend `AT-ONTOLOGY` (API)

## Страницы и возможности

- `/` → редирект на `/models`.
- `/models` — список моделей онтологий: поиск, создание, импорт YAML/архива,
  экспорт, редактирование и удаление (создание/импорт/изменение/удаление —
  только для суперпользователя; чтение и экспорт доступны всем). После
  создания/импорта — переход на карточку модели.
- `/models/:id` — карточка модели: вкладки «Типы данных» (включая ограничения
  `constraints`), «Типы вершин» (свойства и артефакты), «Типы связей»
  (свойства, артефакты, допустимые типы источников/целей), экспорт модели;
  таблицы и модальные списки — с серверной пагинацией (параметры `page`/
  `page_size`), справочники для форм загружаются по всем страницам.
  Поля JSON вводятся как JSON-текст, бинарные `default_content`/`content` — в
  base64; формы поддерживают частичное редактирование. Значения по умолчанию
  полей соответствуют модели (`mime_type=application/octet-stream`,
  `initializable=true`, `allows_multiple=true`).
- `/ontologies` — вкладки «Открытые» / «Личные», поиск, серверная пагинация,
  создание, импорт, редактирование, экспорт, удаление. Без токена доступны
  только открытые онтологии; авторизованный пользователь по умолчанию создаёт
  личную онтологию, может выбрать открытую. Просмотр личных онтологий требует
  токена.
- `/ontologies/:id` — карточка онтологии: вкладки «Вершины» и «Связи» с CRUD,
  свойствами и артефактами; для открытых онтологий редактирование доступно
  всем, для личных — только владельцу (кнопки редактирования скрываются для
  остальных); экспорт доступен по правам чтения. Вершины и связи — с
  серверной пагинацией и фильтрами: поиск и тип для обеих вкладок, для связей
  также фильтры по источнику/цели (удалённый поиск по вершинам); счётчики
  вкладок и опции массового удаления по типу берутся из API
  (`count` и `/api/relationships/type-counts/`), выбор source/target в форме
  связи — через удалённый поиск.
- `/token` — служебная страница токена.

Ошибки API (400 — валидация/конфликт/невалидный фильтр, 401/403 — права,
404 — нет доступа/не найдено, 409 — удаление при ссылках, 503 — `AuthWorker`
недоступен) показываются пользователю; введённые данные формы сохраняются при
ошибке отправки.

## Структура `src/`

- `config.ts` — разбор runtime-конфигурации API (`window.env`, dev `VITE_*`).
- `api/` — HTTP-клиент (`client.ts`, включая `fetchAllPages` для списковых
  ответов API в формате `{count, next, previous, results}`), скачивание файлов
  (`download.ts`), методы API моделей (`models.ts`) и онтологий
  (`ontologies.ts`).
- `components/` — переиспользуемые модалки (`ResourceFormModal`, `ImportModal`,
  `OntologyCreateModal`) и `RemoteSearchSelect` для удалённого поиска опций.
- `pages/` — `ModelsPage`, `ModelDetailPage`, `OntologiesPage`,
  `OntologyDetailPage`, `TokenPage`.
- `redux/` — стор и `meSlice` (данные текущего пользователя).
- `types/` — TypeScript-типы API и `window.env`.
- `utils/` — форматирование значений и опций.

## Переменные окружения (runtime)

Значения передаются контейнеру при запуске и подставляются в `env-config.js`:

| Переменная | Назначение |
|---|---|
| `PORT` | Порт nginx в контейнере (и публикуемый порт) |
| `API_PROTOCOL` | Схема API (`http`/`https`) |
| `API_HOST` | Хост API |
| `API_PORT` | Порт API |

WebSocket и mocking не используются.

## Разработка и проверка

В режиме `npm run dev` хост/порт/протокол API можно задать через `.env` (или
`.env.development`/`.env.local`) — Vite подхватывает `VITE_*`.

```dotenv
VITE_API_PROTOCOL=http
VITE_API_HOST=localhost
VITE_API_PORT=8000
```

Приоритет в dev: значения из `window.env` (если заданы и не плейсхолдеры) →
`VITE_API_*` → `window.location`. В production-сборке `VITE_*` не используются
(только runtime `env-config.js`).

```bash
npm ci           # или npm install
npm run dev      # локальная разработка Vite
npm run build    # tsc -b && vite build
npm run lint     # ESLint
```

## Токен

Служебная страница `/token`:

- `/token?auth_token=<token>` — сохранить токен в `sessionStorage` и удалить
  возможный старый токен из `localStorage`;
- `/token?auth_token=<token>&remember` — сохранить в `sessionStorage` и
  `localStorage`; при последующем заходе, если `sessionStorage` пуст, токен из
  `localStorage` восстанавливается в `sessionStorage`;
- `/token` без `auth_token` — очистить оба хранилища;
- после любого исхода обработки — редирект на главную страницу `/`.

Все запросы с аутентификацией отправляют `Authorization: Token <token>`;
токен не логируется. Страница `/token` также обрабатывает `remember` по
наличию query-параметра.

## Docker

```bash
docker build -t grigandal625/at-ontology-front:latest .
docker run --rm -p 5000:5000 \
  -e PORT=5000 \
  -e API_PROTOCOL=http \
  -e API_HOST=localhost \
  -e API_PORT=8000 \
  grigandal625/at-ontology-front:latest
```

Или через `Makefile`: `make build`, `make start`, `make stop`, `make push`
(использует `.env`, образ `grigandal625/at-ontology-front:latest`, контейнер
`at-ontology-front`). Пример `.env` — в `.env.sample`.
