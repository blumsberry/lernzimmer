import re,sys
sys.path.insert(0,'/home/claude/app/build')
from build import parse_text
from gloss import parse_gloss, lookup2
TOK=re.compile(r"[A-Za-zÄÖÜäöüßéèàçıİ]+(?:-[A-Za-zÄÖÜäöüßéèàçıİ]+)*")
fn=sys.argv[1]
t=parse_text(fn)
bad=0
for i,s in enumerate(t['sents']):
    if re.search('[а-яА-ЯёЁ]',s['de']): print('CYR',s['de'][:60]); bad+=1
    toks={w.lower() for w in TOK.findall(s['de'])}
    for de,ru in s.get('ph',[]):
        ws=[w.lower() for w in re.split(r'[\s…]+',de) if w]
        miss=[w for w in ws if w not in toks]
        if miss: bad+=1; print('PH',i,s['de'][:60],'|',de,'| missing',miss)
import glob,os
allg='/tmp/_g.txt'; open(allg,'w').write('\n'.join(open(f,encoding='utf-8').read() for f in sorted(glob.glob('/home/claude/app/data/gloss[0-9]*.txt'))))
e,f=parse_gloss(allg)
ws=set()
for s in t['sents']: ws.update(TOK.findall(s['de']))
miss=sorted({w for w in ws if lookup2(f,w) is None and not (w[0].isupper() and w.lower() in {x.lower() for x in ws if x!=w} and lookup2(f,w.lower()) is not None)}, key=str.lower)
print('sents',len(t['sents']),'words',sum(len(TOK.findall(s['de'])) for s in t['sents']),'issues',bad,'missing forms',len(miss))
open(fn+'.missing','w').write(' '.join(miss))
