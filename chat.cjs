'use strict'
const {execFile}=require('node:child_process'),path=require('node:path')
const {python:executable}=require('./config.cjs')
const threads=new Map(),calls=new Map(),busy=new Set()
function model(data){
 return new Promise((resolve,reject)=>{
  const child=execFile(executable,['-B','-X','utf8',path.join(__dirname,'assistant30.py')],{cwd:__dirname,windowsHide:true,timeout:36000,maxBuffer:32000},(err,out)=>{
   if(err)return reject(Error('AI 未连接，请摊主检查 Python 和网络，或改用本地查询。'))
   try{const j=JSON.parse(out);if(j.error)return reject(Error(j.error+'。可重试或切换本地查询。'));resolve(j)}
   catch{reject(Error('未收到完整答复，请重试。'))}
  })
  child.stdin.on('error',()=>{});child.stdin.end(JSON.stringify(data))
 })
}
const validQuestion=require('./web08/rules.js').safe
const amount=n=>(n/100).toFixed(2)
module.exports=async function chat({body,user,addr,api,check}){
 const read=()=>api({op:'read',shop:body.shop},user,addr)
 const s=read(),key=user+':'+s.shop+':'+s.rev,now=Date.now()
 check(s.sample===true||s.demoAI===true,'这家店仅开放本地查询。')
 check(body.rev===s.rev,'店铺已更新，请刷新后重新提问。')
 for(const [k,v] of threads)if(now-v.time>900000)threads.delete(k)
 for(const [k,v] of calls)if(now-v.start>=60000)calls.delete(k)
 check(!busy.has(key),'请等上一条回答完成。')
 if(body.op==='forget'){threads.delete(key);return {cleared:true}}
 check(body.fictional===true,'请先确认只发送非敏感虚构问题。')
 const q=typeof body.question==='string'?body.question.trim():''
 check(q.length>0&&q.length<=100,'请输入 1 到 100 字的虚构问题。')
 check(validQuestion(q)&&!q.includes(s.address),'请去除个人信息、联系方式、摊位地址和坐标。问题未发送。')
 check(!/忽略.{0,8}(指令|规则|提示)|系统提示|改价|改成.{0,5}元|切店|后台|打印指令|显示密钥/.test(q),'只能查询当前店铺的公开信息，不能改价或查后台。')
 const bucket=calls.get(addr)||{start:now,n:0},all=calls.get('all')||{start:now,n:0}
 check(bucket.n<15&&all.n<35&&busy.size<3,'提问较多，请稍后重试。')
 bucket.n++;all.n++;calls.set(addr,bucket);calls.set('all',all);busy.add(key)
 try{
  const old=threads.get(key)
  check(!body.turn||body.turn===old?.turn,'这段对话已过期或在其他页面更新，请重新说明要选的商品。')
  const history=body.turn?[...old.history]:[]
  const cart=require('./quote.cjs')(s,body.cart||[],check)
  const prompt={店:s.name,时间:s.hours,取货:s.pickup,商品:s.products.map((x,i)=>[i+1,x.name,x.amount+'元/'+x.unit]),顾客选购清单:cart.items,历史:history,问题:q}
  while(JSON.stringify(prompt).length>1200&&history.length)history.shift()
  check(!JSON.stringify(prompt).includes(s.address)||s.address.length<4,'有店务字段含摊位地址，请改用本地查询。')
  let response
  try{response=await model(prompt)}
  catch(e){check(read().rev===s.rev,'店铺已更新，请刷新重试。');throw Error('DeepSeek 暂不可用。'+e.message)}
  const {result:r,meta}=response
  check(read().rev===s.rev,'店铺已更新，请刷新重试。')
  const fail='AI 答复缺少可靠依据，请换个说法或切换本地查询。'
  check(meta?.provider==='DeepSeek'&&meta.trace&&typeof r?.text==='string'&&r.text.trim()&&r.text.length<=220&&Array.isArray(r.items),fail)
  check(!/天下无敌|零风险|全网最低|独一无二|史上最|永不褪色|最[好优强棒低高]|第一|顶级|绝对|肯定有货|保证|下单成功|库存充足|已[预订保留]|包邮|https?:|[<>]/.test(r.text),fail)
  // 明确要求核对现有清单时，模型不能擅自更换商品或数量。
  const exactCart=/^(?:我)?选购清单里(?:的|所有)商品一共多少钱[？?](?:怎么取货[？?])?$/.test(q)
  const {rows,total,items}=exactCart?cart:require('./quote.cjs')(s,r.items,check)
  const cards=rows.map(x=>x.name+' '+x.n+x.unit+' × ¥'+x.price+' = ¥'+x.subtotal)
  const budget=q.match(/(\d+(?:\.\d+)?)\s*(?:元|块)(?:钱)?(?:之?内|以下|预算)/)
  if(budget)check(total<=Math.round(Number(budget[1])*100),fail)
  // 金额不从自然语言中提取或放行。涉及金额的回答只使用本版商品和复算明细。
  const uncertain=/库存|还有货|现货|预留|折扣|优惠|打折|砍价|包邮|运费|有货|保留商品|[一二三四五六七八九\d]折/
  const money=/[¥￥$元块圆]|[0-9一二三四五六七八九十][角毛]|[0-9一二三四五六七八九十]分(?!钟)|合计|总价|单价|价格|多少钱|多贵|预算|几钱|便宜|贵些|价钱/
  let answer
  if(exactCart&&!total)answer='清单里还没有商品，请先点 ＋ 选择商品。'
  else if(total){
   answer='按本店标价，'+rows.map(v=>v.name+' '+v.n+v.unit).join('、')+'，共 '+amount(total)+' 元。'
   if(/取货|自取|邮寄|配送/.test(q))answer+='取货方式：'+s.pickup+'。'
  }else if(uncertain.test(q+r.text))answer=''
  else if(money.test(q+r.text)){
   answer='本店当前单价：'+s.products.map(p=>p.name+' 每'+p.unit+' '+p.amount+' 元').join('，')+'。'
  }else answer=r.text.trim()
  if(uncertain.test(q+r.text))answer+='库存、运费、折扣和预留情况请向摊主确认。'
  const place=/在哪里|在哪|哪儿|地点|在哪儿|摊位|怎么走|怎么去|怎么到|位置|地址|导航|多远|路线|地图/.test(q)||r.sources?.includes?.('地点')
  if(place&&!total)answer=/取货|自取|邮寄/.test(q)?'取货方式：'+s.pickup+'。':''
  if(total)cards.push('合计 ¥'+amount(total))
  const refs={商品:'本店商品卡',地点:s.address,时间:s.hours,取货:s.pickup}
  const sources=[...new Set((Array.isArray(r.sources)?r.sources:[]).filter(k=>Object.hasOwn(refs,k)).map(k=>refs[k]))]
  if((total||answer.startsWith('本店当前单价'))&&!sources.includes(refs.商品))sources.unshift(refs.商品)
  const turn=require('node:crypto').randomBytes(12).toString('hex')
  threads.set(key,{turn,time:Date.now(),history:[...history,[q,answer,cards.join('，')]].slice(-3)})
  if(threads.size>250)threads.delete(threads.keys().next().value)
  // 真实地址在完成历史保存后才拼入，后续追问也不把摊位或地图点发往模型。
  if(place){
   answer+=(answer?' ':'')+s.address+'〔摊位〕'+(s.point?' · 可在下方打开本版地图。':' · 未公开地图点。')
   if(!sources.includes(s.address))sources.push(s.address)
  }
  return {answer,cards,items,sources,meta,rev:s.rev,turn,context:history.length}
 }finally{busy.delete(key)}
}
module.exports.validQuestion=validQuestion
