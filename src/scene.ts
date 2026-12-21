import * as T from "three";
import type { Drill, Piece } from "./data";
import { dimensions, playback } from "./spatial";

export function scene(canvas: HTMLCanvasElement, d: Drill) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
  });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
  const world = new T.Scene(),
    camera = new T.PerspectiveCamera(39, 1, 0.1, 900);
  world.background = new T.Color(0x102d34);
  world.add(new T.HemisphereLight(0xfffaf2, 0x91b5c4, 1.9));
  const sun = new T.DirectionalLight(0xfff6db, 2.15);
  sun.position.set(-10, 18, 8);
  world.add(sun);
  const [w, h] = dimensions(d.field),
    play = playback(d);
  const x = (n: number) => (n / 300 - 0.5) * w,
    z = (n: number) => (n / 150 - 0.5) * h;
  const box = new T.BoxGeometry(),
    sphere = new T.SphereGeometry(1, 16, 12),
    cone = new T.ConeGeometry(0.18, 0.35, 12);
  const mats = new Map<number, T.MeshStandardMaterial>();
  const resources = new Set<T.BufferGeometry>([box, sphere, cone]);
  function part(
    g: T.Object3D,
    c: number,
    px: number,
    py: number,
    pz: number,
    a: number,
    b: number,
    k: number,
    geom: T.BufferGeometry = box,
  ) {
    if (!mats.has(c))
      mats.set(c, new T.MeshStandardMaterial({ color: c, roughness: 0.82 }));
    const mesh = new T.Mesh(geom, mats.get(c));
    mesh.scale.set(a, b, k);
    mesh.position.set(px, py, pz);
    g.add(mesh);
    return mesh;
  }
  const white = 0xffffff,
    dark = 0x142035;
  part(world, 0x154e43, 0, -0.24, 0, w + 0.8, 0.4, h + 0.8);
  for (let i = 0; i < 12; i++)
    part(
      world,
      i % 2 ? 0x21845c : 0x258f64,
      w * ((i + 0.5) / 12 - 0.5),
      -0.04,
      0,
      w / 12,
      0.08,
      h,
    );
  for (const sign of [-1, 1]) {
    part(world, white, 0, 0.012, (sign * h) / 2, w, 0.022, 0.055);
    part(world, white, (sign * w) / 2, 0.012, 0, 0.055, 0.022, h);
    if (d.pitch === "full" || (d.pitch === "half" && sign === 1)) {
      part(world, white, sign * w * 0.34, 0.015, 0, 0.055, 0.02, h * 0.54);
      for (const side of [-1, 1])
        part(
          world,
          white,
          sign * w * 0.42,
          0.015,
          side * h * 0.27,
          w * 0.16,
          0.02,
          0.055,
        );
    }
  }
  if (d.pitch === "full") {
    part(world, white, 0, 0.013, 0, 0.055, 0.02, h);
    const ring = new T.TorusGeometry(h * 0.15, 0.032, 6, 64);
    resources.add(ring);
    part(world, white, 0, 0.02, 0, 1, 1, 1, ring).rotation.x = Math.PI / 2;
  }
  const shadow = new T.MeshBasicMaterial({
    color: 0x001e18,
    transparent: true,
    opacity: 0.38,
  });
  const actors = new Map<
    string,
    { g: T.Group; joints: T.Group[]; length: number }
  >();
  const model = (p: Piece) => {
    const g = new T.Group(),
      joints: T.Group[] = [];
    world.add(g);
    const kit = p.type === "blue" ? 0x1654f2 : 0xee392c;
    if (p.type === "blue" || p.type === "red") {
      const skin = 0xca8a63;
      part(g, kit, 0, 1.14, 0, 0.247, 0.37, 0.155, sphere);
      part(g, dark, 0, 0.86, 0, 0.42, 0.2, 0.27);
      part(g, skin, 0, 1.64, 0, 0.146, 0.182, 0.147, sphere);
      part(g, 0x322325, 0, 1.74, -0.023, 0.154, 0.108, 0.143, sphere);
      part(g, white, 0, 1.35, -0.124, 0.13, 0.032, 0.02);
      for (const side of [-1, 1]) {
        const leg = new T.Group(),
          arm = new T.Group();
        leg.position.set(side * 0.115, 0.84, 0);
        arm.position.set(side * 0.239, 1.37, 0);
        g.add(leg, arm);
        joints.push(leg, arm);
        part(leg, dark, 0, -0.13, 0, 0.18, 0.28, 0.22);
        part(leg, skin, 0, -0.33, 0, 0.14, 0.18, 0.14);
        part(leg, white, 0, -0.56, 0, 0.125, 0.36, 0.135);
        part(leg, 0x122436, 0, -0.76, 0.05, 0.16, 0.13, 0.28);
        part(arm, kit, 0, -0.1, 0, 0.148, 0.235, 0.18);
        part(arm, skin, 0, -0.33, 0, 0.115, 0.28, 0.125);
        part(arm, skin, 0, -0.51, 0.062, 0.11, 0.19, 0.12).rotation.x = -0.6;
        arm.rotation.z = side * 0.13;
      }
      g.rotation.y = p.type === "blue" ? Math.PI / 2 : -Math.PI / 2;
    } else if (p.type === "ball") {
      part(g, white, 0, 0.165, 0, 0.165, 0.165, 0.165, sphere);
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        part(
          g,
          dark,
          0.138 * Math.sin(a),
          0.165 + 0.138 * Math.cos(a),
          0,
          0.049,
          0.05,
          0.05,
          sphere,
        );
      }
      part(g, dark, 0, 0.165, 0.145, 0.06, 0.06, 0.04, sphere);
    } else if (p.type === "cone") {
      part(g, 0xff8618, 0, 0.175, 0, 1, 1, 1, cone);
      part(g, white, 0, 0.16, 0, 0.105, 0.036, 0.105, sphere);
    } else if (p.type === "goal") {
      for (const side of [-1, 1])
        part(g, white, 0, 0.75, side * 1.45, 0.09, 1.5, 0.09);
      part(g, white, 0, 1.5, 0, 0.09, 0.09, 3);
      for (let i = 0; i < 13; i++)
        part(
          g,
          0xd6efee,
          0.34,
          0.74,
          (i - 6) * 0.24,
          0.022,
          1.62,
          0.022,
        ).rotation.z = 0.43;
      if (p.x < 150) g.rotation.y = Math.PI;
    } else if (p.type === "ladder") {
      for (let i = -4; i <= 4; i++)
        part(g, 0xffbb22, i * 0.34, 0.03, 0, 0.045, 0.04, 0.72);
      for (const side of [-1, 1])
        part(g, dark, 0, 0.025, side * 0.36, 2.8, 0.04, 0.04);
    } else if (p.type === "dummy") {
      part(g, 0xf9b935, 0, 0.73, 0, 0.44, 1.45, 0.12);
      part(g, 0xf9b935, 0, 1.56, 0, 0.16, 0.17, 0.15, sphere);
    } else if (p.type === "zone") {
      part(g, 0x52ae70, 0, 0.014, 0, 1, 0.014, 1);
    } else {
      const color = p.type === "run" ? 0xffea60 : white;
      part(g, color, 0.47, 0.058, 0, 0.94, 0.022, 0.055);
      for (const side of [-1, 1])
        part(g, color, 0.93, 0.06, 0.12 * side, 0.18, 0.024, 0.06).rotation.y =
          side * 0.55;
    }
    if (joints.length || p.type === "ball") {
      const m = new T.Mesh(sphere, shadow);
      m.scale.set(0.36, 0.012, 0.51);
      m.position.set(0.08, 0.024, -0.14);
      g.add(m);
    }
    return { g, joints, length: 0 };
  };
  let last = -1,
    previous: Piece[] = [];
  function draw(
    progress: number,
    yaw: number,
    tilt: number,
    zoom: number,
    paths: boolean,
  ) {
    const points = play.at(progress);
    for (const { g } of actors.values()) g.visible = false;
    for (const p of points) {
      const key = p.type + p.id;
      let a = actors.get(key);
      if (!a) {
        a = model(p);
        actors.set(key, a);
      }
      const { g, joints } = a;
      g.visible = true;
      g.position.set(x(p.x), 0, z(p.y));
      if (p.x2 !== undefined && p.y2 !== undefined) {
        const dx = x(p.x2) - x(p.x),
          dz = z(p.y2) - z(p.y);
        if (p.type === "zone") {
          g.position.x += dx / 2;
          g.position.z += dz / 2;
          g.scale.set(Math.abs(dx), 1, Math.abs(dz));
        } else {
          g.visible = paths;
          const length = Math.hypot(dx, dz);
          g.children[0].scale.x = length;
          g.children[0].position.x = length / 2;
          for (const tip of g.children.slice(1)) {
            tip.position.x = length - 0.2;
            tip.scale.x = 0.5;
          }
          g.rotation.y = -Math.atan2(dz, dx);
        }
      }
      if (joints.length) {
        const prev = previous.find((q) => q.id === p.id);
        const dx = prev ? x(p.x) - x(prev.x) : 0,
          dz = prev ? z(p.y) - z(prev.y) : 0;
        const moving =
          progress > last && progress < 1 && Math.hypot(dx, dz) > 0.00001;
        if (moving) {
          g.rotation.y = Math.atan2(dx, dz);
          a.length += Math.hypot(dx, dz);
        }
        joints.forEach(
          (j, i) =>
            (j.rotation.x = moving
              ? Math.sin(a.length * 3.3) * (i === 0 || i === 3 ? 0.52 : -0.52)
              : 0),
        );
      }
    }
    last = progress;
    previous = points;
    const a = (yaw * Math.PI) / 180,
      b = (tilt * Math.PI) / 180;
    const distance =
      (Math.max(
        (w * Math.abs(Math.cos(a)) + h * Math.abs(Math.sin(a))) / camera.aspect,
        h * Math.abs(Math.cos(a)) + w * Math.abs(Math.sin(a)),
      ) *
        1.53 +
        Math.max(w, h) * 0.32) /
      zoom;
    camera.position.set(
      distance * Math.sin(a) * Math.cos(b),
      distance * Math.sin(b),
      distance * Math.cos(a) * Math.cos(b),
    );
    camera.lookAt(0, 0.45, 0);
    renderer.render(world, camera);
  }
  function resize() {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!height || !width) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }
  resize();
  return {
    draw,
    resize,
    dispose() {
      resources.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      shadow.dispose();
      renderer.dispose();
    },
  };
}
