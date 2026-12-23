import * as THREE from 'three'
export function webgl(canvas:HTMLCanvasElement, image:HTMLImageElement|HTMLCanvasElement){
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true})
 renderer.setSize(820,820,false)
 const scene=new THREE.Scene()
 const camera=new THREE.OrthographicCamera(-1,1,1,-1,0.1,10)
 camera.position.z=3
 const map=new THREE.CanvasTexture(image)
 map.colorSpace=THREE.SRGBColorSpace
 map.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy())
 map.needsUpdate=true
 const geometry=new THREE.SphereGeometry(1,112,80)
 const material=new THREE.MeshBasicMaterial({map})
 const earth=new THREE.Mesh(geometry,material)
 scene.add(earth)
 return {draw:(yaw:number,pitch:number,scale:number)=>{
   earth.rotation.set(pitch,-Math.PI/2-yaw,0,'XYZ')
   earth.scale.setScalar(scale)
   renderer.render(scene,camera)
 },dispose(){geometry.dispose();material.dispose();map.dispose();renderer.dispose()}}
}
