'use strict'
// 本地矢量底图，Web Mercator 14/13393/6728。设备坐标仅存在于当前地图闭包。
const MarketMap=(()=>{
 let source
 const size=8192,mid=[5510,4440],rad=Math.PI/180
 function gps({x,y}){
  return {lon:(13393+x/size)/16384*360-180,lat:Math.atan(Math.sinh(Math.PI*(1-2*(6728+y/size)/16384)))/rad}
 }
 function pixel(lat,lon){
  return {x:((lon+180)/360*16384-13393)*size,y:((1-Math.asinh(Math.tan(lat*rad))/Math.PI)/2*16384-6728)*size}
 }
 function meters(a,b){
  const w=Math.sin((a.lat-b.lat)*rad/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin((a.lon-b.lon)*rad/2)**2
  return Math.round(12742000*Math.asin(Math.sqrt(Math.min(1,w))))
 }
 const inside=p=>p&&p.x>=0&&p.x<=size&&p.y>=0&&p.y<=size
 const coord=p=>{const g=gps(p);return g.lon.toFixed(5)+','+g.lat.toFixed(5)}
 const label=d=>d<1000?d+' 米':(d/1000).toFixed(2)+' 公里'
 function mount(root,point,onChange){
  const edit=!!onChange
  let pin=point||null,origin=null,guide=null,scale=.24,cx=pin?.x??mid[0],cy=pin?.y??mid[1],roads,down,geoSeq=0
  root.innerHTML='<div class="row between"><b>'+(edit?'营业点 · 选填':'摊主公开的营业点')+'</b>'+(edit?'<button id="noPoint" class="plain" type="button">关闭地图公开</button>':'<button id="resetOrigin" class="plain">清除起点</button>')+'</div>'+
   '<small>'+(edit?'拖动或缩放地图，点选营业摊位。定位只用来找附近街道，不会代你选点。':'点地图手选起点，或主动定位测距。起点仅在此页面使用。')+'</small>'+
   '<div class="mapStage"><canvas id="marketCanvas" tabindex="0" aria-label="黎黄陂路街区地图，方向键移动，回车选择中心"></canvas><div class="mapControls"><button type="button" id="zin" aria-label="放大地图">＋</button><button type="button" id="zout" aria-label="缩小地图">−</button></div></div>'+
   '<div class="credit">武汉 · 黎黄陂路街区　<a target="_blank" rel="noreferrer" href="https://openfreemap.org/">OpenFreeMap</a> © <a href="https://openmaptiles.org/" target="_blank" rel="noreferrer">OpenMapTiles</a> © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap 贡献者</a> · ODbL</div>'+
   '<div class="row mapActions"><button class="soft" id="locate" type="button">'+(edit?'定位附近街道':'用我的位置测距')+'</button><button type="button" class="plain" id="recenter">'+(edit?'回到选点':'回到摊位')+'</button></div>'+
   '<div role="status" id="mapResult"></div><div role="alert" id="mapHint"></div><button type="button" id="retryMap" class="soft" hidden>重新加载底图</button>'+
   (edit?'<label class="pointCheck"><input type="checkbox" id="confirmPoint"> 确认这是公开营业点，位置与摊位文字一致</label>':'<a id="route" target="_blank" rel="noopener noreferrer">打开高德地图导航 ↗</a><small>仅向高德打开摊位终点，请在地图中选择路线。直线距离按球面估算，非步行里程。</small>')
  const find=id=>root.querySelector('#'+id)
  const canvas=find('marketCanvas'),ctx=canvas.getContext('2d'),hint=find('mapHint')
  if(!edit)find('route').href='https://uri.amap.com/marker?position='+coord(pin)+'&coordinate=wgs84&name='+encodeURIComponent('营业摊位')+'&src=jiangfeng'
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
  let width,height
  const screen=(x,y)=>[(x-cx)*scale+width/2,(y-cy)*scale+height/2]
  function draw(){
   if(!root.isConnected||!roads)return
   width=canvas.clientWidth;height=canvas.clientHeight
   if(!width||!height)return
   const ratio=Math.min(3,devicePixelRatio||1)
   canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);ctx.scale(ratio,ratio)
   const padX=Math.min(size/2,width/2/scale),padY=Math.min(size/2,height/2/scale)
   cx=clamp(cx,padX,size-padX);cy=clamp(cy,padY,size-padY)
   ctx.fillStyle='#f1efe6';ctx.fillRect(0,0,width,height)
   ctx.lineJoin='round';ctx.lineCap='round'
   const line=pts=>{ctx.beginPath();for(let i=0;i<pts.length;i+=2)ctx.lineTo(...screen(pts[i],pts[i+1]))}
   for(const [kind,color] of [['p','#c7e3bd'],['b','#e1ddd2'],['w','#afd6e7']]){
    ctx.fillStyle=color
    for(const [k,,pts] of roads)if(k===kind){line(pts);ctx.fill()}
   }
   for(const outline of [true,false]){
    for(const [k,n,pts] of roads){
     if(k!=='r')continue
     const big=/^(primary|secondary|trunk|tertiary|motorway)$/.test(n)
     ctx.lineWidth=(big?11:n==='path'?3:6)*Math.sqrt(scale/.24)+(outline?2:0)
     ctx.strokeStyle=outline?'#d2cdbc':big?'#ffdb92':'#fff'
     line(pts);ctx.stroke()
    }
   }
   ctx.textAlign='center';ctx.textBaseline='middle'
   const used=[],done=new Set()
   const text=(v,x,y,ink='#405555')=>{ctx.lineWidth=3;ctx.strokeStyle='#fff';ctx.strokeText(v,x,y);ctx.fillStyle=ink;ctx.fillText(v,x,y)}
   for(const [k,n,pts] of roads){
    if(k!=='n'||done.has(n)||n.length>12)continue
    let best=0,pos
    for(let i=2;i<pts.length;i+=2){
     const [x,y]=screen(pts[i],pts[i+1]),[a,b]=screen(pts[i-2],pts[i-1])
     const len=Math.hypot(a-x,b-y)
     for(const f of [.5,.25,.75]){
      const tx=x+(a-x)*f,ty=y+(b-y)*f
      if(tx<30||ty<20||tx>width-36||ty>height-22||used.some(([u,v])=>Math.abs(u-tx)<65&&Math.abs(v-ty)<35))continue
      if(len>best){best=len;pos=[tx,ty,Math.atan2(y-b,x-a)]}
     }
    }
    if(!pos||best<13&&n!=='黎黄陂路')continue
    let [x,y,t]=pos
    done.add(n);used.push(pos);ctx.save();ctx.translate(x,y)
    if(Math.abs(t)>Math.PI/2)t+=Math.PI
    ctx.rotate(t);ctx.font=n==='黎黄陂路'?'bold 14px Microsoft YaHei':'12px Microsoft YaHei';text(n,0,0,n==='黎黄陂路'?'#8f411d':'#495955');ctx.restore()
   }
   const marker=(v,color,title)=>{
    if(!inside(v))return
    const [x,y]=screen(v.x,v.y)
    ctx.fillStyle=color;ctx.strokeStyle='white';ctx.lineWidth=3
    ctx.beginPath();ctx.arc(x,y,7,0,Math.PI*2);ctx.fill();ctx.stroke()
    ctx.font='bold 13px Microsoft YaHei';text(title,x,y-17,color)
   }
   if(origin&&pin&&inside(origin)){
    ctx.save();ctx.setLineDash([4,5]);ctx.lineWidth=2;ctx.strokeStyle='#235bad'
    line([pin.x,pin.y,origin.x,origin.y]);ctx.stroke();ctx.restore()
   }
   if(document.activeElement===canvas){ctx.strokeStyle='#153c33';ctx.lineWidth=2;ctx.beginPath();ctx.arc(width/2,height/2,10,0,Math.PI*2);ctx.stroke()}
   marker(origin||guide,'#174da1',guide?'定位参考':'起点');marker(pin,'#b43116',edit?'营业点':'摊位')
   ctx.font='bold 12px sans-serif';text('北 ↑',23,16)
   const m=scale<.22?100:scale>.45?20:50
   const pixels=scale*1000*m/meters(gps({x:cx,y:cy}),gps({x:cx+1000,y:cy}))
   ctx.fillStyle='#223b37';ctx.fillRect(12,height-10,pixels,2);text(m+' 米',12+pixels/2,height-20)
  }
  function status(){
   find('mapResult').textContent=edit?(pin?'待公开营业点 · '+coord(pin)+'（WGS84）':'尚未选点，仅显示文字地址。'):
    origin?'到摊位直线约 '+label(meters(origin.gps||gps(origin),gps(pin)))+' · '+origin.source:'红点为营业摊位，尚未选择起点。'
   if(edit){find('confirmPoint').parentElement.hidden=!pin;find('noPoint').disabled=!pin}
   draw()
  }
  function choose(p){
   if(!roads||!inside(p))return
   geoSeq++;hint.textContent='';guide=null
   if(edit){pin=p;find('confirmPoint').checked=false;onChange(p)}
   else origin={...p,source:'手选起点'}
   status()
  }
  function center(p){cx=p?.x??mid[0];cy=p?.y??mid[1];draw()}
  if(edit)find('noPoint').onclick=()=>{geoSeq++;pin=null;guide=null;find('confirmPoint').checked=false;hint.textContent='已关闭。确认发布后，顾客页移除旧点。';onChange(null);status()}
  else find('resetOrigin').onclick=()=>{geoSeq++;origin=null;hint.textContent='';status()}
  find('zin').onclick=()=>{scale=Math.min(.88,scale*1.45);draw()}
  find('zout').onclick=()=>{scale=Math.max(.105,scale/1.45);draw()}
  find('recenter').onclick=()=>center(pin)
  canvas.onpointerdown=e=>{if(e.isPrimary){down=[e.clientX,e.clientY,cx,cy];canvas.setPointerCapture(e.pointerId)}}
  canvas.onpointermove=e=>{if(down&&e.isPrimary){cx=down[2]+(down[0]-e.clientX)/scale;cy=down[3]+(down[1]-e.clientY)/scale;draw()}}
  canvas.onpointercancel=()=>down=null
  canvas.onpointerup=e=>{
   if(!down||!e.isPrimary)return
   const tap=Math.hypot(e.clientX-down[0],e.clientY-down[1])<6;down=null
   if(!tap)return
   const box=canvas.getBoundingClientRect()
   choose({x:Math.round(cx+(e.clientX-box.left-width/2)/scale),y:Math.round(cy+(e.clientY-box.top-height/2)/scale)})
  }
  canvas.onfocus=canvas.onblur=draw
  canvas.onkeydown=e=>{
   if(e.key==='Enter'){e.preventDefault();choose({x:Math.round(cx),y:Math.round(cy)});return}
   const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key]
   if(delta){e.preventDefault();cx+=delta[0]*30/scale;cy+=delta[1]*30/scale;draw()}
  }
  find('locate').onclick=()=>{
   const seq=++geoSeq
   const manual=edit?'请直接点地图选择摊位。':'请直接点地图手选起点。'
   if(!window.isSecureContext){hint.textContent='当前为非安全连接，浏览器禁止定位。'+manual;return}
   if(!navigator.onLine){hint.textContent='当前离线，定位可能不可用。'+manual;return}
   if(!navigator.geolocation){hint.textContent='当前浏览器不支持定位。'+manual;return}
   hint.textContent='正在等待一次定位授权…'
   navigator.geolocation.getCurrentPosition(({coords})=>{
    if(seq!==geoSeq||!root.isConnected)return
    const loc={lat:coords.latitude,lon:coords.longitude},p=pixel(loc.lat,loc.lon)
    hint.textContent=inside(p)?'定位精度约 '+Math.round(coords.accuracy)+' 米，请核对街道。':'定位在本街区底图范围外。'+manual
    if(edit){guide=inside(p)?p:null;if(guide)center(p)}
    else origin={...p,gps:loc,source:'设备定位'}
    status()
   },err=>{
    if(seq===geoSeq)hint.textContent=({1:'定位未获允许，可在浏览器设置中重新授权。',2:'无法取得位置，请检查系统定位服务。',3:'定位超时，请重试。'}[err.code]||'无法定位。')+manual
   },{timeout:9000,maximumAge:0,enableHighAccuracy:true})
  }
  async function load(){
   find('retryMap').hidden=true
   try{
    source??=fetch('/streets.json').then(r=>{if(!r.ok)throw Error();return r.json()})
    roads=await source;canvas.dataset.ready='true'
    if(!root.isConnected)return
    roads.sort((a,b)=>Number(b[1]==='黎黄陂路')-Number(a[1]==='黎黄陂路'))
    hint.textContent='';status()
   }catch{source=null;hint.textContent='底图加载失败，请检查与摊主电脑的连接。可先按文字地址查找。';find('retryMap').hidden=false}
  }
  find('retryMap').onclick=load
  const observer=new ResizeObserver(()=>{if(!root.isConnected)observer.disconnect();else draw()})
  observer.observe(canvas);status();load()
 }
 return {mount}
})()
