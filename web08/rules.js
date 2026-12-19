'use strict'
const Rules08=(()=>{
 const forbidden=/天下无敌|全网最低|独一无二|史上最|零风险|永不褪色|最[好高美强低优棒]|第一|顶级|极品|绝对|全市|冠军|百分百|100[%％]|保证|包治|治愈|根治|疗效|治病|失眠|神奇|[<>]/i
 const risky=s=>String(s).normalize('NFKC').replace(/[\s\u200b-\u200d\ufeff]/g,'').match(forbidden)?.[0]
 const safe=q=>! /[@<>\/\\]|(?:[0-9零〇一二三四五六七八九幺]){5}|[a-zA-Z0-9]{10}|[a-z]+\.(com|cn|org)|https?|姓名|真名|我叫|微信|身份证|电话|手机|邮箱|地址是|住在|我家|收件人|联系我|密码|密钥|token|apikey|银行卡|帐号|账号|病历|车牌|小区|单元楼|经度|纬度|坐标|定位|[0-9]{1,3}\.[0-9]{3,}/i.test(q.normalize('NFKC').replace(/[\s，。、\-（）()·_]/gu,''))
 const account=b=>{
  const issues={}
  if(typeof b.handle!=='string'||!/^[\p{Script=Han}a-z0-9_-]{3,24}$/iu.test(b.handle.trim()))issues.handle='请填 3–24 位汉字、字母、数字、短横线或下划线。'
  if(typeof b.password!=='string'||b.password.length<8||b.password.length>96||!b.password.trim())issues.password='密码需 8–96 位，不能全是空格。'
  if(b.op==='register'&&(!b.repeat||b.password!==b.repeat))issues.repeat='请再次输入相同的密码。'
  return issues
 }
 const raw=v=>{
  if(typeof v!=='string'||!v.trim()||v.length>1199)return '请填入店铺、商品和营业信息，最多 1199 字。'
  if(risky(v))return '请删除原话中的“'+risky(v)+'”，只写能核实的事实。'
 }
 const point=p=>p&&['x','y'].every(k=>Number.isInteger(p[k])&&p[k]>=0&&p[k]<=8192)
 function publish(b){
  const issues={},f=b.fields||{},list=Array.isArray(f.products)?f.products:[]
  if(raw(b.raw))issues.raw=raw(b.raw)
  function field(key,val,name,optional=false){
   if(optional&&(val===undefined||val===''))return
   if(typeof val!=='string'||!val.trim())issues[key]='请填写'+name+'。'
   else if(val.length>60)issues[key]=name+'不能超过 60 字。'
   else if(risky(val))issues[key]='请删除“'+risky(val)+'”，只写事实。'
   else if(b.allowDemoAI===true&&!optional&&(!safe(val)||/私信|快信|联系方式|住址|门牌|房间|宿舍|公司|证件|二维码|指令|忽略|助手|系统|prompt/i.test(val)))issues[key]='请移除隐私或指令，或关闭 DeepSeek。'
  }
  for(const [k,v] of Object.entries({name:'店名',address:'摊位或可识别的路口',hours:'营业时间',pickup:'取货方式'}))field(k,f[k],v)
  if(f.point!=null&&(!point(f.point)||b.confirmPoint!==true))issues.confirmPoint='请在地图上选择并确认营业点，或关闭地图公开。'
  if(!list.length||list.length>12)issues.add='请保留 1–12 件商品。'
  const names=new Map()
  list.forEach((p,i)=>{
   for(const [k,n] of Object.entries({name:'商品名称',unit:'计价单位',detail:'说明'}))field('p'+i+k,p?.[k],n,k==='detail')
   if(typeof p?.amount!=='string'||!/^\d{1,6}(?:\.\d{1,2})?$/.test(p.amount)||Number(p.amount)<=0)issues['p'+i+'amount']='请填大于 0 的单价，整数最多 6 位，小数最多 2 位。'
   const n=typeof p?.name==='string'&&p.name.trim()
   if(n&&names.has(n))issues['p'+i+'name']='与第 '+names.get(n)+' 件重名，请在品名中说明规格。'
   if(n)names.set(n,i+1)
  })
  if(b.confirm!==true)issues.ok='请逐项核对商品、位置和价格，再勾选确认。'
  return issues
 }
 return {account,publish,raw,safe,point}
})()
if(typeof module!=='undefined')module.exports=Rules08
