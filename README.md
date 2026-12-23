# AT_ONTOLOGY_FRONT

Веб-интерфейс базового сервиса `AT-ONTOLOGY`: управление моделями онтологий и
онтологиями (CRUD всех составляющих), импорт/экспорт YAML и архивов,
аутентификация через `AT_USER_NG` (токен).

## Стек

Vite + React 19 + TypeScript + Ant Design 6 + Redux Toolkit + React Router.

## Требования

- Node.js 24, npm
- Docker (для сборки/запуска образа)
- Запущенный backend `AT-ONTOLOGY` (API)

## Переменные окружения (runtime)

Значения передаются контейнеру при запуске и подставляются в `env-config.js`:

| Переменная | Назначение |
|---|---|
| `PORT` | Порт nginx в контейнере (и публикуемый порт) |
| `API_PROTOCOL` | Схема API (`http`/`https`) |
| `API_HOST` | Хост API |
| `API_PORT` | Порт API |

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
npm install
npm run dev      # локальная разработка Vite
npm run build    # tsc -b && vite build
npm run lint     # ESLint
```

## Токен

Служебная страница `/token`:

- `/token?auth_token=<token>` — сохранить токен в `sessionStorage` (удалив старый
  из `localStorage`);
- `/token?auth_token=<token>&remember` — сохранить в `sessionStorage` и
  `localStorage` (при последующем заходе восстанавливается в `sessionStorage`);
- `/token` без `auth_token` — очистить оба хранилища;
- после обработки — редирект на главную страницу `/`.

Все запросы с аутентификацией отправляют `Authorization: Token <token>`.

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
(использует `.env`).
