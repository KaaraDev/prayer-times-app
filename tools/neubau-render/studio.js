import * as THREE from "three";
// Renders the planned mosque in the light of eight times of day, with the band
// of façade that carries the prayer times. Every picture is the mean of a few
// hundred passes, each with its own point on the sun's disc, its own samples of
// the sky and its own share of the lamps. See README.md.
import { createMosqueTextures } from "./lib/mosqueModelPaint.js";
import { createMosqueMaterials } from "./lib/mosqueModelMaterials.js";
import { buildMosque } from "./lib/mosqueModelBuilding.js";
import { buildInterior } from "./lib/mosqueModelInterior.js";
import { buildSurroundings, woodMask } from "./lib/mosqueModelViewer.js";
import { HALL, minaretPosition, placement } from "./lib/mosqueModelPlan.js";
import { bridgeLights, buildBridge, levelBridge } from "./bridge.js";
import { buildCulturalCentre, atCulture, headLights, uCultureLight } from "./culture.js";
import { buildForecourt, TREES } from "./forecourt.js";
import { SKY } from "./sky.glsl.js";
import { broadleaf, conifer, leafTexture, reseed } from "./trees.js";
import { PHASES } from "./phases.js";
import { VIEWS } from "./views.js";
export { PHASES, VIEWS };
import { buildBand } from "./band.js";
import { BAND, HEIGHT, OPENINGS, WIDTH, arcY } from "/facade.js";

// Shader errors are long; keep their first line where a script can read it.
const errors = window.errors = []; const log = console.error; console.error = (...a) => { const t = a.map(String).join(" "), i = t.indexOf("ERROR:"); errors.push(i < 0 ? t.slice(0, 300) : t.slice(i, i + 260)); log(...a); };
const DEG = Math.PI / 180, V = (x, y, z) => new THREE.Vector3(x, y, z);
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const KS = 4, KN = 3; // sky lights and night lights per pass

// --- Light model: the first directional light is the sun; the others are
// samples of the sky and count for diffuse light only (reflections come from
// the environment map). Image-based diffuse light is switched off.
{
  const C = THREE.ShaderChunk, a = C.lights_fragment_begin.indexOf("#if ( NUM_DIR_LIGHTS > 0 )"), head = C.lights_fragment_begin.slice(0, a), tail = C.lights_fragment_begin.slice(a);
  const call = "RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );";
  if (!tail.includes(call)) throw new Error("light chunk changed");
  const diffuse = `{ float nl = dot( geometryNormal, directLight.direction );
    #ifdef LEAF
      reflectedLight.directDiffuse += ( saturate( nl ) * .8 + saturate( - nl ) * vec3( .5, .56, .2 ) ) * directLight.color * BRDF_Lambert( material.diffuseColor );
    #else
      reflectedLight.directDiffuse += saturate( nl ) * directLight.color * BRDF_Lambert( material.diffuseColor );
    #endif
    }`;
  C.lights_fragment_begin = head + tail.replace(call, `
    #if UNROLLED_LOOP_INDEX < 1
      #ifdef LEAF
        ${diffuse}
      #else
        ${call}
      #endif
    #else
      ${diffuse}
    #endif`);
  if (!C.lights_fragment_maps.includes("iblIrradiance += getIBLIrradiance( geometryNormal );")) throw new Error("ibl chunk changed");
  C.lights_fragment_maps = C.lights_fragment_maps.replace("iblIrradiance += getIBLIrradiance( geometryNormal );", "");
}

const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: "high-performance" });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.BasicShadowMap;
renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.append(renderer.domElement);
const gl = renderer.getContext(); gl.getExtension("EXT_float_blend");
const info = gl.getExtension("WEBGL_debug_renderer_info");

const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0xffffff, 0.001);
const camera = new THREE.PerspectiveCamera(30, 16 / 9, 0.5, 6000);
const place = placement();
const mosqueM = new THREE.Matrix4().makeRotationY(place.angle).setPosition(place.centre[0], 0, place.centre[1]);
const M = (x, y, z) => V(x, y, z).applyMatrix4(mosqueM);

// --- Sky
const skyU = { uZenith: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() }, uHalo: { value: new THREE.Color() }, uBelt: { value: new THREE.Color() }, uCloudLit: { value: new THREE.Color() }, uCloudShade: { value: new THREE.Color() }, uGround: { value: new THREE.Color() }, uSunDir: { value: V(0, 1, 0) }, uGlowPow: { value: 3 }, uCloud: { value: 0 }, uCloudScale: { value: 1 }, uStars: { value: 0 }, uSeed: { value: 3 }, uLowCloud: { value: 0 } };
const skyDome = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
  uniforms: { ...skyU, uInvP: { value: new THREE.Matrix4() }, uCamW: { value: new THREE.Matrix4() }, uCalm: { value: .12 } }, depthTest: false, depthWrite: false, toneMapped: false, fog: false,
  vertexShader: "varying vec2 vP; void main(){ vP=position.xy; gl_Position=vec4(position.xy,1.,1.); }",
  fragmentShader: `${SKY} uniform mat4 uInvP,uCamW; uniform float uCalm; varying vec2 vP; void main(){ vec4 q=uInvP*vec4(vP,1.,1.); vec3 d=normalize((uCamW*vec4(q.xyz/q.w,0.)).xyz); calm=mix(uCalm,1.,smoothstep(-.12,.3,vP.x+.12*vP.y)); gl_FragColor=vec4(skyAll(d,true),1.); }`
}));
skyDome.frustumCulled = false; skyDome.renderOrder = -1000;
skyDome.onBeforeRender = (r, s, cam) => { const u = skyDome.material.uniforms; u.uInvP.value.copy(cam.projectionMatrixInverse); u.uCamW.value.copy(cam.matrixWorld); skyDome.material.uniformsNeedUpdate = true; };
scene.add(skyDome);

const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const pass = (frag, uniforms, extra = {}) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: "varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }", fragmentShader: `varying vec2 vUv; ${frag}`, ...extra })); m.frustumCulled = false; const s = new THREE.Scene(); s.add(m); return { run(target) { renderer.setRenderTarget(target); renderer.render(s, quadCam); }, u: uniforms }; };
const EW = 256, EH = 128;
const envRT = new THREE.WebGLRenderTarget(EW, EH, { type: THREE.FloatType, depthBuffer: false });
const envPass = pass(`${SKY} void main(){ float a=vUv.x*6.2831853, e=(vUv.y-.5)*3.14159265; skyAll(vec3(0.),false); gl_FragColor=vec4(skyAll(vec3(cos(a)*cos(e),sin(e),sin(a)*cos(e)),true),1.); }`, skyU);

// Die Kamera gleicht das Blau des Himmels im Schatten zum Teil aus.
const fill = (r, g, b) => { const l = r * .3 + g * .5 + b * .2; return [r, g, b].map(c => (c * .6 + l * .4) * 1.45); };
function readSky() {
  envPass.run(envRT); const px = new Float32Array(EW * EH * 4); renderer.readRenderTargetPixels(envRT, 0, 0, EW, EH, px);
  const w = new Float64Array(EW * EH), rows = new Float64Array(EH); let total = 0;
  for (let y = 0; y < EH; y++) { const c = Math.cos(((y + .5) / EH - .5) * Math.PI); for (let x = 0; x < EW; x++) { const i = (y * EW + x) * 4, l = (px[i] * .3 + px[i + 1] * .5 + px[i + 2] * .2) * c * (y < EH / 2 ? .6 : 1); w[y * EW + x] = l; rows[y] += l; } total += rows[y]; }
  // One direction for (u, v) in the unit square, and its light over its density.
  return (u, v) => {
    let r = v * total, y = 0; while (y < EH - 1 && r > rows[y]) r -= rows[y++]; const fy = Math.min(1, r / (rows[y] || 1));
    let s = u * rows[y], x = 0; while (x < EW - 1 && s > w[y * EW + x]) s -= w[y * EW + x++]; const fx = Math.min(1, s / (w[y * EW + x] || 1));
    const a = (x + fx) / EW * 2 * Math.PI, e = ((y + fy) / EH - .5) * Math.PI, i = (y * EW + x) * 4, c = Math.cos(((y + .5) / EH - .5) * Math.PI);
    const solid = (2 * Math.PI / EW) * (Math.PI / EH) * c, density = (w[y * EW + x] / total) / solid;
    return { dir: V(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)), light: fill(px[i], px[i + 1], px[i + 2]).map(c => c / density) };
  };
}

// --- World
const uInside = { value: new THREE.Color(0, 0, 0) }, uCentre = { value: M(0, 5, 0) };
function litInside(m) {
  const before = m.onBeforeCompile; m.onBeforeCompile = (s, r) => {
    before?.call(m, s, r); s.uniforms.uInside = uInside; s.uniforms.uCentre = uCentre;
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWp;").replace("#include <project_vertex>", "#include <project_vertex>\nvWp=(modelMatrix*vec4(transformed,1.)).xyz;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vWp; uniform vec3 uInside,uCentre;").replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n{ float q=length((vWp-uCentre)*vec3(1.,1.3,1.)); totalEmissiveRadiance+=diffuseColor.rgb*uInside*(.35+.9/(1.+q*q/34.)); }");
  }; m.customProgramCacheKey = () => "inside" + (m.name || ""); return m;
}
const uTown = { value: 0 };
let bridge, cultural, mats, town, built, inner, leafMat, coniferMat, woodMat, plotTrees = [], trees = new THREE.Group();
const world = new THREE.Group(); scene.add(world);

// A view's camera, in the mosque's frame or in the site's.
const eyeOf = ({ world, position, target }) => (world ? { position: V(...position), target: V(...target) } : { position: M(...position), target: M(...target) });

function leaves(tex) {
  const m = new THREE.MeshStandardMaterial({ map: tex, alphaTest: .45, side: THREE.DoubleSide, vertexColors: true, roughness: .8, envMapIntensity: .25 }); m.defines = { ...m.defines, LEAF: 1 };
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace("#include <normal_fragment_begin>", "vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal; float faceDirection = 1.0;"); };
  return m;
}
function plant(list, kinds, cell = Infinity, cast = true) {
  const o = new THREE.Object3D(), c = new THREE.Color(), groups = new Map();
  list.forEach((t, i) => { const k = `${t.kind}|${cell === Infinity ? 0 : Math.floor(t.x / cell) + "," + Math.floor(t.z / cell)}`; if (!groups.has(k)) groups.set(k, []); groups.get(k).push([t, i]); });
  for (const [k, items] of groups) {
    const kind = kinds[k.split("|")[0]];
    for (const [g, m] of [[kind.leaves, kind.mat], [kind.wood, woodMat]]) {
      if (!g) continue; const mesh = new THREE.InstancedMesh(g, m, items.length); mesh.castShadow = cast; mesh.receiveShadow = true;
      items.forEach(([t, i], j) => { o.position.set(t.x, t.y, t.z); o.rotation.y = hash(i * 5.3) * 6.28; o.scale.set(t.scale * (.9 + hash(i) * .25), t.scale, t.scale * (.9 + hash(i + 9) * .25)); o.updateMatrix(); mesh.setMatrixAt(j, o.matrix); const v = .8 + hash(i * 3.7) * .45, y = hash(i * 1.9); mesh.setColorAt(j, m === woodMat ? c.setRGB(1, 1, 1) : c.setRGB(v * (.85 + y * .4), v, v * (.8 + (1 - y) * .3))); });
      mesh.computeBoundingSphere(); trees.add(mesh);
    }
  }
}

async function build() {
  const data = await (await fetch("/data/umgebung.json")).json();
  const tx = createMosqueTextures(); for (const t of [tx.roof.map, tx.stone.map, tx.paving.map, tx.asphalt.map]) t.anisotropy = 16;
  mats = createMosqueMaterials(tx);
  mats.minaretGlass.color.set(0x2f8f9c); mats.gold.roughness = .42;
  // Its flat face would mirror the dark slopes: satin instead of polished.
  mats.crescent = new THREE.MeshStandardMaterial({ color: 0xe6bd62, metalness: .35, roughness: .45, emissive: 0xffb54a, emissiveIntensity: .06 });
  mats.annexGlass = new THREE.MeshPhysicalMaterial({ color: 0x2aa9b8, metalness: .8, roughness: .05, emissive: 0x2fd6e4, emissiveIntensity: 0, envMapIntensity: 1.1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  for (const k of ["plaster", "ceiling", "marble", "plinthStone"]) litInside(mats[k]);
  const inside = Object.fromEntries(Object.entries(mats).map(([k, m]) => { if (!m.isMeshStandardMaterial || ["plaster", "ceiling", "marble", "plinthStone", "glass"].includes(k)) return [k, m]; const c = m.clone(); c.name = k; return [k, litInside(c)]; }));
  // Even, fine-grained asphalt: the model's own shows its tiles from this near.
  { const c = Object.assign(document.createElement("canvas"), { width: 512, height: 512 }), g = c.getContext("2d"), d = g.createImageData(512, 512); for (let i = 0; i < d.data.length; i += 4) { const v = 112 + (hash(i * .37) - .5) * 46 + (hash(i * .11 + 5) > .985 ? 40 : 0); d.data[i] = v; d.data[i + 1] = v + 2; d.data[i + 2] = v + 4; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 3, 1 / 3); t.anisotropy = 16; mats.asphalt.map = t; }
  levelBridge(data);
  town = buildSurroundings(data, mats, { place, woods: false, uniforms: { uNight: uTown } });
  // Its low-poly trees give way to leafy ones.
  const parts = town.group.children, old = parts[parts.length - 1]; town.group.remove(old, town.culture.group);
  world.add(town.group);
  built = buildMosque(mats); inner = buildInterior(inside);
  const mosque = new THREE.Group(); mosque.add(built.outside, built.roof, inner.group, inner.vault); mosque.applyMatrix4(mosqueM); world.add(mosque);
  // Glass: a tint over what lies behind it, and its reflection added on top.
  mosque.traverse(o => { if (o.name === "glass") { o.castShadow = false; o.visible = false; const tint = new THREE.Mesh(o.geometry, mats.tint = new THREE.MeshBasicMaterial({ color: 0x59d3dc, blending: THREE.MultiplyBlending, premultipliedAlpha: true, transparent: true, depthWrite: false, fog: false, toneMapped: false })), shine = new THREE.Mesh(o.geometry, mats.shine = new THREE.MeshPhysicalMaterial({ color: 0x3cc4d2, metalness: .85, roughness: .04, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, emissive: 0x25c9d8, emissiveIntensity: 0 })); tint.renderOrder = 5; shine.renderOrder = 6; shine.receiveShadow = true; o.parent.add(tint, shine); } });
  // Flat ground does not hold back the light reflected up from it.
  town.group.traverse(o => { if (o.isMesh) { o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox; if (b.max.y - b.min.y < .5) o.castShadow = false; } if (o.name === "Terrain") o.castShadow = false; });

  // Trees
  reseed(11); leafMat = leaves(leafTexture("broad")); coniferMat = leaves(leafTexture("fir")); woodMat = new THREE.MeshStandardMaterial({ color: 0x4d4033, roughness: 1 });
  cultural = buildCulturalCentre(mats, leafMat); bridge = buildBridge(mats, town.group.getObjectByName("Streets").userData.road); town.group.add(cultural.group, buildForecourt(mats, leafMat), bridge.group);
  const kinds = {};
  for (let i = 0; i < 3; i++) kinds["near" + i] = { ...broadleaf({ height: 8, tint: [[.31, .5, .14], [.26, .44, .15], [.38, .52, .15]][i] }), mat: leafMat };
  for (let i = 0; i < 3; i++) kinds["far" + i] = { ...broadleaf({ height: 11, count: 620, size: .8, tint: [[.25, .4, .13], [.21, .35, .125], [.31, .42, .13]][i], detail: false }), mat: leafMat };
  for (let i = 0; i < 2; i++) kinds["fir" + i] = { ...conifer({ height: 15, count: 520, size: 1.0, tint: [.15, .27, .12] }), mat: coniferMat };
  { reseed(31); kinds.bush0 = { ...broadleaf({ height: 2.4, count: 1500, size: .17, tint: [.13, .23, .08], detail: false }), mat: leafMat }; plant(town.site.bushes.map(b => ({ x: b.x, z: b.z, y: -.62 * b.h / 1.45, kind: "bush0", scale: b.h / 1.9 })), kinds); }
  const woods = data.woods || [], woodAt = woodMask(woods), far = [];
  for (let x = -620; x < 620; x += 6.2) for (let z = -620; z < 620; z += 6.2) {
    const jx = x + (hash(x * 3.1 + z) - .5) * 6, jz = z + (hash(z * 1.7 - x) - .5) * 6; if (!woodAt(jx, jz)) continue;
    const h = hash(jx * 3 + jz); far.push({ x: jx, z: jz, y: town.sample(jx, jz) - .4, kind: h < .3 ? "fir" + (h < .15 ? 0 : 1) : "far" + Math.floor(h * 97) % 3, scale: 1.0 + hash(jx + jz * 7) * .6 });
  }
  plant(far, kinds, 120, true); world.add(trees);
  mats.roof.color.set(0xdfe6ea); mats.roof.envMapIntensity = .7; town.group.traverse(o => { if (o.name === "Terrain") o.material.color.setRGB(.42, .5, .34); });
  // The town's own trees, and those planned on the plot.
  plant((data.trees || []).map(([x, z], i) => ({ x, z, y: town.sample(x, z) - .2, kind: "near" + i % 3, scale: .95 + hash(i) * .4 })), kinds, 60);
  plotTrees = town.site.trees.map(([x, z], i) => { const before = trees.children.length; plant([{ x, z, y: .1, kind: "near" + i % 3, scale: .8 }], kinds); return trees.children.slice(before); });
  plant(TREES.map(([x, z, scale], i) => ({ x, z, y: Math.max(0, town.sample(x, z)) - .1, kind: "near" + i % 3, scale })), kinds, 40);
  // The band with the prayer times, before the camera of its own view.
  { const { fov, shift: [sx, sy] } = VIEWS.band, eye = eyeOf(VIEWS.band), view = eye.target.clone().sub(eye.position).setY(0).normalize(), across = V(-view.z, 0, view.x), f = 540 / Math.tan(fov / 2 * DEG); studio.band = buildBand({ eye: eye.position, view, across, f, pp: [960 + sx * 1920, 540 + sy * 1080], mats }); studio.band.group.visible = false; world.add(studio.band.group); }
  world.traverse(o => { o.updateMatrix(); o.matrixAutoUpdate = false; }); world.updateMatrixWorld(true);
}

// --- Lights
const lights = [];
for (let i = 0; i <= KS; i++) { const l = new THREE.DirectionalLight(0xffffff, 0); l.castShadow = true; l.shadow.mapSize.setScalar(i ? 2048 : 8192); const c = l.shadow.camera, r = i ? 72 : 230; c.left = c.bottom = -r; c.right = c.top = r; c.near = 1; c.far = 1400; l.shadow.bias = -.0006; l.shadow.normalBias = i ? .05 : .045; scene.add(l, l.target); lights.push(l); }
const spots = Array.from({ length: KN }, () => { const s = new THREE.SpotLight(0xffffff, 0, 60, .8, 1, 2); s.castShadow = true; s.shadow.mapSize.setScalar(1024); s.shadow.camera.near = .2; s.shadow.bias = -.002; s.shadow.normalBias = .03; s.visible = false; scene.add(s, s.target); return s; });

function nightList(p) {
  const L = HALL.length / 2, W = HALL.width / 2, [mx, mz] = minaretPosition(), out = [], n = p.nightLights || 0; if (!n) return out;
  const add = (from, to, colour, I, angle = .8, pen = 1, r = .25) => out.push({ from, to, colour: new THREE.Color(colour), I: I * n, angle, pen, r });
  const warm = 0xffe2bd, up = p.washer ?? 1;
  // Uplights at the foot of every pier between the windows, on both façades.
  for (let k = 0; k <= 8; k++) { const x = (k - 4) * 2.2; add(M(x, .3, W + 1.25), M(x, 8, W + .15), warm, 62 * up, .4, 1, .06); }
  for (const z of [-8.75, -6.55, -4.55, 4.55, 6.55, 8.75]) add(M(L + 1.6, .4, z), M(L + .15, 8, z), warm, 62 * up, .4, 1, .06);
  // The niche and its emblem, the stair core, the minaret and its crown.
  add(M(L + 4.6, .5, 0), M(L, 4.6, 0), 0xfff0da, 92, .5, 1, .15);
  for (const x of [-16.9, -14.2]) add(M(x, .3, W + 1.4), M(x, 7.5, W + .1), warm, 55 * up, .42, 1, .06);
  for (const [dx, dz] of [[1.8, 2.4], [-1.8, 2.4]]) add(M(mx + dx, .35, mz + dz), M(mx + dx * .15, 13, mz + dz * .15), warm, 520, .32, 1, .06); add(M(mx - 9, .5, mz + 14), M(mx, 9.5, mz), warm, 1100, .2, 1, .3);
  for (const [dx, dz] of [[2.6, 2.6], [-2.8, 2.6]]) add(M(mx + dx * 5, 9, mz + dz * 5), M(mx, 24.5, mz), 0xffedd2, 620, .24, 1, .3);
  // Soft wash over both façades and the roof's edge, so no wall is black.
  add(M(0, 5, W + 26), M(0, 6, W), 0xffe9cf, 330, .55, 1, 2.5); add(M(L + 24, 5, 0), M(L, 6, 0), 0xffe9cf, 290, .55, 1, 2.5);
  // Light falling out of the windows on to the ground, and lamps in the trees.
  for (const x of [-6, 0, 6]) add(M(x, 5.5, W + .3), M(x, .1, W + 4.5), 0x7be4ea, 90, 1.2, 1, 1.4);
  for (const z of [-6, 6]) add(M(L + .3, 5.5, z), M(L + 4.5, .1, z), 0x7be4ea, 90, 1.2, 1, 1.4);
  // The culture building: its lamps shining out over the forecourt, uplights at its corner piers.
  for (const x of cultural.lamps) add(atCulture(x, 3.2, -.2), atCulture(x, 0, 5.5), 0xffc98a, 55, 1.15, 1, 1.2);
  for (const x of [-17.6, 18.5]) add(atCulture(x, .25, 1.5), atCulture(x, 5.4, 0), warm, 13 * up, .85, 1, .1);
  // Its head building: the sign on both sides, the corners by the entrance, the entrance itself.
  for (const [from, to] of headLights.sign) add(from, to, 0xfff0dc, 60, .95, 1, .3);
  for (const [from, to] of headLights.corner) add(from, to, warm, 300 * up, .5, 1, .08);
  add(...headLights.door, 0xffd9a8, 26, 1.1, 1, .3);
  // The bridge: its lanterns, and a lamp on the bank for the arch.
  for (const [from, to] of bridgeLights.lanterns) add(from, to, 0xffd9a3, 70, 1.25, 1, .2);
  add(...bridgeLights.face, warm, 130, .7, 1, .4);
  // Street lamps and the bollards along the paths.
  for (const { x, z, kind } of town.site.lamps) kind === "pole" ? add(V(x + .3, 5.1, z), V(x + .3, 0, z), 0xffdcae, 130, 1.25, 1, .15) : add(V(x, 1.25, z), V(x, 0, z), 0xffe2bd, 7, 1.3, 1, .08);
  // The band stands on its own: only its uplights between the windows and a faint wash.
  if (studio.band.group.visible) { out.length = 0; const xs = [BAND.margin / 2, ...OPENINGS.slice(1).map(q => q.x - BAND.gap / 2), 1920 - BAND.margin / 2]; for (const x of xs) add(studio.band.world(x, 1150, .55), studio.band.world(x, 760, .02), warm, 11 * up, .42, 1, .05); add(studio.band.world(960, 700, 14), studio.band.world(960, 900, 0), 0xffe6c8, 20, .7, 1, 2.5); }
  return out;
}

const bg = pass(`uniform sampler2D t; void main(){ vec4 c=texture2D(t,vUv); if(any(isnan(c))||any(isinf(c))) c=vec4(0.); gl_FragColor=vec4(min(c.rgb,vec3(30.)),1.); }`, { t: { value: null } }, { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
const down = pass(`uniform sampler2D t; uniform vec2 px; uniform float cut; void main(){ vec3 s=vec3(0.); for(int y=-1;y<=2;y++)for(int x=-1;x<=2;x++){ s+=min(texture2D(t,vUv+(vec2(x,y)-.5)*px).rgb,vec3(12.)); } s/=16.; float l=max(s.r,max(s.g,s.b)); s*=cut>0.?smoothstep(cut,cut*2.2,l):1.; gl_FragColor=vec4(s,1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, cut: { value: 0 } });
const up = pass(`uniform sampler2D t; uniform vec2 px; uniform float k; void main(){ vec3 s=vec3(0.); float w=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ float a=(x==0?2.:1.)*(y==0?2.:1.); s+=a*texture2D(t,vUv+vec2(x,y)*px).rgb; w+=a; } gl_FragColor=vec4(s/w*k,1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
const grade = pass(`uniform sampler2D t,b; uniform float inv,ex,bloom,sat,contrast,seed; uniform vec3 lift,gain;
  vec3 aces(vec3 v){ const mat3 A=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777); const mat3 B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); v=A*v; v=(v*(v+.0245786)-.000090537)/(v*(.983729*v+.4329510)+.238081); return clamp(B*v,0.,1.); }
  vec3 srgb(vec3 c){ return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c)); }
  void main(){ vec3 c=texture2D(t,vUv).rgb*inv+texture2D(b,vUv).rgb*inv*bloom; c=c*gain*ex/.6; c=aces(c); c=srgb(c); float l=dot(c,vec3(.25,.65,.1)); c=mix(vec3(l),c,sat); c=(c-.5)*contrast+.5; c+=lift*(1.-c); 
    c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.; gl_FragColor=vec4(clamp(c,0.,1.),1.); }`, { t: { value: null }, b: { value: null }, inv: { value: 1 }, ex: { value: 1 }, bloom: { value: .06 }, sat: { value: 1 }, contrast: { value: 1 }, seed: { value: 0 }, lift: { value: new THREE.Color(0, 0, 0) }, gain: { value: new THREE.Color(1, 1, 1) } });

const pmrem = new THREE.PMREMGenerator(renderer); let env = null, buffers = null;
function setBuffers(w, h) {
  if (buffers?.w === w && buffers?.h === h) return buffers; buffers?.all.forEach(t => t.dispose());
  const rt = (a, b, o) => new THREE.WebGLRenderTarget(a, b, { type: THREE.HalfFloatType, depthBuffer: false, ...o });
  const one = rt(w, h, { depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), sum = rt(w, h, { type: THREE.FloatType }), mips = []; for (let i = 1; i <= 7; i++) mips.push(rt(Math.max(2, w >> i), Math.max(2, h >> i)));
  return (buffers = { w, h, one, sum, mips, all: [one, sum, ...mips] });
}
const yieldNow = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });

function apply(p) {
  const [az, el] = p.sun, a = az * DEG, e = el * DEG, dir = V(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e));
  skyU.uSunDir.value.copy(dir);
  for (const [k, u] of [["zenith", "uZenith"], ["mid", "uMid"], ["horizon", "uHorizon"], ["glow", "uGlow"], ["halo", "uHalo"], ["belt", "uBelt"], ["cloudLit", "uCloudLit"], ["cloudShade", "uCloudShade"], ["ground", "uGround"]]) skyU[u].value.setRGB(...(p[k] || [0, 0, 0]));
  skyU.uGlowPow.value = p.glowPow ?? 3; skyU.uCloud.value = p.cloud ?? 0; skyU.uCloudScale.value = p.cloudScale ?? 1; skyU.uStars.value = p.stars ?? 0; skyU.uSeed.value = p.seed ?? 3; skyU.uLowCloud.value = p.lowCloud ?? 0;
  scene.fog.color.setRGB(...p.fog); scene.fog.density = p.fogDensity ?? .001;
  uInside.value.setRGB(...(p.inside || [0, 0, 0]));
  const n = p.night ?? 0; uTown.value = n; uCultureLight.value = p.cultureLight ?? .3 + .75 * n; cultural.lamp.emissiveIntensity = 1.6 + 4 * n; bridge.light.emissiveIntensity = .2 + 9 * n; studio.band.group.userData.glass.emissiveIntensity = p.bandGlass ?? .25 * n; for (const [k, v] of Object.entries({ annexGlass: .55 * n, minaretGlass: 1.5 * n, warmGlass: .9 * n, doorGlass: 1.2 * n, darkGlass: .5 * n, gold: .1 * n, lamp: 4 * n, downlight: 4 * n, lattice: 1.2 * n })) mats[k].emissiveIntensity = v;
  mats.tint.color.setRGB(...(p.tint || [.18, .62, .68])); mats.shine.emissiveIntensity = p.paneGlow ?? .02 * n; mats.shine.envMapIntensity = p.shine ?? 1; skyDome.material.uniforms.uCalm.value = p.calm ?? .12;
  return dir;
}

const cube = new THREE.WebGLCubeRenderTarget(1024, { type: THREE.HalfFloatType }), cubeCam = new THREE.CubeCamera(.5, 5000, cube);
// The cube's stray non-finite pixels would spread through the blurred levels.
const cleanScene = new THREE.Scene(); cleanScene.add(new THREE.Mesh(new THREE.SphereGeometry(2, 48, 32), new THREE.ShaderMaterial({ uniforms: { t: { value: cube.texture } }, side: THREE.BackSide, depthWrite: false, toneMapped: false, vertexShader: "varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }", fragmentShader: "uniform samplerCube t; varying vec3 d; void main(){ vec4 c=textureCube(t,vec3(-d.x,d.y,d.z)); if(any(isnan(c))||any(isinf(c))) c=vec4(0.); gl_FragColor=vec4(clamp(c.rgb,0.,6.),1.); }" })));
// The world round the mosque, seen from the middle of its hall without it, in
// linear light and in the mosque's own frame: what the hall's windows look on
// to and are lit by (hall/hall.js).
const PW = 1024, PH = 512, panoRT = new THREE.WebGLRenderTarget(PW, PH, { type: THREE.FloatType, depthBuffer: false });
const panoPass = pass("uniform samplerCube t; uniform mat3 turn; void main(){ float a=(vUv.x-.5)*6.2831853,e=(vUv.y-.5)*3.14159265; vec3 d=turn*vec3(cos(a)*cos(e),sin(e),sin(a)*cos(e)); vec4 c=textureCube(t,vec3(-d.x,d.y,d.z)); if(any(isnan(c))||any(isinf(c))) c=vec4(0.); gl_FragColor=vec4(clamp(c.rgb,0.,60.),1.); }", { t: { value: cube.texture }, turn: { value: new THREE.Matrix3().setFromMatrix4(mosqueM) } }, { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });

// Hands a picture to the server, which puts it into out/.
export async function save(canvas, name) {
  const blob = await new Promise(r => canvas.toBlob(r, "image/png")), answer = await fetch(`/save?name=${name}`, { method: "POST", body: blob }); if (!answer.ok) throw new Error(await answer.text());
}

export const studio = window.studio = { save,
  gpu: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : "?", status: "Modell wird aufgebaut", PHASES, VIEWS,
  // Takes up edited light values without building the model again.
  async reload() { const now = performance.now(); Object.assign(PHASES, (await import("/phases.js?" + now)).PHASES); Object.assign(VIEWS, (await import("/views.js?" + now)).VIEWS); },
  // Sets the lights of pass `i`: a point of the sun, KS of the sky, KN lamps.
  lighting(p, dir, sample, centre, list) {
    const sunE = p.sunE ?? 0;
    // The lamps take turns; the step must share no divisor with their number, or some never get one.
    const gcd = (a, b) => (b ? gcd(b, a % b) : a), step = [7, 11, 13, 17, 19].find(s => gcd(s, list.length) === 1) ?? 1;
    return (i, total) => {
      // Sun: a point on its disc.
      const r = Math.sqrt((i * .6180339) % 1) * (p.sunSize ?? .6) * DEG, f = i * 2.3999632, u = V(0, 1, 0).cross(dir).normalize(), v = dir.clone().cross(u), jitter = V(hash(i) - .5, 0, hash(i + .5) - .5).multiplyScalar(.4);
      const d = dir.clone().addScaledVector(u, Math.cos(f) * r).addScaledVector(v, Math.sin(f) * r).normalize();
      lights[0].target.position.copy(centre).add(V(45, 0, 0)).add(jitter); lights[0].position.copy(lights[0].target.position).addScaledVector(d, 700); lights[0].color.setRGB(...(p.sunColour || [1, 1, 1])); lights[0].intensity = sunE;
      for (let k = 0; k < KS; k++) {
        const j = i * KS + k, q = sample((j * .7548776662 + .13) % 1, (j + .5) / (total * KS) < 1 ? (((j * .5698402910) + .37) % 1) : .5), l = lights[k + 1], o = V(hash(j) - .5, hash(j + .3) - .5, hash(j + .7) - .5).multiplyScalar(.6);
        l.target.position.copy(centre).add(o); l.position.copy(l.target.position).addScaledVector(q.dir, 500); l.up.set(hash(j) - .5, 1, hash(j + 2) - .5); l.color.setRGB(...q.light.map(x => x / KS)); l.intensity = 1;
      }
      if (list.length) spots.forEach((s, k) => { const j = i * KN + k, L = list[(j * step) % list.length]; s.position.copy(L.from).add(V(hash(j) - .5, (hash(j + .2) - .5) * .4, hash(j + .4) - .5).multiplyScalar(L.r * 2)); s.target.position.copy(L.to); s.color.copy(L.colour); s.intensity = L.I * list.length / KN; s.angle = L.angle; s.penumbra = L.pen; });
    };
  },
  async panorama(name, { n = 24, over = {} } = {}) {
    const p = { ...PHASES[name], ...over }, dir = apply(p), sample = readSky(), set = this.lighting(p, dir, sample, M(0, 0, 0), []); spots.forEach(s => { s.visible = false; });
    const hide = [world.children.find(o => o === built.outside.parent), this.band.group], were = hide.map(o => o.visible); hide.forEach(o => { o.visible = false; }); town.group.visible = true; plotTrees.flat().forEach(o => { o.visible = true; });
    cubeCam.position.copy(M(0, 4, 0)); renderer.setRenderTarget(panoRT); renderer.setClearColor(0, 0); renderer.clear();
    for (let i = 0; i < n; i++) { set(i, n); cubeCam.update(renderer, scene); renderer.autoClear = false; panoPass.run(panoRT); renderer.autoClear = true; if (i % 4 === 3) { gl.finish(); await yieldNow(); } }
    hide.forEach((o, i) => { o.visible = were[i]; }); const data = new Float32Array(PW * PH * 4); renderer.readRenderTargetPixels(panoRT, 0, 0, PW, PH, data); for (let i = 0; i < data.length; i++) data[i] /= n;
    const local = dir.clone().applyMatrix3(new THREE.Matrix3().setFromMatrix4(mosqueM).transpose()), k = p.sunE ?? 0;
    return { panorama: { w: PW, h: PH, data }, sun: { dir: local.toArray(), colour: (p.sunColour || [1, 1, 1]).map(x => x * k) } };
  },
  // A finished picture: the scene, and below the arc the band, which is the
  // same in every view so that it stands still while the scenes change.
  bands: {},
  async compose(scenery, name, { w = 1920, h = 1080, n = 280 } = {}) {
    const canvas = Object.assign(document.createElement("canvas"), { width: w, height: h }), g = canvas.getContext("2d"), k = w / WIDTH; g.drawImage(scenery, 0, 0);
    const key = `${name} ${w} ${n}`; if (!this.bands[key]) { const own = Object.assign(document.createElement("canvas"), { width: w, height: h }); own.getContext("2d").drawImage(await this.render("band", name, { w, h, n }), 0, 0); this.bands[key] = own; }
    g.scale(k, k); g.beginPath(); g.moveTo(0, HEIGHT); for (let x = 0; x <= WIDTH; x += 8) g.lineTo(x, arcY(x) - 5); g.lineTo(WIDTH, HEIGHT); g.clip(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.bands[key], 0, 0); return canvas;
  },
  async render(view, name, { w = 960, h = 540, n = 48, over = {}, cam = {} } = {}) {
    if (this.busy) throw new Error("busy"); this.busy = true; const label = `${view} ${name}`; this.status = `${label} wird gerendert`; const t0 = performance.now();
    try {
      const shot = { ...VIEWS[view], ...cam }, p = { ...PHASES[name], ...shot.light?.[name], ...over }, dir = apply(p), { position, target } = eyeOf(shot); this.band.group.visible = view === "band"; town.group.visible = view !== "band"; plotTrees.forEach((list, i) => list.forEach(o => { o.visible = !shot.without?.includes(i); }));
      camera.position.copy(position); camera.fov = shot.fov; camera.aspect = w / h; camera.up.set(0, 1, 0); camera.lookAt(target); camera.updateMatrixWorld(true);
      const sample = readSky(), centre = M(0, 0, 0), list = nightList(p), b = setBuffers(w, h);
      renderer.setPixelRatio(1); renderer.setSize(w, h, false);
      spots.forEach(s => { s.visible = list.length > 0; });
      const setLights = this.lighting(p, dir, sample, centre, list);
      // Reflections: the scene itself, seen from before the long façade.
      env?.dispose(); scene.environment = null; const skyScene = new THREE.Scene(); scene.remove(skyDome); skyScene.add(skyDome); env = pmrem.fromScene(skyScene, 0, .1, 10); scene.add(skyDome); scene.environment = env.texture;
      setLights(0, n); lights.slice(1).forEach((l, k) => { const q = [[0, 1, 0], [.7, .5, .5], [-.7, .5, .5], [.1, .5, -.85]][k]; l.position.copy(l.target.position).add(V(...q).multiplyScalar(400)); l.color.setRGB(...p.mid.map((m, c) => (m + p.horizon[c]) * .8)); });
      const hide = [world.children.find(o => o === built.outside.parent), this.band.group], were = hide.map(o => o.visible); hide.forEach(o => { o.visible = false; }); cubeCam.position.copy(shot.mirror ? M(...shot.mirror) : M(-4, 4.5, 14)); cubeCam.update(renderer, scene); hide.forEach((o, i) => { o.visible = were[i]; });
      const full = pmrem.fromScene(cleanScene, 0, .1, 10); env.dispose(); env = full; scene.environment = env.texture;

      renderer.setRenderTarget(b.sum); renderer.setClearColor(0, 0); renderer.clear();
      for (let i = 0; i < n; i++) {
        setLights(i, n);
        const jx = (i * .7548776662 + .5) % 1, jy = (i * .5698402910 + .5) % 1, tent = x => (x < .5 ? Math.sqrt(2 * x) - 1 : 1 - Math.sqrt(2 - 2 * x)) * .85;
        const [sx, sy] = shot.shift; camera.setViewOffset(w, h, tent(jx) - sx * w, tent(jy) - sy * h, w, h);
        renderer.autoClear = true; renderer.setRenderTarget(b.one); renderer.render(scene, camera);
        renderer.autoClear = false; bg.u.t.value = b.one.texture; bg.run(b.sum);
        if (i % 4 === 3) { gl.finish(); this.status = `${label}: ${i + 1} von ${n}`; await yieldNow(); }
      }
      renderer.autoClear = true;
      const inv = 1 / n; let src = b.sum; b.mips.forEach((m, i) => { down.u.t.value = src.texture; down.u.px.value.set(1 / src.width, 1 / src.height); down.u.cut.value = i ? 0 : (p.bloomCut ?? 1.4) * n / (p.exposure ?? 1); down.run(m); src = m; });
      renderer.autoClear = false; for (let i = b.mips.length - 1; i > 0; i--) { up.u.t.value = b.mips[i].texture; up.u.px.value.set(1 / b.mips[i].width, 1 / b.mips[i].height); up.u.k.value = .9; up.run(b.mips[i - 1]); } renderer.autoClear = true;
      Object.assign(grade.u.t, { value: b.sum.texture }); grade.u.b.value = b.mips[0].texture; grade.u.inv.value = inv; grade.u.ex.value = p.exposure ?? 1; grade.u.bloom.value = p.bloom ?? .06; grade.u.sat.value = p.sat ?? 1.05; grade.u.contrast.value = p.contrast ?? 1.03; grade.u.gain.value.setRGB(...(p.gain || [1, 1, 1])); grade.u.lift.value.setRGB(...(p.lift || [0, 0, 0])); grade.run(null);
      this.last = { view, name, n, ms: Math.round(performance.now() - t0), tris: renderer.info.render.triangles }; this.status = `${label} fertig`; return renderer.domElement;
    } catch (e) { this.status = "Fehler: " + e.stack; throw e; } finally { this.busy = false; }
  },
};
studio.ready = build().then(() => { studio.status = "bereit"; }).catch(e => { studio.status = "Aufbau fehlgeschlagen: " + e.stack; throw e; });
