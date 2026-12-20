# Lernzimmer

Приложение для немецкого: тексты с переводом по тапу, задания, тренажёры, интерактивные истории.

Открыть: https://lernzimmer-opal.vercel.app (Vercel, проект anna-d17b/lernzimmer). Старый адрес https://blumsberry.github.io/lernzimmer/ только переадресует сюда.

## Устройство

- `src/data/` — контент: тексты, глоссарии, упражнения, словарь тренажёра (форматы — в `scripts/content.ts`).
- `scripts/db-sync.ts` — при сборке на Vercel заливает контент из `src/data` в базу Neon (схема — `db/schema.sql`).
- `api/` — API на Vercel Functions: контент (`/api/content`, `/api/text`), прогресс по личному ключу
  (`/api/register`, `/api/sync`, `/api/me`), сводка выборов для Claude (`/api/admin`, только через защищённый адрес выкладки).
- `web/` — приложение: Vue 3 + TypeScript, Vite, vue-router, Pinia, PWA (работает без интернета, синхронизирует прогресс).
- `vercel.json` — Vercel собирает `npm run build` и выкладывает `dist/` и `api/` при каждом пуше в main.
- `index.html`, `sw.js` в корне — переадресация со старого адреса на GitHub Pages (старая версия выключена 20.12.2026);
  `src/build/` — проверка глав (check.py, checkex.py) и deploy.py.
- Главы можно публиковать и без git — через коннектор Claude «Lernzimmer» (`/api/mcp`).

## Команды

    npm ci
    npm run api:local  # локальный API на PGlite + собранный сайт: http://localhost:4174
    npm run dev        # vite (проксирует /api на api:local)
    npm run build      # контент в базу (если есть DATABASE_URL) + проверка типов + сборка в dist/
    npm run content    # только проверка контента

## Новые главы

Рабочая папка: `cp -r src/* /home/claude/app/` и `git rev-parse HEAD > /home/claude/app/.base`;
выкладка только через `python3 /home/claude/app/build/deploy.py "сообщение"` — он сам подтягивает чужие изменения,
проверяет контент сборщиком Vercel и пушит. Меняя формат файлов в `src/data`, меняй и `scripts/content.ts`.
