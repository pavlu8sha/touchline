import * as T from "three";

// Linear tangent-space normal and roughness maps, repeating every two metres.
export function turfMaps(width:number, depth:number) {
  const n=128, normals=new Uint8Array(n*n*4), rough=new Uint8Array(n*n*4);
  let seed=41;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  for(let y=0;y<n;y++){
    let slope=0;
    for(let x=0;x<n;x++){
      const i=(y*n+x)*4;
      slope=slope*.58+(rand()-.5)*.85;
      const v=new T.Vector3(slope,rand()-.5,1).normalize();
      normals.set([128+126*v.x,128+126*v.y,128+126*v.z,255],i);
      rough.set([0,178+rand()*72,0,255],i);
    }
  }
  function tile(data:Uint8Array){
    const map=new T.DataTexture(data,n,n);
    map.wrapS=map.wrapT=T.RepeatWrapping;
    map.repeat.set(width/2,depth/2);
    map.generateMipmaps=true;
    map.minFilter=T.LinearMipmapLinearFilter;
    map.magFilter=T.LinearFilter;
    map.needsUpdate=true;
    return map;
  }
  return {normalMap:tile(normals),roughnessMap:tile(rough)};
}

// Four batches, one per boundary. Local +Z faces the playing area.
export function trainingBase(wide:number,deep:number){
  const root=new T.Group();
  const box=new T.BoxGeometry();
  const finish=new T.MeshStandardMaterial({roughness:.57,metalness:.17});
  const batches:T.InstancedMesh[]=[];
  const steel=0x425768, white=0xe8eeee, teal=0x155c68;
  for(let side=0;side<4;side++){
    const end=side%2===1;
    const length=end?deep:wide;
    const parts:{matrix:T.Matrix4,color:T.Color}[]=[];
    function part(x:number,y:number,z:number,w:number,h:number,d:number,color:number){
      parts.push({matrix:new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z),color:new T.Color(color)});
    }
    part(0,.005,0,length+5,.05,2.6,0x737e79);
    for(const s of [-1,1]){
      const x=s*(length/2+1);
      part(x,4,-.9,.12,8,.12,steel);
      part(x,7.9,-.9,1.6,.78,.2,steel);
      for(let j=-2;j<=2;j++)for(const y of [7.73,8.07])
        part(x+j*.3,y,-.77,.24,.27,.065,white);
    }
    if(end){
      // Portable goal parked off the pitch. Net sits behind the frame.
      for(const s of [-1,1]){
        part(s*1.6,1.04,.9,.085,2,.085,white);
        part(s*1.6,.08,.2,.07,.08,1.45,white);
        part(s*1.6,1,-.5,.04,1.9,.04,steel);
      }
      part(0,2.04,.9,3.28,.09,.09,white);
      for(let i=-10;i<=10;i++) part(i*.16,1,-.5,.012,1.92,.012,0xacbdb8);
      for(let i=0;i<=12;i++) part(0,.04+i*.16,-.5,3.2,.012,.012,0xacbdb8);
    }else{
      for(const s of [-1,1]){
        const x=s*Math.min(6,length*.28+1);
        part(x,1.1,-.85,4.8,2.14,.08,steel);
        part(x,2.23,0,5,.14,2.1,teal);
        part(x,2.16,1.04,5,.08,.06,white);
        for(const edge of [-2.34,2.34]){
          part(x+edge,1.12,.88,.07,2.2,.07,steel);
          part(x+edge*.7,.27,0,.08,.5,.5,steel);
        }
        part(x,.48,0,4.4,.08,.48,steel);
        for(let i=-4;i<=4;i++){
          part(x+i*.47,.56,.04,.43,.09,.45,teal);
          part(x+i*.47,.84,-.18,.43,.53,.08,0x247989);
        }
      }
    }
    const mesh=new T.InstancedMesh(box,finish,parts.length);
    parts.forEach(({matrix,color},i)=>{
      mesh.setMatrixAt(i,matrix);
      mesh.setColorAt(i,color);
    });
    mesh.rotation.y=side*Math.PI/2;
    mesh.translateZ(-((end?wide:deep)/2+2.7));
    batches.push(mesh);
    root.add(mesh);
  }
  return {root,update(camera:T.Vector3){
    for(const mesh of batches) mesh.visible=camera.dot(mesh.position)<mesh.position.lengthSq()*.42;
  },dispose(){
    batches.forEach(mesh=>mesh.dispose());
    finish.dispose();
    box.dispose();
  }};
}
