'use strict'
const $=id=>document.getElementById(id), main=$('main'), nav=$('nav')
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
const info=(text='')=>{$('msg').textContent=text}
const api=async(op,body={})=>{
 let res
 const ac=new AbortController(),timer=setTimeout(()=>ac.abort(),op==='chat'?40000:op==='status'?4800:16000)
 try{res=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...body,op}),signal:ac.signal})}
 catch{throw Error('连接中断，请检查本地服务。恢复后可重试。')}
 finally{clearTimeout(timer)}
 if(res.headers.get('X-Jiangfeng-Release')!=='09'){
  document.body.classList.add('oldService')
  info('当前仍为旧版服务。请摊主在方便时重启，库存询问和新版保护才会生效。')
 }
 let json
 try{json=await res.json()}catch{throw Error('服务未返回完整结果，请重试。')}
 if(json.issues)throw Object.assign(Error('请修正标出的项目。'),{issues:json.issues})
 if(!res.ok)throw Error(json.error)
 return json
}
const bind=(id,fn)=>{$(id).onclick=async e=>{
 const el=e.currentTarget
 el.disabled=true
 try{info();await fn(e)}catch(e){info(e.message)}finally{el.disabled=false}
}}
const download=(data,type,name)=>{
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([data],{type}));a.download=name;a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
window.addEventListener('unhandledrejection',e=>info(e.reason.message||'操作失败，请重试'))


async function localVoice(status,seconds,auth={}){
 if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)throw Error('本页无法访问麦克风，请用本机浏览器打开。')
 let stream,ctx,levelTimer,limit,ended=false,permitTimer,manual
 const controls=document.createElement('div')
 controls.className='listening';controls.innerHTML='<div class="voiceTrack" aria-hidden="true"><i></i></div><span>准备录音</span><button type="button" class="soft">说完了，立即识别</button>'
 const [bar,count,finish]=[controls.querySelector('i'),controls.querySelector('span'),controls.querySelector('button')]
 status.after(controls);finish.disabled=true
 status.textContent='等待浏览器允许麦克风。若没有弹窗，请点地址栏的网站权限。'
 try{
  const access=navigator.mediaDevices.getUserMedia({audio:{channelCount:1}})
  access.then(s=>{if(ended)s.getTracks().forEach(t=>t.stop())},()=>{})
  stream=await Promise.race([access,new Promise((_,reject)=>{permitTimer=setTimeout(()=>reject(Error('等待麦克风授权超时，请重新开始。')),18000)})])
  clearTimeout(permitTimer)
  if(!status.isConnected)throw Error('已切换页面，录音已取消。')
  ctx=new AudioContext();await ctx.resume()
  const analyser=ctx.createAnalyser();analyser.fftSize=1024
  const signal=ctx.createMediaStreamSource(stream);signal.connect(analyser)
  const frame=new Float32Array(analyser.fftSize)
  const rec=new MediaRecorder(stream),parts=[]
  const ready=new Promise((resolve,reject)=>{rec.ondataavailable=e=>parts.push(e.data);rec.onstop=resolve;rec.onerror=()=>reject(Error('录音中断，请重试。'))})
  rec.start();const started=performance.now()
  status.textContent='正在录音。请说话，说完可以提前结束。'
  const stop=()=>{if(rec.state!=='inactive')rec.stop()}
  let peak=0
  const update=()=>{
   if(!status.isConnected){stop();return}
   analyser.getFloatTimeDomainData(frame)
   const level=Math.sqrt(frame.reduce((s,n)=>s+n*n,0)/frame.length)
   peak=Math.max(level,peak)
   bar.style.width=Math.min(100,level*900)+'%'
   const elapsed=performance.now()-started
   count.textContent='还剩 '+Math.max(0,Math.ceil(seconds-elapsed/1000))+' 秒　'+(peak<.003?'等你开口':'已收到声音')
   finish.disabled=elapsed<520
  }
  finish.onclick=stop;update();levelTimer=setInterval(update,100);limit=setTimeout(stop,seconds*1000)
  await ready;clearInterval(levelTimer);clearTimeout(limit);stream.getTracks().forEach(t=>t.stop())
  controls.remove()
  if(!status.isConnected)throw Error('已取消。')
  status.textContent='录音结束，正在本机识别…'
  const decoded=await ctx.decodeAudioData(await new Blob(parts).arrayBuffer())
  const samples=decoded.getChannelData(0)
  if(!samples.some(n=>Math.abs(n)>.006))throw Error('没有录到声音，请检查麦克风是否静音。')
  return await recognize(decoded,auth)
 }catch(e){
  throw Error(({NotAllowedError:'未授权录音，请使用键盘。',NotFoundError:'未找到麦克风。',NotReadableError:'麦克风被占用，请关闭其他录音程序。'})[e.name]||e.message)
 }finally{
  ended=true;clearTimeout(permitTimer);clearTimeout(limit);clearInterval(levelTimer)
  stream?.getTracks().forEach(t=>t.stop());controls.remove();if(ctx)await ctx.close()
 }
}
async function recognize(decoded,auth){
 const engine=new OfflineAudioContext(1,Math.ceil(decoded.duration*16000),16000)
 const source=engine.createBufferSource();source.buffer=decoded;source.connect(engine.destination);source.start()
 const pcm=(await engine.startRendering()).getChannelData(0)
 const bytes=new Uint8Array(44+2*pcm.length),v=new DataView(bytes.buffer)
 const put=(offset,label)=>bytes.set(new TextEncoder().encode(label),offset)
 const num=(offset,x)=>v.setUint32(offset,x,true)
 put(0,'RIFF');num(4,bytes.length-8);put(8,'WAVEfmt ');num(16,16);num(20,65537);num(24,16000);num(28,32000);num(32,1048578);put(36,'data');num(40,2*pcm.length)
 pcm.forEach((sample,i)=>v.setInt16(44+2*i,Math.round(Math.min(1,Math.max(-1,sample))*32767),true))
 let data=''
 for(let i=0;i<bytes.length;i+=4096)data+=String.fromCharCode(...bytes.subarray(i,i+4096))
 return api('voice',{...auth,wave:btoa(data)})
}

function sellerInbox(){
 const holder=document.createElement('div')
 holder.id='inbox';holder.setAttribute('aria-live','polite')
 main.before(holder)
 let last='',polling=false,replying=false
 async function poll(){
  if(!holder.isConnected||document.hidden||polling||replying||document.body.classList.contains('oldService'))return
  polling=true
  try{
   const {pending,assisting}=await api('inbox',{scope:state.identity.scope})
   if(replying||last===JSON.stringify([pending,assisting]))return
   last=JSON.stringify([pending,assisting])
   holder.replaceChildren()
   if(assisting?.length){const badge=document.createElement('div');badge.className='update';badge.textContent='协助回复库存 · '+assisting.join('、')+'　仅可回复，不能管理店铺。';holder.append(badge)}
   if(!pending.length)return
   const box=document.createElement('section')
   box.innerHTML='<h2>顾客正在问库存 · '+pending.length+'</h2><small>仅回复给提问的浏览器。请先核实，不预留、不下单。15 分钟或更新版次后失效。</small>'
   for(const q of pending){
    const row=document.createElement('div');row.className='stockRow'
    row.innerHTML='<div><b>'+esc(q.store)+' · '+esc(q.name)+'</b><small>V'+q.rev+'　'+new Date(q.created).toLocaleTimeString('zh-CN')+'　还有货吗？</small></div>'
    for(const reply of ['目前有货','暂时售罄','请到摊位确认']){
     const button=document.createElement('button')
     button.className='soft';button.textContent=reply
     button.onclick=async()=>{
      if(replying)return
      replying=true
      try{
       await api('reply',{shop:q.shop,rev:q.rev,id:q.id,reply})
       info(q.name+' · 已向提问顾客回复“'+reply+'”。')
      }catch(e){info(e.message)}
      finally{replying=false;poll()}
     }
     row.append(button)
    }
    box.append(row)
   }
   holder.append(box)
  }catch(e){
   if(last&&last!=='[[],[]]'){holder.textContent='暂时无法读取库存询问，连接恢复后自动重试。';last=''}
  }finally{polling=false}
 }
 poll();setInterval(poll,3000)
}
function stockControl(store){
 if(store.sample||document.body.classList.contains('oldService'))return
 const box=document.createElement('div')
 box.className='stockControl'
 box.innerHTML='<details><summary>向摊主询问库存</summary><small>选择商品后只向本店发送“还有货吗？”。摊主或其库存搭档可回复。无需联系方式，不下单、不预留。自提问起 15 分钟内可看回复，店铺更新后失效。</small><div class="stockRow"><select aria-label="要询问的商品" id="stockProduct">'+store.products.map((v,i)=>'<option value="'+(i+1)+'">'+esc(v.name)+'</option>').join('')+'</select><button class="soft" id="inquire">询问摊主</button></div></details><div id="stockStatus" role="status"></div>'
 $('basket').append(box)
 bind('inquire',async()=>{
  const product=Number($('stockProduct').value)
  const result=await api('stock',{shop:store.shop,rev:store.rev,product})
  if(box.isConnected)showStock(store,result.questions)
 })
}
function showStock(store,questions){
 const area=$('stockStatus')
 if(!area||!questions)return
 const result=questions.map(v=>store.products[v.product-1].name+'　'+(v.reply?(v.responder||'摊主')+'回复 · '+v.reply+'（'+new Date(v.answered).toLocaleTimeString('zh-CN')+'）':'已询问，等待摊主回复')).join('\n')
 if(result!==area.textContent)area.textContent=result
}
