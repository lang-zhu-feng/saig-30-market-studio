'use strict'
const sid=new URLSearchParams(location.search).get('shop')
const samples=new URLSearchParams(location.search).get('samples')==='1'
let state,base
const cache={
 get(k){try{return JSON.parse(sessionStorage.getItem('jf30:'+k))}catch{return null}},
 put(k,v){try{if(v)sessionStorage.setItem('jf30:'+k,JSON.stringify(v));else sessionStorage.removeItem('jf30:'+k)}catch{}}
}
const steps=n=>'<div class="steps">'+['说三句话','核对价目','扫码开店'].map((v,i)=>'<span class="'+(i+1===n?'active':i<n?'done':'')+'">'+(i+1<n?'✓ ':'0'+(i+1)+'　')+v+'</span>').join('')+'</div>'
function actions(){
 nav.innerHTML='<button id="home" class="plain">店铺簿</button><button id="new">＋ 新开店</button>'
 accountNav()
 bind('home',home);bind('new',()=>edit())
}
const summary=s=>s.products.map(p=>esc(p.name)+' ¥'+p.amount).join(' · ')
async function home(){
 state=await api('list');actions()
 const group=sample=>state.shops.map((s,i)=>{
  if(s.sample!==sample)return ''
  return `<section class="shopRow"><div><small>${s.sample?'虚构样例':s.live?(s.demoAI?'虚构样例 · 已授权':'已发布 · 本地查询'):'已撤下'}　/　V${s.rev}</small><h2>${esc(s.name)}</h2><small>${esc(s.address)}</small></div>
  <p>${summary(s)}</p><div class="row">${s.live?`<a class="visit" href="/?shop=${s.shop}" target="_blank" rel="noopener">顾客视角 ↗</a><button id="qr${i}" class="${sample?'soft':''}">店铺码</button>`:''}
  <button class="soft" id="ed${i}">${sample?'用此样例开店':s.live?'修改店铺':'恢复发布'}</button></div></section>`
 }).join('')
 const mine=group(false)
 main.innerHTML=`<div class="grid"><div class="cover market"><span class="tag">摊主工作台　/　黎黄陂路</span><h1>说三句话，开一家店</h1><p>告诉我摊位和店名、商品单价、营业和取货方式。<br>核对后发布，改价还能用原来的码。</p><button id="start" class="hot">开始录入　→</button><div class="shopSign" aria-hidden="true"><b>市集开摊单</b><span>01　说出店名</span><span>02　核对价目</span><span>03　亮码迎客</span></div></div>
 <div class="row between"><h2>我的店</h2><small>${state.identity.handle?'账号已登录 · 仅本人可管理':'当前浏览器管理 · 可注册绑定店铺'}</small></div>
 ${mine||'<div class="empty">还没有店铺。点「开始录入」，核对信息后即可发布。</div>'}
 <div id="examples" ${samples?'':'hidden'}><div class="row between"><h2>五家样例</h2><small>虚构数据 · 复制后独立修改</small></div><div class="samples">${samples?group(true):''}</div></div></div>`
 state.shops.forEach((s,i)=>{if(s.sample&&!samples)return;if(s.live)bind('qr'+i,()=>share(s));bind('ed'+i,()=>edit(s))})
 bind('start',()=>edit());const welcome=sessionStorage.getItem('jf08welcome')
 if(welcome){info(welcome);sessionStorage.removeItem('jf08welcome')}
 scrollTo(0,0)
}
const fields=[['name','店名'],['address','摊位'],['hours','营业安排'],['pickup','取货方式']]
function edit(s){
 const own=s&&!s.sample, key='draft:'+state.identity.scope+':'+(s?s.shop:'new')+':'+(s?.rev||0)
 const draft=cache.get(key)
 main.innerHTML=`<div id="steps">${steps(own?2:1)}</div><div class="split editor"><div class="grid">
 <section><div class="eyebrow">${own?'修改店铺　/　V'+s.rev:s?'样例另存为新店':'本机录入'}</div><h2>${own?esc(s.name):'说说你的小店'}</h2>
 <div class="guide"><span>① 店名和摊位</span><span>② 商品和单价</span><span>③ 营业和取货</span></div>
 <label>${own?'留存原话 · 当前单价以核对栏为准':'三句原话'}<textarea id="raw" rows="5" maxlength="1199" placeholder="第一句，店名和摊位。第二句，商品每件多少钱。第三句，营业时间与取货方式。">${esc(draft?.raw??s?.raw)}</textarea></label>
 <div id="proofread" role="status"></div><div class="row"><button class="soft" id="voice">本机口述</button><select aria-label="语音识别引擎" id="engine"><option value="paraformer">Paraformer 离线识别</option><option value="windows">Windows 中文听写</option></select></div>
 <small id="status" role="status">每次说一句，最长 9 秒。可直接打字或修改转写。</small><div class="row tools"><button id="parse">${own?'重新提取原话':'提取店铺信息　→'}</button>${samples?'<button class="plain" id="demo">填入示例</button>':''}</div>
 <small id="saved">${draft?'已恢复本标签页草稿，请重新核对。':'录入内容暂存于当前标签页。'}</small><button class="plain" id="discard" hidden>放弃草稿</button></section>
 ${own?'<section id="history"><h3>近期发布记录</h3><small>正在读取…</small></section>':'<div class="tip">说价格时带上单位，例如“木杯垫每只十八元”。不同规格请分别命名。<br>首次使用离线识别需先运行「安装依赖与模型.cmd」。</div>'}</div>
 <section id="review"><div class="eyebrow">待核对</div><h2>这里会生成店铺和商品卡</h2><p>录入后点「提取店铺信息」，逐项校对再发布。</p></section></div>`
 scrollTo(0,0)
 let pin=draft?.fields?draft.fields.point||null:s?.point||null
 const current=()=>{
  if(!$('products'))return null
  const obj=Object.fromEntries(fields.map(([k])=>[k,$(k).value]))
  obj.products=[...$('products').children].map(r=>{let [name,unit,amount,detail]=[...r.querySelectorAll('input')].map(x=>x.value);return {name,unit,amount,detail}})
  if(pin)obj.point=pin
  return obj
 }
 const save=()=>{
  cache.put(key,{raw:$('raw').value,fields:current()})
  $('discard').hidden=false
 }
 $('discard').hidden=!draft
 bind('discard',()=>{if(confirm('放弃此标签页的未发布修改？')){cache.put(key,null);edit(s)}})
 if(own){
  const history=$('history')
  async function loadHistory(){
   try{
    const result=await api('history',{shop:s.shop,scope:state.identity.scope})
    if(!history.isConnected)return
    history.innerHTML='<h3>近期发布记录</h3><small>最多显示 8 版。载入历史后需核对并重新发布。</small>'
    for(const v of result.versions){
     const row=document.createElement('div');row.className='record'
     row.innerHTML='<b>V'+v.rev+'　'+(v.live?'发布':'撤下')+'</b>　<time>'+new Date(v.at.replace(' ','T')+'Z').toLocaleString('zh-CN')+'</time><small>'+summary(v)+'</small>'
     history.append(row)
     if(!v.live||v.rev>=s.rev)continue
     const btn=document.createElement('button');btn.className='soft';btn.id='restore'+v.rev
     btn.textContent='载入 V'+v.rev+' 为草稿';row.append(btn)
     bind(btn.id,async()=>{
      if(!confirm('用 V'+v.rev+' 的店务和商品替换当前草稿？已发布内容不会改变。'))return
      const prior=await api('snapshot',{shop:s.shop,rev:s.rev,from:v.rev,scope:state.identity.scope})
      if(!history.isConnected)return
      cache.put(key,prior);edit(s)
      $('saved').textContent='已载入 V'+v.rev+' 草稿。请重新核对位置和价目，再发布新版本。'
      $('name').focus()
     })
    }
   }catch{
    if(!history.isConnected)return
    history.innerHTML='<p>记录未能加载。</p><button id="retryHistory" class="soft">重试</button>';bind('retryHistory',loadHistory)
   }
  }
  loadHistory()
 }
 const review=f=>{
  $('steps').innerHTML=steps(2)
  $('review').innerHTML=`<div class="row between"><h2>${own?'更新价目':'核对店铺信息'}</h2><span class="tag">${own?'原码不变 · 下一版 V'+(s.rev+1):'发布前可编辑'}</span></div><div class="details">${fields.map(([k,n])=>`<label>${n}<input maxlength="60" id="${k}" value="${esc(f[k])}"></label>`).join('')}</div>
  <div class="pointPanel"><div class="row between"><b id="pointLabel">摊位地图</b><button id="editPoint" class="soft">在地图上选点</button></div><div id="pointMap" hidden></div></div>
  <div id="products"></div><button id="add" class="plain">＋ 商品</button><div id="changes" role="status"></div>
  <div class="note"><label class="consent"><input id="demoAI" type="checkbox"> 仅限虚构样例，授权 DeepSeek 问答</label><small>日常营业请保持关闭。只允许非敏感虚构样例，顾客还须授权。地址、地图、录音、原话及商品说明不发给模型。</small></div>
  <label><input type="checkbox" id="ok"> 我已核对信息和价格，商品描述无夸大</label><button id="publish">${own?'确认发布 V'+(s.rev+1):'确认发布，生成店铺码'}</button><div id="conflict" role="alert"></div>`
  let checked=false
  const payload=()=>({raw:$('raw').value,fields:current(),confirm:$('ok').checked,confirmPoint:!!$('confirmPoint')?.checked,allowDemoAI:$('demoAI').checked,scope:state.identity.scope,...(own?{shop:s.shop,rev:s.rev}:{})})
  const validate=focus=>{
   const issues=Rules08.publish(payload())
   if(focus||checked)fieldErrors(main,issues,focus)
   return Object.keys(issues).length
  }
  const change=()=>{
   const v=current()
   $('pointLabel').textContent=pin?'已选营业点 · 发布后公开':'仅文字地址 · 不公开地图点'
   validate(false)
   const diff=[]
   if(own){
    if(v.address!==s.address)diff.push('摊位文字已更改，请核对地图位置。')
    if(JSON.stringify(s.point)!==JSON.stringify(pin||undefined))diff.push(pin?'营业点已更改':'将关闭地图公开')
    for(const p of v.products){
     const old=s.products.find(x=>x.name===p.name&&x.unit===p.unit)
     if(!old)diff.push('新增 '+p.name+' ¥'+p.amount)
     else if(+old.amount!==+p.amount)diff.push(p.name+'　¥'+old.amount+' → ¥'+p.amount)
    }
    for(const p of s.products)if(!v.products.some(x=>x.name===p.name&&x.unit===p.unit))diff.push('移除 '+p.name+'（每'+p.unit+'）')
   }
   const missing=fields.filter(([k])=>!v[k].trim()).map(([,n])=>n)
   v.products.forEach((p,i)=>{if(!p.name.trim()||!p.unit.trim()||!/^\d{1,6}(?:\.\d{1,2})?$/.test(p.amount)||+p.amount<=0)missing.push('第 '+(i+1)+' 件商品的名称、单位或单价')})
   if(!v.products.length)missing.push('至少一件商品')
   $('changes').textContent=(missing.length?'请补齐或修正 '+missing.join('、'):'已填好 '+v.products.length+' 件商品')+(diff.length?'\n'+diff.join('\n'):'')+(own?'\n发布后，旧版试算与对话失效。':'')
   $('changes').className=missing.length?'invalid':''
  }
  const reset=()=>{$('ok').checked=false;$('demoAI').checked=false;change();save()}
  const openMap=()=>{
   $('pointMap').hidden=false;$('editPoint').hidden=true
   MarketMap.mount($('pointMap'),pin,p=>{pin=p;reset()})
  }
  $('editPoint').onclick=openMap
  if(pin)openMap()
  const nameFields=()=>[...$('products').children].forEach((r,i)=>r.querySelectorAll('input').forEach((el,j)=>el.id='p'+i+['name','unit','amount','detail'][j]))
  const add=(p={})=>{
   const el=document.createElement('div');el.className='line'
   el.innerHTML=`<div class="productFields">${['商品及规格','单位','单价 / 元'].map((n,j)=>`<label>${n}<input ${j===2?'inputmode="decimal" class="amount"':''} maxlength="60" value="${esc(p[['name','unit','amount'][j]])}"></label>`).join('')}</div><div class="row"><input aria-label="商品说明" placeholder="商品说明（选填）" maxlength="60" value="${esc(p.detail)}"><button class="plain">移除</button></div>`
   el.querySelector('button').onclick=()=>{el.remove();nameFields();reset()};$('products').append(el);nameFields()
  }
  $('review').oninput=e=>{
   if(e.target.id==='address'&&$('confirmPoint'))$('confirmPoint').checked=false
   if(e.target.id==='demoAI'||e.target.id==='confirmPoint')$('ok').checked=false
   else if(e.target.id!=='ok')reset()
   validate(false)
  }
  f.products.forEach(add);change()
  bind('add',()=>{if(current().products.length>=12)return info('最多添加 12 件商品');add();reset();$('products').lastElementChild.querySelector('input').focus()})
  bind('publish',async()=>{
   const area=$('review')
   checked=true
   if(validate(true))return
   const body=payload()
   const controls=[...document.querySelectorAll('main button,main input,main textarea,nav button')].filter(el=>!el.disabled)
   controls.forEach(el=>el.disabled=true)
   let next
   try{next=await api('publish',body)}
   catch(e){
    if(e.issues){fieldErrors(main,e.issues,true);return}
    if(e.message.includes('版本已变化')){
     $('conflict').innerHTML='其他页面已发布新版本。本次修改没有覆盖它。<button class="soft" id="latest">载入最新版重新核对</button>'
     bind('latest',async()=>{
      const publish=$('publish'),label=$('latest')
      publish.disabled=true;label.textContent='正在载入新版…'
      try{
       const result=await api('list',{scope:state.identity.scope})
       if(!area.isConnected)return
       state=result
       const last=state.shops.find(t=>t.shop===s.shop)
       if(!last)return await home()
       edit(last)
       $('saved').textContent='已载入 V'+last.rev+'，请核对后再修改。'
       $('p0amount')?.focus()
      }finally{if(area.isConnected){publish.disabled=false;label.textContent='载入最新版重新核对'}}
     })
    }
    throw e
   }finally{controls.forEach(el=>el.disabled=false)}
   cache.put(key,null)
   if(area.isConnected)await share(next,s)
  })
 }
 if(draft?.fields)review(draft.fields)
 else if(s&&!draft)review(s)
 $('raw').oninput=()=>{
  $('review').oninput=null;$('steps').innerHTML=steps(1)
  $('review').innerHTML='<p>原文已变更，请重新提取。</p>'
  fieldErrors(main,Rules08.raw($('raw').value)?{raw:Rules08.raw($('raw').value)}:{})
  save()
  const raw=$('raw'),box=$('proofread');box.replaceChildren()
  const corrections=[['墓碑店','木杯垫'],['木杯店','木杯垫'],['风筝兔','风筝铺'],['三号滩','三号摊']]
  for(const [bad,good] of corrections){
   if(!raw.value.includes(bad))continue
   if(!box.childElementCount){const hint=document.createElement('p');hint.textContent='可能有同音字。以下是纠字建议，请按原意选择或手改。';box.append(hint)}
   const b=document.createElement('button');b.className='soft';b.textContent='将「'+bad+'」改成「'+good+'」'
   b.onclick=()=>{raw.value=raw.value.replace(bad,good);raw.oninput();raw.focus()}
   box.append(b)
  }
 }
 if(samples)bind('demo',()=>{if($('raw').value&&!confirm('用样例替换当前输入和核对栏？'))return;$('raw').value=state.example;$('raw').oninput()})
 bind('parse',async()=>{if(current()&&!confirm('重新提取会覆盖已核对的商品和价格，是否继续？'))return;const raw=$('raw'),value=raw.value;if(Rules08.raw(value))return fieldErrors(main,{raw:Rules08.raw(value)},true);const parsed=await api('parse',{raw:value});if(!raw.isConnected||value!==raw.value)return;review(parsed);save();$('name').focus({preventScroll:true});if(innerWidth<=960)$('review').scrollIntoView()})
 bind('voice',async()=>{
 if(current()&&!confirm('追加口述将清空核对栏，需要重新提取，是否继续？'))return
 if(!confirm('同意使用麦克风录制最多 9 秒吗？音频仅发送至所选本机引擎，不存档。'))return
 const raw=$('raw')
 let r
 $('status').textContent='请在浏览器提示中允许使用麦克风…'
 try{r=await localVoice($('status'),9,{engine:$('engine').value})}
 catch(e){$('status').textContent=e.message+' 可点地址栏的权限图标，允许麦克风后重新口述，或直接在上方打字。';return}
 if(raw!==$('raw'))return
 raw.value+=r.text+'。';raw.oninput()
 $('status').textContent=r.engine+' 已转写。请核对店名、单价和单位，继续录下一句或提取店铺信息。'+(r.confidence==null?'':'置信度 '+Math.round(r.confidence*100)+'%。')
 })
}

function storeView(s,shopping=false){
 const controls=(i,p)=>'<div class="stepper"><button class="soft" data-change="-1" data-i="'+i+'" aria-label="少选一'+esc(p.unit)+esc(p.name)+'" disabled>−</button><output id="cnt'+i+'">0</output><button data-change="1" data-i="'+i+'" aria-label="多选一'+esc(p.unit)+esc(p.name)+'">＋</button></div>'
 return '<div class="grid merchandise"><div class="cover storefront"><span class="tag">'+(s.sample?'虚构样例店':s.demoAI?'虚构样例店':'江风市集')+' · V'+s.rev+'</span><h1>'+esc(s.name)+'</h1><div class="times"><b>摊位</b><span>'+esc(s.address)+'</span><b>时间</b><span>'+esc(s.hours)+'</span><b>取货</b><span>'+esc(s.pickup)+'</span></div></div><div class="cards">'+s.products.map((p,i)=>'<section class="product"><small>商品 '+String(i+1).padStart(2,'0')+'</small><h2>'+esc(p.name)+'</h2><span class="price">¥ '+p.amount+'</span> / '+esc(p.unit)+'<p>'+esc(p.detail)+'</p>'+(shopping?controls(i,p):'')+'</section>').join('')+'</div>'+(shopping?'<section id="basket"><div class="row between"><b>选购清单</b><strong id="total" aria-live="polite">¥ 0.00</strong></div><div id="subtotals"></div><div id="basketState" role="status"></div><div id="resume"></div><button class="plain" id="emptyCart" hidden>清空选购</button><small>按本店当前标价试算，不会下单或扣款。</small><button class="soft" id="cartAsk" hidden>把选购清单带入提问 ↓</button></section>':'')+'</div>'
}

async function share(s,prev){
 const title=prev&&!prev.sample?'已更新 · 原码继续有效':'扫码看店'
 main.innerHTML=steps(3)+`<div class="split share"><div class="grid"><div class="row between"><h2>${title}</h2><small>公开版 V${s.rev}</small></div>${storeView(s)}<div class="row">${s.sample?'':'<button id="modify">修改店铺与价格</button><button id="close" class="plain">撤下店铺</button>'}</div>
 <small>${s.sample||s.demoAI?'已开启虚构店 AI 问答，顾客需另行同意。':'仅本地查询，顾客仍可选购试算。'}</small>${s.sample?'':'<details id="helperPanel"></details>'}</div>
 <section class="qrPanel"><div class="row between"><h2>摊位桌牌</h2><small>扫码看店</small></div><div id="code"></div>
 <label>分享地址<select id="url">${state.urls.map(v=>`<option>${v}</option>`).join('')}</select></label><div id="dest"></div></section></div>`
 let seq=0
 const draw=async()=>{
  const target=$('code'),url=$('url').value,id=++seq
  target.textContent='正在生成店铺码…';$('dest').replaceChildren()
  let c
  try{c=await api('code',{shop:s.shop,rev:s.rev,url})}
  catch(e){
   if(id!==seq||!target.isConnected)return
   target.innerHTML='<p>'+esc(e.message)+'</p><button class="soft" id="regen">重试生成</button>'
   bind('regen',draw);return
  }
  if(id!==seq||!target.isConnected)return
  helperPanel(s,c.helper)
  base=url;cache.put('base',url)
  const local=url.includes('127.0.0.1')
  target.innerHTML=`<div class="placard"><small>江风市集　/　${esc(s.address)}</small><h2>${esc(s.name)}</h2>${c.svg}<b>扫码看价目 · 选购试算</b><small>${esc(s.hours)}　·　${esc(s.pickup)}</small></div>`
  $('dest').innerHTML=`<p class="${local?'invalid':''}">${local?'仅本机预览。手机扫码需使用局域网启动脚本和同网地址。':'手机须同网，请先试扫。换网或更换主机地址后要重新制码。'}</p><div class="row"><a class="btn" href="${c.href}" target="_blank" rel="noopener">打开顾客页 ↗</a><button class="soft" id="print">打印桌牌</button><button class="plain" id="copy">复制链接</button></div><a id="href" href="${c.href}" target="_blank" rel="noopener">${c.href}</a>`
  bind('copy',async()=>{try{await navigator.clipboard.writeText(c.href);$('copy').textContent='已复制'}catch{info('请手动复制下方地址。')}})
  bind('print',()=>{if(!local||confirm('当前为本机预览码，手机无法打开。仍要打印预览吗？'))window.print()})
 }
 base=base||cache.get('base')
 if(state.urls.includes(base))$('url').value=base
 $('url').onchange=draw
 if(!s.sample){
  bind('modify',()=>{edit(s);const price=document.querySelector('.amount');price?.focus();price?.select()})
  bind('close',async()=>{if(confirm('确认撤下「'+s.name+'」？原码将暂停访问，已打开的选购单会失效。')){await api('close',{shop:s.shop,rev:s.rev});await home();info(s.name+' 已撤下。可从我的店重新核对发布。')}})
 }
 await draw();scrollTo(0,0)
}

let shown=null,checking=false,paused=false
const cartKey='cart:'+sid
function basket(s){
 const panel=$('basket'),saved=cache.get(cartKey)
 let picks=[],queue=Promise.resolve(),pending=0,failed=null
 const draw=async list=>{
  if(!panel.isConnected||paused)return
  $('basketState').textContent='核对 V'+s.rev+' 价目中…'
  const x=await api('quote',{shop:s.shop,rev:s.rev,items:list})
  if(!panel.isConnected||paused)return
  failed=null;picks=x.items
  cache.put(cartKey,picks.length?{rev:s.rev,rows:x.rows.map(({name,unit,n})=>({name,unit,n}))}:null)
  $('resume').replaceChildren()
  for(const [i] of s.products.entries()){
   const n=picks.find(a=>a[0]===i+1)?.[1]||0
   $('cnt'+i).textContent=n
   document.querySelector('[data-change="-1"][data-i="'+i+'"]').disabled=n===0
   document.querySelector('[data-change="1"][data-i="'+i+'"]').disabled=n>=999
  }
  $('total').textContent='¥ '+x.amount
  $('subtotals').innerHTML=x.rows.map(v=>'<p><span>'+esc(v.name)+'　'+v.n+esc(v.unit)+' × ¥'+v.price+'</span><b>¥ '+v.subtotal+'</b></p>').join('')
  $('basketState').textContent=picks.length?'V'+s.rev+' · 已按本店价目核算':'点商品旁的 ＋ 开始试算'
  $('emptyCart').hidden=!picks.length
  $('cartAsk').hidden=!picks.length||!(s.sample||s.demoAI)
 }
 const revise=fn=>{
  pending++
  queue=queue.then(()=>draw(fn(picks))).catch(e=>{
   if(!panel.isConnected)return
   if(/更新|撤下/.test(e.message))return refreshShop(true)
   failed=fn
   $('basketState').innerHTML=esc(e.message)+' 未更改数量。<button class="soft" id="retryQuote">重试本次选择</button>'
   $('retryQuote').onclick=()=>revise(fn)
  }).finally(()=>pending--)
  return queue
 }
 document.querySelectorAll('[data-change]').forEach(el=>el.onclick=()=>revise(prev=>{
  const map=new Map(prev),k=Number(el.dataset.i)+1
  map.set(k,Math.min(999,(map.get(k)||0)+Number(el.dataset.change)))
  return [...map].filter(([,n])=>n>0)
 }))
 $('emptyCart').onclick=()=>revise(()=>[])
 $('basketState').textContent='点商品旁的 ＋ 开始试算'
 if(saved?.rows?.length){
  const matched=saved.rows.map(v=>[1+s.products.findIndex(p=>p.name===v.name&&p.unit===v.unit),v.n]).filter(([i])=>i)
  if(s.rev===saved.rev&&matched.length===saved.rows.length)revise(()=>matched)
  else{
   $('resume').innerHTML='<b>旧版清单已失效</b><p>'+matched.map(([i,n])=>esc(s.products[i-1].name)+' × '+n).join('、')+(matched.length<saved.rows.length?'　部分商品已变化，请重新选择。':'')+'</p>'+(matched.length?'<button id="reprice">按新价重算以上商品</button>':'')+'<button id="drop" class="plain">放弃旧清单</button>'
   if($('reprice'))$('reprice').onclick=()=>revise(()=>matched)
   $('drop').onclick=()=>revise(()=>[])
  }
 }
 return {items:async()=>{await queue;if(failed||pending)throw Error('请先核对选购清单。');return picks},apply:items=>revise(()=>items)}
}
function pauseGuest(){
 paused=true;main.hidden=true
 nav.innerHTML='<small>暂停查价</small>'
 if(!$('outage')){
  const box=document.createElement('section');box.id='outage';box.setAttribute('role','alert')
  box.innerHTML='<h2>暂时无法确认最新价格</h2><p>与摊主电脑的连接已中断，暂时无法核实价格和位置。请检查同网连接，或直接向摊主确认。恢复后自动刷新。</p><button id="tryRead">重新连接</button>'
  main.before(box);$('tryRead').onclick=()=>refreshShop(true)
 }
}
let again=false
async function refreshShop(force=false){
 if(checking){again=again||force;return}
 checking=true
 try{
  const v=await api(document.body.classList.contains('oldService')?'read':'status',{shop:sid}).catch(e=>{
   // 旧进程按请求读取前端文件，重启前仍能通过原只读接口查版。
   if(/暂无权限|重新选择可访问|请在摊主电脑本机管理/.test(e.message))return api('read',{shop:sid})
   throw e
  })
  if(!v.live)throw Error('此店未发布或已撤下')
  if(!shown||shown.rev!==v.rev){
   const s=await api('read',{shop:sid})
   const oldRev=shown?.rev||cache.get(cartKey)?.rev
   shown=s;paused=false
   guest(s,oldRev)
  }
  if(shown.rev===v.rev)showStock(shown,v.questions)
  paused=false;main.hidden=false;$('outage')?.remove()
  nav.innerHTML='<span class="live">价目已核对 · V'+shown.rev+'</span>'
 }catch(e){
  if(/撤下/.test(e.message)){
   shown=null;paused=false;cache.put(cartKey,null);$('outage')?.remove();main.hidden=false
   if(!$('closed')){
    document.title='暂停营业 · 江风市集'
    nav.innerHTML='';main.innerHTML='<section id="closed"><h1>店铺已撤下</h1><p>原码暂停使用，选购清单和问答已失效。摊主重新发布后可用原码查看。</p><button id="checkAgain">重新查看</button></section>'
    $('checkAgain').onclick=()=>refreshShop(true)
   }
  }else pauseGuest()
 }finally{
  checking=false
  if(again){again=false;refreshShop(true)}
 }
}
function watchShop(){
 document.body.classList.add('guest')
 refreshShop()
 setInterval(()=>{if(!document.hidden)refreshShop()},3000)
 window.addEventListener('offline',pauseGuest)
 window.addEventListener('online',()=>refreshShop(true))
 window.addEventListener('pageshow',e=>{if(e.persisted)refreshShop(true)})
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshShop(true)})
}

function guest(s,oldRev){
 const ds=s.sample||s.demoAI,choices=ds?[s.products[0].name+'多少钱？','每种各买一件多少钱？','怎么取货？']:['几点营业','怎么取货',s.products[0].name+'多少钱']
 document.title=s.name+' · 江风市集'
 document.body.classList.add('guest')
 main.innerHTML=(oldRev&&oldRev!==s.rev?'<div class="update" role="alert">店铺已更新至 V'+s.rev+'，旧版试算和对话已失效。请核对新价后再选购。</div>':'')+'<div class="shopGrid">'+storeView(s,true)+'<section class="questions" id="askShop"><div class="row between"><h2>问问这家店</h2><button id="clear" class="plain">清空对话</button></div>'+
 (ds?'<div class="modes"><button id="ai">DeepSeek 对话</button><button id="local" class="soft">本地查询</button></div><label class="consent" id="policy"><input type="checkbox" id="agree"> 我只输入虚构问题，同意将问题、虚构商品与店务（不含地址和地图）、选购清单与最近三轮对话发给 DeepSeek。请勿输入个人信息。</label>':'')+
 '<small id="modeHint"></small><div role="log" id="thread" aria-label="对话记录"></div><div class="quick">'+choices.map((v,i)=>'<button id="q'+i+'" class="soft">'+esc(v)+'</button>').join('')+'</div><div class="askRow"><input id="q" aria-label="你的问题" placeholder="问商品、价格或取货时间" enterkeyhint="send" maxlength="100"><button id="send">发送</button></div><div id="answer" role="status"></div><div class="row" id="recovery"></div></section></div>'
 guestMap(s)
 const section=$('askShop'),cart=basket(s)
 stockControl(s)
 const recent=()=>section.isConnected&&s===shown
 if(oldRev&&oldRev!==s.rev)scrollTo(0,0)
 let ai=ds,turn='',busy=false,lastTopic=''
 $('cartAsk').onclick=()=>{
  if(busy||paused)return
  if(!ai)mode(true)
  $('q').value='我选购清单里的商品一共多少钱？怎么取货？'
  $('askShop').scrollIntoView({block:'start'});$($('agree')?.checked?'q':'agree').focus()
  note('请核对问题后点发送。')
 }
 const mode=(v)=>{
  if(!ai&&v&&$('q').value){$('q').value='';$('q').placeholder='请重新输入非敏感虚构问题'}
  $('recovery').replaceChildren();ai=v
  if(ds){$('ai').className=v?'':'soft';$('local').className=v?'soft':'';$('policy').hidden=!v;$('ai').setAttribute('aria-pressed',v);$('local').setAttribute('aria-pressed',!v)}
  $('modeHint').textContent=v?'尚未请求 DeepSeek。授权后可连续追问，15 分钟后上下文过期。':'本地查询 · 按当前商品和店务核对，未调用 DeepSeek。'
  $('answer').textContent='';$('q').maxLength=v?100:60
  if(!v){if(ds)$('agree').checked=false}
  const local=['摊位在哪','怎么取货',s.products[0].name+'多少钱']
  ;(v?choices:local).forEach((x,i)=>$('q'+i).textContent=x)
 }
 mode(ds)
 if(ds){$('ai').onclick=()=>mode(true);$('local').onclick=()=>mode(false);$('agree').onchange=()=>{$('answer').textContent=$('agree').checked?'已同意，可发送虚构问题。':'已关闭授权。';$('policy').classList.remove('warn')}}
 const note=t=>{$('answer').textContent=t;$('answer').scrollIntoView({block:'nearest'})}
 const lock=v=>{busy=v;document.querySelectorAll('.questions button, .questions input').forEach(b=>b.disabled=v)}
 $('clear').onclick=async()=>{
  lock(true)
  try{if(ds&&turn)await api('forget',{shop:sid,rev:s.rev});if(!recent())return;turn='';lastTopic='';$('recovery').replaceChildren();$('thread').replaceChildren();$('q').value='';note('已清空，可以重新提问。')}
  catch(e){if(recent())note(e.message+' 清空失败，请重试。')}finally{if(recent())lock(false)}
 }
 const ask=async()=>{
  if(busy)return
  $('recovery').replaceChildren()
  const question=$('q').value.trim()
  if(!question){$('q').focus();return note('请输入问题，或点选常用问题。')}
  if(ai&&(!Rules08.safe(question)||question.includes(s.address)))return note('请移除摊位地址、定位、联系方式和个人信息，问题未发送。')
  if(ai&&!$('agree').checked){$('policy').classList.add('warn');$('agree').focus();return note('还未发送。请先勾选虚构资料授权，或切换本地查询。')}
  lock(true);note(ai?'DeepSeek 正在核对商品与店务…':'正在查询…')
  try{
   const items=ai?await cart.items():[]
   if(!recent()||paused)return
   const r=await api(ai?'chat':'ask',{shop:sid,question,rev:s.rev,...(ai?{fictional:true,turn,cart:items}:{lastTopic})})
   if(!recent())return
   if(r.rev!==s.rev)return refreshShop(true)
   const msg=document.createElement('article')
   const caption=ai?'DeepSeek · '+r.meta.model+' · '+(r.meta.ms/1000).toFixed(1)+' 秒'+(r.context?' · 续问':''):'本地查询'
   const sourceNote=ai?(r.answer.includes('〔摊位〕')?' · 本店补充位置':r.cards?.length?' · 本店复算':''):''
   msg.innerHTML='<p class="mine">'+esc(question)+'</p><div class="reply"><small>'+esc(caption+sourceNote)+' · V'+r.rev+'</small><p>'+esc(r.answer)+'</p>'+(r.cards?.length?'<div class="calc">'+r.cards.map(esc).join('<br>')+'</div>':'')+(r.sources?.length?'<small>依据　'+r.sources.map(esc).join(' · ')+'</small>':'')+'</div>'
   if(!ai)lastTopic=r.topic||''
   else $('modeHint').textContent='已收到 DeepSeek 答复 · 本轮使用 '+r.context+' 轮历史。'
   if(s.point&&r.answer.includes('〔摊位〕')){
    const jump=document.createElement('button');jump.className='soft';jump.textContent='查看摊位地图'
    jump.onclick=()=>$('place')?.scrollIntoView({block:'center'})
    msg.querySelector('.reply').append(jump)
   }
   if(r.items?.length){
    const take=document.createElement('button');take.className='soft adopt';take.textContent='用这次回答更新试算单'
    take.onclick=async()=>{if(!recent()||busy)return;await cart.apply(r.items);if(recent())$('basket').scrollIntoView({block:'center'})}
    msg.querySelector('.reply').append(take)
   }
   $('thread').append(msg);$('q').value='';if(ai)turn=r.turn;$('answer').textContent=''
   msg.scrollIntoView({block:'nearest'})
  }catch(e){
   if(!recent())return
   if(/撤下|店铺已更新|价格已更新/.test(e.message))return refreshShop(true)
   if(e.message.includes('对话已过期'))turn=''
   const fallback=ai&&!/个人信息|不能改价|未发送|虚构问题/.test(e.message)
   if(fallback)$('modeHint').textContent='DeepSeek 本轮未成功，未自动切换或修改清单。'
   $('answer').textContent=(fallback?'本轮没有获得可用的 AI 回答。':'')+e.message+' 问题已保留。'
   $('recovery').innerHTML='<button id="retryAsk" class="soft">重新发送</button>'+(fallback?'<button id="useLocal">改用本地查询</button>':'')
   $('retryAsk').onclick=ask
   if(fallback)$('useLocal').onclick=()=>{mode(false);note('已切换至本地。可点商品问价，合计请查看选购清单。');$('q').focus()}
   $('recovery').scrollIntoView({block:'nearest'})
  }finally{if(recent())lock(false)}
 }
 for(let i=0;i<3;i++)$('q'+i).onclick=e=>{$('q').value=e.currentTarget.textContent;ask()}
 $('q').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing&&e.keyCode!==229)ask()}
 $('send').onclick=ask
}
async function boot(){
 if(sid)return watchShop()
 try{await home();sellerInbox()}catch(e){
  main.innerHTML='<section><h2>工作台未能打开</h2><p>'+esc(e.message)+'</p><button id="again">重试</button></section>'
  bind('again',boot)
 }
}
boot()
