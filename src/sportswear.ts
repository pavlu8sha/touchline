import { surfaceMap } from "./surfaces.ts";
import * as T from "three";

// Classify the original GLB palette before applying team colours. One draw
// call for all surfaces. Patterns use bind-space coordinates to follow skinning.
export function sportswear(
  geometry: T.BufferGeometry,
  red: boolean,
  n: number,
) {
  const colors = geometry.getAttribute("color");
  const kit = new T.Color(red ? 0xd94327 : 0x1456ad);
  const skin = new T.Color(
    [0xb97951, 0x804930, 0xc88965, 0x9e6041][red ? 3 : n - 1],
  );
  const positions = geometry.getAttribute("position");
  const profile = red ? 3 : (n - 1) % 3;
  const hairColor = new T.Color([0x39251a,0x1d1716,0x64412b,0x271e1c][profile]);
  const surface = new T.BufferAttribute(new Float32Array(colors.count * 4), 4);
  for (let i = 0; i < colors.count; i++) {
    const r = colors.getX(i),
      b = colors.getZ(i);
    const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
    const hair = y > 1.55 && Math.abs(r - (35/255)**2.2) < .0001;
    if(hair){
      const crown = T.MathUtils.smoothstep(y,1.69,1.78);
      const wave = Math.sin(x*410 + z*173)*Math.cos(z*410);
      const volume = [.013,.003,.021,.008][profile];
      positions.setXYZ(i,x + crown*volume*.48,y+crown*volume*(1+.28*wave),z);
      const shade=1+.2*wave;
      colors.setXYZ(i,hairColor.r*shade,hairColor.g*shade,hairColor.b*shade);
    }
    const shirt = b > 0.2 && r < 0.02,
      body = r > 0.44 && r < 0.5 && b < 0.12;
    const boot = y < .112;
    if(body && y>1.55 && z>.08){
      const orbit=Math.exp(-(((Math.abs(x)-.032)/.022)**2+((y-1.646)/.011)**2));
      const shade=1-.38*orbit;
      colors.setXYZ(i,skin.r*shade,skin.g*shade,skin.b*shade);
      surface.setXYZW(i,.57,0,1,0);
      continue;
    }
    const color = shirt ? kit : body ? skin : null;
    if (color) colors.setXYZ(i, color.r, color.g, color.b);
    surface.setXYZW(
      i,
      hair ? .69 : boot ? 0.34 : body ? 0.61 : shirt ? 0.82 : 0.92,
      shirt ? 1 : 0, body ? 1 : 0, hair ? 1 : 0,
    );
  }
  geometry.computeVertexNormals();
  geometry.setAttribute("finish", surface);
  return fabric();
}
/** Needs a "finish" attribute: roughness, cloth, skin and hair masks. */
export function fabric() {
  const mat = new T.MeshStandardMaterial({
    vertexColors: true,
    side: T.DoubleSide,
  });
  const detail = surfaceMap();
  mat.addEventListener("dispose", () => detail.dispose());
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uDetail = { value: detail };
    const vary = "varying vec4 vFinish; varying vec3 vRest;\n";
    shader.vertexShader =
      vary +
      "attribute vec4 finish;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
      #include <begin_vertex>
      vFinish=finish;
      vRest=position;`,
      );
    shader.fragmentShader =
      vary +
      "uniform sampler2D uDetail;\n" + shader.fragmentShader.replace(
        "#include <roughnessmap_fragment>",
        `
      #include <roughnessmap_fragment>
      roughnessFactor=vFinish.x;
      float cloth=smoothstep(.35,.95,vFinish.y);
      vec2 uvRest=vec2(vRest.x+.52*vRest.z,vRest.y-.37*vRest.z);
      float pores=(texture2D(uDetail,vRest.xy*6.).r+texture2D(uDetail,vRest.zy*6.).r-1.)*.55;
      float fibre=texture2D(uDetail,vec2(vRest.x+.63*vRest.z+.25*vRest.y,vRest.y-vRest.z)*vec2(5.,2.)).g-.5;
      float yarn=texture2D(uDetail,uvRest*13.).b-.5;
      float grain=.23*pores*vFinish.z+.94*fibre*vFinish.w+.31*yarn*cloth;
      diffuseColor.rgb*=1.+grain;
      roughnessFactor=clamp(roughnessFactor-grain*.26,.26,.98);
      float rib=vRest.x*145.0+2.0*sin(vRest.y*19.0)+vRest.z*27.0;
      float folds=cos(rib)*(1.0-smoothstep(.8,3.14,fwidth(rib)));
      float panel=smoothstep(.115,.17,abs(vRest.x))*(1.0-smoothstep(.18,.21,abs(vRest.x)));
      float hem=1.0-smoothstep(.004,.012,abs(vRest.y-1.08));
      diffuseColor.rgb*=1.0+cloth*(.025*folds-.27*panel-.16*hem);
      float seamDist=abs(abs(vRest.x)-.212+.65*(vRest.y-1.37));
      float seam=1.0-smoothstep(.001,.003+fwidth(seamDist),seamDist);
      diffuseColor.rgb+=vec3(.18)*seam*cloth*smoothstep(1.36,1.41,vRest.y);
      float yoke=smoothstep(1.37,1.45,vRest.y);
      diffuseColor.rgb*=1.0-.18*cloth*yoke;
      float sock=(1.0-smoothstep(.35,.45,vRest.y))*smoothstep(.12,.17,vRest.y);
      float knit=vRest.y*270.0;
      diffuseColor.rgb*=1.0+.055*sock*cos(knit)*(1.0-smoothstep(.6,3.14,fwidth(knit)));
    `,
      );
  };
  return mat;
}
