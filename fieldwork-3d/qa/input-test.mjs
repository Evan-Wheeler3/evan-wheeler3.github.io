import assert from 'node:assert/strict'
import {setup,$} from '../controls.js'
const elements={}
Object.assign(globalThis,{onkeydown:null,onkeyup:null,onblur:null,innerHeight:800,document:{getElementById:id=>elements[id]??={firstChild:{style:{}},setPointerCapture(){},getBoundingClientRect(){return {left:0,top:0}}},querySelector:()=>$('canvas')}})
const camera={rotation:{x:0,y:0},position:{x:0,y:0,z:0},fov:60,updateProjectionMatrix(){}}
$('speed').value=2
const step=setup(camera)
onkeydown({code:'KeyW'});step(1);onkeyup({code:'KeyW'})
assert.equal(camera.position.z,-2)
$('stick').onpointerdown({clientX:100,clientY:54,pointerId:1})
step(1)
assert.equal(camera.position.x,2)
$('up').onpointerdown({target:$('up'),pointerId:4})
step(1)
assert.equal(camera.position.y,2)
const canvas=$('canvas')
canvas.onpointerdown({pointerId:2,clientX:30,clientY:100})
canvas.onpointermove({pointerId:2,clientX:50,clientY:100})
assert(camera.rotation.y<0)
canvas.onpointerdown({pointerId:3,clientX:150,clientY:100})
canvas.onpointermove({pointerId:3,clientX:250,clientY:100})
assert.equal(camera.fov,30)
onblur();step(1);assert.equal(camera.position.y,2)
console.log('Input tests passed')
