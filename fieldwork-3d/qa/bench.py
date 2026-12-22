from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':390,'height':844},has_touch=True)
 page.on('pageerror',lambda e:print(e,flush=True))
 page.goto('http://localhost:3000/#0')
 page.wait_for_selector('output',state='hidden',timeout=180000)
 page.evaluate("document.getElementById('stats').checked=true")
 page.wait_for_function("document.querySelector('pre').textContent.includes('fps')",timeout=120000)
 print('First sample',page.locator('pre').text_content(),flush=True)
 print('Measured',page.evaluate("""async()=>{
 const start=performance.now()
 for(let i=0;i<5;i++)await new Promise(requestAnimationFrame)
 const end=performance.now()
 document.getElementById('stats').checked=false
 return {fps:5000/(end-start),duration_ms:end-start}
 }"""),flush=True)
 page.evaluate("document.querySelector('#scene').selectedIndex=2;document.querySelector('#scene').dispatchEvent(new Event('change'))")
 page.wait_for_function("document.querySelector('canvas').dataset.draws<100 && location.hash==='#2' && document.querySelector('canvas').dataset.triangles>850000",timeout=180000)
 print('Switch OK',flush=True)
