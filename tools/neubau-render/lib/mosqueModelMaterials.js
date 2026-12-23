import * as THREE from "three";

// The surfaces of the new mosque as three.js materials, over the textures
// painted by lib/mosqueModelPaint.js. One material per key that
// lib/mosqueModelBuilding.js, lib/mosqueModelInterior.js and the grounds in
// lib/mosqueModelViewer.js collect their geometry under.
//
// On their own so that more than one scene can show the same mosque: the model
// on /moschee-projekt (lib/mosqueModelViewer.js) and the walk through the hall
// on /veranstaltungen (lib/eventGalleryScene.js).

// The hall's glass is one plane seen from both sides. Outside, it shows the
// reflection painted in lib/mosqueModelPaint.js (glazing); inside, looking out,
// a reflection would be wrong, so the back of the pane is a clear, pale tint.
function outsideOnly(material) {
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace("#include <map_fragment>", `#ifdef USE_MAP
      diffuseColor *= gl_FrontFacing ? texture2D( map, vMapUv ) : vec4( 0.9, 0.97, 1.0, 1.0 );
    #endif`);
  };
  return material;
}

export function createMosqueMaterials(tx) {
  const repeat = (t, [w, h]) => { t.repeat.set(1 / w, 1 / h); return t; };
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const alpha = map => std({ map, alphaTest: 0.35, roughness: 0.55, side: THREE.DoubleSide });
  // The carved marble uses the strapwork at half the scale: its own copy, kept
  // with the others so dispose() finds it.
  tx.relief.carved = tx.relief.bump.clone(); tx.relief.carved.needsUpdate = true;
  const m = {
    stone: std({ map: repeat(tx.stone.map, tx.stone.size), bumpMap: repeat(tx.stone.bump, tx.stone.size), bumpScale: 0.12, roughness: 0.72, color: 0xfffcf5 }),
    plinthStone: std({ map: repeat(tx.plinthStone.map, [2.5, 1.8]), roughness: 0.55 }),
    // The walls inside: the dado, and raised strapwork over everything.
    plaster: std({ color: 0xeee8da, roughness: 0.9, side: THREE.DoubleSide }),
    // The dome's painting, the arches' two-coloured voussoirs, İznik tiles.
    dome: std({ map: tx.dome, color: 0xe9e4d8, roughness: 0.85 }),
    voussoir: std({ map: repeat(tx.voussoir.map, tx.voussoir.size), roughness: 0.6 }),
    iznik: std({ map: repeat(tx.iznik.map, tx.iznik.size), roughness: 0.22 }),
    porphyry: std({ color: 0x2c7f64, roughness: 0.2 }),
    // Soft shade where surfaces meet indoors, in place of shadows: a strip
    // dark along one edge, a round spot, and an even veil.
    shadeEdge: new THREE.MeshBasicMaterial({ color: 0x120c06, alphaMap: tx.shade.edge, transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    shadeSpot: new THREE.MeshBasicMaterial({ color: 0x120c06, alphaMap: tx.shade.spot, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
    shade: new THREE.MeshBasicMaterial({ color: 0x120c06, transparent: true, opacity: 0.2, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
    carved: std({ color: 0xe9d9b8, bumpMap: repeat(tx.relief.carved, [0.6, 0.6]), bumpScale: 2.5, roughness: 0.4 }),
    archBlue: std({ color: 0xa9d9d8, roughness: 0.6 }),
    screen: std({ map: repeat(tx.screen.map, tx.screen.size), alphaTest: 0.4, metalness: 0.85, roughness: 0.3, side: THREE.DoubleSide, emissive: 0xffc56a, emissiveIntensity: 0 }),
    backlight: std({ color: 0xfff4dc, emissive: 0xffe2a8, emissiveIntensity: 1.2 }),
    cove: std({ color: 0xffffff, emissive: 0xffd9a0, emissiveIntensity: 2.2 }),
    // The glass of the hanging lamps: lit from within, amber rather than white.
    lampGlass: new THREE.MeshPhysicalMaterial({ color: 0xffe9c4, emissive: 0xffb961, emissiveIntensity: 1.1, roughness: 0.12, clearcoat: 1, transparent: true, opacity: 0.93 }),
    bulb: new THREE.MeshPhysicalMaterial({ color: 0xfff6e0, emissive: 0xffe0a8, emissiveIntensity: 2.4, roughness: 0.15, transmission: 0, clearcoat: 1 }),
    runner: std({ color: 0x2f93a9, roughness: 1 }),
    carpetPlain: std({ color: 0x3fa6bb, roughness: 1 }),
    board: std({ map: tx.prayerBoard.map, emissiveMap: tx.prayerBoard.emissive, emissive: 0xffffff, emissiveIntensity: 1.1, roughness: 0.2 }),
    clockFace: std({ color: 0xf7f3ea, roughness: 0.4 }),
    mihrabVerse: std({ map: tx.mihrabVerse, roughness: 0.4 }),
    books: std({ map: repeat(tx.books.map, tx.books.size), roughness: 0.8 }),
    vitray: std({ map: tx.vitray, emissiveMap: tx.vitray, emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.2 }),
    ...Object.fromEntries(tx.levhas.map((map, i) => [`levha${i}`, std({ map, roughness: 0.35, metalness: 0.15 })])),
    trim: std({ color: 0xd9dbd9, roughness: 0.5 }),
    fascia: std({ color: 0xa8abad, metalness: 0.15, roughness: 0.58 }),
    roof: std({ map: repeat(tx.roof.map, tx.roof.size), bumpMap: repeat(tx.roof.bump, tx.roof.size), roughnessMap: repeat(tx.roof.roughness, tx.roof.size), bumpScale: 0.22, metalness: 0.42, roughness: 0.72, color: 0xf1f2f5 }),
    ceiling: std({ map: tx.ceiling.map, emissiveMap: tx.ceiling.emissive, emissive: 0xffd28a, emissiveIntensity: 0, roughness: 0.85 }),
    glass: outsideOnly(new THREE.MeshPhysicalMaterial({ map: tx.glazing, color: 0x66cfdb, metalness: 0.08, roughness: 0.08, transparent: true, opacity: 0.86, emissive: 0x2fd6e4, emissiveIntensity: 0.045, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.6, clearcoat: 1, clearcoatRoughness: 0.06 })),
    minaretGlass: new THREE.MeshPhysicalMaterial({ color: 0x237764, metalness: 0.15, roughness: 0.18, clearcoat: 1, emissive: 0x43d8cf, emissiveIntensity: 0.04 }),
    warmGlass: new THREE.MeshPhysicalMaterial({ map: tx.glazing, color: 0x3a5058, metalness: 0.4, roughness: 0.06, emissive: 0xffd9a0, emissiveIntensity: 0, envMapIntensity: 1.4, clearcoat: 1 }),
    doorGlass: new THREE.MeshPhysicalMaterial({ map: tx.glazing, color: 0x4a6068, metalness: 0.4, roughness: 0.05, emissive: 0xfff0d6, emissiveIntensity: 0, envMapIntensity: 1.4, clearcoat: 1 }),
    darkGlass: new THREE.MeshPhysicalMaterial({ map: tx.glazing, color: 0x2c3a41, metalness: 0.45, roughness: 0.07, emissive: 0xffd49a, emissiveIntensity: 0, envMapIntensity: 1.3, clearcoat: 1 }),
    frame: std({ color: 0x2a3033, metalness: 0.55, roughness: 0.42 }),
    blackFrame: std({ color: 0x141618, metalness: 0.4, roughness: 0.5 }),
    gold: std({ color: 0xd8a948, metalness: 1, roughness: 0.26, emissive: 0xffb54a, emissiveIntensity: 0 }),
    brass: std({ color: 0xc19343, metalness: 1, roughness: 0.3 }),
    white: std({ color: 0xf6f6f2, roughness: 0.5 }),
    lattice: std({ map: tx.lattice.map, emissiveMap: tx.lattice.emissive, emissive: 0xffffff, emissiveIntensity: 0.02, metalnessMap: tx.lattice.metal, metalness: 1, roughness: 0.32, side: THREE.DoubleSide }),
    tympanum: std({ color: 0xbfe3df, roughness: 0.7 }),
    marble: std({ map: repeat(tx.marble.map, tx.marble.size), color: 0xf4efe5, roughness: 0.24 }),
    mihrab: std({ map: tx.mihrab.map, emissiveMap: tx.mihrab.emissive, emissive: 0xffc56a, emissiveIntensity: 0, roughness: 0.4 }),
    carpet: std({ map: repeat(tx.carpet.map, tx.carpet.size), bumpMap: repeat(tx.carpet.bump, tx.carpet.size), bumpScale: 1.5, roughness: 1 }),
    timber: std({ map: repeat(tx.wood.map, tx.wood.size), color: 0x8a5a34, roughness: 0.45 }),
    allah: std({ map: tx.allah.map, emissiveMap: tx.allah.emissive, emissive: 0xffffff, emissiveIntensity: 1.8, alphaTest: 0.05, transparent: true, depthWrite: false, roughness: 0.3, metalness: 0.4 }),
    muhammad: std({ map: tx.muhammad.map, emissiveMap: tx.muhammad.emissive, emissive: 0xffffff, emissiveIntensity: 1.8, alphaTest: 0.05, transparent: true, depthWrite: false, roughness: 0.3, metalness: 0.4 }),
    frieze: std({ map: tx.frieze, roughness: 0.5 }),
    lamp: std({ color: 0xfff1d0, emissive: 0xffd996, emissiveIntensity: 0.4, roughness: 0.3 }),
    downlight: std({ color: 0xffffff, emissive: 0xfff2dc, emissiveIntensity: 0.2 }),
    emblem: alpha(tx.emblem), basmala: alpha(tx.basmala), waw: alpha(tx.waw), alif: alpha(tx.alif),
    entranceSign: alpha(tx.entranceSign), communitySign: alpha(tx.communitySign),
    granite: std({ color: 0x3b3f42, roughness: 0.3, metalness: 0.1 }),
    shadow: std({ color: 0x0c0e0f, roughness: 1 }),
    steel: std({ color: 0x7c848a, metalness: 0.6, roughness: 0.4 }),
    membrane: std({ color: 0x6d7378, roughness: 0.92 }),
    annexRoof: std({ color: 0xd3d6d7, roughness: 0.9 }),
    tiles: std({ map: repeat(tx.tiles.map, tx.tiles.size), roughness: 0.35 }),
    boards: std({ map: repeat(tx.boards.map, tx.boards.size), bumpMap: repeat(tx.boards.bump, tx.boards.size), bumpScale: 1, roughness: 0.7 }),
    render: std({ color: 0xeceae4, roughness: 0.88 }),
    brick: std({ map: repeat(tx.brick.map, tx.brick.size), bumpMap: repeat(tx.brick.bump, tx.brick.size), bumpScale: 1.5, roughness: 0.85 }),
    terracotta: std({ color: 0xa4472f, roughness: 0.55 }),
    asphalt: std({ map: repeat(tx.asphalt.map, tx.asphalt.size), roughness: 0.92 }),
    paving: std({ map: repeat(tx.paving.map, tx.paving.size), roughness: 0.8 }),
    lawn: std({ map: repeat(tx.lawn.map, tx.lawn.size), roughness: 1 }),
    rubber: std({ map: repeat(tx.rubber.map, tx.rubber.size), roughness: 0.95 }),
    kerb: std({ color: 0xb9b6ae, roughness: 0.8 }),
    line: std({ color: 0xf1f1ec, roughness: 0.7 }),
    accessibleBlue: std({ color: 0x2b5fa6, roughness: 0.75 }),
    wheelchairSign: std({ map: tx.wheelchair, transparent: true, depthWrite: false, roughness: 0.7 }),
    carShadow: new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: tx.carShadow, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
    hedge: std({ color: 0x46703a, map: repeat(tx.leaves.map, tx.leaves.size), bumpMap: repeat(tx.leaves.bump, tx.leaves.size), bumpScale: 2, roughness: 1 }),
    hedgeRow: std({ vertexColors: true, map: repeat(tx.leaves.map, tx.leaves.size), bumpMap: repeat(tx.leaves.bump, tx.leaves.size), bumpScale: 2, roughness: 1 }),
    soil: std({ color: 0x4a3d31, roughness: 1 }),
    picket: std({ color: 0xf4f3ee, roughness: 0.7 }),
    pole: std({ color: 0x2b3033, metalness: 0.5, roughness: 0.5 }),
    water: new THREE.MeshPhysicalMaterial({ color: 0x3a5f66, roughness: 0.12, metalness: 0.1, clearcoat: 1, envMapIntensity: 1.2 }),
    // Deep green water, with a submerged bed and soft sky reflections.
    river: new THREE.MeshPhysicalMaterial({ color: 0x376b60, roughness: 0.2, metalness: 0, ior: 1.333, normalMap: repeat(tx.ripples.normal, tx.ripples.size), normalScale: new THREE.Vector2(0.32, 0.22), clearcoat: 1, clearcoatRoughness: 0.16, envMapIntensity: 1.1, transparent: true, opacity: 0.88, depthWrite: false }),
    riverBody: std({ vertexColors: true, roughness: 0.36, side: THREE.DoubleSide }),
    riverBed: std({ map: repeat(tx.rubble.map, tx.rubble.size), color: 0x445748, roughness: 1 }),
    riverWall: std({ map: repeat(tx.rubble.map, tx.rubble.size), bumpMap: repeat(tx.rubble.bump, tx.rubble.size), bumpScale: 2.5, roughness: 0.95 }),
    concrete: std({ color: 0xb4b2ab, roughness: 0.85 }),
  };
  // Glass and the shadow panels behind it sit a few centimetres before their
  // walls; pulled forward in depth as well, they never flicker against them.
  for (const key of ["darkGlass", "warmGlass", "doorGlass", "shadow"]) Object.assign(m[key], { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  m.river.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float riverAcross; varying float vRiverAcross;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvRiverAcross = riverAcross;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vRiverAcross;")
      .replace("#include <color_fragment>", `#include <color_fragment>
        float channelDepth = smoothstep(0.0, 0.32, min(vRiverAcross, 1.0 - vRiverAcross));
        diffuseColor.rgb *= mix(vec3(1.22, 1.15, 0.94), vec3(0.64, 0.85, 0.9), channelDepth);
        diffuseColor.a *= mix(0.78, 1.0, channelDepth);`);
  };
  return m;
}

// Before the bloom: any pixel that is not a finite number becomes black, and
// the brightest highlights (sun on clear-coated metal) are held below what a
// half-float target can store, so neither can spread through the blur.
export const SanitiseShader = {
  uniforms: { tDiffuse: { value: null } },
  vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      if (any(isnan(c)) || any(isinf(c))) c = vec4(0.0, 0.0, 0.0, 1.0);
      gl_FragColor = vec4(min(c.rgb, vec3(64.0)), c.a);
    }`
};
