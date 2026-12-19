'use strict'
const http=require('node:http'),fs=require('node:fs'),crypto=require('node:crypto')
const id=()=>crypto.randomBytes(18).toString('hex'),check=(ok,msg='请检查输入内容')=>{if(!ok)throw new Error(msg)}
const {host,port,dataFile,release}=require('./config.cjs')
const {db,one,all,run}=require('./storage.cjs')(dataFile)
const api=require('./business.cjs')({id,db,one,all,run,check,host,port})
const identify=require('./identity08.cjs')({db,id,one,run,check})
const types={'/theme.css':'text/css','/rules.js':'text/javascript','/first.js':'text/javascript','/map.js':'text/javascript','/streets.json':'application/json','/layout.css':'text/css','/':'text/html','/app.js':'text/javascript','/base.js':'text/javascript','/style.css':'text/css'}
const server=http.createServer(async(req,res)=>{
 const path=req.url.split('?')[0]
 res.setHeader('Cache-Control','no-store')
 res.setHeader('X-Jiangfeng-Release',release)
 res.setHeader('X-Jiangfeng-Mode',host==='0.0.0.0'?'lan':'local')
 res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'self'; base-uri 'none'; form-action 'none'; object-src 'none'")
 res.setHeader('Referrer-Policy','no-referrer')
 res.setHeader('X-Content-Type-Options','nosniff')
 try {
  if(path==='/health'&&req.method==='GET'){
   res.setHeader('Content-Type','application/json;charset=utf-8')
   return res.end(JSON.stringify({ready:one('select 1 ok').ok===1,release}))
  }
  if(Object.hasOwn(types,path)&&req.method==='GET'){
   res.setHeader('Content-Type',types[path]+';charset=utf-8')
   return res.end(fs.readFileSync(require('node:path').join(__dirname,path==='/style.css'?'style.css':'web08/'+(path==='/'?'index.html':path.slice(1)))))
  }
  check(req.method==='POST'&&path==='/api'&&req.headers['content-type']==='application/json','仅限本站请求')
  if(req.headers.origin)check(new URL(req.headers.origin).host===req.headers.host,'请从本站发起')
  let size=0,chunks=[]
  for await (const c of req){size+=c.length;check(size<=620000,'内容过长');chunks.push(c)}
  let body=JSON.parse(Buffer.concat(chunks).toString('utf8'))
  let user=(req.headers.cookie||'').match(/(?:^|; )saig30=([a-f0-9]{36})(?:;|$)/)?.[1]
  if(!user){user=id();res.setHeader('Set-Cookie','saig30='+user+'; HttpOnly; Path=/; SameSite=Strict; Max-Age=2592000'+(req.headers.origin?.startsWith('https:')?'; Secure':''))}
  if(body.op==='voice'){
   check(['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress),'仅接受本机录音')
   
   const result=await require('./asr.cjs')(body,check)
   res.setHeader('Content-Type','application/json;charset=utf-8')
   return res.end(JSON.stringify(result))
  }
  check(size<=65536,'内容过长')
  if(body.op==='chat'||body.op==='forget'){
   check(req.headers.origin==='http://'+req.headers.host,'请从店铺页面发起提问')
   const result=await require('./chat.cjs')({body,user,addr:req.socket.remoteAddress,api,check})
   res.setHeader('Content-Type','application/json;charset=utf-8')
   return res.end(JSON.stringify(result))
  }
  if(!['read','ask','quote','status','stock'].includes(body.op)){
   check(/^(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/.test(req.headers.host),'管理请使用摊主电脑本机地址。')
  }
  const visitor=user
  const auth=identify(req,res,body,visitor)
  if(auth.result){res.setHeader('Content-Type','application/json;charset=utf-8');return res.end(JSON.stringify(auth.result))}
  if(!['read','ask','quote','status','stock'].includes(body.op)){
   check(auth.owner,'请重新登录摊主账号。')
   if(body.scope)check(body.scope===auth.identity.scope,'管理身份已切换，请刷新后重进。')
   user=auth.owner
  }
  // 顾客检查版次时不占用 SQLite 写锁。
  if(body.op==='status'||body.op==='inbox'||body.op==='history'){
   res.setHeader('Content-Type','application/json;charset=utf-8')
   return res.end(JSON.stringify(api(body,user,req.socket.remoteAddress)))
  }
  db.exec('begin immediate')
  try {
   const result=api(body,user,req.socket.remoteAddress)
   if(body.op==='list')result.identity=auth.identity
   db.exec('commit')
   res.setHeader('Content-Type','application/json;charset=utf-8')
   res.end(JSON.stringify(result))
  }catch(e){db.exec('rollback');throw e}
 }catch(e){res.writeHead(400,{'Content-Type':'application/json;charset=utf-8'});res.end(JSON.stringify({error:e.constructor===Error && !e.code ? e.message:'请求失败，请检查格式后重试'}))}
})
server.listen(port,host,()=>{
 console.log('READY http://127.0.0.1:'+port+'/')
 if(process.argv.includes('--open')&&process.platform==='win32'&&!process.env.SAIG_HEADLESS)
  require('node:child_process').execFile('rundll32.exe',['url.dll,FileProtocolHandler','http://127.0.0.1:'+port+'/'],{windowsHide:true})
})
