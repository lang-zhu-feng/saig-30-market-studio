'use strict'
function fieldErrors(root,issues,focus=false){
 for(const e of root.querySelectorAll('.fieldIssue'))e.remove()
 for(const e of root.querySelectorAll('[aria-invalid]')){e.removeAttribute('aria-invalid');e.removeAttribute('aria-describedby')}
 const keys=Object.keys(issues)
 if(!keys.length)return false
 for(const k of keys){
  const el=$(k)
  if(!el||!root.contains(el))continue
  const msg=document.createElement('small')
  msg.className='fieldIssue';msg.id='err-'+k;msg.textContent=issues[k]
  el.setAttribute('aria-invalid','true');el.setAttribute('aria-describedby',msg.id)
  if(el.type==='checkbox')el.parentElement.after(msg)
  else el.after(msg)
 }
 if(focus){
  const first=root.querySelector('[aria-invalid]')
  first?.scrollIntoView({block:'center'});first?.focus({preventScroll:true})
 }
 return true
}
function accountForm(op){
 const register=op==='register'
 const dlg=document.createElement('dialog');dlg.className='account'
 dlg.innerHTML='<form novalidate><div class="row between"><h2>'+(register?'注册摊主账号':'摊主登录')+'</h2><button class="plain" type="button" id="cancelAuth">返回</button></div>'+
 '<p>'+(register?'将本浏览器创建的店铺绑定到新账号。请自行保管密码，无需真实姓名或手机号。':'在摊主电脑上管理自己的店铺，顾客扫码无需登录。')+'</p>'+
 '<label>账号<input id="handle" autocomplete="username" autocapitalize="off" placeholder="3–24 位，支持中文"></label>'+
 '<label>密码<input id="password" autocomplete="'+(register?'new':'current')+'-password" type="password" placeholder="8–96 位"></label>'+
 (register?'<label>确认密码<input type="password" autocomplete="new-password" id="repeat"></label>':'')+
 '<div role="alert" id="authError"></div><div class="row"><button type="submit" id="submitAuth">'+(register?'注册并登录':'登录')+'</button><button id="switchAuth" type="button" class="plain">'+(register?'已有账号，去登录':'注册新账号')+'</button></div></form>'
 document.body.append(dlg);dlg.onclose=()=>dlg.remove();dlg.showModal()
 const read=()=>({op,handle:$('handle').value.trim(),password:$('password').value,repeat:$('repeat')?.value})
 let checked=false
 const form=dlg.querySelector('form')
 $('cancelAuth').onclick=()=>dlg.close()
 $('switchAuth').onclick=()=>{const name=read().handle;dlg.remove();accountForm(register?'login':'register');$('handle').value=name}
 form.oninput=()=>{if(checked)fieldErrors(form,Rules08.account(read()));$('authError').textContent=''}
 form.onsubmit=async e=>{
  e.preventDefault();checked=true
  const body=read()
  if(fieldErrors(form,Rules08.account(body),true))return
  const controls=[...form.elements];controls.forEach(x=>x.disabled=true)
  dlg.oncancel=e=>e.preventDefault()
  try{
   const result=await api(op,body)
   sessionStorage.setItem('jf08welcome',register?'注册成功，已登录。可开始录入或管理原有店铺。':'登录成功，请选择要管理的店铺。')
   location.reload()
  }catch(err){
   controls.forEach(x=>x.disabled=false);dlg.oncancel=null
   $('password').value='';if($('repeat'))$('repeat').value=''
   if(err.issues)fieldErrors(form,err.issues,true)
   $('authError').textContent=(err.issues?'':err.message+' ')+'请重新输入密码。'
  }
 }
}
function accountNav(){
 const account=state.identity?.handle
 const holder=document.createElement('div');holder.className='authNav'
 holder.setAttribute('aria-label','摊主身份')
 if(account){
  holder.innerHTML='<b>'+esc(account)+'</b><button class="plain" id="logout">退出</button>'
  nav.prepend(holder)
  bind('logout',async()=>{
   if(!confirm('退出本机账号？未发布的草稿将从此标签页清除。'))return
   await api('logout')
   for(const key of Object.keys(sessionStorage))if(key.startsWith('jf30:draft:'))sessionStorage.removeItem(key)
   location.reload()
  })
 }else{
  holder.innerHTML='<button class="plain" id="login">登录</button><button class="soft" id="register">注册摊主</button>'
  nav.prepend(holder)
  $('login').onclick=()=>accountForm('login');$('register').onclick=()=>accountForm('register')
 }
}
function guestMap(s){
 if(!s.point)return
 const card=document.createElement('section')
 card.id='place'
 $('basket').after(card)
 const jump=document.createElement('button');jump.className='inverse';jump.id='toMap'
 jump.textContent='查看营业点 · 测距与导航 ↓'
 jump.onclick=()=>card.scrollIntoView({block:'start'})
 document.querySelector('.storefront').append(jump)
 MarketMap.mount(card,s.point)
}

function helperPanel(s,handle){
 const panel=$('helperPanel')
 if(!panel)return
 panel.innerHTML='<summary>库存搭档 · '+(handle?'已授权 '+esc(handle):'未设置')+'</summary><small>仅授予此店库存回复权限，可随时解除。撤店会解除授权。搭档须使用本机独立浏览器账号。</small><label>搭档账号<input id="helperName" autocomplete="off" placeholder="填写已注册的账号"></label><div class="row"><button class="soft" id="addHelper">授权回复库存</button>'+(handle?'<button class="plain" id="removeHelper">解除授权</button>':'')+'</div>'
 $('helperName').oninput=()=>fieldErrors(panel,{})
 async function grant(name){
  if(name!==null&&!name.trim())return fieldErrors(panel,{helperName:'请填写搭档的本机账号。'},true)
  if(name!==null&&!confirm('允许“'+name+'”回复本店的库存询问？'+(handle?'将替换现有搭档。':'')))return
  try{
   const r=await api('helper',{shop:s.shop,rev:s.rev,handle:name,scope:state.identity.scope})
   if(panel.isConnected){helperPanel(s,r.helper);info(name===null?'已解除搭档授权。':'已授权。搭档登录后可在工作台顶部回复库存。')}
  }catch(e){if(e.issues)fieldErrors(panel,e.issues,true);else throw e}
 }
 bind('addHelper',()=>grant($('helperName').value.trim()))
 if(handle)bind('removeHelper',()=>grant(null))
}
