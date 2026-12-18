#!/usr/bin/env python3
"""Сборка офлайн-приложения Deutsch.html из файлов в app/data.

Тексты:      data/<id>.txt  (формат: '@ Серия | Название', '# Сцена', строка DE, '= RU', '+ фраза = перевод')
Глоссарий:   data/gloss*.txt (ЛЕММА[: формы] = перевод), общий для всех текстов
Упражнения:  data/ex<NN>.txt ('## Заголовок', 'вопрос || ответ [@@ поиск в тексте]', '? инструкция', '! тема', '[Kasten] …', '- слово — перевод')
Словарь:     data/vocab_old.json (карточки и тренажёры из прежнего артефакта) + data/grammar_add.txt
"""
import json, re, base64, sys, os, datetime
sys.path.insert(0, os.path.dirname(__file__))
from gloss import parse_gloss

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = lambda *p: os.path.join(ROOT, 'data', *p)
B = lambda *p: os.path.join(ROOT, 'build', *p)

# Список текстов приложения — data/texts.json: [{"id","file","ex","num"}], порядок = порядок в приложении
TEXTS = json.load(open(D('texts.json'), encoding='utf-8'))


def parse_text(path):
    """Текст главы. Интерактивные выборы:
    ?? Вопрос (DE)          — мелкий выбор внутри главы, ветки потом сходятся
    ?! Вопрос (DE)          — сюжетный выбор в конце главы (по нему пишется следующая глава)
    ?= Перевод вопроса
    -> a | Вариант DE | Вариант RU
    :: a                    — начало ветки a (обычные предложения с = и +)
    ::                      — конец веток, дальше общий текст
    """
    t = dict(title='', series='', scenes=[], sents=[], choices=[])
    scene = None; para = None; dest = None; ch = None
    for raw in open(path, encoding='utf-8'):
        line = raw.rstrip('\n')
        if line.startswith('@ '):
            ser, title = [x.strip() for x in line[2:].split('|', 1)]
            t['series'], t['title'] = ser, title
        elif line.startswith('# '):
            scene = dict(h=line[2:].strip(), paras=[]); t['scenes'].append(scene); para = None; dest = scene['paras']; ch = None
        elif not line.strip():
            para = None
        elif line.startswith('?? ') or line.startswith('?! '):
            ch = dict(id='c%d' % (len(t['choices']) + 1), q=line[3:].strip(), final=line.startswith('?!'), opts=[])
            t['choices'].append(ch); scene['paras'].append({'c': len(t['choices']) - 1}); para = None; dest = scene['paras']
        elif line.startswith('?= '):
            ch['qru'] = line[3:].strip()
        elif line.startswith('-> '):
            k, de, ru = [x.strip() for x in line[3:].split('|')]
            ch['opts'].append(dict(k=k, de=de, ru=ru, paras=[]))
        elif line.strip() == '::':
            dest = scene['paras']; para = None; ch = None
        elif line.startswith(':: '):
            k = line[3:].strip(); o = [o for o in ch['opts'] if o['k'] == k]
            assert o, ('unknown branch', k, path)
            dest = o[0]['paras']; para = None
        elif line.startswith('= '):
            t['sents'][-1]['ru'] = line[2:].strip()
        elif line.startswith('+ '):
            body = line[2:]
            de, ru = body.split(' = ', 1)
            t['sents'][-1].setdefault('ph', []).append([de.strip(), ru.strip()])
        else:
            if para is None:
                para = []; dest.append(para)
            para.append(len(t['sents']))
            t['sents'].append(dict(de=line.strip()))
    for s in t['sents']:
        assert 'ru' in s, s
    for c in t['choices']:
        assert len(c['opts']) >= 2 and 'qru' in c, c
    if not t['choices']: del t['choices']
    return t


def parse_ex(path):
    exs = []; words = []; cur = None
    for raw in open(path, encoding='utf-8'):
        line = raw.rstrip('\n')
        if not line.strip():
            continue
        if line.startswith('## W. '):
            cur = dict(t=line[6:].strip(), items=[]); words.append(cur); continue
        if line.startswith('## '):
            cur = dict(t=line[3:].strip(), items=[]); exs.append(cur); continue
        if line.startswith('? '):
            cur['note'] = line[2:].strip(); continue
        if line.startswith('! '):
            cur.setdefault('topics', []).append(line[2:].strip()); continue
        if line.startswith('[Kasten] '):
            cur['box'] = line[9:].strip(); continue
        if line.startswith('- '):
            de, ru = line[2:].split(' — ', 1)
            cur['items'].append([de.strip(), ru.strip()]); continue
        q, a = line.split(' || ', 1)
        find = None
        if ' @@ ' in a:
            a, find = a.split(' @@ ', 1)
        m = re.match(r'^(\d+\.|[a-z]\))\s*(.*)$', q)
        n, q = (m.group(1), m.group(2)) if m else ('', q)
        it = dict(n=n, q=q.strip(), a=a.strip())
        if find: it['f'] = find.strip()
        cur['items'].append(it)
    return exs, words


def parse_grammar_add(path):
    verbs, kas = [], []
    mode = None
    for raw in open(path, encoding='utf-8'):
        line = raw.strip()
        if not line: continue
        if line.startswith('# VERBS'): mode = 'v'; continue
        if line.startswith('# KAS'): mode = 'k'; continue
        parts = [p.strip() for p in line.split('|')]
        if mode == 'v': verbs.append(parts)
        elif mode == 'k': kas.append(parts)
    return verbs, kas


def main():
    texts = []
    for spec in TEXTS:
        t = parse_text(D(spec['file']))
        t['id'] = spec['id']; t['num'] = spec['num']
        if spec.get('noex'): t['noex'] = True  # серия без упражнений: вкладка «Задания» скрыта
        if spec.get('ex'):
            t['ex'], t['words'] = parse_ex(D(spec['ex']))
        texts.append(t)

    # общий глоссарий
    gpath = D('_gloss_all.txt')
    with open(gpath, 'w', encoding='utf-8') as out:
        for fn in sorted(os.listdir(D())):
            if re.match(r'^gloss\d+\.txt$', fn):
                out.write(open(D(fn), encoding='utf-8').read() + '\n')
    entries, fmap = parse_gloss(gpath)
    os.remove(gpath)
    gloss = dict(e=[e[:2] for e in entries], f=fmap)

    vocab = json.load(open(D('vocab_old.json'), encoding='utf-8'))
    add_verbs, add_kas = parse_grammar_add(D('grammar_add.txt'))
    have = {v[0] for v in vocab['verbs']}
    for v in add_verbs:
        if v[0] not in have:
            vocab['verbs'].append(v); have.add(v[0])
    have_k = {k[0] for k in vocab['kas']}
    for i, k in enumerate(add_kas):
        kid = 'k2' + format(i, '03d')
        if kid not in have_k: vocab['kas'].append([kid, k[0], k[1], k[2], k[3]])

    oldp = json.load(open(D('old_progress.json'), encoding='utf-8'))
    seed = dict(prog=oldp['prog'], drills=oldp['other'].get('drills', {}), set=oldp['other'].get('settings', {}))

    version = datetime.date.today().isoformat()
    data = dict(version=version, texts=texts, gloss=gloss, vocab=vocab, seed=seed)
    js = json.dumps(data, ensure_ascii=False, separators=(',', ':'))
    js = js.replace('</', '<\\/')

    fonts = ''
    for fn, rng in [('nunito-latin-wght-normal.woff2', 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD'),
                    ('nunito-cyrillic-wght-normal.woff2', 'U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116')]:
        b64 = base64.b64encode(open(B('fonts', fn), 'rb').read()).decode()
        fonts += "@font-face{font-family:'Nunito';font-style:normal;font-display:swap;font-weight:200 1000;src:url(data:font/woff2;base64,%s) format('woff2');unicode-range:%s}\n" % (b64, rng)

    tpl = open(B('template.html'), encoding='utf-8').read()
    html = tpl.replace('/*__FONTS__*/', fonts).replace('/*__DATA__*/null', js).replace('__VERSION__', version)
    os.makedirs(os.path.join(ROOT, 'dist'), exist_ok=True)
    out = os.path.join(ROOT, 'dist', 'Deutsch.html')
    open(out, 'w', encoding='utf-8').write(html)
    print('OK', out, len(html) // 1024, 'KB;', 'texts', len(texts), 'sents', sum(len(t['sents']) for t in texts),
          'gloss', len(entries), 'cards', len(vocab['cards']), 'verbs', len(vocab['verbs']), 'kas', len(vocab['kas']))


if __name__ == '__main__':
    main()
