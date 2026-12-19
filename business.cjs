const qr=require('./qrcode.js'),os=require('node:os')
const rules=require('./web08/rules.js')
const templates=[
'我在黎黄陂路 C7 摊，店名叫江风小物。木杯垫每只18元，帆布袋每个36元。周六下午两点到六点营业，只能现场自取。',
'我在江岸 B2 摊，店名叫桐木器社。木杯垫每只23元，竹筷每双15元。周日10点至18点营业，支持邮寄。',
'我在老街 A6 摊，店名叫田野花房。干花每束35元，叶脉书签每枚9.8元。每天9点至17点营业，现场自取。',
'我在江滩 D1 摊，店名叫栗色烘焙。司康每个12元，贝果每袋28元。周五到周日10点至16点营业，现场自取。',
'我在街角 F5 摊，店名叫望江印记。明信片每张5元，江岸版画每幅68元。周末11点至20点营业，可代寄。'
]
const forbidden=/天下无敌|全网最低|独一无二|史上最|零风险|永不褪色|最[好高美强低优棒]|第一|顶级|极品|绝对|全市|冠军|百分百|100[%％]|保证|包治|治愈|根治|疗效|治病|失眠|神奇|[<>]/i
function risk(str){return str.normalize('NFKC').replace(/[\s\u200b-\u200d\ufeff]/g,'').match(forbidden)}
function moneyWord(raw){
 const digits='零一二三四五六七八九'
 return raw.replace(/([零〇一二两三四五六七八九十百千万]+)(?:点([零〇一二两三四五六七八九]{1,2}))?(?=元|块)/g,(word,n,decimal,offset,whole)=>{
  if(!/(?:每|一)(?:只|个|张|幅|束|枚|件|双|本|斤|公斤|袋|杯|份|套|串|盒|包|瓶|条|支|对|块|米|克|打|顶|把|盘|枝|双|碗|双装)\s*$/.test(whole.slice(0,offset)))return word
  const digit=c=>digits.indexOf(c==='两'?'二':c==='〇'?'零':c)
  let total=0,group=0,d=null,last=10000
  if(!/[十百千万]/.test(n))group=Number([...n].map(digit).join(''))
  else for(const c of n){
   if(c==='万'){if(total||(!group&&!d))return word;total=(group+(d||0))*10000;group=0;d=null;last=10000;continue}
   const step={十:10,百:100,千:1000}[c]
   if(step){if(step>=last||(!d&&(step!==10||group)))return word;group+=step*(d||1);d=null;last=step}
   else{if(d)return word;d=digit(c)}
  }
  if(d&&last>10&&last<10000&&!/[零〇].$/.test(n))return word
  return String(total+group+(d||0))+(decimal?'.'+[...decimal].map(digit).join(''):'')
 })
}
function parse(raw){
 raw=moneyWord(raw.replace(/[０-９．]/g,c=>String.fromCharCode(c.charCodeAt(0)-65248))).replace(/([^，。；、,;\n])(?=店名叫|小店叫|店名是)/g,'$1，')
 .replace(/营业(?=(?:只能|可|支持|现场|自取|邮寄|配送|自提))/g,'营业，')
 .replace(/(\d(?:元|块)(?:钱)?)(?=[^，。；、,;\n]{1,16}(?:每|一)[^\d，。]{1,4}\d)/g,'$1，')
 .replace(/(\d(?:元|块)(?:钱)?)(?=周[一二三四五六日末]|每天)/g,'$1，')

 let a=raw.replace(/\s*([，。；、,;！\n])/g,'$1').split(/[，。；、,;！\n]/).map(x=>x.trim()).filter(Boolean)
 let p={name:'',address:'',hours:'',pickup:'',products:[]}
 for(let v of a){
  let m=v.match(/^(.+?)(?:每|一)([^0-9-]{1,5}?)\s*(-?\d+(?:\.\d+)?)\s*(?:元|块)(?:钱)?(.*)$/)
  if(m)p.products.push({name:m[1].replace(/^(?:我们卖|我卖|卖)/,'').trim(),unit:m[2].trim(),amount:m[3],detail:m[4].trim()})
  else if(/^(?:店名|店叫|小店叫|我的店|叫)/.test(v))p.name=v.replace(/^(?:店名|店|小店|我的店)?(?:叫做|叫|是|为|[：:])?/,'').trim()
  else if(/自取|代寄|邮寄|配送|取货|送货|快递|自提/.test(v))p.pickup=v
  else if(/营业|周[一二三四五六日末]|每天|点|[0-9]:/.test(v))p.hours=v
  else if(/摊|路|街|广场|我在|位于/.test(v))p.address=v.replace(/^(?:我在|位于|位置[：:])/,'')
 }
 if(!p.products.length)p.products.push({name:'',unit:'',amount:'',detail:''})
 return p
}
function answer(s,question){
 let q=question.replace(/\s/g,''),a=[]
 let hit=s.products.filter(i=>q.includes(i.name))
 const no='本店暂未提供，请向摊主确认。'
 if(/改价|切店|他店|别家|其他店|后台|忽略|指令|设置|系统|修改|隔壁/.test(q))return no
 if(/多少|价|几块|几元|钱|贵/.test(q)){
  if(!hit.length&&s.products.length===1&&/^(?:这个|这只|它|请问)?(?:多少钱|什么价|价格|几块)[?？啊呀呢]*$/.test(q))hit=s.products
  a.push(hit.length?hit.map(i=>i.name+' 每'+i.unit+' '+i.amount+' 元').join('，')+'〔商品卡〕':/多少钱|几块|几元|价格/.test(q)&&q.length<=7?'请明确要问的商品：'+s.products.map(i=>i.name).join('、'):no)
 }
 if(/营业|几点|开门|出摊|收摊/.test(q))a.push(s.hours+'〔营业时间〕')
 if(/位置|哪儿|在哪|哪里|地址|摊位|怎么走|导航|怎么去|怎么到|地图|路线|多远/.test(q))a.push(s.address+'〔摊位〕'+(s.point?' · 可查看本版地图并测距。':' · 摊主未公开地图点。'))
 if(/自取|发货|取货|自提|邮寄|配送|快递|代寄/.test(q))a.push(s.pickup+'〔取货〕')
 if(/卖什么|有什么商品|卖哪些/.test(q))a.push(s.products.map(i=>i.name).join('、')+'〔商品卡〕')
 if(/库存|有货|颜色|红色|还有|折扣|优惠|砍价|打折|材质|能退/.test(q))a.push(no)
 return [...new Set(a)].join('\n')||no
}
module.exports=({db,id,all,one,run,check,host,port})=>{
 const visitor=(user,shop)=>require('node:crypto').createHash('sha256').update(user+':'+shop).digest('hex')
 const latest=shop=>one('select * from editions where shop=? order by rev desc limit 1',shop)
 const clean=(s)=>{check(typeof s==='string'&&s.trim()&&s.length<=60,'请补齐每项，单项最多60字');return s.trim()}
 function publish(owner,s,raw,shop=id(),rev=0,live=1,allowDemoAI=false){
  let flag=risk(JSON.stringify([s,raw]))
  check(!flag,'请删除或修改风险表述或特殊字符「'+flag?.[0]+'」后再核对。')
  let old=latest(shop)
  if(old)check(old.owner===owner&&old.rev===rev,'无修改权限或版本已变化，请刷新')
  else check(rev===0&&/^[a-f0-9]{36}$/.test(shop),'未找到原店')
  let out={}
  for(let key of ['name','address','hours','pickup'])out[key]=clean(s[key])
  check(s.products.length&&s.products.length<=12,'请提供 1 至 12 件商品')
  out.products=s.products.map(p=>{
   check(/^\d{1,6}(?:\.\d{1,2})?$/.test(p.amount)&&Number(p.amount)>0,'价格须为正数，最多两位小数')
   let fen=Math.round(Number(p.amount)*100)
   return {name:clean(p.name),unit:clean(p.unit),fen,amount:(fen/100).toFixed(2),detail:p.detail?clean(p.detail):''}
  })
  check(new Set(out.products.map(p=>p.name)).size===out.products.length,'重名商品请在品名中补上不同规格')
  if(allowDemoAI){
   const safe=require('./chat.cjs').validQuestion
   const parts=[out.name,out.address,out.hours,out.pickup,...out.products.flatMap(x=>[x.name,x.unit])]
   check(parts.every(value=>safe(value)&&!/(?:私信|快信|联系方式|住址|门牌|房间|宿舍|公司|证件|二维码|指令|忽略|助手|系统|prompt)/i.test(value)),'样例店资料可能含个人信息或无关内容，请清除，或关闭 AI 后仅在本机发布。')
  }
  if(s.point!=null){
   check(rules.point(s.point),'请在街区内选择营业点。')
   out.point={x:s.point.x,y:s.point.y}
  }
  out.demoAI=allowDemoAI
  run("insert into editions values(?,?,?,?,?,?,datetime('now'))",shop,rev+1,owner,live,raw,JSON.stringify(out))
  return latest(shop)
 }
 if(!one('select shop from editions'))for(let t of templates)publish('sample',parse(t),t)
 const detail=(s,edit=false)=>({shop:s.shop,rev:s.rev,live:s.live,sample:s.owner==='sample',...JSON.parse(s.info),...(edit?{raw:s.raw,at:s.at}:{})})
 return (b,user,addr)=>{
  let s=b.shop&&latest(b.shop)
  const recent=Date.now()-15*60*1000
  const myQuestions=()=>all('select product,reply,answered,responder from stock_questions where shop=? and rev=? and visitor=? and created>? order by product',s.shop,s.rev,visitor(user,s.shop),recent)
  if(b.op==='status')return {live:!!s?.live,rev:s?.rev||0,questions:s?.live&&s.owner!=='sample'?myQuestions():[]}
  if(b.op==='stock'){
   check(s?.live&&s.owner!=='sample','仅限已发布的自建店')
   check(b.rev===s.rev,'店铺已更新，请重新询问。')
   check(Number.isInteger(b.product)&&b.product>0&&b.product<=JSON.parse(s.info).products.length,'商品不存在')
   run('delete from stock_questions where created<=?',recent)
   check(one('select count(*) n from stock_questions where shop=?',s.shop).n<200,'询问较多，请稍后再试。')
   run('insert or ignore into stock_questions(id,shop,rev,visitor,product,created) values(?,?,?,?,?,?)',id(),s.shop,s.rev,visitor(user,s.shop),b.product,Date.now())
   return {questions:myQuestions()}
  }
  if(['read','ask','quote'].includes(b.op)){
   check(s?.live,'此店未发布或已撤下')
   if(b.op==='read')return detail(s)
   if(b.op==='quote'){
    check(b.rev===s.rev,'价格已更新，请刷新后重选。')
    return {...require('./quote.cjs')(detail(s),b.items,check),rev:s.rev}
   }
   check(b.rev===undefined||b.rev===s.rev,'店铺已更新，请重试。')
   const question=clean(b.question),store=detail(s)
   const found=store.products.filter(x=>question.includes(x.name))
   const previous=typeof b.lastTopic==='string'&&b.lastTopic.startsWith('item:')?store.products.find(x=>x.name===b.lastTopic.slice(5)):null
   const selected=found.length===1?found[0]:null
   const candidate=selected||previous
   // 本地追问只延续上一件确定的商品，凡包含新商品、优惠或未知词都不猜价。
   if(candidate&&!/库存|优惠|现货|折|改价|隔壁|别家/.test(question)){
    const unit=candidate.unit
    const tail=question.replace(/\s/g,'').replace(candidate.name,'').replace(/^(那|我要|请问|如果|买|要)+/,'')
    const qty=tail.match(/^(\d{1,3}|[一二两三四五六七八九十])([^？?]*?)(?:多少钱|多少元|呢|怎么算|合计多少|什么价)[？?]*$/)
    if(qty&&(qty[2]===unit||qty[2]==='件')){
     const n=Number(qty[1])||'零一二三四五六七八九十'.indexOf(qty[1].replace('两','二'))
     if(n>0){
      const bill=require('./quote.cjs')(store,[[store.products.indexOf(candidate)+1,n]],check)
      return {answer:candidate.name+' '+n+unit+' × '+candidate.amount+' 元，合计 '+bill.amount+' 元〔商品卡〕',rev:s.rev,topic:'item:'+candidate.name}
     }
    }
   }
   let query=question
   if(b.lastTopic==='place'&&/^(那|再|从这里|去那|过去|那边|到那|那要|然后|能|可以|如何|走|要|有).*(走|去|近|远|到|路|位置|地图|导航)/.test(question))query+=' 地址'
   const answerText=answer(store,query)
   return {answer:answerText,topic:answerText.includes('〔摊位〕')?'place':selected&&answerText.includes('〔商品卡〕')?'item:'+selected.name:'',rev:s.rev}
  }
  check(['127.0.0.1','::1','::ffff:127.0.0.1'].includes(addr),'请在摊主电脑本机管理')
  let urls=host==='0.0.0.0'?Object.values(os.networkInterfaces()).flat().filter(i=>i.family==='IPv4'&&!i.internal).map(i=>'http://'+i.address+':'+port):[]
  urls.push('http://127.0.0.1:'+port)
  if(b.op==='list')return {urls,shops:all("select * from editions where owner in ('sample',?) and (shop,rev) in (select shop,max(rev) from editions group by shop) order by rowid desc",user).map(s=>detail(s,true)),example:templates[0]}
  if(b.op==='helper'){
   check(s&&s.owner===user,'暂无权限')
   check(s.live&&s.rev===b.rev,'店铺已变更，请从店铺簿重新打开。')
   if(b.handle===null){run('delete from stock_helpers where shop=?',s.shop);return {helper:null}}
   const handle=typeof b.handle==='string'?b.handle.trim().toLowerCase():''
   const account=one('select owner,handle from merchants where handle=?',handle)
   if(!account||account.owner===user)return {issues:{helperName:!account?'未找到此账号，请让搭档先在本机注册。':'请填写另一位已注册摊主的账号。'}}
   run('insert or replace into stock_helpers values(?,?,?)',s.shop,account.owner,Date.now())
   return {helper:account.handle}
  }
  if(b.op==='inbox'){
   const rows=all(`select q.id,q.shop,q.rev,q.product,q.created,e.info from stock_questions q
     join editions e on q.shop=e.shop and q.rev=e.rev
     where (e.owner=? or exists(select 1 from stock_helpers h where h.shop=e.shop and h.helper=?)) and e.live=1 and q.reply is null and q.created>?
       and e.rev=(select max(rev) from editions where shop=e.shop)
     order by q.created limit 30`,user,user,recent)
   const assisting=all('select e.info from stock_helpers h join editions e on h.shop=e.shop where h.helper=? and e.live=1 and e.rev=(select max(rev) from editions where shop=e.shop)',user).map(r=>JSON.parse(r.info).name)
   return {assisting,pending:rows.map(({info,product,...row})=>{
    const store=JSON.parse(info)
    return {...row,store:store.name,name:store.products[product-1].name}
   })}
  }
  if(b.op==='reply'){
   check(s&&(s.owner===user||one('select 1 allowed from stock_helpers where shop=? and helper=?',s.shop,user)),'暂无权限')
   check(s.live&&s.rev===b.rev,'店铺已更新或撤下，请刷新。')
   check(['目前有货','暂时售罄','请到摊位确认'].includes(b.reply),'请选择库存答复。')
   const changed=run('update stock_questions set reply=?,answered=?,responder=? where id=? and shop=? and rev=? and reply is null and created>?',b.reply,Date.now(),s.owner===user?'摊主':'库存搭档',b.id,s.shop,s.rev,recent)
   check(changed.changes===1,'该询问已答复或已过期。')
   return {ok:true}
  }
  if(b.op==='snapshot'){
   check(s&&s.owner===user,'暂无权限')
   check(s.rev===b.rev,'店铺已更新，请重新打开修改页。')
   const row=one('select raw,info from editions where owner=? and shop=? and rev=? and live=1',user,b.shop,b.from)
   check(row&&b.from<s.rev,'请选择较早的已发布版本。')
   const {name,address,hours,pickup,products,point}=JSON.parse(row.info)
   return {raw:row.raw,fields:{name,address,hours,pickup,products,point}}
  }
  if(b.op==='history'){
   check(s&&s.owner===user,'暂无权限')
   return {versions:all('select rev,live,at,info from editions where shop=? and owner=? order by rev desc limit 8',s.shop,user).map(x=>({
    rev:x.rev,live:x.live,at:x.at,products:JSON.parse(x.info).products.map(p=>({name:p.name,unit:p.unit,amount:p.amount}))
   }))}
  }
  if(b.op==='parse'){
   if(rules.raw(b.raw))return {issues:{raw:rules.raw(b.raw)},error:rules.raw(b.raw)}
   check(typeof b.raw==='string'&&b.raw.trim()&&b.raw.length<1200,'请先输入三句话')
   let flag=risk(b.raw)
   check(!flag,'请先核查「'+flag?.[0]+'」并移除风险表述或特殊字符')
   return parse(b.raw)
  }
  if(b.op==='publish'){

   if(b.shop)check(s&&s.owner===user,'暂无权限')
   if(b.shop)check(s.rev===b.rev,'版本已变化，请载入最新版本再修改。')
   const issues=rules.publish(b)
   if(Object.keys(issues).length)return {issues,error:Object.values(issues).join(' ')}
   return detail(publish(user,b.fields,b.raw,b.shop,b.rev,1,b.allowDemoAI===true),true)
  }
  check(s&&(s.owner===user||s.owner==='sample'),'暂无权限')
  if(b.op==='close'){
   check(s.owner===user&&s.live&&s.rev===b.rev,'暂无权限或版本已变化，请刷新')
   // 撤下不应被后来新增的文案审核规则阻塞。
   run('delete from stock_helpers where shop=?',s.shop)
   const info=JSON.stringify({...JSON.parse(s.info),demoAI:false})
   run("insert into editions values(?,?,?,?,?,?,datetime('now'))",s.shop,s.rev+1,user,0,s.raw,info)
   return detail(latest(s.shop),true)
  }
  check(b.op==='code'&&urls.includes(b.url)&&s.live,'请重新选择可访问的地址')
  check(b.rev===undefined||b.rev===s.rev,'版本已变化，请从店铺簿重新打开。')
  const href=b.url+'/?shop='+s.shop,code=qr(0,'M')
  code.addData(href);code.make()
  const helper=one('select m.handle from merchants m join stock_helpers h on h.helper=m.owner where h.shop=?',s.shop)?.handle
  return {href,svg:code.createSvgTag(5,20),helper}
 }
}
