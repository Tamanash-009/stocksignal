const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const root=path.resolve(__dirname,'..','..');
const mime={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json'};
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--no-zygote']});
 for(const app of ['stocksignal']){
 const dir=path.join(__dirname,'..','dist');
 const server=http.createServer((req,res)=>{let pathname=new URL(req.url,'http://localhost').pathname;if(pathname==='/')pathname='/index.html';let file=path.resolve(dir,'.'+pathname);if(!file.startsWith(dir+'/')||!fs.existsSync(file)){res.writeHead(404);res.end();return}res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'");res.end(fs.readFileSync(file))});await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
 const tests=[],errors=[],bad=[];const check=(x,label)=>{assert.ok(x,label);tests.push(label);console.log(app,'PASS',label)};
 const ctx=await browser.newContext({viewport:{width:1440,height:1000}}),page=await ctx.newPage();page.on('pageerror',e=>errors.push(String(e)));page.on('request',r=>{if(!r.url().startsWith(url))bad.push(r.url())});
 try{
 await page.goto(url);await page.locator('#splash').waitFor({state:'hidden'});check(await page.locator('#point').textContent()!=='—','demo fit auto-renders learned output');
 check(await page.locator('#source').textContent().then(t=>t.toLowerCase().includes('synthetic')),'synthetic provenance visible');
 check(await page.locator('#mae').textContent()!=='—'&&await page.locator('#baseline').textContent()!=='—','holdout and baseline metrics rendered');
 check(await page.locator('#chart svg').count()===1,'real calculated evaluation chart rendered');
 await page.screenshot({path:path.join(__dirname,'..','docs','desktop.png'),fullPage:true});
 check(await page.locator('#onboard').isVisible(),'initial onboarding visible');await page.locator('#dismiss').click();check(await page.locator('#onboard').isHidden(),'dismiss onboarding');
 await page.locator('#install').click();check(await page.locator('#guide').isVisible(),'install guide opens');await page.locator('#closeGuide').click();
 let source=await page.locator('#csv').inputValue();
 if(app==='stocksignal'){
 await page.locator('#stock').fill('0');check((await page.locator('#stockNote').textContent()).includes('gap:'),'stock comparison responds to low stock');
 await page.locator('#stock').fill('99999');check((await page.locator('#stockNote').textContent()).includes('cover'),'stock comparison responds to high stock');
 let changed=source.split('\n').map((r,i)=>i?r.replace(/,\d+$/,',15'):r).join('\n');
 await page.locator('#csv').fill(changed);check(await page.locator('#point').textContent()==='—','source edit invalidates forecast');
 await page.locator('#train').click();check(await page.locator('#point').textContent()==='15.0','constant sales learn actual target');check(await page.locator('#mae').textContent()==='0.0','zero holdout error for constant series');
 let minimal=source.split('\n').slice(0,29).map((r,i)=>i?r.replace(/,\d+$/,',15'):r).join('\n');
 await page.locator('#csv').fill(minimal);await page.locator('#train').click();
 await page.locator('#stock').fill('0');check((await page.locator('#stockNote').textContent()).includes('gap: 15 units'),'constant minimum-row training avoids whole-unit rounding exaggeration');
 await page.locator('#stock').fill('15');check((await page.locator('#stockNote').textContent()).includes('cover'),'15 units cover mathematically exact 15-unit band');
 await page.locator('#csv').fill('date,units\n2026-12-01,4');await page.locator('#train').click();check((await page.locator('#status').textContent()).includes('28'),'invalid small CSV rejected');
 }else{
 await page.locator('#units').fill('100');check(await page.locator('#point').textContent()==='—','scope edit invalidates estimate');await page.locator('#estimate').click();check((await page.locator('#risk').textContent()).includes('Outside'),'novel scope produces out-of-range warning');
 await page.locator('#units').fill('7');await page.locator('#estimate').click();check(await page.locator('#peers tr').count()===5,'five actual nearest jobs');
 await page.locator('#neighbors').selectOption('3');check(await page.locator('#point').textContent()==='—','changed k invalidates estimate');await page.locator('#train').click();check(await page.locator('#peers tr').count()===3,'new model uses chosen k');
 await page.locator('#csv').fill('units,complexity,travel_km,setup_min,hours\n1,3,9,30,2');await page.locator('#train').click();check((await page.locator('#status').textContent()).includes('20'),'invalid small CSV rejected');
 }
 await page.locator('#file').setInputFiles({name:'historical.csv',mimeType:'text/csv',buffer:Buffer.from(source)});await page.waitForFunction(()=>document.getElementById('source').textContent.toLowerCase().includes('imported'));check(await page.locator('#point').textContent()!=='—','actual file import trains model');
 await page.evaluate(()=>{window.__originalFileText=File.prototype.text;File.prototype.text=function(){const sourceFile=this;return new Promise(resolve=>{window.__resolveImport=async()=>{resolve(await window.__originalFileText.call(sourceFile))}})}});
 await page.locator('#file').setInputFiles({name:'delayed.csv',mimeType:'text/csv',buffer:Buffer.from(source)});
 await page.waitForFunction(()=>typeof window.__resolveImport==='function');
 let manual=source.split('\n').map((r,i)=>i?r.replace(/,\d+$/,',17'):r).join('\n');
 await page.locator('#csv').fill(manual);await page.locator('#train').click();
 await page.evaluate(async()=>{await window.__resolveImport();File.prototype.text=window.__originalFileText});
 await page.waitForFunction(()=>document.getElementById('point').textContent==='17.0');
 check(await page.locator('#csv').inputValue()===manual&&(await page.locator('#source').textContent()).includes('Edited'),'superseded file read cannot overwrite newer source and forecast');
 await page.locator('#file').setInputFiles({name:'oversized.csv',mimeType:'text/csv',buffer:Buffer.alloc(2_000_001,65)});
 await page.waitForFunction(()=>document.getElementById('status').textContent.includes('2 MB'));
 check(await page.locator('#point').textContent()==='—'&&await page.locator('#csv').inputValue()===manual,'oversized CSV blocked with visible error and prior text preserved');
 await page.locator('#demo').click();await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
 await ctx.setOffline(true);await page.reload();await page.locator('#splash').waitFor({state:'hidden'});check(await page.locator('#point').textContent()!=='—','offline reload runs cached model');await ctx.setOffline(false);
 check(await page.locator('#onboard').isHidden(),'dismiss preference survives reload');
 const mobile=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});const mp=await mobile.newPage();mp.on('pageerror',e=>errors.push(String(e)));await mp.goto(url);await mp.locator('#splash').waitFor({state:'hidden'});check(await mp.evaluate(()=>document.documentElement.scrollWidth===innerWidth),'390px viewport has no body overflow');await mp.screenshot({path:path.join(__dirname,'..','docs','mobile.png'),fullPage:true});await mobile.close();
 check(errors.length===0,'no page errors');check(bad.length===0,'no off-origin requests');
 fs.writeFileSync(path.join(__dirname,'..','docs','browser-report.json'),JSON.stringify({status:'pass',tests,errors,offOriginRequests:bad},null,2));
 }finally{await ctx.close();await new Promise(r=>server.close(r))}
 }
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
