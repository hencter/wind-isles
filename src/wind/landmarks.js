// Scale is in metres. A landmark's origin is at grade, with the front facing +Z.
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const PI = Math.PI, TAU = PI * 2, H = PI / 2, { sin, cos } = Math;
const cream = 0xfff2cf, white = 0xfff9e9, stone = 0xc3bba4, base = 0x52686b;
const teal = 0x177d80, deep = 0x1c4c59, mint = 0x68d2bd, dark = 0x253e4d;
const red = 0xe64c30, rust = 0x9b382e, gold = 0xffbd42, brass = 0xbc7534;
const timber = 0x9f583a, wood = 0xd98c4d, pine = 0x633f36, sky = 0x54bacc;
const warm = 0xffd486, cyan = 0x77fff0;
const V = (x, y, z) => new T.Vector3(x, y, z);
const yaw = a => [0, a, 0], roll = a => [0, 0, a], front = [H, 0, 0];
const polar = (a, y, r) => [r * sin(a), y, r * cos(a)];
const unit = [1, 1, 1], zero = [0, 0, 0];
const quat = rot => rot.isQuaternion ? rot : new T.Quaternion().setFromEuler(new T.Euler(...rot));
const transform = (pos, rot, size = unit) => new T.Matrix4().compose(V(...pos), quat(rot), V(...size));
const up = V(0, 1, 0);

// Bake transforms, paint colours and a soft contact shade into a few indexed meshes.
// The distant mesh only swaps the index attribute, sharing vertex storage with the near one.
class Batch {
  constructor() {
    this.p = []; this.n = []; this.c = []; this.tri = []; this.far = [];
  }
  add(g, m, color, fine, farOnly = false) {
    const start = this.p.length / 3;
    const p = V(), n = V(), c = new T.Color(color), nm = new T.Matrix3().getNormalMatrix(m);
    const { position, normal } = g.attributes;
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i).applyMatrix4(m);
      n.fromBufferAttribute(normal, i).applyNormalMatrix(nm);
      const ao = (0.76 + 0.24 * T.MathUtils.smoothstep(p.y, -0.18, 0.84))
        * (1 + 0.17 * Math.min(0, n.y));
      this.p.push(p.x, p.y, p.z);
      this.n.push(n.x, n.y, n.z);
      this.c.push(c.r * ao, c.g * ao, c.b * ao);
    }
    const indices = g.index?.array, proxy = g.userData.proxy;
    const count = indices?.length ?? position.count;
    for (let i = 0; i < count; i++) {
      const j = start + (indices ? indices[i] : i);
      if (!farOnly) this.tri.push(j);
      if (!fine && !proxy) this.far.push(j);
    }
    if (!fine && proxy) this.add(proxy, m, color, false, true);
  }
  finish(root, mat, shadow) {
    if (!this.p.length) return;
    const vertex = new T.Float32BufferAttribute(this.p, 3);
    const normal = new T.Float32BufferAttribute(this.n, 3);
    const color = new T.Float32BufferAttribute(this.c, 3);
    const geometry = indices => {
      const g = new T.BufferGeometry();
      g.setAttribute('position', vertex);
      g.setAttribute('normal', normal);
      g.setAttribute('color', color);
      g.setIndex(indices);
      const mesh = new T.Mesh(g, mat);
      mesh.castShadow = mesh.receiveShadow = shadow;
      return mesh;
    };
    const mesh = geometry(this.tri);
    if (this.tri.length === this.far.length) root.add(mesh);
    else {
      const lod = new T.LOD();
      lod.addLevel(mesh, 0);
      lod.addLevel(this.far.length ? geometry(this.far) : new T.Group(), 90, 0.08);
      root.add(lod);
    }
  }
}

class Workshop {
  constructor(root, ctx) {
    this.root = root;
    this.ctx = ctx;
    this.matrix = new T.Matrix4();
    this.solid = new Batch();
    this.glow = new Batch();
    this.fine = false;
    this.lit = false;
  }
  finish() {
    this.solid.finish(this.root, this.ctx.surface, true);
    this.glow.finish(this.root, this.ctx.emitter, false);
    this.solid = this.glow = null;
  }
  detail(f) { const old = this.fine; this.fine = true; f(); this.fine = old; }
  lamp(f) { const old = this.lit; this.lit = true; f(); this.lit = old; }
  frame(pos, rot, f) {
    const old = this.matrix;
    this.matrix = old.clone().multiply(transform(pos, rot));
    f();
    this.matrix = old;
  }
  at(angle, y, radius, f) { this.frame(polar(angle, y, radius), yaw(angle), f); }
  motion(pos, update, build) {
    const parent = new T.Group(), part = new T.Group();
    parent.applyMatrix4(this.matrix);
    parent.add(part);
    this.root.add(parent);
    part.position.set(...pos);
    const child = new Workshop(part, this.ctx);
    build(child);
    child.finish();
    this.ctx.moves.push((t, dt, night) => update(part, t, dt, night));
  }
  block(x, z, r, h) {
    const pos = V(x, 0, z).applyMatrix4(this.matrix).add(this.root.position);
    this.ctx.colliders.push({ x: pos.x, z: pos.z, r, h });
  }
  put(g, color, pos = zero, rot = zero, size = unit) {
    const m = this.matrix.clone().multiply(transform(pos, rot, size));
    (this.lit ? this.glow : this.solid).add(g, m, color, this.fine);
  }
  cached(key, make) {
    const { cache } = this.ctx;
    if (!cache.has(key)) cache.set(key, make());
    return cache.get(key);
  }
  box(pos, size, color, bevel = 0, rot = zero) {
    if (bevel) {
      const g = this.cached('b' + size + '/' + bevel, () => {
        const b = new RoundedBoxGeometry(...size, 1, bevel);
        b.userData.proxy = new T.BoxGeometry(...size);
        return b;
      });
      this.put(g, color, pos, rot);
    } else this.put(this.cached('box', () => new T.BoxGeometry()), color, pos, rot, size);
  }
  ball(pos, size, color, detail = 1, rot = zero) {
    const g = this.cached('s' + detail, () => {
      const b = new T.IcosahedronGeometry(1, detail);
      if (detail > 0) b.userData.proxy = new T.IcosahedronGeometry(1, 0);
      return b;
    });
    this.put(g, color, pos, rot, size);
  }
  tube(pos, r, h, color, n = 24, rot = zero, top = r) {
    const ratio = top / r;
    const g = this.cached('c' + n + '/' + ratio, () => {
      const b = new T.CylinderGeometry(ratio, 1, 1, n);
      if (n > 6) b.userData.proxy = new T.CylinderGeometry(ratio, 1, 1, Math.max(5, Math.ceil(n / 2)));
      return b;
    });
    this.put(g, color, pos, rot, [r, h, r]);
  }
  disk(y, r, h, color, top = r, n = 32) {
    this.tube([0, y, 0], r, h, color, n, zero, top);
  }
  ring(pos, r, thickness, color, rot = zero, n = 32, arc = TAU) {
    const g = this.cached('o' + [r, thickness, n, arc], () => {
      const b = new T.TorusGeometry(r, thickness, 6, n, arc);
      b.userData.proxy = new T.TorusGeometry(r, thickness, 3, Math.max(4, Math.ceil(n * 0.5)), arc);
      return b;
    });
    this.put(g, color, pos, rot);
  }
  bar(a, b, r, color, end = r, n = 8) {
    const v = V(...b).sub(V(...a)), len = v.length();
    const mid = V(...a).addScaledVector(v, 0.5).toArray();
    this.tube(mid, r, len, color, n, new T.Quaternion().setFromUnitVectors(up, v.normalize()), end);
  }
  rope(a, b, sag, r, color, n = 8) {
    const m = V(...a).lerp(V(...b), 0.5);
    m.y -= sag * 2;
    this.put(new T.TubeGeometry(new T.QuadraticBezierCurve3(V(...a), m, V(...b)), n, r, 5), color);
  }
  // A bevelled XY cross-section swept parallel to the Z axis.
  plate(points, depth, color, bevel = 0, pos = zero, rot = zero) {
    const path = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)));
    const g = new T.ExtrudeGeometry(path, {
      depth, bevelEnabled: !!bevel, bevelSegments: 1, bevelSize: bevel, bevelThickness: bevel
    });
    this.put(g.translate(0, 0, -depth / 2), color, pos, rot);
  }
}

function port(s, r, glass = sky) {
  s.tube(zero, r, 0.18, deep, 24, front);
  s.tube([0, 0, 0.11], r * 0.82, 0.06, glass, 20, front);
  s.ring([0, 0, 0.1], r * 0.88, r * 0.115, gold, zero, 24);
  s.detail(() => {
    for (let i = 0; i < 4; i++) {
      const a = PI / 4 + i * H;
      s.tube([r * 0.88 * cos(a), r * 0.88 * sin(a), 0.1 + r * 0.11], r * 0.052, 0.04, cream, 6, front);
    }
    for (const offset of [-0.24, 0.16])
      s.box([offset * r, r * 0.14, 0.15], [r * 0.09, r * 0.66, 0.015], mint, 0, roll(-0.65));
  });
}

function hatch(s, color) {
  function curve(r) {
    const shape = [[-r, 0], [r, 0]];
    for (let i = 0; i <= 14; i++) shape.push([r * cos(i * PI / 14), 1.92 + r * sin(i * PI / 14)]);
    return shape;
  }
  s.plate(curve(1.06), 0.36, deep, 0.08);
  s.plate(curve(0.92), 0.18, cream, 0.05, [0, 0, 0.17]);
  s.plate(curve(0.79), 0.14, color, 0.04, [0, 0, 0.29]);
  s.frame([0, 1.89, 0.4], zero, () => port(s, 0.39, dark));
  s.detail(() => {
    s.box([0.56, 1.11, 0.43], [0.18, 0.43, 0.1], dark, 0.045);
    s.box([0.47, 1.11, 0.55], [0.25, 0.07, 0.1], gold, 0.03);
    for (let i = 0; i < 3; i++) s.box([0, 0.32 + i * 0.11, 0.409], [0.68, 0.047, 0.02], deep);
    for (const y of [0.56, 2.05]) s.box([-0.76, y, 0.428], [0.28, 0.09, 0.06], brass, 0.02);
  });
  s.box([0, 0.07, 0.44], [2.56, 0.22, 0.85], stone, 0.09);
}

function flowers(s, width) {
  s.box([0, 0.32, 0], [width, 0.65, 0.7], timber, 0.1);
  s.box([0, 0.59, 0], [width + 0.1, 0.15, 0.79], wood, 0.035);
  s.box([0, 0.67, 0], [width - 0.13, 0.04, 0.54], pine);
  s.detail(() => {
    for (let i = 0; i < width * 5; i++) {
      const x = (i + 0.5) / 5 - width / 2, y = 0.94 + 0.09 * cos(i * 5), z = 0.21 * sin(i * 2);
      s.ball([x, 0.78, z], [0.16, 0.26, 0.16], i % 2 ? 0x54a344 : 0x9cc841, 0, roll(cos(i * 5)));
      s.ball([x, y, z], [0.145, 0.125, 0.14], [red, gold, cream, 0xfb9579][i % 4], 0);
      s.ball([x, y + 0.06, z + 0.07], [0.062, 0.067, 0.07], gold, 0);
    }
    for (const side of [-1, 1]) {
      s.box([side * (width / 2 - 0.21), 0.33, 0.363], [0.09, 0.54, 0.045], deep);
    }
  });
}

function fence(s, count, span, rope = false) {
  for (let i = 0; i <= count; i++) {
    const x = i * span - count * span / 2;
    s.tube([x, 0.58, 0], 0.12, 1.26, timber, 8);
    s.tube([x, 1.2, 0], 0.135, 0.125, cream, 8);
    if (i) {
      if (rope) s.rope([x - span, 1.05, 0], [x, 1.05, 0], 0.29, 0.054, cream);
      else for (const y of [0.48, 0.95]) s.box([x - span / 2, y, 0.08], [span, 0.14, 0.105], wood);
      s.block(x - span / 2, 0, span / 2, 1.07);
    }
  }
}

function rail(s, y, r, count, color) {
  for (let i = 0; i < count; i++) {
    const a = TAU * i / count;
    s.tube(polar(a, y + 0.51, r), 0.05, 1.08, color, 7);
  }
  s.ring([0, y + 1.03, 0], r, 0.065, color, front, count);
  s.detail(() => s.ring([0, y + 0.45, 0], r, 0.035, color, front, count));
}

function bench(s) {
  for (const side of [-1, 1]) {
    const x = side * 1.03;
    s.box([x, 0.29, 0], [0.14, 0.58, 0.72], deep, 0.055);
    s.box([x, 0.89, -0.36], [0.14, 0.94, 0.125], deep, 0.04, [-0.14, 0, 0]);
  }
  for (let i = -1; i <= 1; i++) s.box([0, 0.59, i * 0.235], [2.72, 0.109, 0.211], wood, 0.025);
  for (let i = 0; i <= 1; i++) s.box([0, 0.98 + i * 0.265, -0.31 - i * 0.038],
    [2.72, 0.218, 0.099], wood, 0.025, [-0.14, 0, 0]);
  s.block(-0.65, 0, 0.63, 1.39);
  s.block(0.65, 0, 0.63, 1.39);
}

function bunting(s, length, height) {
  s.block(0, 0, 0.131, height);
  s.tube([0, height / 2, 0], 0.096, height + 0.23, timber, 8);
  s.ball([0, height + 0.16, 0], [0.151, 0.151, 0.151], gold);
  s.rope([0, height, 0], [length, height, 0], 0.398, 0.031, pine);
  s.motion([0, height, 0], (p, t) => p.rotation.x = 0.17 * sin(t * 2.7) - 0.22, w => {
    for (let i = 0; i < 7; i++) {
      const u = (i + 1) / 8, x = length * u, r = length * 0.054;
      const h = v => -1.593 * v * (1 - v);
      w.plate([[x-r, h(u-0.054)], [x, h(u)-0.579], [x+r, h(u+0.054)]],
        0.017, [red, gold, cream, teal][i%4]);
    }
  });
}

function home(s) {
  // The repair shed's arched enamel shell and wrapped roof have different centres of curvature.
  const arch = (r, y) => Array.from({length: 19}, (_, i) =>
    [r * cos(i * PI / 18), 3.48 + y * sin(i * PI / 18)]);
  s.plate([[-3.74, 0], [3.74, 0], ...arch(3.74, 2.31)], 5, cream, 0.13);
  s.box([0, 0.29, 0], [7.96, 0.72, 5.53], deep, 0.19);
  s.box([0, 0.74, 0], [7.84, 0.19, 5.42], gold, 0.042);
  s.box([0, 3.34, 0], [7.88, 0.25, 5.57], teal, 0.1);
  s.plate([...arch(4.31, 2.81), ...arch(4, 2.48).reverse()], 5.94, red, 0.055);
  for (const z of [-2.91, 2.91])
    s.plate([...arch(4.4, 2.92), ...arch(3.9, 2.39).reverse()], 0.22, rust, 0.055, [0, 0, z]);
  for (const z of [-2.95, 2.95])
    s.plate([...arch(4.36, 2.87), ...arch(4.04, 2.54).reverse()], 0.34, cream, 0.03, [0, 0, z]);
  s.detail(() => {
    for (let i = -3; i <= 3; i++)
      s.plate([...arch(4.36, 2.87), ...arch(4.28, 2.78).reverse()], 0.078, rust, 0, [0, 0, i * 0.74]);
  });
  for (const sign of [-1, 1]) {
    s.frame([sign * 4.18, 3.44, 0], zero, () => {
      s.box(zero, [0.43, 0.27, 6.48], teal, 0.13);
      s.bar([0, -0.07, -2.51], [0, -3.44, -2.51], 0.11, deep);
    });
    s.at(sign * H, 1.97, 3.88, () => port(s, 0.87));
    for (const back of [-1, 1]) {
      s.box([sign * 3.57, 2.02, back * 2.41], [0.42, 2.75, 0.62], stone, 0.14);
      s.block(sign * 2.64, back * 1.31, 1.24, 5.03);
    }
    s.block(sign * 2.11, 0, 1.79, 5.7);
    s.block(0, sign * 0.94, 1.7, 6.25);
  }
  s.frame([-1.76, 0, 2.58], zero, () => hatch(s, teal));
  // Sun visor, striped valance and lit workshop window.
  s.frame([1.38, 2.06, 2.71], zero, () => {
    s.box(zero, [3.28, 1.99, 0.38], teal, 0.19);
    s.box([0, 0, 0.15], [3.09, 1.74, 0.2], dark, 0.095);
    for (let i = -1; i <= 1; i++) for (const j of [-1, 1])
      s.lamp(() => s.box([i * 0.96, j * 0.392, 0.25], [0.899, 0.693, 0.08], warm, 0.04));
    s.box([0, -0.98, 0.28], [3.65, 0.18, 0.65], wood, 0.08);
    s.detail(() => {
      for (let i = 0; i < 3; i++) {
        const x = -0.74 + i * 0.48, r = 0.128 - i * 0.019;
        const c = [red, sky, cream][i];
        s.tube([x, -0.89 + r, 0.452], r * 0.76, 2 * r, c, 12, zero, r);
        s.tube([x, -0.887 + r * 2, 0.452], r * 0.8, 0.009, i === 2 ? white : pine, 12);
        s.ring([x + r, -0.89 + r, 0.452], r * 0.52, r * 0.16, c, zero, 10);
      }
    });
    for (let i = -4; i <= 4; i++) {
      const col = i % 2 ? cream : teal;
      s.box([i * 0.394, 1.13, 0.66], [0.394, 0.124, 1.47], col, 0.035, [0.31, 0, 0]);
      s.box([i * 0.394, 0.795, 1.33], [0.395, 0.325, 0.12], col, 0.056);
    }
  });
  // Sign with an actual open-ended spanner, in the same colours as MICA's helmet.
  s.frame([0, 4.44, 2.68], zero, () => {
    s.tube(zero, 0.839, 0.2, deep, 32, front);
    s.ring([0, 0, 0.125], 0.76, 0.068, gold);
    s.frame([0, 0, 0.17], roll(-0.73), () => {
      s.ring([0, -0.41, 0], 0.123, 0.055, cream, zero, 16);
      s.box(zero, [0.16, 0.66, 0.084], cream, 0.036);
      s.ring([0, 0.365, 0], 0.189, 0.078, cream, roll(PI - 0.49), 16, PI + 0.98);
    });
  });
  for (const x of [-3.19, -0.36]) {
    s.bar([x, 2.43, 2.73], [x, 2.43, 3.02], 0.082, deep);
    s.tube([x, 2.47, 3.02], 0.216, 0.16, red, 12, zero, 0.094);
    s.lamp(() => s.ball([x, 2.29, 3.02], [0.153, 0.213, 0.153], warm));
  }
  s.frame([1.41, 0, 3.46], zero, () => {
    flowers(s, 3.19);
    for (const x of [-1, 0, 1]) s.block(x, 0, 0.46, 0.82);
  });
  s.frame([0, 2.15, -2.66], yaw(PI), () => {
    for (const x of [-2.39, 2.39]) s.frame([x, 0, 0], zero, () => port(s, 0.72));
    s.box([0, -0.17, 0], [2.27, 1.59, 0.18], teal, 0.08);
    for (let i = -2; i <= 2; i++) s.box([0, -0.19 + i * 0.241, 0.12], [1.85, 0.119, 0.15], deep, 0.044);
  });
  // Chimney with a mushroom rain cover.
  s.frame([2.34, 5.86, -1.26], zero, () => {
    s.disk(0.2, 0.435, 2.73, deep);
    s.disk(0.86, 0.465, 0.29, gold);
    s.disk(1.5, 0.534, 0.185, stone);
    s.disk(1.75, 0.385, 0.368, dark);
    s.disk(2.06, 0.729, 0.276, teal, 0.216);
  });
  // Each windsock section has a slightly different pitch so that the tip lifts and drops.
  s.tube([-2.39, 6.83, -1.51], 0.079, 5.01, brass, 10);
  s.ball([-2.39, 9.34, -1.51], [0.17, 0.17, 0.17], gold);
  s.motion([-2.39, 9.07, -1.51], (p, t) => {
    p.rotation.y = 0.47 + 0.29 * cos(t * 1.12);
    p.rotation.z = 0.16 + 0.117 * sin(3.3 * t);
  }, w => {
    for (const y of [-0.406, 0.406]) w.bar(zero, [-0.74, y, 0], 0.024, cream);
    for (let i = 0; i < 6; i++) {
      const r = 0.436 - 0.044 * i;
      w.bar([-0.735 - i * 0.422, -0.012 * i * i, 0], [-1.16 - i * 0.422, -0.012 * (i+1)**2, 0],
        r, i % 2 ? white : red, r - 0.044, 12);
    }
  });
  s.frame([-5.7, 0, 2.45], yaw(0.47), () => bench(s));
  s.frame([-7.44, 0, 3.645], yaw(0.247), () => bunting(s, 4.027, 3.474));
  s.frame([6.3, 0, -0.09], yaw(H), () => fence(s, 3, 1.7));
  s.frame([-6.4, 0, -1.52], yaw(-H), () => fence(s, 2, 1.56));
  s.frame([4.95, 0, 4.26], yaw(-0.46), () => {
    s.block(0, 0, 0.36, 1.99);
    s.tube([0, 0.706, 0], 0.113, 1.47, deep, 10);
    s.box([0, 1.64, 0], [0.75, 0.665, 0.957], red, 0.189);
    s.box([0, 1.64, 0.456], [0.62, 0.53, 0.101], rust, 0.049);
    s.box([0, 1.72, 0.512], [0.428, 0.073, 0.038], dark);
    s.box([0, 1.53, 0.523], [0.185, 0.057, 0.057], gold, 0.023);
    s.box([0.409, 1.97, 0], [0.056, 0.671, 0.09], deep, 0.025);
    s.box([0.403, 2.25, -0.141], [0.073, 0.231, 0.39], gold, 0.03);
  });
  // Open tool chest and a pair of ceramic battery packs beside the rear maintenance panel.
  s.frame([1.07, 0, -4.02], yaw(PI), () => {
    s.block(0, 0, 0.77, 1.32);
    s.box([0, 0.56, 0], [1.6, 1.09, 0.89], red, 0.069);
    s.box([0, 1.11, 0], [1.72, 0.12, 0.99], pine, 0.05);
    for (let i = 0; i < 3; i++) {
      s.box([0, 0.35 + i * 0.239, 0.449], [1.42, 0.202, 0.08], rust, 0.021);
      s.box([0, 0.4 + i * 0.239, 0.498], [0.479, 0.032, 0.055], stone);
    }
    for (const x of [1.48, 2.39]) {
      s.block(x, 0, 0.42, 1.29);
      s.tube([x, 0.609, 0], 0.381, 1.249, teal, 14);
      for (const y of [0.27, 0.91]) s.tube([x, y, 0], 0.397, 0.172, cream, 14);
      s.tube([x, 1.25, 0], 0.23, 0.131, brass, 12);
    }
    s.detail(() => {
      s.box([0, 1.227, 0.17], [0.703, 0.072, 0.095], stone, 0.029, yaw(-0.42));
      s.box([0.319, 1.254, 0.28], [0.177, 0.148, 0.439], dark, 0.046, yaw(-0.42));
      s.box([-0.29, 1.23, -0.16], [0.694, 0.084, 0.104], gold, 0.026, yaw(0.21));
    });
  });
}

function mill(s) {
  s.block(0, 0, 3.77, 5.96);
  s.block(0, 0, 3.03, 12.9);
  s.block(0, 0, 2.02, 15.96);
  s.disk(0.43, 3.97, 1.04, stone, 3.83);
  s.disk(0.98, 3.9, 0.19, deep);
  s.disk(6.65, 3.72, 11.31, white, 2.36);
  s.disk(3.55, 3.48, 0.19, gold, 3.46);
  s.disk(4.81, 3.44, 0.61, timber, 4.11);
  s.disk(5.15, 4.21, 0.19, wood);
  rail(s, 5.24, 4.06, 24, pine);
  for (let i = 0; i < 12; i++) {
    const a = TAU * i / 12;
    s.bar(polar(a, 3.59, 3.36), polar(a, 5.07, 4.05), 0.093, timber);
    if (i % 2 === 0) s.at(a, 7.9, 2.9, () => {
      s.box(zero, [1.06, 1.89, 0.34], teal, 0.17);
      s.lamp(() => s.box([0, 0, 0.172], [0.79, 1.59, 0.121], warm, 0.057));
      s.box([0, 0.097, 0.24], [0.99, 0.097, 0.058], deep);
      s.box([0, -0.921, 0.214], [1.349, 0.148, 0.364], wood, 0.045);
    });
    if (i && i % 3 === 0) s.at(a, 2.26, 3.585, () => port(s, 0.63));
  }
  s.frame([0, 0, 3.75], zero, () => hatch(s, red));
  s.block(0, 3.5, 0.91, 2.95);
  s.disk(10.6, 2.623, 0.87, teal, 2.54);
  s.disk(10.11, 2.655, 0.136, mint);
  s.disk(12.13, 2.91, 0.38, pine);
  s.disk(12.42, 3.06, 0.192, gold);
  s.disk(12.84, 3.29, 0.75, teal, 2.6);
  s.disk(13.48, 2.6, 0.56, teal, 2.34);
  s.disk(14.36, 2.34, 1.25, 0x248686, 1.81);
  s.disk(15.5, 1.81, 1.07, 0x39998c, 0.91);
  s.disk(16.25, 0.91, 0.45, mint, 0.23);
  s.disk(16.72, 0.12, 0.76, brass);
  s.ball([0, 17.17, 0], [0.26, 0.26, 0.26], gold);
  // Big canvas sails with reinforced seams. Both faces read against distant blue water.
  s.tube([0, 11.94, 3.34], 0.49, 2.95, timber, 16, front);
  s.motion([0, 11.94, 4.62], (p,t) => p.rotation.z = 0.71 - 0.244 * t, w => {
    for (let i = 0; i < 4; i++) w.frame(zero, roll(i * H), () => {
      w.box([0, 4.97, 0], [0.28, 10.31, 0.24], pine, 0.05);
      w.plate([[0.04, 1.82], [1.1, 2.57], [2.14, 10.01], [0.03, 10.01]], 0.081, white);
      w.plate([[0.04, 8.22], [1.9, 8.22], [2.14, 10.02], [0.04, 10.02]], 0.11, red);
      w.plate([[0.04, 7.6], [1.82, 7.6], [1.85, 7.86], [0.04, 7.86]], 0.112, gold);
      w.bar([1.07, 2.47, 0], [2.15, 10.07, 0], 0.066, timber);
      for (let j = 0; j < 7; j++) {
        const y = 2.59 + 1.23 * j;
        w.box([0.47 + 0.085 * j, y, 0], [1.501 + 0.169 * j, 0.079, 0.15], wood);
      }
      w.detail(() => {
        for (let k = 0; k < 3; k++) w.box([0, 0.94 + k * 0.3, 0], [0.339, 0.125, 0.3], gold);
        for (const z of [-0.101, 0.101]) w.bar([0.49, 2.26, z], [0.86, 10.04, z], 0.027, timber);
      });
    });
    w.tube(zero, 0.943, 0.53, deep, 20, front);
    w.tube([0, 0, 0.357], 0.78, 0.24, red, 20, front);
    w.tube([0, 0, 0.517], 0.5, 0.222, gold, 16, front);
    w.ball([0, 0, 0.661], [0.364, 0.364, 0.224], cream);
  });
  for (const sign of [-1, 1]) {
    s.frame([sign * 5.42, 0, -3.78], yaw(-sign * 0.79), () => fence(s, 3, 1.72));
    s.frame([sign * 2.88, 0, 3.19], yaw(sign * 0.74), () => {
      flowers(s, 2.02);
      for (const x of [-0.5, 0.5]) s.block(x, 0, 0.55, 0.76);
    });
  }
  for (const [x, z, y] of [[4.84, 0, 0], [5.98, 1.19, 0], [6.36, -0.97, 0], [5.92, 0.29, 1.55]]) {
    s.block(x, z, 0.88, y + 1.57);
    s.frame([x, y + 0.77, z], [0, x, H], () => {
      s.tube(zero, 0.796, 1.42, 0xf2b447, 16);
      for (const side of [-1, 1]) {
        s.tube([0, side * 0.466, 0], 0.806, 0.1, brass, 16);
        s.ring([0, side * 0.709, 0], 0.57, 0.042, 0xdf943a, front, 16);
      }
    });
  }
}

function light(s) {
  s.block(0, 0, 3.04, 5.85);
  s.block(0, 0, 2.56, 13.83);
  s.block(0, 0, 1.99, 22.44);
  s.disk(0.49, 3.65, 1.19, base, 3.42);
  s.disk(1.15, 3.52, 0.397, stone, 3.15);
  for (let i = 0; i < 5; i++) {
    const r = 3.131 - 0.287 * i;
    s.disk(2.821 + 3.07 * i, r, 3.07, i % 2 ? red : white, r - 0.287);
    s.at(i * H, 2.86 + 3.07 * i, r - 0.139, () => port(s, 0.48, teal));
  }
  s.frame([0, 0, 3.31], zero, () => hatch(s, teal));
  s.block(0, 3.11, 0.91, 2.98);
  s.disk(16.78, 1.81, 0.59, red, 2.1);
  s.disk(17.28, 2.12, 0.43, deep, 2.96);
  s.disk(17.57, 3.11, 0.24, gold);
  rail(s, 17.67, 2.91, 24, deep);
  s.disk(18.09, 1.96, 0.84, cream);
  s.disk(18.51, 2.03, 0.164, teal);
  s.disk(21.34, 2.07, 0.22, deep);
  s.disk(21.59, 2.46, 0.29, red, 2.22);
  s.disk(22.22, 2.22, 0.98, red, 0.76);
  s.disk(22.88, 0.748, 0.34, rust, 0.44);
  s.disk(23.56, 0.088, 1.13, brass);
  s.ball([0, 24.19, 0], [0.208, 0.257, 0.208], gold);
  for (let i = 0; i < 10; i++) {
    const a = TAU * i / 10;
    s.tube(polar(a, 19.87, 1.81), 0.094, 2.846, deep, 8);
    s.bar(polar(a, 16.31, 1.69), polar(a, 17.55, 2.9), 0.072, deep);
  }
  s.lamp(() => s.ball([0, 19.88, 0], [1.08, 1.36, 1.08], warm, 2));
  s.motion([0, 19.89, 0], (part,t) => part.rotation.y = 0.78 * t, w => {
    for (let j = -3; j <= 3; j++) {
      w.ring([0, j * 0.312, 0], 1.25 - 0.043 * j * j, 0.07, brass, front, 24);
    }
    for (const angle of [0, PI]) w.at(angle, 0, 1.301, () => {
      w.ring(zero, 0.836, 0.117, gold);
      w.lamp(() => w.ball(zero, [0.771, 0.771, 0.27], white, 2));
    });
  });
  // Twin beams fade at the tip. Vertex alpha keeps the cone diffuse and free of hard end caps.
  const g = new T.CylinderGeometry(4.86, 0.572, 26, 24, 1, true);
  const c = [];
  for (let i = 0; i < g.attributes.position.count; i++)
    c.push(1, 0.845, 0.46, g.attributes.position.getY(i) > 0 ? 0 : 1);
  g.setAttribute('color', new T.Float32BufferAttribute(c, 4));
  const lens = new T.MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false
  });
  const beams = new T.Group();
  for (const dir of [-1, 1]) {
    const cone = new T.Mesh(g, lens);
    cone.rotation.x = dir * H;
    cone.position.z = dir * 14.52;
    beams.add(cone);
  }
  s.root.add(beams);
  beams.position.y = 19.89;
  s.ctx.moves.push((t, dt, night) => {
    beams.rotation.y = t * 0.78;
    lens.opacity = 0.039 + night * 0.275;
    beams.visible = night > 0.05;
  });
  for (const side of [-1, 1]) {
    s.frame([side * 5.642, 0, 2.157], yaw(side * 1.09), () => fence(s, 3, 1.94, true));
    s.frame([side * 5.08, 0, -3.873], yaw(-side * 0.91), () => fence(s, 3, 1.94, true));
    s.at(side * 0.845, 0, 3.207, () => {
      s.box([0, 1.9, 0], [1.647, 1.607, 0.26], teal, 0.125);
      for (let i = 0; i < 8; i++)
        s.ring([0, 1.9, 0.23], 0.55, 0.16, i % 2 ? red : white, roll(PI * i / 4), 5, PI / 4);
    });
  }
  s.frame([0, 0, -4.9], yaw(PI), () => bench(s));
}

function ruin(s) {
  const shale = 0x3f6065, jade = 0x368b81;
  const limestone = [0xdcd4af, 0xf1e4bb, 0xf6ebd0, 0xfff6dc];
  const count = 25, step = (PI + 1.91) / count, center = 8.52;
  // The lower arc is interrupted so both the beach path and flight path pass through the opening.
  s.disk(0.009, 5.14, 0.147, base, 5.053, 48);
  s.disk(0.088, 4.69, 0.049, stone, 4.69, 48);
  for (const r of [2.51, 4.07, 4.47])
    s.ring([0, 0.106, 0], r, 0.057, r > 4.2 ? brass : jade, front, 48);
  for (let i = 0; i < 12; i++) s.at(i * TAU / 12, 0.109, 3.32, () => {
    s.box(zero, [0.54, 0.05, 0.54], deep, 0, yaw(PI / 4));
    s.box([0, 0.026, 0], [0.26, 0.05, 0.26], gold, 0, yaw(PI / 4));
  });
  s.frame([0, center, 0], zero, () => {
    const wedge = (inner, outer, a) => [[inner * cos(a), -inner * sin(a)],
      [outer * cos(a), -outer * sin(a)], [outer * cos(a), outer * sin(a)], [inner * cos(a), inner * sin(a)]];
    s.ring(zero, 7.32, 0.81, shale, roll(-0.955), 48, step * count);
    for (let i = 0; i < count; i++) {
      const angle = H + step * (i - 12), crown = i === 12;
      const radius = crown ? 8.98 : i % 4 === 0 ? 8.74 : 8.25 + 0.111 * cos(i);
      s.frame(zero, roll(angle), () => {
        s.plate(wedge(6.48, radius, step * 0.421), 1.973, i % 4 ? limestone[i % 4] : jade, 0.075);
        s.plate(wedge(6.21, 6.43, step * 0.47), 1.78, gold, 0.024);
        if (i % 4 === 0) s.plate(wedge(5.94, 6.31, step * 0.277), 1.44, deep, 0.043);
        for (const sign of [-1, 1]) {
          s.frame([7.29, 0, sign * 1.08], yaw(sign < 0 ? PI : 0), () => {
            if (i % 2) {
              const dir = (i % 4 === 3 ? -1 : 1) * sign;
              for (const j of [-1, 0, 1]) {
                s.box([dir * 0.126, j * 0.299, 0], [j === 0 ? 1.19 : 0.678, 0.134, 0.086],
                  j === 0 ? teal : brass, 0, roll(j * dir * 0.246));
              }
              return;
            }
            s.box(zero, [0.987, 0.99, 0.17], deep, 0.064, roll(PI / 4));
            s.box([0, 0, 0.097], [0.712, 0.712, 0.143], brass, 0.051, roll(PI / 4));
            s.lamp(() => s.box([0, 0, 0.182], [0.48, 0.48, 0.116], cyan, 0.037, roll(PI / 4)));
            s.detail(() => {
              for (const y of [-0.498, 0.498])
                s.tube([0, y, 0.143], 0.067, 0.058, gold, 8, front);
            });
          });
        }
      });
    }
    // A thin brass astrolabe turns inside the stationary stone arch.
    s.motion(zero, (part, t) => part.rotation.z = 0.073 * t, w => {
      w.ring(zero, 5.48, 0.109, gold, zero, 72);
      w.lamp(() => w.ring(zero, 5.18, 0.045, cyan, zero, 72));
      for (let j = 0; j < 24; j++) w.frame(zero, roll(j * TAU / 24), () => {
        if (j % 3 === 0) {
          w.box([5.46, 0, 0], [0.59, 0.59, 0.28], teal, 0.047, roll(PI / 4));
          w.lamp(() => w.box([5.46, 0, 0], [0.35, 0.35, 0.33], cyan, 0.031, roll(PI / 4)));
        } else w.box([5.47, 0, 0], [0.43, 0.12, 0.18], brass, 0.027);
      });
    });
    // Split diamond finial silhouetted against the sky.
    for (const sign of [-1, 1]) {
      s.bar([0, 8.71, 0], [sign * 1.47, 10.39, 0], 0.259, teal, 0.211);
      s.bar([sign * 1.47, 10.39, 0], [sign * 0.21, 12.59, 0], 0.211, gold, 0.052);
    }
    s.motion([0, 10.44, 0], (p,t) => {
      p.position.y = 10.44 + 0.194 * sin(1.03 * t);
      p.rotation.y = 0.51 * t;
    }, w => {
      w.lamp(() => w.put(new T.OctahedronGeometry(1), cyan, zero, zero, [0.711, 1.11, 0.711]));
    });
  });
  for (const side of [-1, 1]) {
    s.block(side * 5.24, 0, 1.95, 4.35);
    s.block(side * 7.25, 0, 1.22, 12.46);
    s.frame([side * 5.29, 0, 0], zero, () => {
      s.box([0, 0.42, 0], [4.26, 1.08, 4.29], shale, 0.19);
      s.box([0, 1.04, 0], [3.836, 0.297, 3.87], brass, 0.101);
      s.box([0, 1.91, 0], [3.68, 1.61, 3.557], stone, 0.18);
      s.box([0, 2.72, 0], [3.37, 0.407, 3.39], deep, 0.11);
      s.box([0, 3.21, 0], [2.9, 0.851, 2.83], shale, 0.133);
      for (const z of [-1.84, 1.84]) {
        s.box([0, 1.899, z], [1.29, 1.29, 0.311], deep, 0.083, roll(PI / 4));
        s.box([0, 1.899, z], [0.95, 0.95, 0.389], gold, 0.081, roll(PI / 4));
        s.lamp(() => s.box([0, 1.899, z], [0.62, 0.62, 0.471], cyan, 0.055, roll(PI / 4)));
      }
    });
    for (const dir of [-1, 1]) {
      const x = side * 6.08, z = dir * 4.21, h = dir === side ? 5.58 : 3.68;
      s.frame([x, 0, z], yaw(side * 0.317), () => {
        s.block(0, 0, 0.847, h + 0.41);
        s.box([0, 0.29, 0], [1.79, 0.747, 1.72], shale, 0.115);
        s.box([0, h/2, 0], [1.21, h, 1.23], limestone[0], 0.139);
        s.box([0, h-0.45, 0], [1.29, 0.259, 1.28], brass, 0.061);
        s.box([0, h, 0], [1.49, 0.53, 1.49], jade, 0.097);
        s.lamp(() => s.box([0, h/2, dir * 0.633], [0.149, h-1.97, 0.074], cyan, 0.032));
        for (let i = 0; i < 6; i++) {
          const a = i * TAU / 6, d = 0.732 + 0.2 * sin(i * 1.32);
          s.ball(polar(a, 0.35, d), [0.61, 0.41, 0.56], i % 2 ? 0x77a23f : 0x40845e, 0);
        }
      });
    }
  }
}

// A double-skinned paraboloid sector with real curvature, rather than a tilted flat dome.
function reflectorPanel() {
  const pts = [], idx = [], slices = 4, rows = 8;
  for (const sign of [1, -1]) {
    for (let i = 0; i <= rows; i++) {
      const r = 0.56 + i / rows * 6.32;
      for (let k = 0; k <= slices; k++) {
        const a = (k / slices - 0.5) * (TAU / 16 - 0.004);
        const j = pts.length / 3, next = j + slices + 1;
        pts.push(r * sin(a), 0.057 * r * r + sign * 0.071, r * cos(a));
        if (i < rows && k < slices) {
          if (sign > 0) idx.push(j, next, j + 1, next, next+1, j+1);
          else idx.push(j, j + 1, next, next, j+1, next+1);
        }
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function dish(s) {
  s.block(0, 0, 4.03, 5.56);
  s.block(0, 0, 2.66, 9.68);
  s.block(0, 0, 1.61, 12.06);
  s.disk(0.51, 4.42, 1.23, base, 4.27);
  s.disk(2.26, 4.17, 2.53, cream, 3.97);
  s.disk(3.58, 4.17, 0.241, teal);
  s.disk(4.23, 3.91, 1.21, deep);
  for (let i = 0; i < 16; i++) {
    const a = TAU * i / 16;
    s.at(a, 4.272, 3.88, () => s.lamp(() => s.box(zero, [1.279, 0.787, 0.174], i % 4 ? sky : warm, 0.08)));
    if (i % 2) s.at(a, 2.113, 4.087, () => {
      s.box(zero, [0.413, 2.742, 0.56], stone, 0.086);
      s.box([0, 0.477, 0.299], [0.301, 0.66, 0.094], red, 0.044);
    });
  }
  s.disk(4.91, 4.61, 0.301, red);
  s.disk(5.1, 4.56, 0.138, white);
  rail(s, 5.16, 4.42, 24, teal);
  s.frame([0, 0, 4.08], zero, () => hatch(s, red));
  s.block(0, 4.06, 0.82, 3.02);
  s.disk(5.69, 2.98, 1.19, deep, 2.7);
  s.disk(6.336, 2.88, 0.23, gold);
  s.disk(6.747, 2.699, 0.611, base);
  s.disk(7.04, 2.63, 0.15, red);
  s.motion([0, 7.09, 0], (p,t) => p.rotation.y = -0.73 + 1.12 * sin(0.177 * t), w => {
    for (const side of [-1, 1]) {
      const x = side * 1.643;
      w.box([x, 1.6, 0], [0.95, 3.39, 2.73], cream, 0.162);
      w.tube([x, 3.28, 0], 1.39, 0.96, cream, 24, roll(H));
      w.tube([x * 1.28, 3.28, 0], 1.211, 0.362, teal, 24, roll(H));
      w.tube([x * 1.418, 3.28, 0], 0.83, 0.12, red, 20, roll(H));
      w.tube([x * 1.476, 3.28, 0], 0.482, 0.126, white, 16, roll(H));
      w.box([x, 1.71, 1.366], [0.621, 1.177, 0.124], deep, 0.047);
    }
    w.tube([0, 3.28, 0], 0.916, 3.679, dark, 24, roll(H));
    w.frame([0, 3.28, 0], [0.782, 0, 0], () => {
      w.disk(1.029, 0.983, 2.15, teal, 1.21);
      w.disk(1.494, 1.35, 0.283, gold);
      w.disk(1.997, 1.486, 0.571, deep);
      w.disk(2.31, 0.85, 0.452, red);
      const panel = reflectorPanel();
      for (let i = 0; i < 16; i++) {
        w.put(panel, i % 2 === 0 ? white : 0xd4e4e3, [0, 2.31, 0], yaw(i * TAU / 16));
        const angle = (i + 0.5) * TAU / 16;
        for (let j = 0; j < 5; j++) {
          const r = 0.57 + 1.26 * j, R = r + 1.26;
          w.bar(polar(angle, 2.232 + r*r*0.057, r), polar(angle, 2.232 + R*R*0.057, R), 0.093, teal, 0.093, 6);
        }
        if (i % 4 === 0) w.bar(polar(angle, 4.291, 5.76), [0, 8.21, 0], 0.084, deep);
      }
      w.ring([0, 5.013, 0], 6.868, 0.143, red, front, 64);
      w.ring([0, 4.773, 0], 6.708, 0.128, gold, front, 64);
      w.disk(8.09, 0.39, 0.826, deep, 0.638);
      w.disk(8.5, 0.724, 0.227, red);
      w.disk(8.894, 0.42, 0.599, gold, 0.26);
      w.lamp(() => w.ball([0, 9.19, 0], [0.26, 0.317, 0.26], cyan));
    });
  });
  for (const sign of [-1, 1]) s.frame([sign * 5.715, 0, -2.89], yaw(sign * 0.58), () => {
    s.block(0, 0, 1.18, 2.21);
    s.tube([0, 0.64, 0], 0.216, 1.49, deep, 10);
    s.frame([0, 1.59, 0], [-0.511, 0, 0], () => {
      s.box(zero, [3.217, 1.87, 0.18], cream, 0.074);
      for (let i = -2; i <= 2; i++) for (let j = -1; j <= 1; j++)
        s.box([i * 0.606, j * 0.563, 0.1], [0.568, 0.53, 0.057], i%2 ? 0x35679a : 0x314c7d);
    });
  });
}

function garden(s) {
  const bark = 0x764342, barkLight = 0x985447;
  const petal = [0xf17996, 0xf8a5bc, 0xffbfcc, 0xffd9d0, 0xff96aa];
  // Crooked boughs bear a crown of cupped blossom clusters.
  function bough(points, radii) {
    for (let i = 1; i < points.length; i++) {
      const r = radii[i];
      s.bar(points[i-1], points[i], radii[i-1], i < 3 ? bark : barkLight, r, 10);
      s.ball(points[i], [r * 1.04, r, r * 1.04], bark, 1);
    }
  }
  const crown = new T.IcosahedronGeometry(1, 1);
  const pos = crown.attributes.position;
  for (let j = 0; j < pos.count; j++) {
    const x = pos.getX(j), y = pos.getY(j), z = pos.getZ(j);
    const radius = 1 + 0.104 * sin(22 * x + 17 * y + 13 * z);
    pos.setXYZ(j, x * radius, y * radius, z * radius);
  }
  crown.computeVertexNormals();
  crown.userData.proxy = new T.IcosahedronGeometry(1, 0);
  function blooms([x, y, z], r, seed) {
    s.put(crown, petal[seed % 2], [x, y, z], yaw(seed), [r, r * 0.65, r]);
    for (let j = 0; j < 6; j++) {
      const a = TAU * j / 6 + seed;
      const k = r * (0.59 + 0.118 * cos(seed * 4 + j));
      const X = x + sin(a) * r * 0.788, Z = z + cos(a) * r * 0.788;
      const Y = y + 0.261 * r * sin(j * 3.11 + seed);
      s.put(crown, petal[(j+seed) % 5], [X, Y, Z], [0.23 * cos(a), a, 0], [k, k * 0.64, k]);
      s.detail(() => {
        for (let m = 0; m < 8; m++) {
          const b = a + m * H / 2;
          const Xp = X + sin(b) * k * 0.911, Zp = Z + cos(b) * k * 0.906;
          const Yp = Y + k * sin(b * 3) * 0.227;
          s.ball([Xp, Yp, Zp], [0.28*k, 0.111*k, 0.241*k],
            petal[(j+m+2)%5], 0, [0.42 * cos(a), b, 0.31 * sin(b)]);
        }
      });
    }
    s.put(crown, petal[seed%3+1], [x + 0.3, y + r * 0.536, z], yaw(seed), [r*0.78, r*0.46, r*0.74]);
  }
  s.frame([-0.91, 0, -1.12], zero, () => {
    s.block(0, 0, 1.48, 8);
    s.block(0.995, 0.1, 1.29, 12.4);
    bough([[0, -0.25, 0], [0.691, 2.99, 0.14], [-0.309, 5.822, -0.39],
      [0.755, 8.415, -0.803], [0.106, 10.711, -0.737], [0.207, 13.42, 0.213]],
    [1.516, 1.108, 0.997, 0.763, 0.53, 0.198]);
    for (let i = 0; i < 8; i++) {
      const a = TAU * i / 8 + 0.231;
      s.bar(polar(a, 0.896, 0.74), polar(a+0.25, 0.08, 2.576), 0.612, bark, 0.079);
      const y = 7.84 + 0.932 * (i % 3);
      const tip = polar(a, y, 4.566 + 0.481 * sin(i * 3.49));
      const mid = polar(a-0.299, y-2.093, 2.65);
      bough([[-0.29, y-3.74, -0.33], mid, polar(a+0.124, y-1.51, 4.08), tip],
        [0.636, 0.449, 0.271, 0.132]);
      blooms(tip, 2.16 + 0.32 * cos(i * 3.43), i);
      const alt = polar(a+0.381, y+2.34, 2.869);
      bough([[0.6, 7.73, -0.73], polar(a + 0.64, y + 0.229, 1.829), alt], [0.542, 0.337, 0.16]);
      blooms(alt, 2.37 + 0.28 * sin(i * 2.25), i+8);
    }
    blooms([0.1, 13.41, -0.22], 3.12, 19);
    // Delicate hanging paper lamps are suspended from the branches.
    for (let i = 0; i < 8; i++) {
      const a = TAU * i / 8 + 0.231, y = 4.76 + 0.916 * cos(i * 2.27);
      s.at(a, y, 4.37, () => {
        s.bar([0, 0.47, 0], [0, 3.071 + (i % 3), 0], 0.022, brass);
        s.lamp(() => s.ball(zero, [0.379, 0.583, 0.379], i % 2 ? 0xff7245 : warm, 2));
        for (const side of [-1, 1]) s.disk(0.504 * side, 0.233, 0.11, brass, 0.233, 12);
        s.disk(-0.71, 0.054, 0.323, red, 0.042, 8);
      });
    }
  });
  // Red and white parasol over the tea table.
  s.frame([3.56, 0, 1.26], yaw(-0.427), () => {
    s.block(0, -0.734, 0.249, 4.56);
    s.disk(0.038, 2.774, 0.12, timber);
    s.disk(0.114, 2.647, 0.066, wood);
    s.tube([0, 2.229, -0.734], 0.092, 4.493, pine, 10);
    s.frame([0, 3.61, -0.734], [0.128, 0, -0.177], () => {
      for (let i = 0; i < 16; i++) {
        const a = i * TAU / 16, col = i % 4 ? red : cream;
        const panel = new T.CylinderGeometry(0.152, 2.594, 0.784, 2, 1, true, a, TAU / 16);
        s.put(panel, col);
        const back = panel.clone();
        const ix = back.index.array;
        for (let j = 0; j < ix.length; j += 3) [ix[j], ix[j+1]] = [ix[j+1], ix[j]];
        const normal = back.attributes.normal.array;
        for (let j = 0; j < normal.length; j++) normal[j] *= -1;
        s.put(back, i % 4 ? rust : cream);
        s.bar([0, 0.406, 0], polar(a, -0.407, 2.661), 0.037, brass);
        s.bar([0, -0.259, 0], polar(a, -0.081, 1.61), 0.024, wood);
      }
      s.disk(0.52, 0.161, 0.37, brass, 0.085, 10);
      s.ring([0, -0.392, 0], 2.57, 0.052, gold, front);
    });
    s.frame([0, 0.143, 0.359], zero, () => {
      s.block(0, 0, 0.897, 0.89);
      s.disk(0.348, 0.432, 0.677, pine, 0.222, 12);
      s.disk(0.632, 0.941, 0.173, rust);
      s.disk(0.734, 0.9, 0.057, wood);
      s.ball([0, 0.934, 0], [0.294, 0.206, 0.235], teal, 2);
      s.disk(1.116, 0.198, 0.065, cream, 0.151, 12);
      s.disk(1.191, 0.059, 0.109, brass, 0.058, 12);
      s.bar([0.156, 0.884, 0], [0.442, 1.137, 0], 0.107, teal, 0.053);
      s.ring([-0.272, 0.985, 0], 0.124, 0.031, brass, zero, 12);
      for (let j = -1; j <= 1; j++) s.at(j * 1.042, 0.766, 0.612, () => {
        s.disk(0.023, 0.15, 0.041, cream, 0.152, 12);
        s.disk(0.111, 0.071, 0.154, cream, 0.106, 12);
        s.disk(0.187, 0.084, 0.005, brass, 0.084, 12);
      });
      for (const a of [-1.237, 0.331, 1.669]) s.at(a, 0.101, 1.467, () => {
        s.box(zero, [0.891, 0.229, 0.819], a < 0 ? mint : red, 0.113);
        s.box([0, 0.115, 0], [0.303, 0.029, 0.296], gold, 0.014, yaw(PI/4));
      });
    });
  });
  for (const side of [-1, 1]) {
    s.frame([side * 4.635, 0, -4.928], yaw(-side * 0.861), () => fence(s, 3, 1.801));
    s.frame([side * 3.99, 0, 4.863], yaw(side * 0.527), () => {
      s.block(0, 0, 0.52, 2.13);
      s.disk(0.29, 0.606, 0.679, base, 0.329, 8);
      s.disk(0.885, 0.227, 0.664, stone, 0.207, 8);
      s.disk(1.27, 0.456, 0.151, base, 0.429, 8);
      s.lamp(() => s.disk(1.575, 0.267, 0.55, warm, 0.267, 8));
      for (let i = 0; i < 4; i++) s.tube(polar(i*H, 1.575, 0.29), 0.046, 0.524, deep, 6);
      s.disk(1.934, 0.58, 0.209, deep, 0.348, 8);
      s.disk(2.129, 0.351, 0.214, teal, 0.106, 8);
      s.ball([0, 2.294, 0], [0.109, 0.161, 0.109], gold);
    });
  }
  s.frame([-5.31, 0, 1.05], yaw(0.716), () => bench(s));
  // Gusts carry individual petals down on slightly different elliptical trajectories.
  const petals = new T.InstancedMesh(new T.CircleGeometry(1, 6),
    new T.MeshBasicMaterial({ side: T.DoubleSide }), 112);
  const p = new T.Object3D();
  for (let i = 0; i < petals.count; i++) petals.setColorAt(i, new T.Color(petal[i%5]));
  petals.instanceMatrix.setUsage(T.DynamicDrawUsage);
  petals.boundingSphere = new T.Sphere(V(-0.52, 4.31, -0.73), 12.42);
  s.root.add(petals);
  s.ctx.moves.push(t => {
    for (let i = 0; i < petals.count; i++) {
      const drop = (t * (0.091 + 0.032 * sin(i*7.63)) + i*0.618) % 1;
      const angle = i * 2.42 + 0.14 * t;
      const r = 4.21 + 1.998 * cos(4.13*i);
      p.position.set(-0.91 + r*sin(angle) + 0.7*sin(1.262*t+i), 8.97*(1-drop),
        -1.12 + r*cos(angle) + 0.52*cos(1.067*t+2*i));
      p.rotation.set(angle + t, t*1.07 + i, t*2.7 + i*2);
      const size = 0.108 * Math.min(1, (1-drop)*10, drop*9);
      p.scale.set(size, size*0.612, size);
      p.updateMatrix();
      petals.setMatrixAt(i, p.matrix);
    }
    petals.instanceMatrix.needsUpdate = true;
  });
}

const factories = { home, mill, ruin, light, dish, garden };

// Bake contact shadows on the six flat pads. Concentric tower colliders share a shadow.
function groundShades(scene, colliders, height) {
  const discs = new Map();
  for (const c of colliders) {
    const key = c.x + '/' + c.z;
    if ((discs.get(key)?.r || 0) < c.r) discs.set(key, c);
  }
  const p = [], color = [], idx = [];
  for (const {x, z, r} of discs.values()) {
    const y = height(x, z) + 0.028;
    const start = p.length / 3;
    const point = (a, d, opacity) => {
      p.push(x + d * sin(a), y, z + d * cos(a));
      color.push(0.024, 0.013, 0.041, opacity);
    };
    point(0, 0, 0.29);
    for (let i = 0; i <= 20; i++) {
      const j = start + 2 * i + 1;
      point(TAU*i/20, r * 0.951, 0.22);
      point(TAU*i/20, r * 1.44 + 0.376, 0);
      if (i < 20) idx.push(start, j, j+2, j, j+1, j+2, j+2, j+1, j+3);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(color, 4));
  g.setIndex(idx);
  const shade = new T.Mesh(g, new T.MeshBasicMaterial({
    transparent: true, depthWrite: false, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1
  }));
  shade.name = 'Wind / foundation shade';
  scene.add(shade);
}

export function createLandmarks(scene, sites, height) {
  const ctx = {
    cache: new Map(), moves: [], colliders: [],
    surface: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.04 }),
    emitter: new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false })
  };
  for (const {x, z, kind} of sites) {
    const root = new T.Group();
    root.name = 'Wind / ' + kind;
    root.position.set(x, height(x, z), z);
    const w = new Workshop(root, ctx);
    factories[kind](w);
    w.finish();
    scene.add(root);
  }
  groundShades(scene, ctx.colliders, height);
  ctx.cache.clear();
  const update = (time, dt, night) => {
    ctx.emitter.color.setScalar(0.86 + night * 1.02);
    for (const move of ctx.moves) move(time, dt, night);
  };
  update(0, 0, 0);
  return { update, colliders: ctx.colliders };
}
