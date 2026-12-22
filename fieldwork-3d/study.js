import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
export async function compose(world,sun,sky,renderer,status,id){
 const loader=new GLTFLoader(), assets={}, batches=new Map(), pi=Math.PI
 const fort='modular_fort_01',barrel='wooden_barrels_01',crate='wooden_crate_01',fern='fern_02',grass='grass_medium_01',rock='rock_moss_set_01',door='large_castle_door'
 let occlusion,span
 function shade(x,z,w,d){
  const a=occlusion
  a.save()
  a.translate(512+1024*x/span,512+1024*z/span)
  a.scale(1024*w/span,1024*d/span)
  const grad=a.createRadialGradient(0,0,0,0,0,1)
  grad.addColorStop(0,'rgba(0,0,0,.82)')
  grad.addColorStop(.5,'rgba(0,0,0,.49)')
  grad.addColorStop(1,'rgba(0,0,0,0)')
  a.fillStyle=grad;a.fillRect(-1,-1,2,2);a.restore()
 }
 let seed=72
 const rand=()=> (seed=seed*16807%2147483647)/2147483647
 async function load(names){
  let done=0
  await Promise.all([...new Set(names)].map(async name=>{
   const {scene}=await loader.loadAsync('./art/'+name+'/model.gltf')
   assets[name]=scene
   status.textContent='Loading · '+ ++done+' / '+names.length
   scene.traverse(m=>{
    if(!m.isMesh)return
    if(m.material.map)m.material.map.anisotropy=8
    if(m.material.transparent){m.material.transparent=false;m.material.alphaTest=.45}
   })
  }))
 }
 function put(name,i,x,z,r=0,s=1,y=0){
  const obj=(i===null?assets[name]:assets[name].children[i]).clone()
  obj.position.set(0,0,0)
  obj.rotation.y+=r
  if(Array.isArray(s))obj.scale.multiply(new T.Vector3(...s))
  else obj.scale.multiplyScalar(s)
  const box=new T.Box3().setFromObject(obj), c=box.getCenter(new T.Vector3())
  if(name==='pine'||name==='bark'){
   const axis=new T.Box3(),v=new T.Vector3()
   obj.traverse(part=>{
    if(!part.isMesh)return
    const pos=part.geometry.attributes.position
    for(let j=0;j<pos.count;j++){
     v.fromBufferAttribute(pos,j).applyMatrix4(part.matrixWorld)
     if(name==='pine'?v.y<box.min.y+.15:v.y>box.max.y-.1)axis.expandByPoint(v)
    }
   })
   axis.getCenter(c)
  }
  obj.position.set(x-c.x,y-box.min.y,z-c.z)
  const size=box.getSize(new T.Vector3())
  if(y<=.02&&size.x<6&&size.z<6)shade(x,z,size.x*.96,size.z*.96)
  obj.updateMatrixWorld()
  obj.traverse(m=>{
   if(!m.isMesh)return
   const key=m.geometry.uuid+(id===1?'_'+Math.floor(x/7)+'_'+Math.floor(z/7):'')
   if(!batches.has(key))batches.set(key,{geometry:m.geometry,material:m.material,matrices:[]})
   batches.get(key).matrices.push(m.matrixWorld.clone())
  })
 }
 function ground(texture,w,d,tile){
  const deck=assets[fort].children[20].children[1],g=deck.geometry.clone()
  const m=assets[texture].children[0].material.clone()
  g.computeBoundingBox()
  const b=g.boundingBox, size=b.getSize(new T.Vector3()),p=g.attributes.position,uv=g.attributes.uv
  for(let i=0;i<p.count;i++)uv.setXY(i,p.getX(i)*w/size.x/tile,p.getZ(i)*d/size.z/tile)
  g.deleteAttribute('tangent')
  for(const t of Object.values(m))if(t?.isTexture){t.wrapS=t.wrapT=T.RepeatWrapping;t.channel=0;t.needsUpdate=true}
  span=w
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=1024
  occlusion=canvas.getContext('2d')
  occlusion.fillStyle='white';occlusion.fillRect(0,0,1024,1024)
  const uv1=uv.clone()
  for(let i=0;i<p.count;i++)uv1.setXY(i,(p.getX(i)-b.min.x)/size.x,(p.getZ(i)-b.min.z)/size.z)
  g.setAttribute('uv1',uv1)
  m.aoMap=new T.CanvasTexture(canvas);m.aoMap.channel=1;m.aoMap.flipY=false
  m.color.multiplyScalar(id===1?1.35:id===2?1.08:.72);m.aoMapIntensity=id===1?.54:.86
  const floor=new T.Mesh(g,m)
  floor.scale.set(w/size.x,.045,d/size.z)
  floor.position.copy(b.getCenter(new T.Vector3())).multiply(floor.scale).negate()
  floor.position.y=-b.max.y*floor.scale.y
  floor.receiveShadow=true
  world.add(floor)
 }
 async function person(file,places){
  status.textContent='Loading figure…'
  const {scene}=await loader.loadAsync('./'+file+'.glb')
  for(const [x,z,yaw,h,variation] of places){
   const figure=clone(scene)
   figure.updateMatrixWorld(true)
   figure.traverse(o=>{
    if(o.isMesh){
     o.castShadow=o.receiveShadow=true
     o.frustumCulled=false
     if(['Sword','Shield'].includes(o.material.name))o.visible=false
    }
   })
   function turn(name,axis,angle){
    const bone=figure.getObjectByName(name)
    if(!bone)return
    const parent=bone.parent.getWorldQuaternion(new T.Quaternion())
    const local=axis.applyQuaternion(parent.invert())
    bone.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(local,angle))
    figure.updateMatrixWorld(true)
   }
   if(file==='knights14'){
    for(const side of [1,-1]){
     turn(side===1?'upperarm_l_041':'upperarm_r_020',new T.Vector3(0,0,1),-side*.64)
     turn(side===1?'lowerarm_l_042':'lowerarm_r_021',new T.Vector3(1,0,0),variation?-.38:-.19)
    }
    turn('head_018',new T.Vector3(0,1,0),variation?.33:-.17)
   }
   if(file==='worker23'){
    // Consolidate the static welder and equipment by shared material.
    const sets=new Map()
    figure.updateMatrixWorld(true)
    const inverse=figure.matrixWorld.clone().invert()
    figure.traverse(o=>{
     if(!o.isMesh)return
     const key=o.material.uuid+Object.keys(o.geometry.attributes).sort().join()+!!o.geometry.index
     if(!sets.has(key))sets.set(key,{material:o.material,parts:[]})
     sets.get(key).parts.push(o.geometry.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(inverse,o.matrixWorld)))
    })
    figure.clear()
    for(const {material,parts} of sets.values()){
     const joined=mergeGeometries(parts)
     for(const geo of joined?[joined]:parts){
      const mesh=new T.Mesh(geo,material)
      mesh.castShadow=mesh.receiveShadow=true
      figure.add(mesh)
     }
    }
   }
   const b=new T.Box3().setFromObject(figure,true),s=h/(b.max.y-b.min.y)
   const group=new T.Group()
   figure.position.sub(b.getCenter(new T.Vector3()))
   figure.position.y+=h/s/2
   group.add(figure);group.scale.setScalar(s);group.rotation.y=yaw;group.position.set(x,0,z)
   world.add(group);shade(x,z,.64,.44)
  }
 }
 let views
 if(id===0){
  const stone='cobblestone_floor_01'
  await load([fort,stone,barrel,crate,door,fern,grass,rock,'wooden_table_02','wooden_stool_01','wooden_bucket_01','wooden_lantern_01'])
  ground(stone,20,20,3)
  for(const sign of [-1,1]){
   put(fort,6,sign*8,0,sign<0?pi:0,1,-.38)
   put(fort,10,sign*7.4,-7,pi/2,1,-.1)
   put(fort,1,sign*8.8,-11,0,.68,-.2)
   put(fort,1,sign*9,9,0,.6,-.2)
  }
  put(fort,12,0,-7,pi/2,1,-.1)
  put(fort,2,0,8,-pi/2,1,-.1)
  put(door,null,0,-6.55,0,[2.15,1.94,1.75],-.06)
  put(fort,17,5.25,0,pi,.84,-.05)
  for(const [x,z] of [[-3,-4.1],[-3.8,-4.4],[-3.7,-3.55],[-4.4,-3.6],[3.45,-3.3],[-5,2],[-4.2,2.1]])put(barrel,rand()>.5?1:0,x,z,rand()*4)
  for(const [x,z,y,r] of [[-3,-3.2,0,.12],[-3,-3.2,.43,-.1],[2.5,-3.4,0,-.2],[2.4,-2.75,0,.13],[-4,1.3,0,.3]])put(crate,null,x,z,r,1.2,y)
  for(let i=0;i<60;i++){
   const x=(rand()>.5?1:-1)*(4.5+rand()*1.7),z=rand()*11-5
   put(fern,i%4,x,z,rand()*6,.7+rand()*.8,-.035)
   if(i%5===0)put(rock,i%6,x,z,rand()*6,.38,-.26)
  }
  for(let i=0;i<220;i++)put(grass,i%3,(rand()>.5?1:-1)*(3.6+rand()*2.5),rand()*10-5,rand()*6,1.45,-.02)
  put('wooden_table_02',null,-3.55,-.6,1.36,1.2)
  put('wooden_lantern_01',null,-3.52,-.95,.33,1,.96)
  put('wooden_stool_01',null,-2.78,-.37,.35)
  put('wooden_bucket_01',null,-3.42,.42,.4)
  put('wooden_bucket_01',null,1.94,-3.65,-.2)
  for(let i=-7;i<8;i++){
   shade(i,-6,2,1.7);shade(3.87,i,1.25,2);shade(-6.5,i,2,2)
  }
  world.environmentIntensity=.48;sky.intensity=.25
  sun.position.set(-13,16,7)
  sun.intensity=5.2
  await person('knights14',[[-1.53,-4.63,.34,1.87,0],[1.52,-4.87,-.54,1.8,1]])
  views=[[-2.6,1.44,2.5,0,2.04,-5],[.3,1.21,.8,-3.8,1.31,-1.7],[-4,4,4,2,2,-3]]
 }
 if(id===1){
  const soil='forest_ground_04',log='dead_tree_trunk',root='pine_roots',branches='dry_branches_medium_01',stump='tree_stump_01'
  await load([fort,soil,log,root,branches,stump,rock,fern,grass])
  ground(soil,42,42,3.8)
  status.textContent="Loading trees…"
  const pine=(await loader.loadAsync('./pine6.glb')).scene
  assets.pine=pine
  assets.bark=(await loader.loadAsync('./trunk6.glb')).scene
  const barkBox=new T.Box3().setFromObject(assets.bark),bh=barkBox.max.y-barkBox.min.y
  const treeBox=new T.Box3().setFromObject(pine),height=treeBox.max.y-treeBox.min.y
  // Fit the scanned root flare to the narrower pine at the upper seam.
  const scan=assets.bark.getObjectByProperty('isMesh',true)
  const barkGeometry=scan.geometry.clone().applyMatrix4(scan.matrixWorld)
  const points=barkGeometry.attributes.position,tip=new T.Box3(),v=new T.Vector3()
  for(let i=0;i<points.count;i++){
   v.fromBufferAttribute(points,i)
   if(v.y>barkBox.max.y-.022*bh)tip.expandByPoint(v)
  }
  const mid=tip.getCenter(new T.Vector3())
  for(let i=0;i<points.count;i++){
   v.fromBufferAttribute(points,i)
   const shrink=.83*T.MathUtils.smoothstep((v.y-barkBox.min.y)/bh,.23,1)
   points.setXYZ(i,T.MathUtils.lerp(v.x,mid.x,shrink),v.y,T.MathUtils.lerp(v.z,mid.z,shrink))
  }
  barkGeometry.computeVertexNormals();barkGeometry.computeBoundingBox()
  assets.bark=new T.Mesh(barkGeometry,scan.material)
  function tree(x,z,h){
   put('pine',null,x,z,rand()*6.28,h/height,-.17)
   if(Math.hypot(x,z)<8.1)put('bark',null,x,z,rand()*6.28,3.6/bh,-.35)
   shade(x,z,1.35,1.35)
  }
  for(const [x,z,h] of [[-2.8,1,14],[3.6,1.7,13],[2.7,-3.6,15],[-4,-4.4,17],[-1,-8,13],[5,-8,12],[-4,6,15],[2,8,14]])tree(x,z,h)
  for(let i=0;i<22;i++){
   const a=i*2.4,r=7+rand()*9
   tree(Math.cos(a)*r,Math.sin(a)*r,10+rand()*10)
  }
  for(let i=0;i<26;i++){
   const a=i*2.4,r=8+rand()*8
   put(rock,i%6,Math.cos(a)*r,Math.sin(a)*r,a,1.25+rand()*1.22,-.99)
  }
  for(const [x,z,s] of [[-3.4,-2,1.2],[-2.45,-1.2,.61],[2.6,.65,.62],[4,-4,1.6],[2,-6,.8],[-4,3,.74],[3.6,5,1.1]])put(rock,Math.floor(rand()*6),x,z,rand()*5,s,-.37)
  put(log,0,2,-1.35,-.68,1.23,-.08)
  put(log,0,-2.8,-5,.5,1.7,-.06)
  put(stump,0,-1.62,1.66,.7,.88,-.08)
  put(stump,0,2.18,-2.8,1.7,.82,-.08)
  for(let i=0;i<4;i++)put(root,i%2,i<2?-2.4:3,i<2?1:-3.6,i*1.67,1.3,-.03)
  for(let i=0;i<13;i++)put(branches,i%3,rand()*6-3,rand()*9-5,rand()*6,.7,-.05)
  for(let i=0;i<310;i++){
   const z=rand()*17-10,x=(rand()>.5?1:-1)*(.85+rand()*8)+Math.sin(z*.63)*.52
   put(fern,i%4,x,z,rand()*6,.78+rand()*1.45,-.04)
  }
  for(let i=0;i<235;i++){
   const z=rand()*10-6,x=(rand()>.5?1:-1)*(.61+rand()*4)+Math.sin(z*.63)*.52
   put(grass,i%3,x,z,rand()*6,.65+rand()*1.6,-.025)
  }
  await person('knights14',[[-.38,-3.15,2.19,1.85,1]])
  world.fog=new T.FogExp2(0x94a799,.079)
  world.background=world.fog.color
  sun.position.set(13,22,-12)
  world.environmentIntensity=.55;sky.intensity=.36
  sun.intensity=4.1
  views=[[.26,1.16,3.7,-.42,1.13,-3],[1.61,.79,1.36,-1.82,1,-2.4],[-.74,1.52,-5.35,-.19,1.22,-1]]
 }
 if(id===2){
  const brick='modular_factory_facade',pipe='modular_industrial_pipes_01',floor='concrete_floor_damaged_01',shelf='steel_frame_shelves_01',press='old_drill_press',compressor='old_military_compressor',tools='metal_toolbox',tyre='old_tyre',can='can_rusted',crane='overhead_crane'
  await load([fort,brick,pipe,floor,shelf,press,compressor,tools,tyre,can,crane,crate])
  ground(floor,12.12,12.12,3.8)
  assets[brick].traverse(o=>{
   if(!o.isMesh)return
   o.material.side=T.DoubleSide
   if(o.material.name.includes('glass')){
    o.material.transparent=true;o.material.alphaTest=0;o.material.opacity=.2;o.material.depthWrite=false
   }
  })
  const roof=world.children.find(o=>o.isMesh).clone()
  roof.rotation.x=pi;roof.position.z*=-1;roof.position.y=6;roof.material=roof.material.clone()
  roof.material.aoMap=null;roof.material.side=T.DoubleSide;roof.castShadow=true
  world.add(roof)
  for(let side=0;side<4;side++){
   const r=side*pi/2,s=Math.sin(r),c=Math.cos(r)
   for(let i=0;i<4;i++){
    const u=i*3-4.5,x=c*u-6*s,z=-6*c-u*s
    for(let j=0;j<2;j++){
     const open=side===1||side===0&&j===1||side===3&&i===2
     put(brick,open?103:100,x,z,r,[1.002,1.009,1],j*3-.01)
     if(open)put(brick,22,x,z,r,1,.59+j*3)
     put(brick,173,x-1.48*c+.17*s,z+1.48*s+.17*c,r,1,j*3)
    }
    shade(x,z,side%2?1.4:3,side%2?3:1.4)
   }
  }
  for(const x of [-4.36,-4.04,-3.72,4.06,4.38]){
   for(let j=0;j<3;j++)put(pipe,1,x,-5.65,0,1.03,j*2)
  }
  for(const z of [-3.91,-2.66,2.95,4.18])put(shelf,0,5.42,z,-pi/2,.108)
  for(const x of [-2.7,-1.35,0,1.35])put(shelf,0,x,-5.4,0,.114)
  for(const z of [-3.1,-1.6,2.7])put(press,null,-5.1,z,pi/2,1.72)
  put(crane,null,0,-1.85,0,[.95,.78,.95],2.13)
  put(compressor,0,-2.9,-2.1,-.23,1.16)
  put(compressor,0,4.14,2.1,.53)
  put(tools,null,1.75,-1.72,.43,1.2)
  for(let i=0;i<7;i++)put(tyre,0,3.4+.33*i,4.73,pi/2)
  for(let i=0;i<13;i++)put(crate,null,-4.53+Math.floor(i/3)*.98,4.42,rand()*.1,1.1,(i%3)*.395)
  for(let i=0;i<9;i++)put(can,0,(rand()>.5?-1:1)*(1.85+rand()*3),rand()*9-4.5,rand()*6)
  for(const [x,y] of [[-2.7,.13],[-1.35,.71],[-1.35,1.28],[1.35,.13],[0,1.86]]){
   put(crate,null,x,-5.4,rand()*.15,.96,y)
  }
  for(let j=0;j<7;j++)put(can,0,-.4+.145*j,-5.28,rand()*5,1.2,1.28)
  put(tools,null,-2.6,-5.39,.2,1.25,.71)
  for(const z of [-3.91,-2.66,2.95,4.18])put(crate,null,5.44,z,1.57,.96,z>0?.67:1.21)
  const rubble=(await loader.loadAsync('./rubble17.glb')).scene
  assets.rubble=rubble
  rubble.traverse(o=>{if(o.isMesh)o.material.color.multiplyScalar(.24)})
  const pileSize=new T.Box3().setFromObject(rubble).getSize(new T.Vector3())
  for(const [x,z,s] of [[-4.7,.3,2.7],[-3.96,.8,1.7],[4,-4,2.2],[3.9,.43,2.9],[3.26,1.26,1.36],[-2.7,1.65,1.35]]){
   put('rubble',null,x,z,rand()*6,s/Math.max(pileSize.x,pileSize.z),-s*.103)
  }
  await person('worker23',[[1.34,-2.81,-.69,1.92,0]])
  sun.position.set(-18,9,-5)
  sun.intensity=7.2;sky.intensity=.55;world.environmentIntensity=.46
  world.background=new T.Color(0xe2eff8)
  world.fog=new T.FogExp2(0xb7b3a6,.024)
  views=[[-1,1.42,3.21,.12,1.65,-2.5],[3.9,1.33,.7,-2.4,1.5,-3.4],[-4.35,1.7,-.41,1.6,1.53,-3.1]]
 }
 for(const {geometry,material,matrices} of batches.values()){
  const mesh=new T.InstancedMesh(geometry,material,matrices.length)
  matrices.forEach((v,i)=>mesh.setMatrixAt(i,v))
  mesh.receiveShadow=true;mesh.castShadow=!material.name.includes("glass")
  world.add(mesh)
 }
 const extent=id===1?23:12
 Object.assign(sun.shadow.camera,{left:-extent,right:extent,top:extent,bottom:-extent,near:.2,far:75})
 sun.shadow.camera.updateProjectionMatrix()
 return views
}
