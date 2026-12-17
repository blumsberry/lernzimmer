#!/usr/bin/env python3
"""Выкладка Lernzimmer на GitHub Pages (blumsberry/lernzimmer).
Сначала python3 build.py, потом python3 deploy.py "сообщение коммита".
Кладёт dist/Deutsch.html как index.html, sw.js с новой меткой сборки (по ней телефон понимает, что есть обновление),
manifest и иконки, коммитит и пушит."""
import os, sys, shutil, subprocess, datetime
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REPO = os.environ.get('LZ_REPO', '/home/claude/lernzimmer')
PWA = os.path.join(ROOT, 'build', 'pwa')
msg = sys.argv[1] if len(sys.argv) > 1 else 'Обновление'
build = datetime.datetime.now().strftime('%Y%m%d-%H%M%S')
shutil.copy(os.path.join(ROOT, 'dist', 'Deutsch.html'), os.path.join(REPO, 'index.html'))
sw = open(os.path.join(PWA, 'sw.js'), encoding='utf-8').read().replace('__BUILD__', build)
open(os.path.join(REPO, 'sw.js'), 'w', encoding='utf-8').write(sw)
for f in ['manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png']:
    shutil.copy(os.path.join(PWA, f), os.path.join(REPO, f))
open(os.path.join(REPO, '.nojekyll'), 'w').close()
# исходники — в src/, чтобы следующая сессия могла собрать приложение из хранилища
import glob, re as _re
SRC = os.path.join(REPO, 'src'); shutil.rmtree(SRC, ignore_errors=True)
os.makedirs(os.path.join(SRC, 'data')); os.makedirs(os.path.join(SRC, 'build'))
for f in glob.glob(os.path.join(ROOT, 'data', '*')):
    n = os.path.basename(f)
    if n.endswith('.missing') or _re.search(r'_[a-z]\.txt$', n) or n.startswith('_'): continue
    shutil.copy(f, os.path.join(SRC, 'data', n))
for n in ['build.py', 'gloss.py', 'check.py', 'checkex.py', 'unpack.py', 'deploy.py', 'template.html']:
    shutil.copy(os.path.join(ROOT, 'build', n), os.path.join(SRC, 'build', n))
shutil.copytree(os.path.join(ROOT, 'build', 'fonts'), os.path.join(SRC, 'build', 'fonts'))
shutil.copytree(PWA, os.path.join(SRC, 'build', 'pwa'))
open(os.path.join(REPO, 'README.md'), 'w', encoding='utf-8').write(
    '# Lernzimmer\n\nПриложение для немецкого: тексты с переводом по тапу, задания, тренажёры.\n\n'
    'Открыть: https://blumsberry.github.io/lernzimmer/\n\nИсходники для сборки — в папке src/ (скопировать в /home/claude/app/, затем build/build.py и build/deploy.py).\n')
g = lambda *a: subprocess.run(['git', '-C', REPO, *a], check=True)
g('add', '-A')
if subprocess.run(['git', '-C', REPO, 'diff', '--cached', '--quiet']).returncode == 0:
    print('nothing to commit'); sys.exit(0)
g('-c', 'user.name=Claude', '-c', 'user.email=noreply@anthropic.com', 'commit', '-q', '-m', f'{msg} ({build})')
g('-c', 'push.negotiate=true', 'push', '-q', 'origin', 'HEAD:main')
print('deployed', build)
