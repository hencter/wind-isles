// Bake the supplied Blender exports to one rigidly skinned mesh per actor.
// Run with node src/wind/pack-cast.mjs. No Blender or decoder is needed to play.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { MeshoptSimplifier as reducer } from 'meshoptimizer';

const project = new URL('../../', import.meta.url);
const work = new URL('assets/', import.meta.url);
globalThis.FileReader ??= class {
  async readAsArrayBuffer(blob) { this.result = await blob.arrayBuffer(); this.onloadend(); }
};

// Insert mechanical pivots at the actual bearing centres in the source model.
// attach() keeps every part in its original rest pose when changing parent.
function prepareRobot(root, isMica) {
  const byName = new Map();
  root.traverse(n => byName.set(n.userData.name, n));
  function pivot(parent, name, x, y, z) {
    const joint = new T.Group();
    joint.name = name;
    joint.position.set(x, y, z);
    parent.add(joint);
    joint.updateWorldMatrix(true, true);
    return joint;
  }
  root.name = 'Body';
  root.position.setScalar(0);
  root.quaternion.identity();
  root.updateMatrixWorld();
  if (isMica) {
    const pelvis = byName.get('Pelvis | suspended cradle');
    const chest = byName.get('CHEST • yaw');
    const waist = pivot(root, 'Waist', 0, 1.217, -.058);
    waist.attach(chest);
    const pack = byName.get('Backpack • power and cooling');
    const fan = pivot(pack, 'Fan', 0, .07, -.456);
    for (const part of [...pack.children]) {
      if (part.userData.name?.startsWith('Fan • vanes')) fan.attach(part);
    }
    for (const s of [-1, 1]) {
      const side = s > 0 ? 'L' : 'R';
      const hip = pivot(root, 'Hip' + side, .548*s, 1.217, -.058);
      const knee = pivot(hip, 'Knee' + side, 0, -.275, .132 - .022*s);
      const ankle = pivot(knee, 'Ankle' + side, 0, -.452, -.115 - .006*s);
      knee.attach(byName.get('Lower leg.' + side));
      ankle.attach(byName.get('Boot.' + side));
      for (const part of [...pelvis.children]) {
        if (/^Hip \| (link|motor shroud)/.test(part.userData.name) && part.position.x * s > 0) hip.attach(part);
      }
    }
  } else {
    // Seat the small antenna guides on the actual sloping whip and locate
    // the orange cap at the pole's tip for close-up shots in the title view.
    const pole = byName.get('Comms • blade.001');
    const cap = byName.get('Comms • blade tip.001');
    cap.position.set(0,.129,0).applyQuaternion(pole.quaternion).add(pole.position);
    for (const n of byName.values()) {
      if (!n.userData.name?.startsWith('Comms • guide.')) continue;
      const direction = new T.Vector3(-.08,.07,-.04);
      const t = (n.position.y - .10)/.07;
      n.position.copy(direction).multiplyScalar(t).add(new T.Vector3(0,.10,0));
      n.quaternion.setFromUnitVectors(new T.Vector3(0,1,0), direction.normalize());
    }
  }
  root.traverse(n => {
    if (n.isMesh || !n.userData.name || n === root) return;
    // The KITE export automatically suffixes the Blender object names.
    const name = n.userData.name.replace(/\.\d+$/, '');
    const simple = name.split(' • ')[0].replace('.', '');
    const aliases = {HEAD: 'Head', SMILE: 'Smile', LOOK: 'Look', 'Shortwave / tilt': 'Antenna',
      'Comms': 'Antenna', 'Rear': 'Fan', 'Eye': 'Eye'};
    n.name = aliases[simple] ?? (/^Lift/.test(name) ? 'Rotor' + name.slice(-1) : simple);
  });
}

// Geometry in each component is simplified before concatenation, so tiny
// features such as lips, decals and separate metal fasteners survive.
function simplify(mesh, actor) {
  const source = mesh.geometry;
  const { position, normal, color } = source.attributes;
  const src = new Uint32Array(source.index.array);
  const cat = actor === 'mochi';
  const name = mesh.userData.name ?? mesh.name;
  const detail = /monocoque|clamshell|Visor|Letter|designator|Iris|Mouth|Badge|Face|Hull/.test(name);
  const micro = /Fastener|insulator|pin|grille|rivet|vent|lug|cap|screw|indicator|bar|ports|slot/.test(name);
  const label = /mission|hull number|designator|Arm \| ID/.test(name);
  const ratio = label ? 1 : cat ? (/Domed_head|Honey_iris/.test(name) ? .20 : .14)
    : detail ? .35 : micro ? .065 : .115;
  const target = Math.max(12, Math.floor(ratio * src.length / 3)) * 3;
  const [indices] = target < src.length ? reducer.simplifyWithAttributes(
    src, position.array, 3, color?.array ?? normal.array, 3,
    color ? [1,1,1] : [.2,.2,.2], null, target, detail ? .008 : cat ? .026 : micro ? .09 : .04
  ) : [src];
  const [remap, count] = reducer.compactMesh(indices);
  const vertices = new Uint32Array(count);
  for (let i=0; i<remap.length; ++i) if (remap[i] < count) vertices[remap[i]] = i;
  return {indices, vertices};
}

function bake(source, actor, clips) {
  const root = source.children[0];
  const cat = actor === 'mochi';
  if (!cat) prepareRobot(root, actor === 'mica');
  root.updateMatrixWorld();
  const output = new T.Group();
  const bones = [], batches = new Map();
  const positions = [], normals = [], colors = [], joints = [], weights = [], props = [], faces = [];
  const v = new T.Vector3(), n = new T.Vector3(), normalMatrix = new T.Matrix3();
  const dynamic = /^(?:Body|Waist|Head|Hip[LR]|Knee[LR]|Ankle[LR]|Shoulder[LR]|Elbow[LR]|Wrist[LR]|Fan|Rotor[0-3]|Eye[LR]?|Smile|Look|Antenna)$/;
  const animated = new Set(clips.flatMap(c => c.tracks.map(t => t.name.split('.')[0])));
  function visit(obj, id) {
    if (cat && /^(Fine_|Paw_pads_)/.test(obj.name)) return; // individual hairs are subpixel in-game
    if (!cat && /Fastener • (hex|inset)|socket|hex key|Rear • (telemetry|class)|Pack • ID|Digit \| rivet|Belly • unit code/.test(obj.userData.name)) return;
    if (obj === root || (cat ? !obj.isMesh || animated.has(obj.name) : !obj.isMesh && dynamic.test(obj.name))) {
      const bone = new T.Bone();
      bone.name = obj.name;
      const parent = bones[id] ?? output;
      parent.add(bone);
      bone.matrix.copy(parent.matrixWorld).invert().multiply(obj.matrixWorld);
      bone.matrix.decompose(bone.position, bone.quaternion, bone.scale);
      bone.updateMatrixWorld();
      id = bones.push(bone) - 1;
    }
    if (obj.isMesh) {
      const g = obj.geometry, m = obj.material, {position, normal, color} = g.attributes;
      if (!batches.has(g)) batches.set(g, simplify(obj, actor));
      const {vertices, indices} = batches.get(g);
      normalMatrix.getNormalMatrix(obj.matrixWorld);
      const offset = positions.length/3;
      for (const i of indices) faces.push(i + offset);
      // The unused UV channel stores the original material response: roughness,
      // then either the metallic value [0,.5] or the light intensity (.5,1].
      const lit = m.emissive.r + m.emissive.g + m.emissive.b > 0;
      const surface = lit ? .5 + .5 * Math.min(1, m.emissiveIntensity / 3) : .5*m.metalness;
      for (const i of vertices) {
        v.fromBufferAttribute(position,i).applyMatrix4(obj.matrixWorld);
        n.fromBufferAttribute(normal,i).applyNormalMatrix(normalMatrix);
        positions.push(v.x,v.y,v.z);
        normals.push(n.x,n.y,n.z);
        if (color) v.fromBufferAttribute(color,i);
        else v.set(m.color.r,m.color.g,m.color.b);
        colors.push(Math.round(v.x*255),Math.round(v.y*255),Math.round(v.z*255),255);
        joints.push(id,0,0,0);
        weights.push(255,0,0,0);
        props.push(Math.round(m.roughness*65535),Math.round(surface*65535));
      }
    }
    for (const child of obj.children) visit(child, id);
  }
  visit(root, -1);
  if (bones.length > 255) throw new Error('Rig requires larger joint indices');
  const merged = new T.BufferGeometry();
  merged.setIndex(faces);
  merged.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  merged.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
  merged.setAttribute('color', new T.Uint8BufferAttribute(colors, 4, true));
  merged.setAttribute('uv', new T.Uint16BufferAttribute(props, 2, true));
  merged.setAttribute('skinIndex', new T.Uint8BufferAttribute(joints, 4));
  merged.setAttribute('skinWeight', new T.Uint8BufferAttribute(weights, 4, true));
  const mesh = new T.SkinnedMesh(merged, new T.MeshStandardMaterial({vertexColors:true}));
  mesh.name = actor + '_skin';
  output.add(mesh);
  output.updateMatrixWorld();
  mesh.bind(new T.Skeleton(bones));
  console.log(actor, 'triangles', faces.length/3, 'vertices', positions.length/3, 'bones', bones.length);
  return output;
}

async function pack(actor, path) {
  const data = await readFile(new URL('output/' + path, project));
  const loader = new GLTFLoader();
  const gltf = await loader.parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset + data.length), '');
  const clips = gltf.animations.filter(c => ['Idle', 'Pet', 'Walk'].includes(c.name));
  const output = bake(gltf.scene, actor, clips);
  const options = {binary:true, trs:true, animations:clips};
  const glb = await new GLTFExporter().parseAsync(output, options);
  const test = await loader.parseAsync(glb, '');
  const mesh = test.scene.getObjectByName(actor + '_skin');
  if (!mesh.isSkinnedMesh || test.animations.length !== clips.length) throw new Error('Failed GLB round trip');
  test.scene.updateMatrixWorld();
  mesh.computeBoundingBox();
  console.log('kB', Math.round(glb.byteLength/1000), 'bounds', mesh.boundingBox.min.toArray(), mesh.boundingBox.max.toArray());
  await writeFile(new URL(actor + '.glb', work), new Uint8Array(glb));
}
await mkdir(work, {recursive:true});
await reducer.ready;
await pack('mica', 'MICA-07.glb');
await pack('kite', 'KITE-04.glb');
await pack('mochi', 'Mochi/Mochi.glb');
