import {MeshoptSimplifier as simplifier} from './vendor/simplifier.js'
import {BufferAttribute} from 'three'

// Keep the imported vertex data and switch only the triangle index buffers.
export async function detail(world){
 if(!simplifier.supported)return ()=>{}
 await simplifier.ready
 const levels=new Map()
 world.traverse(m=>{
  if(!m.isInstancedMesh)return
  const g=m.geometry
  if(!g.index||g.index.count<15000||g.groups.length||levels.has(g))return
  const pos=g.getAttribute('position')
  if(pos.isInterleavedBufferAttribute)return
  levels.set(g,{original:g.index})
 })
 return preset=>{
  for(const [g,cache] of levels){
   if(preset>=2){g.setIndex(cache.original);continue}
   if(!cache[preset]){
    const idx=cache.original.array,xyz=g.attributes.position.array
    const target=3*Math.floor(idx.length*(preset?.48:.28)/3)
    const [indices]=simplifier.simplify(idx,xyz,3,target,preset?.002:.004)
    cache[preset]=new BufferAttribute(indices,1)
   }
   g.setIndex(cache[preset])
  }
 }
}
