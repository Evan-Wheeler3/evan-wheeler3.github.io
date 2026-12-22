import sys
from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':390,'height':844},has_touch=True)
 page.on('pageerror',lambda e:print(e))
 page.on('console',lambda m:print(m.text[:140],flush=True))
 page.goto('http://localhost:3000/#'+sys.argv[1],wait_until='domcontentloaded')
 page.wait_for_function("document.querySelector('output').hidden || document.querySelector('output').textContent.includes('unavailable')",timeout=240000)
 print(page.locator('output').text_content(),flush=True)
 assert page.locator('output').is_hidden()
 for i in range(1):
  page.wait_for_timeout(1500)
  page.wait_for_function("i=>document.querySelector('canvas').dataset.view==i",arg=i,timeout=180000)
  print(page.locator('canvas').evaluate('el=>({...el.dataset})'),flush=True)
  page.screenshot(path=f'mobile{sys.argv[1]}{i}.png',timeout=150000)
  page.evaluate("document.querySelector('#view').click()")
 page.tap('#settings')
 assert page.is_visible('#panel')
 page.tap('#settings')
 print('Mobile controls OK')
