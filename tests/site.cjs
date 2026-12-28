const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const path = require('node:path');
const origin = 'http://127.0.0.1:4625';
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const fonts = path.join(process.env.NODE_PATH,'harmonyos-sans-sc-webfont-splitted/dist');
(async () => {
 const browser = await chromium.launch({ executablePath:process.env.CHROME });
 try {
 const errors = [];
 async function open(mode, scale=1) {
   const p = await browser.newPage({ reducedMotion:'reduce', deviceScaleFactor:scale });
   p.setDefaultTimeout(16000);
   p.on('pageerror', e => errors.push(e.message));
   await p.route('**/*',async r => {
     const u = new URL(r.request().url());
     if (u.origin === origin && u.pathname.startsWith('/api/')) return r.fulfill({status:503,body:''});
     if (u.origin === origin) return r.continue();
     if (u.hostname === 'cdn.jsdelivr.net' && mode === 'local')
       return r.fulfill({path:path.join(fonts,path.basename(u.pathname)),headers:{'Access-Control-Allow-Origin':'*'}});
     if (mode === 'stall') return;
     return r.abort();
   });
   return p;
 }
 async function game(fault) {
   const p = await open(fault==='normal'?'stall':'off');
   let fail = true;
   if (fault!=='normal') await p.route('**/games/*/assets/*.js',async r=>{
     if (fault==='404' && fail) return r.fulfill({status:404,body:''});
     if (fault==='slow') await delay(11600);
     return r.continue();
   });
   const start=Date.now();
   await p.goto(origin+'/play/stock-sim-game',{waitUntil:'domcontentloaded'});
   const green=p.locator('section[data-embed-status=loaded]');
   if (fault!=='normal') {
     await p.locator('iframe').waitFor();
     await p.evaluate(()=>window.postMessage({type:'ssg:ready'},location.origin));
     await p.getByText('游戏尚未启动',{exact:false}).waitFor();
     assert.equal(await green.count(),0);
     assert.equal(await p.locator('section[data-embed-status=timeout]').count(),1);
     console.log('timeout verified', fault);
     if (fault==='404') {fail=false;await p.getByText('重试',{exact:true}).click();}
   }
   await green.waitFor();
   const f=p.frameLocator('iframe');
   await f.getByText('股票模拟交易台',{exact:false}).first().waitFor();
   await f.locator('button:enabled:visible').first().click({trial:true});
   assert.equal(await p.getByText('游戏尚未启动',{exact:false}).count(),0);
   console.log('game OK',fault,Date.now()-start,'ms');
   await p.close();
 }
 async function nav(mode) {
   const p=await open(mode);
   let shards=0;
   p.on('response',r=>{if(r.url().endsWith('.woff2')&&r.ok())shards++});
   for (const slug of ['', 'bistros-tavern','stock-sim-game','pukey-auto-drink','ai-automation-lab','stock-price-reveal','web-frontend-design']) {
     await p.goto(origin+(slug?'/play/'+slug:'/'));
     await p.locator('header nav').first().waitFor();
     for (const width of [320,360,375,390,412,450,640]) {
       await p.setViewportSize({width,height:844});
       await p.evaluate(()=>document.fonts.ready);
       const items=await p.locator('header .page-container a').evaluateAll(links=>links.map(a=>{
         const b=a.getBoundingClientRect();
         return [a.textContent,b.left,b.right,a.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))];
       }));
       assert.equal(items.length,5);
       assert(items.every(([,l,r,hit])=>l>=0 && r<=width && hit), JSON.stringify({mode,width,slug,items}));
     }
     console.log('nav OK',mode,slug||'home',7,'widths',shards,'woff2 responses');
   }
   if(mode==='local')assert(shards>0);
   await p.close();
 }
 async function home() {
   for(const [width,dpr] of [[320,1],[390,2],[1440,1]]) {
     const p=await open('off',dpr), requests=[];
     p.on('request',r=>requests.push(new URL(r.url()).pathname));
     await p.setViewportSize({width,height:844});
     await p.goto(origin);
     await p.locator('[data-stock-svg-preview=ready]').first().waitFor({state:'attached'});
     await p.waitForTimeout(450);
     const assets=requests.filter(x=>/stocks\/|webp$/.test(x));
     console.log('home',width,dpr,assets);
     assert(!assets.includes('/data/stocks/1.600519.json'));
     assert(assets.includes('/data/stocks/1.600519.preview.json'));
     assert(assets.includes('/images/covers/bistros-tavern-'+(width<400?'800':'hero')+'.webp'));
     if(width<400)assert(!assets.some(x=>x.endsWith('hero.webp')));
     await p.goto(origin+'/play/stock-price-reveal');
     await p.waitForFunction(()=>performance.getEntriesByType('resource').some(x=>x.name.endsWith('/stocks/1.600519.json')));
     await p.close();
   }
 }
 await game('normal');
 await Promise.all([game('404'),game('slow')]);
 const results=await Promise.allSettled([home(),nav('off'),nav('local')]);
 for(const result of results)if(result.status==='rejected')errors.push(result.reason.stack);
 assert.deepEqual(errors,[]);
 }finally{await browser.close();}
})();
