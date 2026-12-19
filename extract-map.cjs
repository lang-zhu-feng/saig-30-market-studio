// 读取本地 OpenFreeMap 矢量瓦片，只提取道路、建筑轮廓、水体、公园和路名。
// 数据 © OpenStreetMap contributors (ODbL) · OpenFreeMap © OpenMapTiles
const fs=require('node:fs')
function fields(b,packed=false){
 let i=0,out=[]
 const n=()=>{let v=0,m=1,t;do{if(i>=b.length)throw Error('数据不完整');t=b[i++];v+=(t&127)*m;m*=128}while(t>127);return v}
 while(i<b.length){
  if(packed){out.push(n());continue}
  const tag=n(),k=tag>>3,kind=tag&7
  let v
  if(!kind)v=n()
  else if(kind===2){let size=n();v=b.subarray(i,i+size);i+=size}
  else if(kind===1)i+=8
  else if(kind===5)i+=4
  else throw Error('瓦片格式错误')
  ;(out[k]??=[]).push(v)
 }
 return out
}
const data=[]
for(const name of process.argv.slice(2)){
 let buf=fs.readFileSync(name)
 if(buf[0]===31)buf=require('node:zlib').gunzipSync(buf)
 const [,tx,ty]=name.match(/(\d+)_(\d+)\.pbf$/)||[0,13393,6728]
 for(const raw of fields(buf)[3]){
  const layer=fields(raw),type=layer[1][0].toString()
  if(!['transportation','transportation_name','water','building','park','landcover'].includes(type))continue
  const keys=(layer[3]||[]).map(k=>k.toString()),values=(layer[4]||[]).map(v=>fields(v)[1]?.[0]?.toString()),size=layer[5][0]
  for(const f of layer[2]||[]){
   const v=fields(f),tags=fields(v[2]?.[0]||[],true),props={}
   for(let i=0;i<tags.length;i+=2)props[keys[tags[i]]]=values[tags[i+1]]
   const geom=fields(v[4][0],true),zig=x=>(x>>>1)^-(x&1)
   let x=0,y=0,pts=[]
   const flush=()=>{
    if(pts.length<4)return
    const label=type==='transportation_name'?(props['name:zh']||props.name):''
    const kind={transportation:'r',transportation_name:'n',water:'w',building:'b',park:'p',landcover:'p'}[type]
    if(kind==='n'&&!label)return
    data.push([kind,kind==='r'?props.class:label,pts])
   }
   for(let i=0;i<geom.length;){
    const cmd=geom[i++],op=cmd&7
    if(op===7)continue
    for(let j=0;j<cmd>>3;j++){
     if(op===1){flush();pts=[]}
     x+=zig(geom[i++]);y+=zig(geom[i++])
     pts.push(Math.round((+tx-13393+x/size)*8192),Math.round((+ty-6728+y/size)*8192))
    }
   }
   flush()
  }
 }
}
const names=data.filter(v=>v[0]==='n')
console.log('要素',data.length,'路名',names.length,[...new Set(names.map(v=>v[1]))].slice(0,60))
for(const [,n,a] of names.filter(v=>v[1].includes('黎黄陂')))console.log(n,a)
fs.writeFileSync('web08/streets.json',JSON.stringify(data))
