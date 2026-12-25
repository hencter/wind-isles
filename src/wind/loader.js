import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
export async function loadGLB(name){
  const bytes=Uint8Array.from(atob(assets[name]),c=>c.charCodeAt(0));
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  const data=await new Response(stream).arrayBuffer();
  const gltf=await new GLTFLoader().parseAsync(data,'');
  gltf.scene.animations=gltf.animations;
  return gltf.scene;
}
