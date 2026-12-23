import React,{useEffect,useRef,useState} from 'react'
import {Leaf,RotateCcw} from 'lucide-react'

type Painter={draw:(yaw:number,pitch:number,scale:number)=>void;dispose:()=>void}
type EarthTexture=HTMLImageElement|HTMLCanvasElement
function addGreenSpots(source:HTMLImageElement,count:number):HTMLCanvasElement{
 const canvas=document.createElement('canvas');canvas.width=source.width;canvas.height=source.height
 const ctx=canvas.getContext('2d')!;ctx.drawImage(source,0,0)
 // Place every new patch on the initially visible hemisphere so even the first
 // submitted report is immediately visible on the globe.
 const total=Math.max(0,Math.floor(count))
 const centerX=.5+.39/(2*Math.PI)
 const centerY=.5-Math.asin(Math.sin(.29))/Math.PI
 for(let i=0;i<total;i++){
  const ring=Math.floor(Math.sqrt(i))
  const angle=i*2.399963229728653
  const spread=.018+.018*ring
  const x=((centerX+Math.cos(angle)*spread+1)%1)*canvas.width
  const y=Math.max(.12,Math.min(.88,centerY+Math.sin(angle)*spread*1.45))*canvas.height
  const rx=Math.max(9,canvas.width*.014),ry=Math.max(8,canvas.height*.019)
  const g=ctx.createRadialGradient(x,y,1,x,y,rx*2.1)
  g.addColorStop(0,'rgba(102,255,112,1)')
  g.addColorStop(.42,'rgba(48,220,91,.98)')
  g.addColorStop(.78,'rgba(36,174,75,.72)')
  g.addColorStop(1,'rgba(36,174,75,0)')
  ctx.fillStyle=g;ctx.beginPath();ctx.ellipse(x,y,rx*2.1,ry*2.1,0,0,Math.PI*2);ctx.fill()
 }
 return canvas
}
// Orthographic ray/sphere intersection. Cache UVs for horizontal dragging.
function software(canvas:HTMLCanvasElement,image:EarthTexture):Painter{
 const n=660,w=image.width,h=image.height
 const src=document.createElement('canvas')
 src.width=w;src.height=h
 const tex=src.getContext('2d')!
 tex.drawImage(image,0,0)
 const pixels=new Uint32Array(tex.getImageData(0,0,w,h).data.buffer)
 canvas.width=canvas.height=n
 const ctx=canvas.getContext('2d')!,out=ctx.createImageData(n,n),rgba=new Uint32Array(out.data.buffer)
 const xmap=new Int32Array(n*n),ymap=new Int32Array(n*n)
 let oldPitch=NaN,oldScale=0
 return {draw(yaw,pitch,scale){
  if(oldPitch!==pitch||oldScale!==scale){
   oldPitch=pitch;oldScale=scale
   const c=Math.cos(pitch),s=Math.sin(pitch)
   for(let i=0;i<n*n;i++){
    const x=((i%n+.5)*2/n-1)/scale,y=(1-(Math.floor(i/n)+.5)*2/n)/scale
    const f=1-x*x-y*y
    if(f<0){ymap[i]=-1;continue}
    const z=Math.sqrt(f)
    xmap[i]=Math.floor(w*(.5+Math.atan2(x,z*c-y*s)/(2*Math.PI)))
    ymap[i]=Math.min(h-1,Math.max(0,Math.floor(h*(.5-Math.asin(y*c+z*s)/Math.PI))))*w
   }
  }
  const delta=(Math.round(w*yaw/(2*Math.PI))%w+w)%w
  for(let i=0;i<n*n;i++)rgba[i]=ymap[i]<0?0:pixels[ymap[i]+(xmap[i]+delta)%w]
  ctx.putImageData(out,0,0)
 },dispose(){}}
}
export type Goal={progress:number;goal:number;reportCount:number;demo:boolean}
export function Earth({goal,retry}:{goal?:Goal;retry:()=>void}){
 const ref=useRef<HTMLDivElement>(null),[ready,setReady]=useState(false)
 const [changed,setChanged]=useState(false)
 const state=useRef({yaw:.39,pitch:.29,scale:1}),refresh=useRef(()=>{})
 const press=useRef<{x:number,y:number,yaw:number,pitch:number}|null>(null)
 useEffect(()=>{
  const root=ref.current!
  let alive=true,painter:Painter|undefined,frame=0
  const image=new Image()
  image.onload=async()=>{
   const texture=addGreenSpots(image,goal?.reportCount??0)
   let canvas=document.createElement('canvas')
   try{
    const {webgl}=await import('./three-view')
    if(!alive)return
    painter=webgl(canvas,texture) as Painter
   }catch{canvas=document.createElement('canvas');painter=software(canvas,texture)}
   if(!alive){painter?.dispose();return}
   root.replaceChildren(canvas)
   const draw=()=>{const a=state.current;painter?.draw(a.yaw,a.pitch,a.scale)}
   refresh.current=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(draw)}
   draw();setReady(true)
   canvas.addEventListener('webglcontextlost',()=>{if(alive){painter?.dispose();canvas=document.createElement('canvas');painter=software(canvas,texture);root.replaceChildren(canvas);draw()}})
  }
  image.src='/terrain.png'
  return ()=>{alive=false;cancelAnimationFrame(frame);painter?.dispose();root.replaceChildren()}
 },[goal?.reportCount])
 function update(yaw:number,pitch:number,scale=state.current.scale){
  state.current={yaw,pitch:Math.max(-1.2,Math.min(1.2,pitch)),scale:Math.max(1,Math.min(2,scale))}
  refresh.current();setChanged(true)
 }
 function reset(){update(.39,.29,1);setChanged(false)}
 const p=goal?.progress??0
 return <div className="planet">
  <div role="group" tabIndex={0} className="sphere" aria-label="Interactive Earth. Drag or use arrow keys to rotate, plus and minus to zoom, Home to reset."
   onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);press.current={x:e.clientX,y:e.clientY,...state.current}}}
   onPointerMove={e=>{let a=press.current;if(a)update(a.yaw-(e.clientX-a.x)*.009,a.pitch+(e.clientY-a.y)*.005)}}
   onLostPointerCapture={()=>press.current=null} onDoubleClick={reset}
   onKeyDown={e=>{const {yaw,pitch,scale}=state.current;const k=e.key
    if(k==='Home')reset()
    else if(k.startsWith('Arrow'))update(yaw+(k==='ArrowLeft'?.2:k==='ArrowRight'?-.2:0),pitch+(k==='ArrowUp'?.15:k==='ArrowDown'?-.15:0))
    else if(['+','=','-'].includes(k))update(yaw,pitch,scale+(k==='-'?-.2:.2))
    else return
    e.preventDefault()
   }}>
   <div className="world" ref={ref} style={{filter:'saturate(1.08) brightness(1.02)'}}/>
   {!ready&&<span className="planetLoad">Loading Earth…</span>}
   <div className="haze" style={{opacity:(1-p)**2*.88}}/>
  </div>
  {changed&&<button className="reset" aria-label="Reset globe" onClick={reset}><RotateCcw size={16}/></button>}
  <div className="progressCard">
   <div className="row"><Leaf size={18}/><strong>Earth reports</strong><b className="ml-auto">{goal?Math.round(p*100)+'%':'—'}</b></div>
   {goal?<><progress aria-label="Community progress" max="100" value={p*100}/><div className="sub">{goal.reportCount>=100?'100+ reports submitted':goal.reportCount+' of 100 garbage reports'}</div></>:<button className="text" onClick={retry}>Refresh progress</button>}
  </div>
 </div>
}
