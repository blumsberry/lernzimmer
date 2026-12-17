import re
ART=re.compile(r'^(der|die|das|sich)\s+')
def parse_gloss(path):
    entries=[]  # (head, ru)
    fmap={}     # form -> entry index
    for line in open(path,encoding='utf-8'):
        line=line.rstrip('\n')
        if not line.strip() or line.startswith('#'): continue
        if ' = ' not in line: print('BAD',line); continue
        left,ru=line.split(' = ',1)
        if ': ' in left:
            head,forms=left.split(': ',1)
            forms=[f.strip() for f in forms.split(',') if f.strip()]
        else:
            head=left; forms=[]
        base=ART.sub('',head).strip()
        base=re.sub(r'\s*\(.*\)$','',base)
        if re.fullmatch(r"[A-Za-zÄÖÜäöüßéèàçıİ-]+",base) and base not in forms: forms.append(base)
        idx=len(entries); entries.append([head.strip(),ru.strip()])
        for f in forms:
            if f in fmap and fmap[f]!=idx:
                # keep first, record alt
                entries[fmap[f]].append(idx)
            else: fmap[f]=idx
    return entries,fmap
def lookup(fmap,w):
    if w in fmap: return fmap[w]
    if w.lower() in fmap: return fmap[w.lower()]
    if w[:1].upper()+w[1:] in fmap: return fmap[w[:1].upper()+w[1:]]
    return None

def lookup2(fmap,w):
    r=lookup(fmap,w)
    if r is not None: return r
    for suf in ["en","em","er","es","e","n","s"]:
        if len(w)>len(suf)+2 and w.endswith(suf):
            b=w[:-len(suf)]
            if b in fmap: return fmap[b]
            if w[:1].isupper() and b.lower() in fmap and (b[:1].upper()+b[1:].lower()) not in fmap: return fmap[b.lower()]
    return None
