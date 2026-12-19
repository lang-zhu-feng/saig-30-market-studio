
const {execFile}=require('node:child_process'),path=require('node:path')
let busy=false
module.exports=async function recognize(body,check){
 check(!busy,'识别器繁忙，请稍后重试。')
 check(process.platform==='win32','此入口需要 Windows 中文语音包。')
 const wav=Buffer.from(body.wave,'base64')
 check(wav.length>=44&&wav.length<=450000&&wav.toString('ascii',0,4)==='RIFF'&&wav.toString('ascii',8,12)==='WAVE','录音不符合本地识别格式。')
 busy=true
 try{
  if(body.engine==='paraformer'){
   const {python}=require('./config.cjs')
   const text=await new Promise((resolve,reject)=>{
    const child=execFile(python,['-I','-B',path.join(__dirname,'recognize.py')],{windowsHide:true,timeout:10000},(err,out)=>err?reject(Error('本机 Paraformer 不可用。请运行“安装依赖与模型.cmd”，或切换到 Windows 中文听写。')):resolve(out.trim()))
    child.stdin.on('error',()=>{});child.stdin.end(wav)
   })
   check(text,'没有听清，请重试。')
   return {text,engine:'Paraformer'}
  }
  const output=await new Promise((resolve,reject)=>{
   const ps=path.join(process.env.SystemRoot,'System32/WindowsPowerShell/v1.0/powershell.exe')
   const job=execFile(ps,['-NoProfile','-NonInteractive','-File',path.join(__dirname,'voice.ps1')],{windowsHide:true,timeout:9500},(err,out)=>err?reject(Error('本地识别失败，请检查 Windows 中文识别包与 PowerShell 脚本权限。')):resolve(out))
   job.stdin.on('error',()=>{});job.stdin.end(wav.toString('base64'))
  })
  const [encoded,confidence]=output.trim().split('|')
  check(encoded&&Number.isFinite(+confidence),'没有听清，请重试或改用键盘。')
  return {engine:"Windows",text:Buffer.from(encoded,'base64').toString(),confidence:+confidence}
 }finally{busy=false}
}
