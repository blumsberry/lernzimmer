# Lernzimmer

Приложение для немецкого: тексты с переводом по тапу, задания, тренажёры, интерактивные истории.

Открыть: https://lernzimmer-opal.vercel.app (Vercel, проект anna-d17b/lernzimmer). Старая версия: https://blumsberry.github.io/lernzimmer/

## Устройство

- `src/data/` — контент: тексты, глоссарии, упражнения, словарь тренажёра (форматы — в `scripts/content.ts`).
- `scripts/content.ts` — собирает контент в JSON для приложения (`web/src/content/`, в git не хранится).
- `web/` — приложение: Vue 3 + TypeScript, Vite, vue-router, Pinia, PWA (работает без интернета, обновляется само).
- `vercel.json` — Vercel собирает `npm run build` и выкладывает `dist/` при каждом пуше в main.
- `index.html`, `sw.js` и иконки в корне, `src/build/` — старая версия для GitHub Pages (на время переезда).

## Команды

    npm ci
    npm run dev        # локально: контент + vite
    npm run build      # контент + проверка типов + сборка в dist/
    npm run content    # только контент; node scripts/content.ts --check — только проверка

## Новые главы

Рабочая папка: `cp -r src/* /home/claude/app/` и `git rev-parse HEAD > /home/claude/app/.base`;
выкладка только через `python3 /home/claude/app/build/deploy.py "сообщение"` — он сам подтягивает чужие изменения,
проверяет контент сборщиком Vercel и пушит. Меняя формат файлов в `src/data`, меняй и `scripts/content.ts`.
