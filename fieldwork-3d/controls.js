export const $=id=>document.getElementById(id)
export function setup(camera){
 const keys=new Set(), fingers=new Map(), stick=$('stick'), canvas=document.querySelector('canvas')
 let x=0,z=0,owner
 onkeydown=e=>keys.add(e.code)
 onkeyup=e=>keys.delete(e.code)
 onblur=()=>{keys.clear();fingers.clear();release()}
 function release(){owner=undefined;x=z=0;stick.firstChild.style.transform=''}
 stick.onpointerdown=e=>{owner=e.pointerId;stick.setPointerCapture(owner);stick.onpointermove(e)}
 stick.onpointermove=e=>{
  if(owner!==e.pointerId)return
  const b=stick.getBoundingClientRect(),a=e.clientX-b.left-54,c=e.clientY-b.top-54,d=Math.max(34,Math.hypot(a,c))
  x=a/d;z=c/d;stick.firstChild.style.transform='translate('+34*x+'px,'+34*z+'px)'
 }
 stick.onlostpointercapture=e=>{if(owner===e.pointerId)release()}
 for(const [button,key] of [['up','KeyE'],['down','KeyQ']]){
  $(button).onpointerdown=e=>{e.target.setPointerCapture(e.pointerId);keys.add(key)}
  $(button).onlostpointercapture=()=>keys.delete(key)
 }
 const zoom=f=>{camera.fov=Math.min(95,Math.max(25,f));camera.updateProjectionMatrix()}
 canvas.onwheel=e=>zoom(camera.fov+e.deltaY*.03)
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);fingers.set(e.pointerId,e)}
 canvas.onlostpointercapture=e=>fingers.delete(e.pointerId)
 function span(){let [a,b]=fingers.values();return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)}
 canvas.onpointermove=e=>{
  let p=fingers.get(e.pointerId)
  if(!p)return
  if(fingers.size===2){
   let old=span();fingers.set(e.pointerId,e);zoom(camera.fov*old/Math.max(span(),1));return
  }
  const k=camera.fov*.018/innerHeight,r=camera.rotation
  r.y-=(e.clientX-p.clientX)*k;r.x=Math.max(-1.57,Math.min(1.57,r.x-(e.clientY-p.clientY)*k))
  fingers.set(e.pointerId,e)
 }
 $('settings').onclick=()=>$('panel').hidden=!$('panel').hidden
 $('full').hidden=!document.fullscreenEnabled
 $('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
 const axis=(a,b)=>Number(keys.has('Key'+a))-Number(keys.has('Key'+b))
 return dt=>{
  const d=dt*$('speed').value,y=camera.rotation.y,a=x+axis('D','A'),b=z+axis('S','W')
  camera.position.x+=d*(a*Math.cos(y)+b*Math.sin(y))
  camera.position.z+=d*(b*Math.cos(y)-a*Math.sin(y))
  camera.position.y+=d*axis('E','Q')
 }
}
