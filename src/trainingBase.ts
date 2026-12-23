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
      part(x,.32,-.9,.44,.58,.44,0x77807d);
      for(let y=1;y<7;y+=.38) part(x,y,-.79,.28,.026,.07,steel);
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
      for(const s of [-1,1]){
        for(let i=0;i<=12;i++) part(s*1.6,.04+i*.16,.2,.014,.014,1.4,0xacbdb8);
        for(let i=1;i<9;i++) part(s*1.6,1,-.5+i*.16,.014,1.92,.014,0xacbdb8);
      }
      part(0,2.04,.9,3.28,.09,.09,white);
      for(let i=-10;i<=10;i++) part(i*.16,1,-.5,.012,1.92,.012,0xacbdb8);
      for(let i=0;i<=12;i++) part(0,.04+i*.16,-.5,3.2,.012,.012,0xacbdb8);
    }else{
      for(const s of [-1,1]){
        const x=s*Math.min(6,length*.28+1);
        // Ribbed canopy, internal braces and contrasting seat caps.
        for(let i=-8;i<=8;i++) part(x+i*.29,2.32,0,.035,.045,2.1,steel);
        for(let i=-2;i<=2;i++) part(x+i*1.1,1.1,-.77,.058,2.14,.09,teal);
        part(x,1.45,-.74,4.8,.065,.09,white);
        part(x,1.1,-.85,4.8,2.14,.08,steel);
        part(x,2.23,0,5,.14,2.1,teal);
        part(x,2.16,1.04,5,.08,.06,white);
        for(const edge of [-2.34,2.34]){
          part(x+edge,1.12,.88,.07,2.2,.07,steel);
          part(x+edge*.7,.27,0,.08,.5,.5,steel);
        }
        part(x,.48,0,4.4,.08,.48,steel);
        for(let i=-4;i<=4;i++){
          part(x+i*.47,1.1,-.18,.43,.055,.1,white);
          part(x+i*.47+.21,.7,.02,.035,.045,.42,steel);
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

// Repeat a fixed patch near low cameras only. World-aligned tiles keep
// individual blades still on seek and avoid allocating a full stadium mesh.
export function blades(width:number,depth:number){
  const vertices:number[]=[], colors:number[]=[];
  let seed=227;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  for(let i=0;i<900;i++){
    const x=random()*2,z=random()*2,h=.014+random()*.021;
    const a=random()*Math.PI, dx=Math.cos(a)*.004,dz=Math.sin(a)*.004;
    vertices.push(x-dx,0,z-dz,x+dx,0,z+dz,x+.009,h,z+.005);
    const k=.7+.6*random();
    colors.push(.034*k,.129*k,.032*k,.034*k,.129*k,.032*k,.14*k,.32*k,.066*k);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
  geo.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  mat.onBeforeCompile=s=>{
    s.vertexShader=s.vertexShader.replace("#include <begin_vertex>",`
      #include <begin_vertex>
      vec3 wp=(instanceMatrix*vec4(position,1.)).xyz;
      transformed.y*=1.-smoothstep(3.,6.,distance(wp,cameraPosition));
    `);
  };
  const mesh=new T.InstancedMesh(geo,mat,49);
  mesh.frustumCulled=false;
  const matrix=new T.Matrix4();
  return {mesh,update(camera:T.Vector3){
    let n=0;
    const cx=Math.floor(camera.x/2),cz=Math.floor(camera.z/2);
    if(camera.y<6) for(let i=cx-3;i<=cx+3;i++)for(let j=cz-3;j<=cz+3;j++){
      if(Math.abs(i*2+1)+1>width/2||Math.abs(j*2+1)+1>depth/2)continue;
      if(Math.hypot(i*2+1-camera.x,j*2+1-camera.z)>7.5)continue;
      mesh.setMatrixAt(n++,matrix.makeTranslation(i*2,0,j*2));
    }
    mesh.count=n;
    mesh.visible=n>0;
    mesh.instanceMatrix.needsUpdate=true;
  },dispose(){mesh.dispose();geo.dispose();mat.dispose();}};
}
