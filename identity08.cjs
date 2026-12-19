'use strict'
const {randomBytes,scryptSync,timingSafeEqual,createHash}=require('node:crypto')
const rules=require('./web08/rules.js')
const hash=v=>createHash('sha256').update(v).digest('hex')
const isLocal=addr=>['127.0.0.1','::1','::ffff:127.0.0.1'].includes(addr)
const attempts=new Map()
module.exports=({db,id,one,run,check})=>{
 return (req,res,b,visitor)=>{
  const local=isLocal(req.socket.remoteAddress)
  const token=req.headers.cookie?.match(/(?:^|;\s*)jf08=([a-f0-9]{48})(?:;|$)/)?.[1]
  const login=local&&token&&one('select m.owner,m.handle from merchant_sessions t join merchants m on t.owner=m.owner where t.token=? and expiry>?',hash(token),Date.now())
  const bound=local&&one('select 1 bound from merchants where owner=?',visitor)
  const owner=login?.owner||(bound?null:visitor)
  const identity={handle:login?.handle||'',scope:hash('draft/'+(owner||'signedout')).slice(0,18)}
  if(!['register','login','logout'].includes(b.op))return {owner,identity}
  check(local&&req.headers.origin==='http://'+req.headers.host&&/^(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/.test(req.headers.host),'账号管理仅限摊主电脑本机，请从本机地址打开。')
  const expire=()=>{if(token)run('delete from merchant_sessions where token=?',hash(token))}
  const rotate=(auth='')=>res.setHeader('Set-Cookie',[
   'saig30='+id()+'; HttpOnly; Path=/; SameSite=Strict; Max-Age=2592000',
   'jf08='+auth+'; HttpOnly; Path=/; SameSite=Strict; Max-Age='+(auth?604800:0)
  ])
  if(b.op==='logout'){expire();rotate();return {result:{ok:true}}}
  check(!login,'请先退出当前摊主账号。')
  const issues=rules.account(b)
  if(Object.keys(issues).length)return {result:{issues}}
  const handle=b.handle.trim().toLowerCase()
  const stored=one('select * from merchants where handle=?',handle)
  const now=Date.now(),register=b.op==='register'
  for(const [k,v] of attempts)if(now>v.until)attempts.delete(k)
  check((attempts.get(handle)?.n||0)<8,'尝试次数过多，请一分钟后重试。')
  if(register&&stored)return {result:{issues:{handle:'这个账号已注册，请更换或直接登录。'}}}
  const salt=stored?.salt||id(),digest=scryptSync(b.password,salt,64)
  if(!register&&(!stored||!timingSafeEqual(stored.digest,digest))){
   const rate=attempts.get(handle)||{until:now+60000,n:0};rate.n++;attempts.set(handle,rate)
   return {result:{issues:{password:'账号或密码不正确，请核对输入后重新登录。'}}}
  }
  if(!register&&owner&&one('select 1 v from editions where owner=?',owner))return {result:{issues:{handle:'此浏览器有未绑定的店铺，请先注册保存，或在独立浏览器登录。'}}}
  const key=register?(owner||id()):stored.owner,auth=randomBytes(24).toString('hex')
  db.exec('begin immediate')
  try{
   if(register)run('insert into merchants values(?,?,?,?)',handle,key,salt,digest)
   expire()
   run('delete from merchant_sessions where expiry<=?',now)
   run('insert into merchant_sessions values(?,?,?)',hash(auth),key,now+604800000)
   db.exec('commit')
  }catch{db.exec('rollback');throw Error('账号未能保存，请稍后重新提交。')}
  attempts.delete(handle);rotate(auth);return {result:{ok:true,handle}}
 }
}
