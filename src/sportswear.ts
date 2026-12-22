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
  const surface = new T.BufferAttribute(new Float32Array(colors.count * 2), 2);
  for (let i = 0; i < colors.count; i++) {
    const r = colors.getX(i),
      b = colors.getZ(i);
    const shirt = b > 0.2 && r < 0.02,
      body = r > 0.44 && r < 0.5 && b < 0.12;
    const boot = geometry.getAttribute("position").getY(i) < 0.112;
    const color = shirt ? kit : body ? skin : null;
    if (color) colors.setXYZ(i, color.r, color.g, color.b);
    surface.setXY(
      i,
      boot ? 0.34 : body ? 0.61 : shirt ? 0.82 : 0.92,
      shirt ? 1 : 0,
    );
  }
  geometry.setAttribute("finish", surface);
  const mat = new T.MeshStandardMaterial({
    vertexColors: true,
    side: T.DoubleSide,
  });
  mat.onBeforeCompile = (shader) => {
    const vary = "varying vec2 vFinish; varying vec3 vRest;\n";
    shader.vertexShader =
      vary +
      "attribute vec2 finish;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
      #include <begin_vertex>
      vFinish=finish;
      vRest=position;`,
      );
    shader.fragmentShader =
      vary +
      shader.fragmentShader.replace(
        "#include <roughnessmap_fragment>",
        `
      #include <roughnessmap_fragment>
      roughnessFactor=vFinish.x;
      float cloth=smoothstep(.35,.95,vFinish.y);
      float rib=vRest.x*145.0+2.0*sin(vRest.y*19.0)+vRest.z*27.0;
      float folds=cos(rib)*(1.0-smoothstep(.8,3.14,fwidth(rib)));
      float panel=smoothstep(.115,.17,abs(vRest.x))*(1.0-smoothstep(.18,.21,abs(vRest.x)));
      float hem=1.0-smoothstep(.004,.012,abs(vRest.y-1.08));
      diffuseColor.rgb*=1.0+cloth*(.085*folds-.27*panel-.16*hem);
      float sock=(1.0-smoothstep(.35,.45,vRest.y))*smoothstep(.12,.17,vRest.y);
      float knit=vRest.y*270.0;
      diffuseColor.rgb*=1.0+.055*sock*cos(knit)*(1.0-smoothstep(.6,3.14,fwidth(knit)));
    `,
      );
  };
  return mat;
}
