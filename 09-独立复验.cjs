'use strict'
const fs=require('node:fs'),path=require('node:path'),{spawn,execFileSync}=require('node:child_process')
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{once}=require('node:events')
const {DatabaseSync}=require('node:sqlite')
const dir=fs.mkdtempSync(path.join(__dirname,'.check09-')),PORT='29331',url='http://127.0.0.1:'+PORT+'/'
const env={...process.env,PORT,BIND:'127.0.0.1',SAIG_HEADLESS:'1',DB:'',DATA_DIR:'独立数据',NODE_PATH:'',PYTHON_EXE:'missing-python.exe',DEEPSEEK_API_KEY:''}
fs.mkdirSync('截图',{recursive:true})
const dest=fs.mkdtempSync('截图/09-独立-')
const files=require('./09-运行文件.json'),report={when:new Date(),node:process.version,PORT,cleanFiles:files.length,screens:[],cases:[]}
const failures=[]
let browser,server
async function stop(){
 if(server&&server.exitCode===null&&server.signalCode===null){const done=once(server,'exit');server.kill();await done}
}
async function launch(){
 await stop()
 server=spawn(process.execPath,['launch.cjs'],{env,cwd:dir,windowsHide:true})
 server.stderr.on('data',b=>process.stderr.write(b))
 await new Promise((resolve,reject)=>{
  server.stdout.on('data',b=>{if(String(b).includes('READY'))resolve()})
  server.once('exit',()=>reject(Error('未启动隔离服务')))
 })
 assert.deepEqual(await (await fetch(url+'health')).json(),{ready:true,release:'09'})
}
const call=(p,op,args)=>p.evaluate(async b=>(await fetch('/api',{method:'POST',body:JSON.stringify(b),headers:{'Content-Type':'application/json'}})).json(),{op,...args})
const raw='我在黎黄陂路，店名叫春江手作。木杯垫每只十八元，帆布袋每个36元。周末十点到六点营业，现场自取。'
async function run(){
 console.log(dest)
 for(const f of files){
  const target=path.join(dir,f)
  fs.mkdirSync(path.dirname(target),{recursive:true});fs.copyFileSync(f,target)
  if(/\.(cmd|js|cjs|py|html|ps1)$/.test(f))assert(!/saig\x2dhub|:8611|codex-runtimes|hub-start/.test(fs.readFileSync(target,'utf8')),f)
 }
 await launch()
 const cmd=execFileSync('cmd.exe',['/d','/c','启动.cmd'],{cwd:dir,env,timeout:7500,windowsHide:true,encoding:'utf8'})
 assert(cmd.includes('Already running'));report.launcher='启动.cmd 识别隔离服务'
 browser=await chromium.launch({channel:'msedge',headless:true});report.edge=browser.version()
 for(const width of [320,390,1366]){
  const height=width===320?720:width===390?844:900
  const seller=await browser.newPage({viewport:{width,height},hasTouch:width<500})
  const buyer=await browser.newPage({viewport:{width,height},hasTouch:width<500})
  for(const p of [seller,buyer]){
   p.setDefaultTimeout(8500)
   p.on('dialog',d=>d.accept())
   p.on('pageerror',e=>failures.push(e.message))
   p.on('request',r=>{if(!r.url().startsWith(url))failures.push('非本机请求')})
  }
  for(const colorScheme of ['light','dark']){
   console.log(width,colorScheme)
   for(const p of [seller,buyer])await p.emulateMedia({colorScheme})
   async function check(p,stage,picture=true){
    const metrics=await p.evaluate(()=>({
     width:document.documentElement.scrollWidth,theme:getComputedStyle(document.documentElement).colorScheme,
     clipped:[...document.querySelectorAll('button:not([hidden]),input,select,summary')].filter(e=>e.clientWidth&&e.getBoundingClientRect().right>innerWidth+1).map(e=>e.id)
    }))
    assert.equal(metrics.theme,colorScheme);assert(metrics.width<=width+1,stage+' 溢出 '+metrics.width);assert.deepEqual(metrics.clipped,[])
    if(picture){
     const name=width+'-'+colorScheme+'-'+stage+'.png'
     await p.screenshot({path:path.join(dest,name),fullPage:true})
     report.screens.push(name)
    }
   }
   const s=seller,g=buyer
   await s.goto(url);await s.waitForSelector('#register')
   assert(!/样例|演示|演练|发起协作/.test(await s.innerText('body')))
   await check(s,'首页',width===1366)
   const handle='小铺'+width+colorScheme
   const pass=require('node:crypto').randomBytes(14).toString('hex')
   await s.click('#register');await s.click('#submitAuth')
   assert.equal(await s.locator('.fieldIssue').count(),3)
   await check(s,'注册',width===320)
   await s.fill('#handle',handle);await s.fill('#password',pass);await s.fill('#repeat',pass);await s.click('#submitAuth')
   await s.waitForSelector('#logout')
   await s.focus('#new');await s.keyboard.press('Tab');assert.equal(await s.evaluate(()=>document.activeElement.id),'start')
   await s.keyboard.press('Enter');await s.fill('#raw',raw);await s.click('#parse')
   await s.fill('#p0amount','0');await s.click('#publish')
   assert.equal(await s.evaluate(()=>document.activeElement.id),'p0amount')
   await check(s,'纠错',width===390)
   await s.fill('#p0amount','18');await s.click('#editPoint')
   await s.waitForSelector('canvas[data-ready=true]');await s.focus('#marketCanvas');await s.keyboard.press('ArrowRight');await s.keyboard.press('Enter')
   await s.check('#confirmPoint');await s.check('#ok')
   await check(s,'发布')
   await s.click('#publish');await s.waitForSelector('#href')
   const link=await s.textContent('#href'),shop=new URL(link).searchParams.get('shop')
   assert.equal(new URL(link).origin,url.slice(0,-1))
   await check(s,'桌牌',false)
   await s.emulateMedia({media:'print',colorScheme})
   assert.equal(await s.locator('.placard').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(255, 255, 255)')
   await s.emulateMedia({media:'screen',colorScheme})
   await g.goto(link);await g.waitForSelector('canvas[data-ready=true]')
   assert.equal(await g.locator('#login').count(),0)
   await g.click('#toMap');await g.locator('canvas').click({position:{x:64,y:88}})
   await g.getByText(/直线约/).waitFor()
   for(const i of [0,0,1]){
    const el=g.locator('[data-change="1"][data-i="'+i+'"]')
    if(width<500)await el.tap();else await el.click()
   }
   await g.getByText('¥ 72.00',{exact:true}).waitFor()
   await g.click('#q2');await g.getByText(/18.00 元〔商品卡〕/).waitFor()
   await check(g,'顾客')
   await s.click('#modify');await s.fill('#p0amount','21');await s.check('#confirmPoint');await s.check('#ok');await s.click('#publish')
   await s.waitForSelector('#href');assert.equal(await s.textContent('#href'),link)
   await g.reload();await g.click('#reprice');await g.getByText('¥ 78.00',{exact:true}).waitFor()
   assert((await call(g,'snapshot',{shop,rev:2,from:1})).error.includes('权限'))
   if(colorScheme==='dark'&&width===1366)await launch()
   await s.reload();await s.click('#ed0');await s.click('#restore1')
   await s.getByText(/已载入 V1 草稿/).waitFor()
   assert.equal(await s.inputValue('#p0amount'),'18.00')
   for(const id of ['ok','confirmPoint','demoAI'])assert(!await s.isChecked('#'+id))
   assert.equal((await call(g,'read',{shop})).products[0].fen,2100)
   await s.check('#confirmPoint');await s.check('#ok');await s.click('#publish');await s.waitForSelector('#href')
   assert.equal(await s.textContent('#href'),link)
   await g.reload();await g.getByText(/价目已核对 · V3/).waitFor()
   assert.equal((await call(g,'read',{shop})).products[0].fen,1800)
   await s.click('#logout');await s.waitForSelector('#login')
   assert((await call(s,'history',{shop})).error)
   report.cases.push({width,height,colorScheme,flow:'注册与纠错 → 三句话 → 键盘点位 → 发布 → 手选测距 → 72 → 改价同码 78 → 拒绝越权 → 恢复草稿 → V3 → 退出失权'})
  }
  await seller.close();await buyer.close()
 }
 await stop()
 const db=new DatabaseSync(path.join(dir,env.DATA_DIR,'data.sqlite'),{readOnly:true})
 try{
  report.versions=db.prepare("select rev,count(*) n,sum(json_extract(info,'$.products[0].fen')) fen from editions where owner!='sample' group by rev order by rev").all()
  assert.deepEqual(report.versions.map(x=>[x.n,x.fen]),[[6,10800],[6,12600],[6,10800]])
  report.integrity=db.prepare('pragma integrity_check').get().integrity_check;assert.equal(report.integrity,'ok')
  report.accounts=db.prepare('select count(*) n from merchants').get().n;assert.equal(report.accounts,6)
 }finally{db.close()}
 assert.deepEqual(failures,[]);report.errors=failures;report.restart='1366 dark，V2 后重启，原账号恢复 V1 为新 V3'
 fs.writeFileSync(path.join(dest,'验收.json'),JSON.stringify(report,null,2))
 console.log(report.versions,report.integrity)
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{
 await browser?.close();await stop()
 if(path.dirname(dir)===__dirname&&path.basename(dir).startsWith('.check09-'))fs.rmSync(dir,{recursive:true,force:true})
})
