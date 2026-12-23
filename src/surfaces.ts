import * as T from "three";

// Tileable channels for pores, directional fibres and interlocked yarn.
// Filtering the tile through mipmaps prevents sparkling in wide shots.
export function surfaceMap() {
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  let seed = 19;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const fibres = Array.from({length:size}, rand);
  for (let y=0; y<size; y++) {
    for (let x=0; x<size; x++) {
      const i = (y*size+x)*4;
      const angle = Math.PI*2*y/size;
      const strand = (x+size+Math.round(4*Math.sin(angle)+2*Math.sin(3*angle)))%size;
      const row = Math.floor(y/8)%2;
      data[i] = 255*rand();
      data[i+1] = 215*fibres[strand]+40*rand();
      data[i+2] = 127+95*Math.cos(Math.PI*(x+row*4)/4)*Math.sin(Math.PI*y/8);
      data[i+3] = 255;
    }
  }
  const map = new T.DataTexture(data,size,size);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  return map;
}

export function woodland(c:CanvasRenderingContext2D) {
  let seed = 9;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  c.strokeStyle = "#443d32";
  c.lineCap = "round";
  const branch = (x:number,y:number,u:number,v:number,w:number) => {
    c.lineWidth=w;
    c.beginPath();
    c.moveTo(x,y);
    c.lineTo(u,v);
    c.stroke();
  };
  branch(256,516,252,167,17);
  for(let i=0;i<55;i++){
    const a=rand()*Math.PI*2, r=Math.sqrt(rand());
    const x=256+184*r*Math.cos(a), y=210+145*r*Math.sin(a);
    branch(254,362-rand()*90,x,y,2+rand()*5);
    branch(x,y,x+26,y-24,2);
  }
  for(let i=0;i<150;i++){
    const a=rand()*Math.PI*2, r=Math.sqrt(rand());
    const x=256+178*r*Math.cos(a), y=210+145*r*Math.sin(a);
    const light=18+rand()*14-y*.024;
    for(let j=0;j<130;j++){
      const b=rand()*Math.PI*2, d=Math.sqrt(rand())*55;
      const dy=d*Math.sin(b);
      c.fillStyle='hsl('+(82+rand()*38)+' 33% '+(light-dy*.16+rand()*9)+'%)';
      c.fillRect(x+d*Math.cos(b),y+dy,3+rand()*10,3+rand()*8);
    }
  }
}
