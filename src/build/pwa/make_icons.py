import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        pg = await b.new_page()
        await pg.goto('file:///home/claude/app/dist/Deutsch.html'); await pg.wait_for_timeout(400)
        info = await pg.evaluate('''() => { const t = THEMES.find(x => x.m === "bunny") || THEMES[0]; return {svg: mascot(t.m, ""), v: t.v, name: t.name}; }''')
        v = info['v']; print(info['name'], v.get('bg'), v.get('accent'))
        for name, size, scale, round_ in [('icon-512.png',512,.80,True),('icon-192.png',192,.80,True),('icon-maskable-512.png',512,.58,False)]:
            pg2 = await b.new_page(viewport={'width':size,'height':size})
            vars_ = ';'.join(f'--{k}:{val}' for k,val in v.items())
            radius = '22%' if round_ else '0'
            html = f'''<html><body style="margin:0;background:transparent"><div style="{vars_};width:{size}px;height:{size}px;border-radius:{radius};
              background:radial-gradient(circle at 50% 40%, #fff 0%, {v.get('accent2', v.get('bg'))} 75%);display:grid;place-items:center">
              <svg viewBox="0 0 100 100" width="{int(size*scale)}" height="{int(size*scale)}">{info['svg'].replace('<svg','<g').replace('</svg>','</g>') if info['svg'].startswith('<svg') else info['svg']}</svg></div></body></html>'''
            await pg2.set_content(html)
            await pg2.screenshot(path=name, omit_background=round_)
            await pg2.close()
        await b.close()
asyncio.run(main())
