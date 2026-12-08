"""Check the 1.6.3 listing fields in release-1.6.3.md against App Store limits."""
import re
from pathlib import Path
t = Path(__file__).with_name('release-1.6.3.md').read_text(encoding='utf-8')
ok = True
def chk(name, v, lim):
    global ok
    print(f'{name}: {len(v)}/{lim} {"OK" if len(v) <= lim else "TOO LONG"}  {v if len(v) < 120 else ""}')
    ok &= len(v) <= lim
for m in re.finditer(r'`([^`\n]+)`', t[t.index('## App name'):t.index('## What')]):
    v = m.group(1)
    if v.startswith('DYNOMARK:') or 'partner' in v.lower() and ',' not in v or v.startswith('Find') or v.startswith('Climbing'):
        chk('Name/subtitle', v, 30)
    elif ',' in v:
        chk('Keywords', v, 100)
chk('Promotional text', re.search(r'## Promotional text[^\n]*\n\n`([^`]+)`', t).group(1), 170)
blocks = re.findall(r'```\n(.*?)```', t, re.S)
chk("What's New", blocks[0].strip(), 4000)
chk('Description', blocks[1].strip(), 4000)
chk('Review notes block', blocks[2].strip(), 4000)
print('ALL OK' if ok else 'FIX NEEDED')
