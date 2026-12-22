import {detail} from './detail.js'
import {compose} from './study.js'
import {setup,$} from './controls.js'
const status=document.querySelector('output')
const id=['#0','#1','#2'].includes(location.hash)?Number(location.hash.slice(1)):0
$('scene').selectedIndex=id
window.onhashchange=()=>location.reload()
$('scene').onchange=()=>{location.hash=$('scene').selectedIndex}
try {
 const previous=JSON.parse(sessionStorage.fieldwork || 'null')
 if(previous){$('quality').selectedIndex=previous.quality;$('speed').value=previous.speed}
}catch{}
function remember(){
 try{sessionStorage.fieldwork=JSON.stringify({quality:$('quality').selectedIndex,speed:$('speed').value})}catch{}
}
$('speed').onchange=remember
async function start(){
const [T,{HDRLoader}]=await Promise.all([import('three'),import('three/addons/loaders/HDRLoader.js')])
const renderer=new T.WebGLRenderer({canvas:document.querySelector('canvas'),antialias:true})
renderer.toneMapping=T.ACESFilmicToneMapping
renderer.toneMappingExposure=1.22
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFSoftShadowMap
renderer.shadowMap.autoUpdate=false
const world=new T.Scene(),camera=new T.PerspectiveCamera(62,1,.045,200)
camera.rotation.order='YXZ'
const move=setup(camera)
const sun=new T.DirectionalLight(0xffe2b6,4)
world.add(sun,sun.target)
sun.castShadow=true
sun.shadow.normalBias=.012
sun.shadow.bias=-.00015
const sky=new T.HemisphereLight(0xe4efff,0xb39a85,1.25)
world.add(sky)
world.background=new T.Color(0xc5dcf2)
function resize(){
 renderer.setPixelRatio(+$('res').value)
 renderer.setSize(innerWidth,innerHeight)
 camera.aspect=innerWidth/innerHeight
 camera.updateProjectionMatrix()
}
window.onresize=resize
$('res').onchange=resize
let setDetail=()=>{}
function quality(){
 const i=$('quality').selectedIndex
 setDetail(i)
 remember()
 $('res').value=Math.min(devicePixelRatio,[.7,1,1.4,2][i])
 sun.shadow.mapSize.setScalar(Math.min(renderer.capabilities.maxTextureSize,[512,1024,2048,4096][i]))
 sun.shadow.map?.dispose()
 sun.shadow.map=null
 renderer.shadowMap.needsUpdate=true
 resize()
}
$('quality').onchange=quality
quality()
const environment=new HDRLoader().loadAsync('./venice_sunset_1k.hdr').then(tex=>{
 tex.mapping=T.EquirectangularReflectionMapping
 world.environment=tex
 world.environmentIntensity=.88
 sky.intensity=.38
}).catch(()=>console.warn('HDR unavailable'))
await environment
const views=await compose(world,sun,sky,renderer,status,id)
status.textContent='Preparing first view…'
setDetail=await detail(world)
setDetail($('quality').selectedIndex)
let index=0
function reset(){
 const v=views[index]
 camera.position.fromArray(v)
 camera.lookAt(...v.slice(3))
 camera.fov=innerWidth<innerHeight?78:62
 camera.updateProjectionMatrix()
}
$('view').onclick=()=>{index=(index+1)%views.length;$('view').textContent=index+1+'/3';reset()}
$('reset').onclick=reset
reset()
function canvasStats({calls,triangles}){
 renderer.domElement.dataset.draws=calls
 renderer.domElement.dataset.triangles=triangles
 renderer.domElement.dataset.view=index
}
let previous=''
let last=performance.now(),base=last,count=0
const info=document.querySelector('pre')
renderer.setAnimationLoop(t=>{
 move(Math.min(.08,(t-last)/1000))
 last=t
 const state=[...camera.position,...camera.quaternion,camera.fov,innerWidth,innerHeight,renderer.getPixelRatio()].join()
 if(state!==previous||renderer.shadowMap.needsUpdate||$('stats').checked){
  renderer.render(world,camera)
  canvasStats(renderer.info.render)
  previous=state
 }
 status.hidden=true
 info.hidden=!$('stats').checked
 if($('stats').checked)count++
 else {count=0;base=t}
 if(t-base>750){
 const r=renderer.info.render
 info.textContent=(count*1000/(t-base)).toFixed(count*1000/(t-base)<10?1:0)+' fps · '+r.calls+' draws · '+Math.round(r.triangles/1000)+'k tris'
 count=0;base=t
 }
})
}
start().catch(e=>{console.error(e);status.textContent='Scene unavailable · '+e.message})
