import { trainingBase, turfMaps } from "./trainingBase";
import { woodland } from "./surfaces";
import { rondo } from "./rondo";
import { athlete, rig } from "./athlete";
import { squad, type Body, type Limb } from "./squad";
import { framing, type Shot } from "./camera";
import { simulate } from "./duel";
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Drill, Piece } from "./data";
import { choreography, ground, keyOf, type Pose } from "./motion";

export type Look = {
  angle: number;
  tilt: number;
  zoom: number;
  paths: boolean;
  badges?: boolean;
  /** Keep the ball in the middle. */
  follow?: boolean;
  shot?: Shot;
  /** See through the eyes of this player. */
  eyes?: string;
  /** Those eyes watch the ball unless this is false. */
  track?: boolean;
};
const SKY = 0xd9edf0,
  WHITE = 0xffffff,
  BLUE = 0x1d4ed8,
  RED = 0xe5383b;
const skins = [0xe0a884, 0xc68a62, 0x8d5a3c, 0xf0c3a0],
  hairs = [0x2b1d18, 0x5a3820, 0x14110f, 0xb98848];

function paint(
  w: number,
  h: number,
  draw: (c: CanvasRenderingContext2D) => void,
) {
  const el = document.createElement("canvas");
  el.width = w;
  el.height = h;
  draw(el.getContext("2d")!);
  const map = new T.CanvasTexture(el);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}
/** Same markings, in the same units, as the 2D board. */
const lawns = new Map<string, HTMLCanvasElement>();
function turf(d: Drill) {
  /* Two million grass pixels take a phone a while, so each pitch grows once. */
  const grown = lawns.get(d.pitch);
  if (grown) {
    const map = new T.CanvasTexture(grown);
    map.colorSpace = T.SRGBColorSpace;
    return map;
  }
  const map = paint(2048, 1024, (c) => {
    c.scale(2048 / 300, 1024 / 150);
    for (let i = 0; i < 12; i++) {
      c.fillStyle = i % 2 ? "#397f45" : "#468c4a";
      c.fillRect(i * 25, 0, 25.2, 150);
    }
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 9000; i++) {
      c.fillStyle = i % 2 ? "#ffffff12" : "#0b3a1c16";
      c.fillRect(random() * 300, random() * 150, 0.35, 0.9);
    }
    // Seeded blades and worn patches, baked once without a texture download.
    const pixels = c.getImageData(0, 0, 2048, 1024);
    for (let y = 0; y < 1024; y++) {
      let grain = 0;
      for (let x = 0; x < 2048; x++) {
        grain = grain * 0.54 + (random() - 0.5) * 31;
        const i = (y * 2048 + x) * 4;
        const wear = Math.max(
          0,
          1 - Math.hypot((Math.min(x, 2048 - x) - 85) / 140, (y - 512) / 125),
        );
        const patch = Math.sin(x*.017+Math.sin(y*.03))*Math.cos(y*.027+x*.008);
        pixels.data[i] += patch*6 + grain * 0.87 + wear * 46;
        pixels.data[i + 1] += patch*4 + grain + wear * 9;
        pixels.data[i + 2] += grain * 0.53 - wear * 12;
      }
    }
    c.putImageData(pixels, 0, 0);
    c.strokeStyle = "#ffffffe0";
    c.lineWidth = 1;
    c.strokeRect(10, 9, 280, 132);
    const line = (path: string) => c.stroke(new Path2D(path));
    if (d.pitch === "full") {
      line(
        "M150 9V141M10 37H48V113H10M290 37H252V113H290M10 56H25V94H10M290 56H275V94H290",
      );
      line("M173 75A23 23 0 1 1 127 75A23 23 0 1 1 173 75");
    }
    if (d.pitch === "half")
      line(
        "M10 36A39 39 0 0 1 10 114M290 24H222V126H290M290 50H266V100H290M222 51Q190 75 222 99",
      );
  });
  lawns.set(d.pitch, map.image);
  return map;
}
type Part = [
  geometry: T.BufferGeometry,
  color: number,
  position: [number, number, number],
  scale?: [number, number, number],
  tilt?: number,
];
/** One mesh instead of a dozen keeps phones fast. */
function bake(parts: Part[]) {
  const tint = new T.Color(),
    m = new T.Matrix4();
  const ready = parts.map(([g, color, p, s = [1, 1, 1], tilt = 0]) => {
    const copy = g
      .clone()
      .applyMatrix4(
        m.compose(
          new T.Vector3(...p),
          new T.Quaternion().setFromEuler(new T.Euler(tilt, 0, 0)),
          new T.Vector3(...s),
        ),
      );
    tint.set(color);
    const n = copy.attributes.position.count,
      colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) tint.toArray(colors, i * 3);
    copy.setAttribute("color", new T.BufferAttribute(colors, 3));
    return copy;
  });
  const all = mergeGeometries(ready);
  ready.forEach((g) => g.dispose());
  return all;
}

/** Sharpness and shadow detail, from a fast phone to a slow one. */
const levels = [
  [2, 2048],
  [1.5, 2048],
  [1.5, 1024],
  [1, 1024],
  [1, 0],
];
/** What this device managed last time; the next drill starts from there. */
let level = 0;

export function scene(canvas: HTMLCanvasElement, d: Drill, output = false) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true });
  const [sharp, detail] = output ? [1, 2048] : levels[level];
  renderer.setPixelRatio(Math.min(sharp, window.devicePixelRatio));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const trash = new Set<{ dispose(): void }>();
  const keep = <X extends { dispose(): void }>(x: X) => {
    trash.add(x);
    return x;
  };
  const world = new T.Scene(),
    camera = new T.PerspectiveCamera(39, 1, 0.1, 2000),
    moves = choreography(d),
    duel = d.duel ? simulate(d.duel) : undefined,
    { w, h, x, z } = ground(d),
    size = moves.size,
    span = Math.max(w, h),
    /* The painted plane reaches past the touchlines. */
    [wide, deep] = [(w * 300) / 280, (h * 150) / 132],
    edge = span * 2.4 + 24;
  world.background = keep(
    paint(4, 256, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 256);
      g.addColorStop(0, "#69aede");
      g.addColorStop(0.5, "#d9edf0");
      g.addColorStop(1, "#d9edf0");
      c.fillStyle = g;
      c.fillRect(0, 0, 4, 256);
    }),
  );
  const fog = new T.Fog(SKY, 10, 100);
  world.fog = fog;
  world.add(new T.HemisphereLight(0xddeeff, 0xb8b791, 1.64));
  const sun = new T.DirectionalLight(0xffedcf, 2.85),
    cover = Math.hypot(wide, deep) / 2 + 2;
  sun.position.set(-1.9 * cover, cover * 1.48, 0.85 * cover);
  sun.castShadow = detail > 0;
  sun.shadow.mapSize.setScalar(detail || 1024);
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, {
    left: -cover,
    right: cover,
    top: cover,
    bottom: -cover,
    near: 0.1,
    far: cover * 5,
  });
  world.add(sun);
  const rim = new T.DirectionalLight(0xd1ecff, 0.47);
  rim.position.set(2, 1, -3);
  world.add(rim);

  const ball3 = keep(new T.SphereGeometry(1, 18, 14)),
    tube = keep(new T.CylinderGeometry(1, 1, 1, 14)),
    taper = keep(new T.CylinderGeometry(1, 0.8, 1, 16)),
    flare = keep(new T.CylinderGeometry(0.86, 1, 1, 16)),
    cube = keep(new T.BoxGeometry()),
    flat = keep(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));
  // Elliptical sections from hem to shoulders, and ankle to knee.
  function profile(rows: number[][]) {
    const pos: number[] = [],
      uv: number[] = [],
      indices: number[] = [];
    const sides = 20;
    rows.forEach(([y, rx, rz, z = 0], j) => {
      for (let k = 0; k < sides; k++) {
        const a = (k * Math.PI * 2) / sides;
        pos.push(rx * Math.sin(a), y, z + rz * Math.cos(a));
        uv.push(k / sides, j / (rows.length - 1));
        const l = j * sides + k,
          r = j * sides + ((k + 1) % sides);
        if (j) indices.push(l - sides, r - sides, l, l, r - sides, r);
      }
    });
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(indices);
    g.computeVertexNormals();
    return keep(g);
  }
  const shirt = profile([
    [0.09, 0.175, 0.124],
    [0.15, 0.188, 0.13],
    [0.19, 0.172, 0.116],
    [0.27, 0.168, 0.114],
    [0.39, 0.202, 0.131, 0.006],
    [0.48, 0.216, 0.131, 0.009],
    [0.53, 0.223, 0.112],
    [0.575, 0.169, 0.092],
    [0.605, 0.074, 0.071],
    [0.605, 0, 0],
  ]);
  const calf = profile([
    [-0.385, 0.037, 0.044],
    [-0.305, 0.04, 0.048],
    [-0.21, 0.055, 0.066, -0.01],
    [-0.145, 0.067, 0.078, -0.017],
    [-0.1, 0.068, 0.075, -0.009],
    [-0.025, 0.055, 0.058],
  ]);
  const quad = profile([
    [-0.42, 0.052, 0.061],
    [-0.35, 0.063, 0.073, 0.005],
    [-0.26, 0.081, 0.093, 0.006],
    [-0.17, 0.087, 0.095],
  ]);
  const cloth = keep(new T.MeshLambertMaterial({ vertexColors: true }));
  const solid = (geometry: T.BufferGeometry) => {
    const mesh = new T.Mesh(geometry, cloth);
    mesh.castShadow = true;
    return mesh;
  };

  /* Ground, pitch and a line of trees far away. */
  const meadow = new T.Mesh(
    keep(new T.CircleGeometry(edge * 3, 48).rotateX(-Math.PI / 2)),
    keep(new T.MeshLambertMaterial({ color: 0x347445 })),
  );
  meadow.position.y = -0.03;
  world.add(meadow);
  const grass = keep(turf(d));
  grass.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const maps=turfMaps(wide,deep);
  keep(maps.normalMap);
  keep(maps.roughnessMap);
  const pitch = new T.Mesh(
    flat,
    keep(new T.MeshStandardMaterial({map:grass,...maps,normalScale:new T.Vector2(.48,.48)})),
  );
  pitch.scale.set(wide, 1, deep);
  pitch.receiveShadow = true;
  world.add(pitch);
  // Inward-facing boards keep the near touchline clear at low angles.
  const boards = new T.Group();
  const panel = keep(new T.PlaneGeometry());
  for (const side of [0, 1]) {
    const width = (side ? deep : wide) + 9;
    const strip = keep(
      paint(1024, 128, (c) => {
        c.fillStyle = "#102d35";
        c.fillRect(0, 0, 1024, 128);
        c.fillStyle = "#9feb8b";
        c.fillRect(0, 0, 1024, 5);
        c.fillStyle = "#ecfff2";
        c.font = "italic 900 62px sans-serif";
        c.fillText("TOUCHLINE", 80, 87);
        c.fillStyle = "#9feb8b";
        for (let j = 0; j < 5; j++) c.fillRect(650 + j * 60, 42, 32, 44);
        c.fillStyle = "#405c63";
        c.fillRect(0, 0, 6, 128);
      }),
    );
    strip.wrapS = T.RepeatWrapping;
    strip.repeat.x = Math.max(1, Math.round(width / 6));
    strip.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const mat = keep(new T.MeshLambertMaterial({ map: strip }));
    for (const sign of [-1, 1]) {
      const board = new T.Mesh(panel, mat);
      board.scale.set(width, 0.78, 1);
      board.rotation.y = side
        ? (-sign * Math.PI) / 2
        : sign === 1
          ? Math.PI
          : 0;
      board.position.set(
        side ? sign * (wide / 2 + 4.5) : 0,
        0.36,
        side ? 0 : sign * (deep / 2 + 4.5),
      );
      boards.add(board);
    }
  }
  // A front-sided net lets the pitch-side camera see through the near fence.
  const fence = keep(paint(256,256,c=>{
    c.fillStyle="#32454c";
    c.fillRect(0,0,5,256);
    c.fillRect(0,0,256,4);
    c.fillStyle="#36474577";
    for(let i=0;i<256;i+=8){
      c.fillRect(i,0,1,256);
      c.fillRect(0,i,256,1);
    }
  }));
  const sections = new T.Group();
  for(const board of boards.children){
    const net=keep(fence.clone());
    net.wrapS=T.RepeatWrapping;
    net.repeat.x=Math.ceil(board.scale.x/3);
    const wire=keep(new T.MeshBasicMaterial({map:net,transparent:true,depthWrite:false}));
    const section=new T.Mesh(panel,wire);
    section.position.copy(board.position);
    section.rotation.copy(board.rotation);
    section.scale.set(board.scale.x,3,1);
    section.translateZ(-.15);
    section.position.y=1.5;
    sections.add(section);
  }
  boards.add(sections);
  const base=keep(trainingBase(wide,deep));
  boards.add(base.root);
  world.add(boards);
  const foliage=keep(paint(512,512,woodland));
  const crown = keep(new T.PlaneGeometry(1,1)),
    trees = new T.InstancedMesh(
      crown,
      keep(new T.MeshBasicMaterial({map:foliage, alphaTest:.37,side:T.DoubleSide})),
      180,
    );
  for (let i = 0; i < trees.count; i++) {
    const a = (i / trees.count) * 2 * Math.PI,
      odd = ((i * 37) % 11) / 11,
      tall = edge * (0.024 + 0.06 * odd);
    trees.setColorAt(
      i,
      new T.Color().setHSL(
        0.2 + 0.13 * odd,
        0.14 + 0.1 * odd,
        0.51 + .36*odd,
      ),
    );
    trees.setMatrixAt(
      i,
      new T.Matrix4().compose(
        new T.Vector3(
          Math.cos(a) * edge * (1.12 + odd * 0.18),
          tall * .98,
          Math.sin(a) * edge * (1.12 + odd * 0.18),
        ),
        new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0), -a-Math.PI/2),
        new T.Vector3(tall*(1.5+odd*.6), tall*2, 1),
      ),
    );
  }
  world.add(trees);

  /* Numbers follow the 2D board, so the coach can point at "blue 2". */
  const numbers = new Map<string, number>();
  for (const frame of d.frames) {
    const count: Record<string, number> = { blue: 0, red: 0 };
    for (const p of frame)
      if (p.type in count) {
        count[p.type]++;
        if (!numbers.has(keyOf(p))) numbers.set(keyOf(p), count[p.type]);
      }
  }
  const team =
    d.id === "rondo-classic" ? undefined : squad(rig, d.age, numbers.size > 5);
  if (team) trash.add(team);
  type Actor = {
    g: T.Object3D;
    show(p: Piece, progress: number, look: Look): void;
  };
  const labels: T.Sprite[] = [];
  function addNumber(g: T.Object3D, n: number, red: boolean) {
    const badge = new T.Sprite(
      keep(
        new T.SpriteMaterial({
          fog: false,
          map: keep(
            paint(128, 128, (c) => {
              c.fillStyle = red ? "#e5383b" : "#1d4ed8";
              c.strokeStyle = "white";
              c.lineWidth = 9;
              c.beginPath();
              c.arc(64, 64, 56, 0, 7);
              c.fill();
              c.stroke();
              c.fillStyle = "white";
              c.font = "800 70px Manrope, sans-serif";
              c.textAlign = "center";
              c.fillText(String(n), 64, 89);
            }),
          ),
        }),
      ),
    );
    const dot = Math.max(0.46, (span * 0.04) / size);
    badge.userData.size = dot;
    g.add(badge);
    labels.push(badge);
  }
  /* Simple figure, drawn when the model is missing or for comparison. */
  function blocks(
    n: number,
    red: boolean,
    keeper: boolean,
    print: T.Texture,
  ): Body {
    const kit = keeper ? 0xff8a1f : red ? RED : BLUE,
      shorts = red ? 0x27303d : WHITE,
      sock = red ? 0x27303d : WHITE,
      pick = n + (red ? 2 : 0),
      skin = skins[pick % 4],
      hair = hairs[(pick * 3) % 4];
    const g = new T.Group(),
      body = new T.Group(),
      hips = 0.86;
    body.position.y = hips;
    g.add(body);
    body.add(
      solid(
        keep(
          bake([
            [shirt, kit, [0, 0, 0]],
            [tube, WHITE, [0, 0.598, 0], [0.088, 0.019, 0.081]],
            [tube, kit, [0, 0.61, 0], [0.074, 0.008, 0.071]],
            [ball3, WHITE, [0.089, 0.46, 0.129], [0.023, 0.027, 0.007]],
            [
              ball3,
              keeper ? BLUE : kit,
              [0.089, 0.462, 0.135],
              [0.012, 0.015, 0.004],
            ],
            [cube, WHITE, [-0.094, 0.46, 0.125], [0.046, 0.012, 0.007]],
            [tube, shorts, [0, 0.131, 0], [0.191, 0.026, 0.136]],
            [flare, shorts, [0, 0.04, 0], [0.185, 0.2, 0.135]],
            [tube, skin, [0, 0.64, 0.005], [0.052, 0.12, 0.052]],
          ]),
        ),
      ),
    );
    const head = new T.Group();
    body.add(head);
    head.add(
      solid(
        keep(
          bake([
            [ball3, skin, [0, 0.785, 0.015], [0.098, 0.128, 0.112]],
            [ball3, skin, [0.094, 0.782, 0.006], [0.017, 0.031, 0.021]],
            [ball3, skin, [-0.094, 0.782, 0.006], [0.017, 0.031, 0.021]],
            [ball3, skin, [0, 0.728, 0.049], [0.076, 0.064, 0.069]],
            [ball3, hair, [0, 0.831, -0.012], [0.106, 0.112, 0.118]],
            [ball3, skin, [0, 0.775, 0.125], [0.016, 0.022, 0.02]],
            [ball3, 0x1a1a1a, [0.036, 0.8, 0.117], [0.012, 0.016, 0.01]],
            [ball3, 0x1a1a1a, [-0.036, 0.8, 0.117], [0.012, 0.016, 0.01]],
          ]),
        ),
      ),
    );
    const back = new T.Mesh(
      keep(new T.PlaneGeometry(0.2, 0.2)),
      keep(new T.MeshLambertMaterial({ map: print, transparent: true })),
    );
    back.position.set(0, 0.38, -0.129);
    back.rotation.y = Math.PI;
    body.add(back);
    const thigh = keep(
        bake([
          [flare, shorts, [0, -0.1, 0], [0.098, 0.24, 0.108]],
          [quad, skin, [0, 0, 0]],
          [tube, kit, [0, -0.209, 0], [0.101, 0.015, 0.112]],
          [ball3, skin, [0, -0.4, 0], [0.061, 0.066, 0.064]],
        ]),
      ),
      shin = keep(
        bake([
          [calf, sock, [0, 0, 0]],
          [tube, kit, [0, -0.049, 0], [0.068, 0.019, 0.075]],
          [tube, WHITE, [0, -0.067, 0], [0.071, 0.018, 0.078]],
          [ball3, 0x151d29, [0, -0.39, 0.045], [0.055, 0.052, 0.12]],
          [
            ball3,
            pick % 2 ? 0xf8a839 : 0xc1ed5a,
            [0, -0.413, 0.055],
            [0.057, 0.019, 0.121],
          ],
          [ball3, WHITE, [0, -0.357, 0.074], [0.034, 0.009, 0.042], 0.32],
        ]),
      ),
      upper = keep(
        bake([
          [ball3, kit, [0, -0.01, 0], [0.074, 0.074, 0.074]],
          [taper, kit, [0, -0.1, 0], [0.071, 0.18, 0.073]],
          [tube, WHITE, [0, -0.151, 0], [0.071, 0.018, 0.075]],
          [taper, skin, [0, -0.215, 0], [0.047, 0.13, 0.049]],
        ]),
      ),
      fore = keep(
        bake([
          [taper, skin, [0, -0.11, 0], [0.045, 0.23, 0.046]],
          [ball3, skin, [0, -0.075, 0], [0.049, 0.096, 0.053]],
          [ball3, skin, [0, -0.255, 0], [0.042, 0.056, 0.04]],
        ]),
      );
    const limbs = [-1, 1].map((side) => {
      const leg = new T.Group(),
        knee = new T.Group(),
        arm = new T.Group(),
        elbow = new T.Group();
      leg.position.set(side * 0.094, hips, 0);
      knee.position.y = -0.41;
      arm.position.set(side * 0.228, 0.52, 0);
      elbow.position.y = -0.28;
      leg.add(solid(thigh), knee);
      knee.add(solid(shin));
      arm.add(solid(upper), elbow);
      elbow.add(solid(fore));
      if (keeper)
        elbow.add(
          mesh([
            [ball3, WHITE, [0, -0.276, 0.01], [0.071, 0.108, 0.06]],
            [ball3, 0x193759, [0, -0.214, 0], [0.061, 0.034, 0.056]],
          ]),
        );
      g.add(leg);
      body.add(arm);
      return { side, leg, knee, arm, elbow };
    });
    return {
      g,
      body,
      head,
      limbs,
      hips,
      reach: 0.56,
      settle(drop) {
        body.position.y = hips - drop;
        for (const { leg } of limbs) leg.position.y = hips - drop;
      },
    };
  }
  function player(p: Piece): Actor {
    const key = keyOf(p),
      n = numbers.get(key) ?? 1,
      red = p.type === "red",
      keeper = duel
        ? p.id === "keeper"
        : d.tactics?.[red ? "red" : "blue"].keeper === p.id,
      print = keep(
        paint(128, 128, (c) => {
          c.fillStyle = keeper ? "#173049" : "white";
          c.font = "800 104px Manrope, sans-serif";
          c.textAlign = "center";
          c.fillText(String(n), 64, 102);
        }),
      ),
      pick = n + (red ? 2 : 0);
    const { g, body, head, limbs, hips, reach, settle } =
      team?.member({
        shirt: keeper ? 0xf2bd16 : red ? 0xe53d1e : 0x1150af,
        shorts: red ? 0x142039 : WHITE,
        skin: skins[pick % 4],
        hair: [0x2b1d18, 0x4a2d18, 0x14110f, 0x7d5426][(pick * 3) % 4],
        keeper,
        number: print,
      }) ?? blocks(n, red, keeper, print);
    g.scale.setScalar(size);
    function reachBall(bx: number, bz: number, height: number, blend: number) {
      const ball = new T.Vector3(bx, 0.116 * size + height, bz);
      const down = new T.Vector3(0, -1, 0);
      for (const { arm, elbow, side } of limbs) {
        const offset = arm.parent!.worldToLocal(ball.clone()).sub(arm.position);
        offset.x += side * 0.094;
        const angle = Math.acos(Math.min(1, offset.length() / reach));
        const aim = new T.Quaternion().setFromUnitVectors(
          down,
          offset.normalize(),
        );
        aim.multiply(
          new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), angle),
        );
        arm.quaternion.slerp(aim, blend);
        elbow.rotation.x += (-2 * angle - elbow.rotation.x) * blend;
      }
    }
    addNumber(g, n, red);
    return {
      g,
      show(_, progress, look) {
        const at = moves.pose(key, progress)!;
        g.position.set(at.x, 0, at.z);
        g.rotation.set(0, at.turn, 0, "YXZ");
        head.rotation.y = at.glance ?? 0;
        g.visible = look.eyes !== key;
        const drop = bend(at, red, body, limbs);
        let hold: (() => void) | undefined,
          fallen = 0;
        if (keeper && !duel) {
          const ready = Math.max(0, 1 - Math.abs(at.receive) / 0.48);
          const stance = 0.25 * (1 - at.effort) + 0.65 * ready;
          body.rotation.x += 0.35 * stance;
          for (const limb of limbs) {
            limb.arm.rotation.z += limb.side * 0.55 * stance;
            limb.arm.rotation.x -= 0.65 * stance;
            limb.leg.rotation.z += limb.side * 0.24 * stance;
            limb.knee.rotation.x += 0.48 * stance;
            limb.leg.rotation.x -= 0.24 * stance;
          }
        }
        if (at.dive && keeper && !duel) {
          const { amount, side, lift, x: bx, z: bz } = at.dive;
          const face = red ? -Math.PI / 2 : Math.PI / 2;
          const delta = face - at.turn;
          g.rotation.y += Math.atan2(Math.sin(delta), Math.cos(delta)) * amount;
          g.rotation.z = -side * amount * 1.51;
          // Pivot about the pelvis, then land on the hip and recover.
          const offset = hips * size * Math.sin(g.rotation.z);
          g.position.x += offset * Math.cos(g.rotation.y);
          g.position.z -= offset * Math.sin(g.rotation.y);
          g.position.y =
            size *
            (hips * (1 - Math.cos(g.rotation.z)) -
              (hips - 0.3) * amount * amount +
              lift);
          body.rotation.x *= 1 - amount;
          for (const limb of limbs) {
            limb.leg.rotation.x += (0.07 - limb.leg.rotation.x) * amount;
            limb.leg.rotation.z *= 1 - amount;
            limb.knee.rotation.x += (0.34 - limb.knee.rotation.x) * amount;
          }
          fallen = amount;
          hold = () => reachBall(bx, bz, 0, amount);
        }
        if (duel) {
          const { dive, reach: high, brace } = duel.pose(progress);
          if (keeper) {
            const amount = Math.abs(dive);
            fallen = Math.min(1, amount);
            g.rotation.set(
              0,
              -Math.PI / 2,
              -dive * (1.32 - 0.44 * high),
              "YXZ",
            );
            g.position.y = amount * (0.12 + Math.max(0, high) * 0.5);
            body.rotation.x = 0.35 - 0.32 * amount;
            for (const limb of limbs) {
              limb.arm.rotation.x = -0.72 - amount * 1.95;
              limb.arm.rotation.z = limb.side * (0.58 - 0.3 * amount);
              limb.elbow.rotation.x = -0.52 + 0.46 * amount;
              limb.leg.rotation.z = limb.side * (0.25 - 0.14 * amount);
              limb.knee.rotation.x = 0.86 - 0.57 * amount;
              limb.leg.rotation.x = -0.46 + 0.38 * amount;
            }
            // Pivot about the hips during the dive. Close both gloves around
            // the deflection point, then blend back into the recovery pose.
            g.position.z -= size * 0.9 * Math.sin(-g.rotation.z);
            if (duel.save !== undefined) {
              const gap = Math.abs(progress * duel.seconds - duel.save);
              const blend = Math.max(0, 1 - gap / 0.26);
              if (blend > 0) {
                const ball = duel
                  .at(duel.save / duel.seconds)
                  .find((q) => q.type === "ball")!;
                hold = () =>
                  reachBall(x(ball.x), z(ball.y), ball.altitude ?? 0, blend);
              }
            }
          } else {
            body.rotation.z += (red ? -1 : 1) * 0.17 * brace;
            for (const limb of limbs)
              limb.arm.rotation.z += limb.side * 0.27 * brace;
          }
        }
        settle(drop, fallen);
        hold?.();
      },
    };
  }
  function bend(
    { effort: e, stride, kick, receive, foot, power, surface }: Pose,
    guard: boolean,
    body: T.Object3D,
    limbs: Limb[],
  ) {
    const rest = 1 - e,
      low = guard ? rest : rest * 0.25;
    /* Swing back, strike at zero, follow through. */
    const strike =
      kick > -0.24 && kick < 0.5
        ? Math.min(1, (kick + 0.24) / 0.12, (0.5 - kick) / 0.25)
        : 0;
    const control = Math.max(0, 1 - Math.abs(receive) / 0.27) * (1 - strike);
    const swing =
      kick < 0
        ? 0.7 * power - (0.7 * power + 0.49) * Math.max(0, 1 + kick / 0.15)
        : -0.49 - power * 0.64 * Math.min(1, kick / 0.15);
    body.rotation.set(
      0.05 + 0.17 * e + 0.2 * low - 0.12 * strike,
      0.13 * e * Math.sin(stride) +
        foot * (0.24 * strike * swing - 0.18 * control),
      foot * (0.13 * strike + 0.08 * control),
    );
    const drop =
      0.05 * low + 0.035 * control + 0.035 * e * Math.abs(Math.sin(stride));
    for (const { side, leg, knee, arm, elbow } of limbs) {
      const phase = stride + (side > 0 ? Math.PI : 0);
      let hip = -0.12 * e + 0.78 * e * Math.sin(phase) - 0.36 * low,
        bent =
          0.06 + 0.66 * low + e * (0.22 + 1.2 * Math.max(0, -Math.cos(phase)));
      if (side === foot && control) {
        hip += (-0.59 + Math.max(0, receive) * 1.6 - hip) * control;
        bent += (0.32 - bent) * control;
      }
      if (side !== foot) {
        const plant = Math.max(strike, control);
        hip += (-0.22 - hip) * plant;
        bent += (0.41 - bent) * plant;
      }
      if (side === foot && strike) {
        hip += (swing - hip) * strike;
        bent +=
          (0.14 + Math.min(1, Math.max(0, -kick / 0.14)) * power - bent) *
          strike;
      }
      leg.rotation.set(
        hip,
        side === foot
          ? side *
              (surface === "outside" ? -0.46 : surface === "sole" ? 0 : 0.52) *
              control
          : 0,
        side * (0.09 * low + 0.08 * strike),
      );
      knee.rotation.x = bent;
      if (side === foot && surface === "sole") {
        leg.rotation.x -= 0.19 * control;
        knee.rotation.x += 0.36 * control;
      }
      arm.rotation.set(
        -0.8 * e * Math.sin(phase) - 0.25 * low,
        0,
        side *
          (0.12 + 0.3 * (guard ? low : 0) + 0.55 * strike + 0.26 * control),
      );
      elbow.rotation.x = -0.25 - 0.45 * low - 1.1 * e;
    }
    return drop;
  }
  const leather = keep(new T.MeshLambertMaterial({ vertexColors: true }));
  let hide: T.BufferGeometry | undefined;
  /** White ball with the twelve dark patches everybody knows. */
  function skinned() {
    const g = keep(new T.IcosahedronGeometry(1, 9)),
      spots = new T.IcosahedronGeometry(1, 0).attributes.position,
      at = g.attributes.position,
      colors = new Float32Array(at.count * 3),
      a = new T.Vector3(),
      b = new T.Vector3();
    for (let i = 0; i < at.count; i++) {
      a.fromBufferAttribute(at, i);
      let close = -1;
      for (let k = 0; k < spots.count; k++)
        close = Math.max(close, a.dot(b.fromBufferAttribute(spots, k)));
      colors.fill(close > 0.93 ? 0.02 : 0.95, i * 3, i * 3 + 3);
    }
    g.setAttribute("color", new T.BufferAttribute(colors, 3));
    return g;
  }
  function football(p: Piece): Actor {
    const radius = 0.116 * size,
      g = new T.Mesh((hide ??= skinned()), leather),
      line = moves.trail(keyOf(p)),
      axis = new T.Vector3(),
      step = new T.Quaternion();
    g.scale.setScalar(radius);
    g.castShadow = true;
    const spins = [new T.Quaternion()];
    line?.slice(1).forEach((q, i) => {
      const dx = q.x - line[i].x,
        dz = q.z - line[i].z,
        m = Math.hypot(dx, dz);
      const next = spins[i].clone();
      if (m > 1e-6)
        next.premultiply(
          step.setFromAxisAngle(axis.set(dz / m, 0, -dx / m), m / radius),
        );
      spins.push(next);
    });
    return {
      g,
      show(p, progress) {
        g.position.set(x(p.x), radius + (p.altitude ?? 0), z(p.y));
        const at = Math.min(1, Math.max(0, progress)) * (spins.length - 1),
          i = Math.min(spins.length - 1, Math.floor(at));
        g.quaternion.copy(spins[i]);
        if (spins[i + 1]) g.quaternion.slerp(spins[i + 1], at - i);
      },
    };
  }
  const still = (g: T.Object3D): Actor => ({
    g,
    show(p) {
      g.position.set(x(p.x), 0, z(p.y));
    },
  });
  const mesh = (parts: Part[]) => solid(keep(bake(parts)));
  function goal(p: Piece) {
    const g = new T.Group(),
      wideness = Math.min(7.3, Math.max(1.8, h * 0.2)),
      tall = Math.min(2.44, Math.max(1.1, wideness * 0.5)),
      long = tall * 0.65,
      r = 0.04 + wideness * 0.006,
      half = wideness / 2;
    g.add(
      mesh([
        [tube, WHITE, [0, tall / 2, half], [r, tall, r]],
        [tube, WHITE, [0, tall / 2, -half], [r, tall, r]],
        [cube, WHITE, [0, tall, 0], [r * 2, r * 2, wideness + r * 2]],
        [cube, 0xd5dcde, [long, r, 0], [r, r, wideness]],
        [cube, 0xd5dcde, [long / 2, r, half], [long, r, r]],
        [cube, 0xd5dcde, [long / 2, r, -half], [long, r, r]],
      ]),
    );
    const points: number[] = [],
      shelf = long * 0.35,
      rows = Math.ceil(tall / 0.2),
      columns = Math.ceil(wideness / 0.2);
    const depth = (v: number) => long + (shelf - long) * v;
    for (let i = 0; i <= columns; i++) {
      const s = -half + (wideness * i) / columns;
      points.push(0, tall, s, shelf, tall, s, shelf, tall, s, long, 0, s);
    }
    for (let i = 0; i <= rows; i++) {
      const v = i / rows,
        y = v * tall;
      points.push(depth(v), y, -half, depth(v), y, half);
      for (const s of [-half, half]) points.push(0, y, s, depth(v), y, s);
    }
    const net = keep(new T.BufferGeometry());
    net.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    g.add(
      new T.LineSegments(
        net,
        keep(
          new T.LineBasicMaterial({
            color: WHITE,
            transparent: true,
            opacity: 0.55,
          }),
        ),
      ),
    );
    if (p.x < 150) g.rotation.y = Math.PI;
    return still(g);
  }
  function zone(): Actor {
    const g = new T.Group(),
      fill = new T.Mesh(
        flat,
        keep(
          new T.MeshBasicMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 0.2,
            depthWrite: false,
          }),
        ),
      ),
      rim = keep(new T.MeshBasicMaterial({ color: 0xffffff })),
      sides = [0, 1, 2, 3].map(() => new T.Mesh(flat, rim)),
      thick = 0.05 + span * 0.0022;
    fill.position.y = 0.012;
    g.add(fill, ...sides);
    return {
      g,
      show(p) {
        const [a, b] = [x(p.x), x(p.x2 ?? p.x)],
          [c, e] = [z(p.y), z(p.y2 ?? p.y)],
          [m, n] = [Math.abs(b - a), Math.abs(e - c)];
        g.position.set((a + b) / 2, 0, (c + e) / 2);
        fill.scale.set(m || 0.01, 1, n || 0.01);
        sides.forEach((s, i) => {
          const sign = i % 2 ? 1 : -1;
          s.position.set(
            i < 2 ? 0 : (sign * m) / 2,
            0.02,
            i < 2 ? (sign * n) / 2 : 0,
          );
          s.scale.set(i < 2 ? m + thick : thick, 1, i < 2 ? thick : n + thick);
        });
      },
    };
  }
  /** Ribbon on the grass with the bend, dashes and dots of the 2D arrow. */
  function ribbon(p: Piece) {
    const angle = Math.atan2(p.y2! - p.y, p.x2! - p.x),
      k = p.bend || 0,
      cx = (p.x + p.x2!) / 2 - Math.sin(angle) * k,
      cy = (p.y + p.y2!) / 2 + Math.cos(angle) * k;
    const at = (u: number) => {
      const v = 1 - u;
      return [
        x(v * v * p.x + 2 * u * v * cx + u * u * p.x2!),
        z(v * v * p.y + 2 * u * v * cy + u * u * p.y2!),
      ];
    };
    const N = 160,
      line = Array.from({ length: N + 1 }, (_, i) => at(i / N)),
      half = 0.035 + span * 0.0022,
      tip = half * 7,
      far = [0];
    for (let i = 1; i <= N; i++)
      far.push(
        far[i - 1] +
          Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]),
      );
    const total = far[N],
      [dash, gap] =
        p.type === "run"
          ? [half * 9, half * 6]
          : p.type === "dribble"
            ? [half * 2.6, half * 3.4]
            : [Infinity, 0],
      out: number[] = [];
    const side = (i: number, s: number) => {
      const a = line[Math.max(0, i - 1)],
        b = line[Math.min(N, i + 1)],
        m = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [
        line[i][0] - ((b[1] - a[1]) / m) * s,
        0.03,
        line[i][1] + ((b[0] - a[0]) / m) * s,
      ];
    };
    let neck = N;
    while (neck > 1 && total - far[neck] < tip * 0.8) neck--;
    for (let i = 0; i < neck; i++) {
      if (gap && far[i] % (dash + gap) > dash) continue;
      const [a, b, c, e] = [
        side(i, half),
        side(i, -half),
        side(i + 1, half),
        side(i + 1, -half),
      ];
      out.push(...a, ...c, ...b, ...b, ...c, ...e);
    }
    out.push(
      ...side(neck, half * 3.2),
      line[N][0],
      0.03,
      line[N][1],
      ...side(neck, -half * 3.2),
    );
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(out, 3));
    return g;
  }
  function arrow(p: Piece): Actor {
    const g = new T.Mesh(
      new T.BufferGeometry(),
      keep(
        new T.MeshBasicMaterial({
          color: WHITE,
          side: T.DoubleSide,
        }),
      ),
    );
    let drawn = "";
    trash.add({ dispose: () => g.geometry.dispose() });
    return {
      g,
      show(p, _, look) {
        g.visible = look.paths && !look.eyes;
        const now = [p.x, p.y, p.x2, p.y2, p.bend].join();
        if (now === drawn) return;
        drawn = now;
        g.geometry.dispose();
        g.geometry = ribbon(p);
      },
    };
  }
  function model(p: Piece): Actor {
    if (d === rondo && (p.type === "blue" || p.type === "red")) {
      const key = keyOf(p);
      const model = athlete(
        p.type === "red",
        numbers.get(key) ?? 1,
        moves.seconds,
        (t) => moves.pose(key, t / moves.seconds)!,
        (t) => {
          const ball = moves
            .at(t / moves.seconds)
            .find((q) => q.type === "ball")!;
          return { x: x(ball.x), z: z(ball.y) };
        },
      );
      addNumber(model.g, numbers.get(key) ?? 1, p.type === "red");
      trash.add(model);
      return {
        g: model.g,
        show(_, progress, look) {
          model.g.visible = look.eyes !== key;
          model.pose(progress * moves.seconds);
        },
      };
    }
    if (p.type === "blue" || p.type === "red") return player(p);
    if (p.type === "ball") return football(p);
    if (p.type === "goal") return goal(p);
    if (p.type === "zone") return zone();
    const s = Math.max(1, size);
    if (p.type === "cone")
      return still(
        mesh([
          [
            keep(new T.CylinderGeometry(0.035, 0.15, 0.32, 18)),
            0xff7a1a,
            [0, 0.18 * s, 0],
            [s, s, s],
          ],
          [
            keep(new T.CylinderGeometry(0.085, 0.108, 0.065, 18)),
            WHITE,
            [0, 0.2 * s, 0],
            [s, s, s],
          ],
          [cube, 0xe8650d, [0, 0.015, 0], [0.34 * s, 0.03, 0.34 * s]],
        ]),
      );
    if (p.type === "ladder")
      return still(
        mesh([
          ...[-4, -3, -2, -1, 0, 1, 2, 3, 4].map(
            (i): Part => [
              cube,
              0xffffff,
              [i * 0.36 * s, 0.025, 0],
              [0.07 * s, 0.025, 0.7 * s],
            ],
          ),
          ...[-1, 1].map(
            (i): Part => [
              cube,
              0x27303d,
              [0, 0.02, i * 0.36 * s],
              [2.95 * s, 0.025, 0.05 * s],
            ],
          ),
        ]),
      );
    if (p.type === "dummy")
      return still(
        mesh([
          [ball3, 0xff8a1f, [0, 1.6 * s, 0], [0.12 * s, 0.15 * s, 0.05 * s]],
          [taper, 0xff8a1f, [0, 1.02 * s, 0], [0.26 * s, 0.86 * s, 0.05 * s]],
          [tube, 0x27303d, [0, 0.3 * s, 0], [0.025 * s, 0.6 * s, 0.025 * s]],
          [tube, 0x27303d, [0, 0.03, 0], [0.24 * s, 0.05, 0.24 * s]],
        ]),
      );
    return arrow(p);
  }

  /* Camera */
  const place = new T.Vector3(),
    target = new T.Vector3(),
    away = new T.Vector3(),
    right = new T.Vector3(),
    up = new T.Vector3(),
    probe = new T.Vector3(),
    aim = new T.PerspectiveCamera();
  let settled = false;
  function fit(tilt: number, angle: number) {
    /* Closest point from which every corner of the pitch stays in view. */
    const v = Math.tan((camera.fov * Math.PI) / 360) * 0.95,
      s = v * camera.aspect,
      best = { distance: Infinity, shift: 0, off: Infinity };
    away.set(
      Math.sin(angle) * Math.cos(tilt),
      Math.sin(tilt),
      Math.cos(angle) * Math.cos(tilt),
    );
    right.set(Math.cos(angle), 0, -Math.sin(angle));
    up.crossVectors(away, right);
    for (let shift = -0.3; shift <= 0.3; shift += 0.02) {
      const corners: [across: number, height: number, depth: number][] = [];
      for (const cx of [-w / 2, w / 2])
        for (const cz of [-h / 2, h / 2])
          for (const cy of [0, 1.9 * size]) {
            probe.set(
              cx - Math.sin(angle) * shift * span,
              cy,
              cz - Math.cos(angle) * shift * span,
            );
            corners.push([probe.dot(right), probe.dot(up), probe.dot(away)]);
          }
      const distance = Math.max(
          ...corners.map(
            ([a, b, c]) => c + Math.max(Math.abs(a) / s, Math.abs(b) / v),
          ),
        ),
        heights = corners.map(([, b, c]) => b / (distance - c)),
        off = Math.abs(Math.max(...heights) + Math.min(...heights));
      /* As much room above the pitch as below it. */
      if (off < best.off) Object.assign(best, { distance, shift, off });
    }
    return best;
  }
  function shoot(progress: number, look: Look, dt?: number) {
    const angle = (look.angle * Math.PI) / 180,
      tilt = (look.tilt * Math.PI) / 180,
      eyes = look.eyes && moves.pose(look.eyes, progress);
    const fov = eyes ? 68 : camera.aspect < 0.8 ? 50 : 39;
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    if (eyes) {
      const balls =
        look.track === false
          ? []
          : moves.at(progress).filter((p) => p.type === "ball");
      const ball = balls.length === 1 ? balls[0] : undefined;
      const dx = ball ? ground(d).x(ball.x) - eyes.x : 0,
        dz = ball ? ground(d).z(ball.y) - eyes.z : 0;
      const gap = Math.hypot(dx, dz);
      const turn = (gap > 0.05 ? Math.atan2(dx, dz) : eyes.turn) - angle;
      place.set(
        eyes.x + Math.sin(turn) * 0.12 * size,
        1.62 * size,
        eyes.z + Math.cos(turn) * 0.12 * size,
      );
      target.set(
        place.x + Math.sin(turn) * 10,
        place.y -
          (ball
            ? Math.max(
                -13,
                Math.min(
                  13,
                  (14 * size - 10 * (ball.altitude ?? 0)) / Math.max(0.1, gap),
                ),
              )
            : 2.2),
        place.z + Math.cos(turn) * 10,
      );
    } else if (look.shot) {
      const shot = framing(
        look.shot,
        progress,
        moves.seconds,
        camera.aspect,
        size,
        moves.focus,
      );
      target.set(shot.x, shot.y, shot.z);
      const yaw = angle + shot.arc;
      away.set(
        Math.sin(yaw) * Math.cos(tilt),
        Math.sin(tilt),
        Math.cos(yaw) * Math.cos(tilt),
      );
      place
        .copy(target)
        .addScaledVector(away, Math.min(edge * 0.97, shot.reach / look.zoom));
    } else {
      const { distance, shift } = fit(tilt, angle),
        reach = Math.min(edge * 0.97, distance / look.zoom);
      if (look.follow) {
        const f = moves.focus(progress);
        target.set(f.x, 0.6 * size, f.z);
      } else {
        /* Zooming in moves towards the middle of the pitch. */
        const s = (shift * span) / Math.max(1, look.zoom);
        target.set(Math.sin(angle) * s, 0, Math.cos(angle) * s);
      }
      away.set(
        Math.sin(angle) * Math.cos(tilt),
        Math.sin(tilt),
        Math.cos(angle) * Math.cos(tilt),
      );
      place.copy(target).addScaledVector(away, reach);
    }
    aim.position.copy(place);
    aim.lookAt(target);
    const k =
      look.shot || dt === undefined || !settled ? 1 : 1 - Math.exp(-dt * 9);
    settled = true;
    camera.position.lerp(aim.position, k);
    camera.quaternion.slerp(aim.quaternion, k);
    const m = camera.position.length();
    fog.near = m + span * 0.8;
    fog.far = m + edge * 2.2;
    return (
      camera.position.distanceTo(aim.position) > 0.01 ||
      camera.quaternion.angleTo(aim.quaternion) > 0.001
    );
  }
  const actors = new Map<string, Actor>();
  /** Pass dt to glide towards the new view. Returns true while gliding. */
  function draw(progress: number, look: Look, dt?: number) {
    for (const { g } of actors.values()) g.visible = false;
    for (const p of moves.at(progress)) {
      const key = keyOf(p);
      let a = actors.get(key);
      if (!a) {
        a = model(p);
        actors.set(key, a);
        world.add(a.g);
      }
      a.g.visible = true;
      a.show(p, progress, look);
    }
    boards.visible = !!look.shot;
    const gliding = shoot(progress, look, dt);
    base.update(camera.position);
    for (const l of labels) {
      l.visible = look.badges !== false && !look.eyes;
      /* Big enough from the stand, modest in a close-up. */
      const m = camera.position.distanceTo(l.parent!.position) / size;
      const s = Math.min(l.userData.size, 0.035 * m);
      l.scale.setScalar(s);
      l.position.y = 1.86 + s / 2;
    }
    renderer.render(world, camera);
    return gliding;
  }
  function resize() {
    const width = output ? canvas.width : canvas.clientWidth,
      height = output ? canvas.height : canvas.clientHeight;
    if (!height || !width) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    settled = false;
  }
  resize();
  return {
    draw,
    resize,
    players: moves.players,
    label: (key: string) => numbers.get(key) ?? 1,
    /** The player under a finger, in CSS pixels of the canvas. */
    pick(px: number, py: number) {
      let found: string | undefined,
        close = 34;
      for (const key of moves.players) {
        const a = actors.get(key);
        if (!a?.g.visible) continue;
        probe.copy(a.g.position).setY(size).project(camera);
        const m = Math.hypot(
          ((probe.x + 1) / 2) * canvas.clientWidth - px,
          ((1 - probe.y) / 2) * canvas.clientHeight - py,
        );
        if (m < close) [found, close] = [key, m];
      }
      return found;
    },
    /** For slow phones: one step down at a time, so the change is hard to see. */
    lighten() {
      const before = renderer.getPixelRatio();
      while (level < levels.length - 1) {
        const [sharp, detail] = levels[++level],
          ratio = Math.min(sharp, window.devicePixelRatio);
        if (ratio === before && detail === sun.shadow.mapSize.x) continue;
        if (ratio !== before) {
          renderer.setPixelRatio(ratio);
          resize();
        }
        sun.castShadow = detail > 0;
        if (detail && detail !== sun.shadow.mapSize.x) {
          sun.shadow.mapSize.setScalar(detail);
          sun.shadow.map?.dispose();
          sun.shadow.map = null;
        }
        return;
      }
    },
    dispose() {
      trash.forEach((x) => x.dispose());
      trees.dispose();
      sun.shadow.map?.dispose();
      renderer.dispose();
    },
  };
}
