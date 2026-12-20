#!/usr/bin/env python3
"""Выкладка Lernzimmer (blumsberry/lernzimmer): приложение на Vercel. GitHub Pages выключен (там только переадресация).

    python3 deploy.py "что изменилось"

Над приложением могут работать несколько чатов сразу, поэтому скрипт:
1) подтягивает свежий main и переносит в рабочую папку чужие изменения в src/
   (по метке .base — коммит, с которого рабочая папка была взята из хранилища);
   если один и тот же файл поменяли и здесь, и там — останавливается (конфликт, разобрать руками);
2) проверяет контент сборщиком нового приложения (scripts/content.ts в хранилище — его запускает Vercel)
   и собирает старое приложение (build.py);
3) кладёт dist/Deutsch.html как index.html, sw.js с новой меткой сборки (по ней телефон видит обновление),
   manifest, иконки и все исходники в src/, коммитит и пушит; при гонке повторяет один раз.
Рабочая папка из хранилища: mkdir -p /home/claude/app && cp -r <repo>/src/* /home/claude/app/ &&
git -C <repo> rev-parse HEAD > /home/claude/app/.base
"""
import os, sys, shutil, subprocess, datetime, glob, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REPO = os.environ.get('LZ_REPO', '/home/claude/lernzimmer')
PWA = os.path.join(ROOT, 'build', 'pwa')
BASEF = os.path.join(ROOT, '.base')
msg = sys.argv[1] if len(sys.argv) > 1 else 'Обновление'
FORCE = '--force' in sys.argv


README = """# Lernzimmer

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
"""


def git(*a, check=True, out=False):
    r = subprocess.run(['git', '-C', REPO, *a], check=check, capture_output=out, text=out)
    return r.stdout if out else r


def show(rev, path):
    r = subprocess.run(['git', '-C', REPO, 'show', f'{rev}:{path}'], capture_output=True)
    return r.stdout if r.returncode == 0 else None


def sync_from_repo():
    git('fetch', '-q', '--depth=50', 'origin', 'main')
    git('merge', '-q', '--ff-only', 'origin/main')
    head = git('rev-parse', 'HEAD', out=True).strip()
    base = open(BASEF).read().strip() if os.path.exists(BASEF) else None
    if base == head:
        return head
    if base is None:
        print('! нет метки .base — не знаю, с какой версии взята рабочая папка; беру из хранилища только новые файлы')
        changed = [p for p in git('ls-files', 'src', out=True).split() if not os.path.exists(os.path.join(ROOT, p[4:]))]
    else:
        changed = git('diff', '--name-only', base, head, '--', 'src', out=True).split()
    conflicts = []
    for p in changed:
        local = os.path.join(ROOT, p[4:])
        new = show(head, p); old = show(base, p) if base else None
        cur = open(local, 'rb').read() if os.path.exists(local) else None
        if new is None or cur == new:
            continue
        if cur is None or cur == old:
            os.makedirs(os.path.dirname(local), exist_ok=True)
            open(local, 'wb').write(new); print('  ← из хранилища:', p)
        else:
            conflicts.append(p)
    if conflicts and not FORCE:
        print('КОНФЛИКТ: эти файлы изменены и здесь, и в хранилище после', (base or '?')[:7], ':')
        for p in conflicts: print('   ', p)
        print('Сведите изменения вручную (git -C', REPO, 'diff', (base or '')[:7], 'HEAD -- <файл>), затем запустите снова.')
        sys.exit(1)
    return head


def check_vercel_content():
    """Тот же разбор, что на Vercel. Если он падает, Vercel не соберёт сайт — не выкладываем."""
    script = os.path.join(REPO, 'scripts', 'content.ts')
    if not os.path.exists(script):
        return
    r = subprocess.run(['node', script, '--check', '--data', os.path.join(ROOT, 'data')])
    if r.returncode != 0:
        sys.exit('Контент не прошёл проверку scripts/content.ts — исправьте ошибку выше и запустите снова.')


def publish():
    build = datetime.datetime.now().strftime('%Y%m%d-%H%M%S')
    check_vercel_content()
    subprocess.run([sys.executable, os.path.join(ROOT, 'build', 'build.py')], check=True)
    shutil.copy(os.path.join(ROOT, 'dist', 'Deutsch.html'), os.path.join(REPO, 'index.html'))
    sw = open(os.path.join(PWA, 'sw.js'), encoding='utf-8').read().replace('__BUILD__', build)
    open(os.path.join(REPO, 'sw.js'), 'w', encoding='utf-8').write(sw)
    for f in ['manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png']:
        shutil.copy(os.path.join(PWA, f), os.path.join(REPO, f))
    open(os.path.join(REPO, '.nojekyll'), 'w').close()
    # исходники — в src/, чтобы следующая сессия могла собрать приложение из хранилища
    SRC = os.path.join(REPO, 'src'); shutil.rmtree(SRC, ignore_errors=True)
    os.makedirs(os.path.join(SRC, 'data')); os.makedirs(os.path.join(SRC, 'build'))
    for f in glob.glob(os.path.join(ROOT, 'data', '*')):
        n = os.path.basename(f)
        if n.endswith('.missing') or re.search(r'_[a-z]\.txt$', n) or n.startswith('_'): continue
        shutil.copy(f, os.path.join(SRC, 'data', n))
    for n in ['build.py', 'gloss.py', 'check.py', 'checkex.py', 'unpack.py', 'deploy.py', 'template.html']:
        shutil.copy(os.path.join(ROOT, 'build', n), os.path.join(SRC, 'build', n))
    shutil.copytree(os.path.join(ROOT, 'build', 'fonts'), os.path.join(SRC, 'build', 'fonts'))
    shutil.copytree(PWA, os.path.join(SRC, 'build', 'pwa'))
    open(os.path.join(REPO, 'README.md'), 'w', encoding='utf-8').write(README)
    git('add', '-A')
    if subprocess.run(['git', '-C', REPO, 'diff', '--cached', '--quiet']).returncode == 0:
        print('nothing to commit'); return None
    git('-c', 'user.name=Claude', '-c', 'user.email=noreply@anthropic.com', 'commit', '-q', '-m', f'{msg} ({build})')
    return build


for attempt in (1, 2):
    sync_from_repo()
    build = publish()
    if build is None:
        break
    r = subprocess.run(['git', '-C', REPO, '-c', 'push.negotiate=true', 'push', '-q', 'origin', 'HEAD:main'])
    if r.returncode == 0:
        print('deployed', build); break
    print('push отклонён — кто-то выложил раньше; подтягиваю и пробую ещё раз')
    git('reset', '-q', '--hard', 'HEAD~1')
else:
    sys.exit('не удалось выложить')
open(BASEF, 'w').write(git('rev-parse', 'HEAD', out=True).strip())
