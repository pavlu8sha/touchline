import * as T from "three";

// Project a linear RGBA half-float panorama onto the nine diffuse bands.
// Weight samples by the solid angle covered by each equirectangular pixel.
export function probe(data:Uint16Array,w:number,h:number){
  const sh=new T.SphericalHarmonics3();
  const basis=new Array<number>(9);
  const dir=new T.Vector3(), color=new T.Vector3();
  let total=0;
  for(let y=0;y<h;y++){
    const lat=(.5-(y+.5)/h)*Math.PI, weight=Math.cos(lat);
    for(let x=0;x<w;x++){
      const lon=((x+.5)/w-.5)*2*Math.PI;
      dir.set(weight*Math.cos(lon),Math.sin(lat),weight*Math.sin(lon));
      T.SphericalHarmonics3.getBasisAt(dir,basis);
      const i=(y*w+x)*4;
      color.set(T.DataUtils.fromHalfFloat(data[i]),T.DataUtils.fromHalfFloat(data[i+1]),T.DataUtils.fromHalfFloat(data[i+2]));
      for(let k=0;k<9;k++) sh.coefficients[k].addScaledVector(color,weight*basis[k]);
      total+=weight;
    }
  }
  return sh.scale(4*Math.PI/total);
}
