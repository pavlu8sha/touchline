import {probe} from "./probe.ts";
import * as T from "three";
import sky from "./terrain/sky.bin?url&inline";
import grass from "./terrain/grass.bin?url&inline";

function bytes(url:string){
  return Uint8Array.from(atob(url.slice(url.indexOf(",")+1)),c=>c.charCodeAt(0));
}

// Decode synchronously so paused frames and the first export frame agree.
export function daylight(world:T.Scene){
  const data=new Uint16Array(bytes(sky).buffer);
  // Direct sunlight already has a shadow-casting source. Limit the sun disk
  // for indirect light, retaining the dynamic range of the cloud layer.
  const limit=T.DataUtils.toHalfFloat(12);
  for(let i=0;i<data.length;i++) data[i]=Math.min(data[i],limit);
  const env=new T.DataTexture(data,256,128,T.RGBAFormat,T.HalfFloatType);
  env.flipY=true;
  env.mapping=T.EquirectangularReflectionMapping;
  env.colorSpace=T.LinearSRGBColorSpace;
  env.magFilter=env.minFilter=T.LinearFilter;
  env.needsUpdate=true;
  world.background=env;
  world.add(new T.LightProbe(probe(data,256,128),.41));
  world.backgroundIntensity=1.22;

  return env;
}

export function lawn(map:T.Texture,normalMap:T.Texture,roughnessMap:T.Texture,width:number,depth:number){
  const detail=new T.DataTexture(bytes(grass),512,512,T.RedFormat);
  detail.wrapS=detail.wrapT=T.RepeatWrapping;
  detail.generateMipmaps=true;
  detail.minFilter=T.LinearMipmapLinearFilter;
  detail.magFilter=T.LinearFilter;
  detail.needsUpdate=true;
  const material=new T.MeshStandardMaterial({map,normalMap,roughnessMap,normalScale:new T.Vector2(.48,.48)});
  material.onBeforeCompile=shader=>{
    shader.uniforms.photo={value:detail};
    shader.uniforms.metres={value:new T.Vector2(width,depth)};
    shader.fragmentShader="uniform sampler2D photo; uniform vec2 metres;\n"+shader.fragmentShader.replace(
      "#include <map_fragment>",`
      #include <map_fragment>
      vec2 m=vMapUv*metres;
      float grain=texture2D(photo,m/4.).r-.377;
      float variation=texture2D(photo,m/13.).r-.377;
      float mask=1.-smoothstep(.4,.72,diffuseColor.g);
      diffuseColor.rgb*=1.+mask*clamp(2.25*grain+variation,-.45,.45);
      `);
  };
  material.addEventListener("dispose",()=>detail.dispose());
  return material;
}
