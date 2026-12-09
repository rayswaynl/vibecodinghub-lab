import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Expose GLTFLoader hook so Meshy/Tripo .glb assets drop straight into units/keeps
window.VCH_GLB_LOADER = {
  loader: new GLTFLoader(),
  theme: 'low-countries-1302-painted-lowpoly',
  readyForMeshyTripo: true,
};

const FACTIONS = [
  {
    id: 'vlaanderen', name: 'Graafschap Vlaanderen', short: 'Flanders',
    hex: 0xd8a62e, secHex: 0x1e1e21, css: '#d8a62e', secCss: '#1e1e21',
    pikeName: 'Flemish Goedendag Pikeman',
    bonus: 'Goedendag Pikemen +25% vs Cavalry · Stepped-gable brick Belfry',
    pikeDmg: 1.25, xbowRange: 1.0, knightHp: 1.0, eco: 1.0,
  },
  {
    id: 'holland', name: 'Graafschap Holland', short: 'Holland',
    hex: 0xc4362c, secHex: 0xe4b53c, css: '#c4362c', secCss: '#e4b53c',
    pikeName: 'Holland Dyke Warden',
    bonus: 'Pavise Crossbowmen +20% range · Muiderslot Water-Moated Keep',
    pikeDmg: 1.0, xbowRange: 1.2, knightHp: 1.0, eco: 1.0,
  },
  {
    id: 'brabant', name: 'Hertogdom Brabant', short: 'Brabant',
    hex: 0x242830, secHex: 0xd9aa39, css: '#242830', secCss: '#d9aa39',
    pikeName: 'Brabant Ducal Halberdier',
    bonus: 'Armored Mounted Lancers +25% HP · Limestone Gatehouse',
    pikeDmg: 1.05, xbowRange: 1.0, knightHp: 1.25, eco: 1.0,
  },
  {
    id: 'utrecht', name: 'Sticht Utrecht', short: 'Utrecht',
    hex: 0xd8d2c2, secHex: 0xa82c26, css: '#d8d2c2', secCss: '#a82c26',
    pikeName: 'Sticht Bishop Spearman',
    bonus: '+20% Polder Windmill Gold & Grain income · Balanced forces',
    pikeDmg: 1.05, xbowRange: 1.08, knightHp: 1.05, eco: 1.2,
  },
];

const UNIT_DEFS = {
  pike:   { label: 'Pikeman',  hp: 130, speed: 6.2, range: 2.8,  dmg: 18, cd: 0.95, costG: 60,  costF: 20, eyeH: 1.72, radius: 0.75 },
  xbow:   { label: 'Crossbow', hp: 90,  speed: 5.7, range: 20.0, dmg: 17, cd: 1.4,  costG: 75,  costF: 25, eyeH: 1.68, radius: 0.70 },
  knight: { label: 'Knight',   hp: 220, speed: 9.2, range: 3.3,  dmg: 26, cd: 1.0,  costG: 130, costF: 40, eyeH: 2.55, radius: 1.05 },
};

// World coordinates: X in [-70, 70], Z in [-45, 45], canal along X = 0
const HALF_W = 70, HALF_H = 45, CANAL_HALF = 5.4;
const BRIDGES = [
  { x: 0, z: -18, w: 14, d: 9.5 },
  { x: 0, z:  18, w: 14, d: 9.5 },
];

// Procedural painterly canvas textures (zero external URLs!)
function makePaintedTexture(baseA, baseB, mode) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = baseA;
  g.fillRect(0, 0, 256, 256);
  if (mode === 'grass') {
    for (let i = 0; i < 650; i++) {
      g.fillStyle = i % 3 === 0 ? baseB : (i % 3 === 1 ? 'rgba(38,52,26,0.35)' : 'rgba(116,104,64,0.22)');
      g.fillRect((i * 73) % 256, (i * 139) % 256, 8 + (i % 14), 3 + (i % 6));
    }
  } else if (mode === 'brick') {
    g.strokeStyle = 'rgba(26,18,14,0.55)';
    g.lineWidth = 2;
    for (let y = 0; y < 256; y += 16) {
      const off = (y / 16) % 2 === 0 ? 0 : 16;
      for (let x = -16; x < 272; x += 32) {
        g.fillStyle = ((x + y) % 48 === 0) ? baseB : baseA;
        g.fillRect(x + off + 1, y + 1, 30, 14);
        g.strokeRect(x + off, y, 32, 16);
      }
    }
  } else if (mode === 'wood') {
    for (let y = 0; y < 256; y += 22) {
      g.fillStyle = y % 44 === 0 ? baseA : baseB;
      g.fillRect(0, y, 256, 20);
      g.fillStyle = 'rgba(20,12,6,0.4)';
      g.fillRect(0, y + 20, 256, 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Renderer & Scene
const stage = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9b9079);
scene.fog = new THREE.FogExp2(0x9b9079, 0.0085);

const camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.15, 320);

// Warm North Sea golden-hour lighting
const hemi = new THREE.HemisphereLight(0xdbe4ef, 0x4b4630, 0.85);
scene.add(hemi);

const sun = new THREE.DirectionalLight(0xffe1b0, 1.85);
sun.position.set(48, 62, 34);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.near = 10;
sun.shadow.camera.far = 190;
sun.shadow.camera.left = -82;
sun.shadow.camera.right = 82;
sun.shadow.camera.top = 60;
sun.shadow.camera.bottom = -60;
sun.shadow.bias = -0.0005;
scene.add(sun);

// Painted Sky Dome
{
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 64; skyCanvas.height = 256;
  const sg = skyCanvas.getContext('2d');
  const gr = sg.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#303b4a');
  gr.addColorStop(0.45, '#68737d');
  gr.addColorStop(0.75, '#b69c75');
  gr.addColorStop(1, '#dfc08b');
  sg.fillStyle = gr; sg.fillRect(0, 0, 64, 256);
  const skyTex = new THREE.CanvasTexture(skyCanvas);
  skyTex.colorSpace = THREE.SRGBColorSpace;
  const skyMesh = new THREE.Mesh(
    new THREE.SphereGeometry(220, 24, 16),
    new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })
  );
  scene.add(skyMesh);
}

// Materials
const grassTex = makePaintedTexture('#4a5b34', '#3d4d2b', 'grass');
grassTex.repeat.set(14, 10);
const brickRedTex = makePaintedTexture('#864837', '#713a2c', 'brick');
brickRedTex.repeat.set(3, 2);
const brickStoneTex = makePaintedTexture('#777066', '#645d54', 'brick');
brickStoneTex.repeat.set(3, 2);
const woodTex = makePaintedTexture('#6f4f32', '#5b3f27', 'wood');
woodTex.repeat.set(2, 2);

const matGround = new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.94 });
const matRoad = new THREE.MeshStandardMaterial({ color: 0x67553e, roughness: 0.96 });
const matWater = new THREE.MeshStandardMaterial({ color: 0x294d5e, roughness: 0.25, metalness: 0.12 });
const matWood = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.88 });
const matBrickP = new THREE.MeshStandardMaterial({ map: brickRedTex, roughness: 0.86 });
const matBrickE = new THREE.MeshStandardMaterial({ map: brickStoneTex, roughness: 0.88 });
const matSlate = new THREE.MeshStandardMaterial({ color: 0x37414e, roughness: 0.72 });
const matSteel = new THREE.MeshStandardMaterial({ color: 0xa6b0b9, roughness: 0.38, metalness: 0.72 });
const matIron = new THREE.MeshStandardMaterial({ color: 0x454b52, roughness: 0.55, metalness: 0.65 });
const matSkin = new THREE.MeshStandardMaterial({ color: 0xd9b38c, roughness: 0.8 });
const matHorse = new THREE.MeshStandardMaterial({ color: 0x523b2a, roughness: 0.82 });

// Static terrain, canal, roads & wooden bridges
const terrainMesh = new THREE.Mesh(new THREE.PlaneGeometry(HALF_W * 2.2, HALF_H * 2.2), matGround);
terrainMesh.rotation.x = -Math.PI / 2;
terrainMesh.receiveShadow = true;
scene.add(terrainMesh);

const canalMesh = new THREE.Mesh(new THREE.PlaneGeometry(CANAL_HALF * 2, HALF_H * 2.2), matWater);
canalMesh.rotation.x = -Math.PI / 2;
canalMesh.position.y = 0.04;
canalMesh.receiveShadow = true;
scene.add(canalMesh);

// Muddy polder roads connecting keeps across bridges
function addRoad(x1, z1, x2, z2, w = 4.6) {
  const len = Math.hypot(x2 - x1, z2 - z1);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(len, w), matRoad);
  m.rotation.x = -Math.PI / 2;
  m.rotation.z = -Math.atan2(z2 - z1, x2 - x1);
  m.position.set((x1 + x2) / 2, 0.025, (z1 + z2) / 2);
  m.receiveShadow = true;
  scene.add(m);
}
addRoad(-52, 0, -24, -18); addRoad(-24, -18, 24, -18); addRoad(24, -18, 52, 0);
addRoad(-52, 0, -24, 18);  addRoad(-24, 18, 24, 18);   addRoad(24, 18, 52, 0);

for (const br of BRIDGES) {
  const deck = new THREE.Mesh(new THREE.BoxGeometry(br.w, 0.45, br.d), matWood);
  deck.position.set(br.x, 0.24, br.z);
  deck.castShadow = true; deck.receiveShadow = true;
  scene.add(deck);
  for (const rz of [-br.d / 2 + 0.3, br.d / 2 - 0.3]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(br.w, 0.85, 0.32), matWood);
    rail.position.set(br.x, 0.85, br.z + rz);
    rail.castShadow = true;
    scene.add(rail);
  }
}

function isOnBridge(x, z) {
  for (const b of BRIDGES) {
    if (Math.abs(x - b.x) <= b.w * 0.56 && Math.abs(z - b.z) <= b.d * 0.5) return true;
  }
  return false;
}
function isInWater(x, z) {
  return Math.abs(x) < CANAL_HALF && !isOnBridge(x, z);
}

// Low-poly painted builders: Keep, Post-Windmill, Willow Tree, 3D Soldier, Mounted Knight
const worldGroup = new THREE.Group();
scene.add(worldGroup);

function createKeepMesh(team, fac) {
  const g = new THREE.Group();
  const matB = team === 0 ? matBrickP : matBrickE;
  const body = new THREE.Mesh(new THREE.BoxGeometry(8.5, 6.2, 7.6), matB);
  body.position.y = 3.1; body.castShadow = true; body.receiveShadow = true;
  g.add(body);
  // Central belfry tower
  const belfry = new THREE.Mesh(new THREE.BoxGeometry(3.8, 11.2, 3.8), matB);
  belfry.position.set(0, 5.6, 0); belfry.castShadow = true;
  g.add(belfry);
  const spire = new THREE.Mesh(new THREE.ConeGeometry(2.9, 4.2, 4), matSlate);
  spire.position.y = 13.3; spire.rotation.y = Math.PI / 4; spire.castShadow = true;
  g.add(spire);
  // 4 round Muiderslot corner towers
  for (const [ox, oz] of [[-4.3, -3.8], [4.3, -3.8], [-4.3, 3.8], [4.3, 3.8]]) {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.65, 7.6, 8), matB);
    t.position.set(ox, 3.8, oz); t.castShadow = true; g.add(t);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.9, 3.2, 8), matSlate);
    roof.position.set(ox, 9.2, oz); roof.castShadow = true; g.add(roof);
  }
  // Faction banner atop belfry
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.6, 6), matWood);
  pole.position.set(0, 16.2, 0); g.add(pole);
  const flag = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 1.3, 0.1),
    new THREE.MeshStandardMaterial({ color: fac.hex, roughness: 0.7 })
  );
  flag.position.set(1.3, 17.1, 0);
  g.add(flag);
  g.userData.flag = flag;
  return g;
}

function createWindmillMesh(fac) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 2.2, 3.2, 6), matWood);
  base.position.y = 1.6; base.castShadow = true; base.receiveShadow = true;
  g.add(base);
  const house = new THREE.Mesh(new THREE.BoxGeometry(2.6, 4.2, 2.6), matWood);
  house.position.y = 4.6; house.castShadow = true; g.add(house);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(2.2, 2.2, 4), matSlate);
  cap.position.y = 7.8; cap.rotation.y = Math.PI / 4; cap.castShadow = true; g.add(cap);
  const hub = new THREE.Group();
  hub.position.set(0, 5.4, 1.45);
  const sailMat = new THREE.MeshStandardMaterial({ color: 0xe6d6b4, roughness: 0.85 });
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = (i * Math.PI) / 2;
    const spar = new THREE.Mesh(new THREE.BoxGeometry(0.22, 4.4, 0.16), matWood);
    spar.position.y = 2.2; arm.add(spar);
    const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.95, 3.6, 0.06), sailMat);
    cloth.position.set(0.42, 2.35, 0.06); arm.add(cloth);
    hub.add(arm);
  }
  g.add(hub);
  const flag = new THREE.Mesh(
    new THREE.BoxGeometry(1.8, 0.9, 0.08),
    new THREE.MeshStandardMaterial({ color: fac ? fac.hex : 0x999283, roughness: 0.7 })
  );
  flag.position.set(0.9, 9.6, 0);
  g.add(flag);
  g.userData.hub = hub;
  g.userData.flag = flag;
  return g;
}

function createTreeMesh(s) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * s, 0.38 * s, 2.6 * s, 6), matWood);
  trunk.position.y = 1.3 * s; trunk.castShadow = true; g.add(trunk);
  const folMat = new THREE.MeshStandardMaterial({ color: 0x354d27, roughness: 0.92, flatShading: true });
  const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.65 * s, 0), folMat);
  c1.position.y = 3.2 * s; c1.castShadow = true; g.add(c1);
  const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.15 * s, 0), folMat);
  c2.position.set(0.7 * s, 3.8 * s, 0.4 * s); c2.castShadow = true; g.add(c2);
  return g;
}

function createUnitMesh(kind, fac) {
  const g = new THREE.Group();
  const matCoat = new THREE.MeshStandardMaterial({ color: fac.hex, roughness: 0.78, flatShading: true });
  const matTrim = new THREE.MeshStandardMaterial({ color: fac.secHex, roughness: 0.72, flatShading: true });
  const isMounted = kind === 'knight';
  const yOff = isMounted ? 0.95 : 0;

  if (isMounted) {
    const horse = new THREE.Group();
    const hBody = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 2.1), matHorse);
    hBody.position.set(0, 1.05, 0); hBody.castShadow = true; horse.add(hBody);
    const barding = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.55, 1.4), matCoat);
    barding.position.set(0, 0.92, 0.1); horse.add(barding);
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.9, 0.52), matHorse);
    neck.position.set(0, 1.62, 0.95); neck.rotation.x = 0.45; horse.add(neck);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.38, 0.65), matHorse);
    head.position.set(0, 1.95, 1.32); horse.add(head);
    for (const [lx, lz] of [[-0.3, 0.75], [0.3, 0.75], [-0.3, -0.75], [0.3, -0.75]]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.95, 0.22), matHorse);
      leg.position.set(lx, 0.47, lz); horse.add(leg);
    }
    g.add(horse);
  }

  // Torso + kettle helm
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.92, 0.44), matCoat);
  torso.position.y = 1.05 + yOff; torso.castShadow = true; g.add(torso);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.36), matSkin);
  head.position.y = 1.7 + yOff; g.add(head);
  const helm = new THREE.Mesh(
    kind === 'knight' ? new THREE.CylinderGeometry(0.25, 0.26, 0.42, 7) : new THREE.ConeGeometry(0.38, 0.24, 7),
    matSteel
  );
  helm.position.y = (kind === 'knight' ? 1.74 : 1.92) + yOff; helm.castShadow = true; g.add(helm);

  // Shield / Pavise on left
  const shield = new THREE.Mesh(
    kind === 'xbow' ? new THREE.BoxGeometry(0.14, 1.25, 0.72) : new THREE.BoxGeometry(0.12, 0.85, 0.62),
    matTrim
  );
  shield.position.set(-0.46, 1.05 + yOff, 0.28); shield.castShadow = true; g.add(shield);

  // Right weapon arm
  const arm = new THREE.Group();
  arm.position.set(0.45, 1.2 + yOff, 0.15);
  if (kind === 'pike') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 2.5, 6), matWood);
    shaft.rotation.x = Math.PI * 0.32; shaft.position.set(0, 0.35, 0.65); arm.add(shaft);
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.55, 5), matSteel);
    spike.rotation.x = Math.PI * 0.32; spike.position.set(0, 1.05, 1.85); arm.add(spike);
  } else if (kind === 'xbow') {
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 1.0), matWood);
    stock.position.set(0, 0, 0.45); arm.add(stock);
    const bow = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.09, 0.1), matIron);
    bow.position.set(0, 0.02, 0.88); arm.add(bow);
  } else {
    const lance = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.08, 3.6, 6), matWood);
    lance.rotation.x = Math.PI * 0.44; lance.position.set(0, 0.2, 1.4); arm.add(lance);
  }
  g.add(arm);
  g.userData.arm = arm;

  // Selection ring (visible in RTS when selected)
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(isMounted ? 1.15 : 0.78, isMounted ? 1.42 : 1.0, 20),
    new THREE.MeshBasicMaterial({ color: 0xe8c15d, side: THREE.DoubleSide })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.07;
  ring.visible = false;
  g.add(ring);
  g.userData.ring = ring;
  return g;
}

// First-Person 3D Viewmodel Rig attached to Camera (swaps per unit class!)
const fpRig = new THREE.Group();
camera.add(fpRig);
scene.add(camera);

const fpShieldGroup = new THREE.Group();
const fpWeaponGroup = new THREE.Group();
const fpHorseGroup = new THREE.Group();
fpRig.add(fpShieldGroup, fpWeaponGroup, fpHorseGroup);
fpRig.visible = false;

function rebuildFpViewmodel(kind, fac) {
  fpShieldGroup.clear();
  fpWeaponGroup.clear();
  fpHorseGroup.clear();

  const matFac = new THREE.MeshStandardMaterial({ color: fac.hex, roughness: 0.75 });
  const matSec = new THREE.MeshStandardMaterial({ color: fac.secHex, roughness: 0.75 });

  // Left-hand heater shield or tall pavise
  const shH = kind === 'xbow' ? 0.85 : 0.62;
  const shW = kind === 'xbow' ? 0.52 : 0.46;
  const shBoard = new THREE.Mesh(new THREE.BoxGeometry(shW, shH, 0.06), matWood);
  const shRim = new THREE.Mesh(new THREE.BoxGeometry(shW + 0.05, shH + 0.05, 0.04), matIron);
  shRim.position.z = -0.015;
  const shStripe = new THREE.Mesh(new THREE.BoxGeometry(shW * 0.78, shH * 0.78, 0.068), matFac);
  fpShieldGroup.add(shRim, shBoard, shStripe);

  if (kind === 'pike') {
    // Authentic Flemish Goedendag: thick ash club haft + iron collar + forged spike
    const haft = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.048, 1.35, 8), matWood);
    haft.rotation.x = -Math.PI * 0.34;
    haft.position.set(0, -0.1, -0.35);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.054, 0.14, 8), matIron);
    collar.rotation.x = -Math.PI * 0.34;
    collar.position.set(0, 0.22, -0.92);
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.34, 6), matSteel);
    spike.rotation.x = -Math.PI * 0.34;
    spike.position.set(0, 0.34, -1.14);
    fpWeaponGroup.add(haft, collar, spike);
  } else if (kind === 'xbow') {
    // Medieval heavy crossbow + loaded iron bolt
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 0.78), matWood);
    stock.position.set(0, -0.05, -0.38);
    const prod = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.05, 0.07), matIron);
    prod.position.set(0, -0.02, -0.72);
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.45, 5), matSteel);
    bolt.rotation.x = Math.PI / 2;
    bolt.position.set(0, 0.02, -0.62);
    fpWeaponGroup.add(stock, prod, bolt);
  } else {
    // Mounted Knight: Couched 3D Heraldic Lance + Horse Neck/Head visible below!
    const lance = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.055, 2.3, 8), matWood);
    lance.rotation.x = -Math.PI * 0.47;
    lance.position.set(0, -0.06, -0.9);
    const pennon = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.16, 0.32), matFac);
    pennon.position.set(0, -0.08, -1.45);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.3, 6), matSteel);
    tip.rotation.x = -Math.PI * 0.47;
    tip.position.set(0, 0.05, -2.1);
    fpWeaponGroup.add(lance, pennon, tip);

    // Horse head & armored chamfron visible below in first-person!
    const hNeck = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.55, 0.48), matHorse);
    hNeck.position.set(0, -0.82, -0.95); hNeck.rotation.x = 0.45;
    const hHead = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.52), matHorse);
    hHead.position.set(0, -0.58, -1.28);
    const chamfron = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.12, 0.46), matSteel);
    chamfron.position.set(0, -0.45, -1.3);
    const caparison = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.18, 0.52), matSec);
    caparison.position.set(0, -0.96, -0.88);
    fpHorseGroup.add(hNeck, hHead, chamfron, caparison);
  }
}

// Game State
let selectedFaction = FACTIONS[0];
let enemyFaction = FACTIONS[1];
let started = false;
let gameOver = null;
let timeSec = 0;
let gold = 260, grain = 180, enemyGold = 210;
let nextId = 1;

const rtsFocus = new THREE.Vector3(-26, 0, 0);
let rtsZoom = 38;
let mode = 'rts'; // 'rts' | 'fp'
let fpUnitId = null;
let fpYaw = 0, fpPitch = -0.04;
let fpSwing = 0, fpSwingHit = false, fpBlock = false, fpStamina = 100, fpBob = 0, fpShake = 0;

const keys = Object.create(null);
const buildings = [];
const units = [];
const projectiles = [];
const particles = [];

// Live Cloudflare WebSocket Multiplayer + Auto-Fill AI Bot State
let ws = null;
let myPlayerId = 'local';
let myTeam = 0;
let roomCode = 'public-1';
let mpConnected = false;
let mpRoster = [];
let netSendTimer = 0;
/** @type {Map<string, {id:string, name:string, team:number, faction:string, x:number, z:number, yaw:number, kind:string, mesh:THREE.Group}>} */
const remotePeers = new Map();

function makeNameplateSprite(label, isEnemy) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 56;
  const g = c.getContext('2d');
  g.fillStyle = isEnemy ? 'rgba(130,30,24,0.86)' : 'rgba(22,30,22,0.86)';
  g.fillRect(6, 8, 244, 40);
  g.strokeStyle = isEnemy ? '#ef7064' : '#e4b452';
  g.lineWidth = 3;
  g.strokeRect(6, 8, 244, 40);
  g.fillStyle = '#f5ebd6';
  g.font = 'bold 22px Segoe UI, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(label.slice(0, 18), 128, 29);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
  sp.scale.set(4.2, 0.92, 1);
  return sp;
}

function renderRosterUI() {
  const box = document.getElementById('rosterBox');
  const listEl = document.getElementById('rosterList');
  const stEl = document.getElementById('mpStatus');
  const cntEl = document.getElementById('mpCounts');
  if (!box || !listEl) return;
  box.style.display = 'block';
  const humans = mpRoster.filter((r) => !r.isBot).length;
  const bots = mpRoster.filter((r) => r.isBot).length;
  stEl.textContent = (mpConnected ? '🟢 ' : '🟡 SOLO · ') + roomCode;
  cntEl.textContent = `${humans}H / ${bots}B`;
  listEl.innerHTML = '';
  for (const r of mpRoster) {
    const fac = FACTIONS.find((f) => f.id === r.faction) || FACTIONS[0];
    const row = document.createElement('div');
    row.className = 'roster-item' + (r.isBot ? ' bot' : '');
    const sideTag = r.team === 0 ? 'W' : 'E';
    row.innerHTML =
      `<span style="display:inline-flex;align-items:center;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">` +
      `<span class="r-dot" style="background:${fac.css}"></span>${r.name}</span>` +
      `<span style="color:${r.team === 0 ? '#9de07c' : '#f0867b'};font-weight:800;">${sideTag}</span>`;
    listEl.appendChild(row);
  }
}

function upsertRemotePeer(p) {
  let peer = remotePeers.get(p.id);
  const fac = FACTIONS.find((f) => f.id === p.faction) || FACTIONS[1];
  if (!peer) {
    const mesh = createUnitMesh(p.kind || 'knight', fac);
    const plate = makeNameplateSprite(p.name || 'Player', p.team !== myTeam);
    plate.position.set(0, p.kind === 'knight' ? 3.8 : 2.9, 0);
    mesh.add(plate);
    worldGroup.add(mesh);
    peer = { id: p.id, name: p.name, team: p.team, faction: p.faction, x: p.x || 0, z: p.z || 0, yaw: p.yaw || 0, kind: p.kind || 'knight', mesh };
    remotePeers.set(p.id, peer);
  }
  peer.x = p.x; peer.z = p.z; peer.yaw = p.yaw || 0;
  peer.mesh.position.set(peer.x, 0, peer.z);
  peer.mesh.rotation.y = -peer.yaw + Math.PI / 2;
  if (p.swing && peer.mesh.userData.arm) peer.mesh.userData.arm.rotation.x = -0.8;
}

function sendNet(obj) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    try { ws.send(JSON.stringify(obj)); } catch {}
  }
}

function connectMultiplayer(playerName, room) {
  if (ws) { try { ws.close(); } catch {} ws = null; }
  remotePeers.clear();
  roomCode = (room || 'public-1').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 20) || 'public-1';
  // Immediate local bot-filled roster while WebSocket connects (graceful fallback if offline)
  mpRoster = [
    { id: 'local', name: playerName, faction: selectedFaction.id, team: 0, isBot: false },
    { id: 'bot-brabant', name: 'Hertog Jan [BOT]', faction: 'brabant', team: 0, isBot: true },
    { id: 'bot-holland', name: 'Graaf Floris [BOT]', faction: 'holland', team: 1, isBot: true },
    { id: 'bot-utrecht', name: 'Bisschop Willem [BOT]', faction: 'utrecht', team: 1, isBot: true },
  ];
  mpConnected = false;
  renderRosterUI();

  if (location.protocol !== 'https:' && location.protocol !== 'http:') return;
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  const wsUrl = `${proto}//${location.host}/api/ll1302/ws?room=${encodeURIComponent(roomCode)}&name=${encodeURIComponent(playerName)}&faction=${encodeURIComponent(selectedFaction.id)}`;
  try {
    ws = new WebSocket(wsUrl);
  } catch {
    return;
  }
  ws.addEventListener('open', () => {
    mpConnected = true;
    renderRosterUI();
  });
  ws.addEventListener('close', () => {
    mpConnected = false;
    renderRosterUI();
  });
  ws.addEventListener('message', (ev) => {
    try {
      const msg = JSON.parse(ev.data);
      if (msg.type === 'welcome') {
        myPlayerId = msg.you.id;
        myTeam = msg.you.team;
        mpRoster = msg.roster || mpRoster;
        renderRosterUI();
        for (const peer of msg.peers || []) upsertRemotePeer(peer);
        const humans = mpRoster.filter((r) => !r.isBot).length;
        const bots = mpRoster.filter((r) => r.isBot).length;
        showToast(`🌐 Joined room "${roomCode}" (${humans} human${humans === 1 ? '' : 's'}, ${bots} AI bots)`);
      } else if (msg.type === 'roster') {
        mpRoster = msg.roster || mpRoster;
        renderRosterUI();
        if (msg.joined && msg.joined.id !== myPlayerId) {
          upsertRemotePeer(msg.joined);
          showToast(`⚔️ ${msg.joined.name} joined the battle!`);
        }
      } else if (msg.type === 'peer_state') {
        upsertRemotePeer(msg);
      } else if (msg.type === 'peer_train') {
        spawnUnit(msg.team, msg.kind, msg.x, msg.z);
      } else if (msg.type === 'peer_order') {
        units.filter((u) => u.team === msg.team).forEach((u, i) => {
          u.stance = msg.order === 'hold' ? 'hold' : 'normal';
          if (msg.order !== 'hold') u.targetPos = { x: msg.tx + ((i % 3) - 1) * 2.2, z: msg.tz + (Math.floor(i / 3) - 1) * 2.2 };
        });
      } else if (msg.type === 'peer_shot') {
        const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 5), matSteel);
        bolt.position.set(msg.x, msg.y, msg.z);
        worldGroup.add(bolt);
        projectiles.push({ team: msg.team, mesh: bolt, vx: msg.vx, vy: msg.vy, vz: msg.vz, dmg: msg.dmg, life: 1.2 });
      } else if (msg.type === 'peer_left') {
        const old = remotePeers.get(msg.id);
        if (old) { worldGroup.remove(old.mesh); remotePeers.delete(msg.id); }
        mpRoster = msg.roster || mpRoster;
        renderRosterUI();
        showToast(`🏳️ ${msg.name} left — AI Bot filled the slot.`);
      }
    } catch {}
  });
}

const toastEl = document.getElementById('toast');
let toastTimer = 0;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  toastTimer = 2.8;
}

// Faction modal cards
const factionGrid = document.getElementById('factionGrid');
FACTIONS.forEach((f, idx) => {
  const card = document.createElement('button');
  card.type = 'button';
  card.className = 'fcard' + (idx === 0 ? ' selected' : '');
  card.innerHTML =
    `<div class="fcard-head"><span class="crest" style="background:linear-gradient(135deg,${f.css} 55%,${f.secCss} 55%)"></span>${f.name}</div>` +
    `<div class="fcard-sub">${f.bonus}</div>`;
  card.addEventListener('click', () => {
    selectedFaction = f;
    document.querySelectorAll('.fcard').forEach((c) => c.classList.remove('selected'));
    card.classList.add('selected');
  });
  factionGrid.appendChild(card);
});

function spawnUnit(team, kind, x, z) {
  const base = UNIT_DEFS[kind];
  const fac = team === 0 ? selectedFaction : enemyFaction;
  const hp = Math.round(base.hp * (kind === 'knight' ? fac.knightHp : 1));
  const dmg = Math.round(base.dmg * (kind === 'pike' ? fac.pikeDmg : 1));
  const range = base.range * (kind === 'xbow' ? fac.xbowRange : 1);
  const mesh = createUnitMesh(kind, fac);
  mesh.position.set(x, 0, z);
  worldGroup.add(mesh);
  const u = {
    id: nextId++, team, kind, x, z, yaw: team === 0 ? 0 : Math.PI,
    hp, maxHp: hp, dmg, range, speed: base.speed, cd: base.cd, r: base.radius,
    cooldown: Math.random() * 0.4, selected: false, targetPos: null, targetId: null,
    stance: 'normal', swingAnim: 0, mesh,
  };
  units.push(u);
  return u;
}

function spawnParticles(x, y, z, colorHex, count = 8) {
  const m = new THREE.MeshBasicMaterial({ color: colorHex });
  for (let i = 0; i < count; i++) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.18), m);
    p.position.set(x, y, z);
    worldGroup.add(p);
    const a = Math.random() * Math.PI * 2;
    const sp = 2 + Math.random() * 5;
    particles.push({ mesh: p, vx: Math.cos(a) * sp, vy: 2 + Math.random() * 4, vz: Math.sin(a) * sp, life: 0.45 + Math.random() * 0.25 });
  }
}

function initBattle() {
  enemyFaction = FACTIONS.find((f) => f.id !== selectedFaction.id) || FACTIONS[1];
  document.getElementById('factionName').textContent = selectedFaction.name;
  document.getElementById('crestBox').style.background = `linear-gradient(135deg,${selectedFaction.css} 55%,${selectedFaction.secCss} 55%)`;

  worldGroup.clear();
  buildings.length = 0; units.length = 0; projectiles.length = 0; particles.length = 0;
  gold = 260; grain = 180; enemyGold = 210;
  gameOver = null; mode = 'rts'; fpUnitId = null; fpRig.visible = false;

  // Keeps & captureable polder windmills
  const bDefs = [
    { id: 'keep_p', team: 0, type: 'keep', x: -52, z: 0, r: 6.2, hp: 1400, maxHp: 1400, label: `${selectedFaction.short} Keep` },
    { id: 'keep_e', team: 1, type: 'keep', x:  52, z: 0, r: 6.2, hp: 1400, maxHp: 1400, label: `${enemyFaction.short} Keep` },
    { id: 'mill_w', team: 0, type: 'mill', x: -25, z: -20, r: 3.5, hp: 500, maxHp: 500, cap: 100, label: 'West Polder Mill' },
    { id: 'mill_c', team: -1, type: 'mill', x: -11, z: 0, r: 3.5, hp: 500, maxHp: 500, cap: 0, label: 'Bridgehead Mill' },
    { id: 'mill_e', team: 1, type: 'mill', x:  26, z:  20, r: 3.5, hp: 500, maxHp: 500, cap: -100, label: 'East Polder Mill' },
  ];
  for (const b of bDefs) {
    const fac = b.team === 0 ? selectedFaction : (b.team === 1 ? enemyFaction : null);
    const mesh = b.type === 'keep' ? createKeepMesh(b.team, fac) : createWindmillMesh(fac);
    mesh.position.set(b.x, 0, b.z);
    if (b.team === 1) mesh.rotation.y = Math.PI;
    worldGroup.add(mesh);
    b.mesh = mesh;
    buildings.push(b);
  }

  // Painted low-poly polder trees
  for (let i = 0; i < 34; i++) {
    const tx = -62 + ((i * 29) % 124);
    const tz = -38 + ((i * 43) % 76);
    if (isInWater(tx, tz) || isOnBridge(tx, tz)) continue;
    if (buildings.some((b) => Math.hypot(b.x - tx, b.z - tz) < 11)) continue;
    const t = createTreeMesh(0.85 + (i % 5) * 0.14);
    t.position.set(tx, 0, tz);
    worldGroup.add(t);
  }

  // Starting armies
  for (let i = 0; i < 5; i++) { const u = spawnUnit(0, 'pike', -36 + (i % 2) * 2.5, -6 + i * 3); u.selected = true; }
  for (let i = 0; i < 3; i++) { const u = spawnUnit(0, 'xbow', -41, -4 + i * 4); u.selected = true; }
  const k0 = spawnUnit(0, 'knight', -31, 0); k0.selected = true;

  for (let i = 0; i < 4; i++) spawnUnit(1, 'pike', 35, -6 + i * 4);
  for (let i = 0; i < 3; i++) spawnUnit(1, 'xbow', 40, -4 + i * 4);
  spawnUnit(1, 'knight', 14, -18);
  spawnUnit(1, 'pike', 14, 17);
  spawnUnit(1, 'pike', 16, 19);

  rtsFocus.set(-24, 0, 0);
  started = true;
  document.getElementById('startOverlay').classList.add('hidden');
  const pName = (document.getElementById('inpName')?.value || 'Commander').trim() || 'Commander';
  const rCode = (document.getElementById('inpRoom')?.value || 'public-1').trim() || 'public-1';
  connectMultiplayer(pName, rCode);
  showToast('Drag-select units · Right-click to march · Press F for 3D First-Person (Tab switches unit)!');
}
document.getElementById('btnStart').addEventListener('click', initBattle);

// First-Person enter / switch / exit
function enterFirstPerson(unit) {
  if (!unit || unit.hp <= 0) {
    unit = units.find((u) => u.team === 0 && u.selected && u.hp > 0) || units.find((u) => u.team === 0 && u.hp > 0);
  }
  if (!unit) { showToast('No living soldier to control!'); return; }
  // Show previous hero mesh if switching
  const prev = units.find((u) => u.id === fpUnitId);
  if (prev) prev.mesh.visible = true;

  fpUnitId = unit.id;
  unit.mesh.visible = false;
  fpYaw = unit.yaw;
  fpPitch = -0.04;
  fpStamina = 100;
  fpBlock = false;
  mode = 'fp';
  rebuildFpViewmodel(unit.kind, selectedFaction);
  fpRig.visible = true;
  document.getElementById('fpHud').classList.add('active');
  document.getElementById('btnNextUnit').style.display = 'inline-flex';
  const pill = document.getElementById('modePill');
  pill.textContent = '3D FIRST-PERSON';
  pill.classList.add('fp');
  document.getElementById('btnToggleFP').textContent = '🗺️ Commander RTS (F)';
  const label = unit.kind === 'pike' ? selectedFaction.pikeName : (unit.kind === 'knight' ? `${selectedFaction.short} Mounted Knight` : `${selectedFaction.short} Pavise Crossbow`);
  document.getElementById('fpUnitTitle').textContent = label;
  showToast(`⚔️ 3D First-Person: ${label} — Tab switches soldier · 1/2/3 squad orders`);
}

function exitFirstPerson() {
  const prev = units.find((u) => u.id === fpUnitId);
  if (prev) {
    prev.mesh.visible = true;
    rtsFocus.set(prev.x, 0, prev.z);
  }
  mode = 'rts';
  fpRig.visible = false;
  fpBlock = false;
  if (document.pointerLockElement === renderer.domElement) document.exitPointerLock();
  document.getElementById('fpHud').classList.remove('active');
  document.getElementById('btnNextUnit').style.display = 'none';
  const pill = document.getElementById('modePill');
  pill.textContent = '3D RTS COMMANDER';
  pill.classList.remove('fp');
  document.getElementById('btnToggleFP').textContent = '⚔️ First-Person (F)';
}

function cycleFirstPersonUnit() {
  const mine = units.filter((u) => u.team === 0 && u.hp > 0);
  if (!mine.length) return;
  const idx = mine.findIndex((u) => u.id === fpUnitId);
  const next = mine[(idx + 1) % mine.length];
  enterFirstPerson(next);
}

document.getElementById('btnToggleFP').addEventListener('click', () => { if (started && !gameOver) (mode === 'rts' ? enterFirstPerson() : exitFirstPerson()); });
document.getElementById('btnNextUnit').addEventListener('click', () => { if (mode === 'fp') cycleFirstPersonUnit(); });

function issueSquadOrder(kind) {
  const hero = units.find((u) => u.id === fpUnitId);
  const chosen = units.filter((u) => u.team === 0 && (mode === 'fp' ? u.id !== fpUnitId : u.selected));
  const list = chosen.length ? chosen : units.filter((u) => u.team === 0 && u.id !== fpUnitId);
  if (!list.length) return;
  if (kind === 'charge') {
    const tx = mode === 'fp' && hero ? hero.x + Math.cos(fpYaw) * 24 : 18;
    const tz = mode === 'fp' && hero ? hero.z + Math.sin(fpYaw) * 24 : 0;
    list.forEach((u, i) => {
      u.stance = 'normal'; u.targetId = null;
      u.targetPos = { x: Math.max(-64, Math.min(64, tx + ((i % 4) - 1.5) * 2.4)), z: Math.max(-38, Math.min(38, tz + Math.floor(i / 4) * 2.4)) };
    });
    showToast(`⚔️ "${selectedFaction.short}! Voorwaarts!" (${list.length} troops)`);
    sendNet({ type: 'order', order: 'charge', tx, tz });
  } else if (kind === 'hold') {
    list.forEach((u) => { u.stance = 'hold'; u.targetPos = null; });
    showToast(`🛡️ "Schildmuur! Hold!" (${list.length} troops)`);
    sendNet({ type: 'order', order: 'hold', tx: 0, tz: 0 });
  } else {
    const ax = hero ? hero.x : -34, az = hero ? hero.z : 0;
    list.forEach((u, i) => {
      u.stance = 'normal'; u.targetId = null;
      const a = (i / Math.max(1, list.length)) * Math.PI * 2;
      u.targetPos = { x: ax + Math.cos(a) * 4.5, z: az + Math.sin(a) * 4.5 };
    });
    showToast(`🚩 "Rally to the banner!" (${list.length} troops)`);
    sendNet({ type: 'order', order: 'follow', tx: ax, tz: az });
  }
}
document.getElementById('btnOrderCharge').addEventListener('click', () => issueSquadOrder('charge'));
document.getElementById('btnOrderHold').addEventListener('click', () => issueSquadOrder('hold'));
document.getElementById('btnOrderFollow').addEventListener('click', () => issueSquadOrder('follow'));

function trainUnit(kind) {
  if (!started || gameOver) return;
  const def = UNIT_DEFS[kind];
  if (gold < def.costG || grain < def.costF) { showToast(`Need ${def.costG} Gold & ${def.costF} Grain.`); return; }
  gold -= def.costG; grain -= def.costF;
  const u = spawnUnit(0, kind, -43 + (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 9);
  u.selected = true;
  sendNet({ type: 'train', kind, x: u.x, z: u.z });
  showToast(`Trained ${def.label}`);
}
document.getElementById('btnTrainPike').addEventListener('click', () => trainUnit('pike'));
document.getElementById('btnTrainXbow').addEventListener('click', () => trainUnit('xbow'));
document.getElementById('btnTrainKnight').addEventListener('click', () => trainUnit('knight'));

function triggerFpAttack() {
  const hero = units.find((u) => u.id === fpUnitId && u.hp > 0);
  if (!hero || fpSwing > 0.05) return;
  if (hero.kind === 'xbow') {
    if (fpStamina < 12) return;
    fpStamina = Math.max(0, fpStamina - 12);
    fpSwing = 1.0; fpShake = 0.04;
    const dir = new THREE.Vector3(Math.cos(fpYaw) * Math.cos(fpPitch), Math.sin(fpPitch), Math.sin(fpYaw) * Math.cos(fpPitch)).normalize();
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 5), matSteel);
    bolt.position.set(hero.x, UNIT_DEFS.xbow.eyeH - 0.15, hero.z).addScaledVector(dir, 1.2);
    bolt.lookAt(bolt.position.clone().add(dir));
    bolt.rotateX(Math.PI / 2);
    worldGroup.add(bolt);
    projectiles.push({ team: 0, mesh: bolt, vx: dir.x * 46, vy: dir.y * 46 + 1.4, vz: dir.z * 46, dmg: Math.round(hero.dmg * 1.5), life: 1.4 });
    sendNet({ type: 'shot', x: bolt.position.x, y: bolt.position.y, z: bolt.position.z, vx: dir.x * 46, vy: dir.y * 46 + 1.4, vz: dir.z * 46, dmg: Math.round(hero.dmg * 1.5) });
  } else {
    if (fpStamina < 15) return;
    fpStamina = Math.max(0, fpStamina - 15);
    fpSwing = 1.0; fpSwingHit = false; fpShake = 0.05;
  }
}

// Input & Raycasting
const raycaster = new THREE.Raycaster();
const selBox = document.getElementById('selBox');
let dragStart = null, dragNow = null;

function screenToGround(sx, sy) {
  const ndc = new THREE.Vector2((sx / window.innerWidth) * 2 - 1, -(sy / window.innerHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  const hit = new THREE.Vector3();
  raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit);
  return hit;
}

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  keys[k] = true;
  if (!started) return;
  if (k === 'f') { mode === 'rts' ? enterFirstPerson() : exitFirstPerson(); }
  else if (k === 'tab' && mode === 'fp') { e.preventDefault(); cycleFirstPersonUnit(); }
  else if (k === 'escape' && mode === 'fp') { exitFirstPerson(); }
  else if (k === '1') issueSquadOrder('charge');
  else if (k === '2') issueSquadOrder('hold');
  else if (k === '3') issueSquadOrder('follow');
  else if (k === ' ' && mode === 'fp') { e.preventDefault(); triggerFpAttack(); }
});
window.addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });

renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());
renderer.domElement.addEventListener('wheel', (e) => {
  if (mode === 'rts') rtsZoom = Math.max(18, Math.min(62, rtsZoom + e.deltaY * 0.025));
}, { passive: true });

renderer.domElement.addEventListener('mousedown', (e) => {
  if (!started || gameOver) return;
  if (mode === 'fp') {
    if (e.button === 0) {
      if (document.pointerLockElement !== renderer.domElement) renderer.domElement.requestPointerLock?.();
      triggerFpAttack();
    } else if (e.button === 2) fpBlock = true;
    return;
  }
  if (e.button === 0) {
    dragStart = { x: e.clientX, y: e.clientY };
    dragNow = { x: e.clientX, y: e.clientY };
    selBox.style.display = 'block';
  } else if (e.button === 2) {
    const pt = screenToGround(e.clientX, e.clientY);
    const sel = units.filter((u) => u.team === 0 && u.selected);
    if (!sel.length) return;
    const enemy = units.find((u) => u.team === 1 && Math.hypot(u.x - pt.x, u.z - pt.z) < 2.6);
    sel.forEach((u, i) => {
      u.stance = 'normal';
      if (enemy) { u.targetId = enemy.id; u.targetPos = null; }
      else {
        u.targetId = null;
        const cols = Math.ceil(Math.sqrt(sel.length));
        u.targetPos = {
          x: Math.max(-65, Math.min(65, pt.x + ((i % cols) - (cols - 1) / 2) * 2.2)),
          z: Math.max(-40, Math.min(40, pt.z + (Math.floor(i / cols) - 0.5) * 2.2)),
        };
      }
    });
    spawnParticles(pt.x, 0.4, pt.z, enemy ? 0xd94b42 : 0xe4b452, 6);
  }
});

window.addEventListener('mousemove', (e) => {
  if (mode === 'fp') {
    if (document.pointerLockElement === renderer.domElement) {
      fpYaw += e.movementX * 0.003;
      fpPitch = Math.max(-0.42, Math.min(0.42, fpPitch - e.movementY * 0.0024));
    }
    return;
  }
  if (dragStart) {
    dragNow = { x: e.clientX, y: e.clientY };
    const l = Math.min(dragStart.x, dragNow.x), t = Math.min(dragStart.y, dragNow.y);
    selBox.style.left = `${l}px`; selBox.style.top = `${t}px`;
    selBox.style.width = `${Math.abs(dragNow.x - dragStart.x)}px`;
    selBox.style.height = `${Math.abs(dragNow.y - dragStart.y)}px`;
  }
});

window.addEventListener('mouseup', (e) => {
  if (mode === 'fp') { if (e.button === 2) fpBlock = false; return; }
  if (e.button === 0 && dragStart && dragNow) {
    selBox.style.display = 'none';
    const x1 = Math.min(dragStart.x, dragNow.x), x2 = Math.max(dragStart.x, dragNow.x);
    const y1 = Math.min(dragStart.y, dragNow.y), y2 = Math.max(dragStart.y, dragNow.y);
    const isClick = (x2 - x1) < 10 && (y2 - y1) < 10;
    const v = new THREE.Vector3();
    let picked = 0;
    for (const u of units) {
      if (u.team !== 0) continue;
      v.set(u.x, 1.0, u.z).project(camera);
      const sx = (v.x * 0.5 + 0.5) * window.innerWidth;
      const sy = (-v.y * 0.5 + 0.5) * window.innerHeight;
      if (isClick) {
        const hit = Math.hypot(sx - dragNow.x, sy - dragNow.y) < 28 && picked === 0;
        u.selected = hit; if (hit) picked++;
      } else {
        u.selected = sx >= x1 && sx <= x2 && sy >= y1 && sy <= y2;
        if (u.selected) picked++;
      }
    }
    dragStart = null; dragNow = null;
  }
});

const mm = document.getElementById('minimap');
const mctx = mm.getContext('2d');
mm.addEventListener('mousedown', (e) => {
  if (mode !== 'rts') return;
  const r = mm.getBoundingClientRect();
  rtsFocus.x = ((e.clientX - r.left) / mm.width - 0.5) * HALF_W * 2;
  rtsFocus.z = ((e.clientY - r.top) / mm.height - 0.5) * HALF_H * 2;
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Main Simulation Loop
let ecoTimer = 0, aiTimer = 2.0;

function update(dt) {
  timeSec += dt;
  if (toastTimer > 0) { toastTimer -= dt; if (toastTimer <= 0) toastEl.classList.remove('show'); }

  // Rotate windmill sails & flutter banners
  for (const b of buildings) {
    if (b.mesh.userData.hub) b.mesh.userData.hub.rotation.z -= dt * 0.85;
    if (b.mesh.userData.flag) b.mesh.userData.flag.rotation.y = Math.sin(timeSec * 4.5 + b.x) * 0.22;
  }

  if (!started || gameOver) return;

  ecoTimer += dt;
  if (ecoTimer >= 1.0) {
    ecoTimer -= 1.0;
    const pMills = buildings.filter((b) => b.type === 'mill' && b.team === 0).length;
    const eMills = buildings.filter((b) => b.type === 'mill' && b.team === 1).length;
    gold += Math.round((8 + pMills * 11) * selectedFaction.eco);
    grain += Math.round((6 + pMills * 9) * selectedFaction.eco);
    enemyGold += 9 + eMills * 10;
  }

  if (mode === 'rts') {
    const pan = 36 * dt;
    if (keys['w'] || keys['arrowup']) rtsFocus.z -= pan;
    if (keys['s'] || keys['arrowdown']) rtsFocus.z += pan;
    if (keys['a'] || keys['arrowleft']) rtsFocus.x -= pan;
    if (keys['d'] || keys['arrowright']) rtsFocus.x += pan;
    rtsFocus.x = Math.max(-HALF_W + 10, Math.min(HALF_W - 10, rtsFocus.x));
    rtsFocus.z = Math.max(-HALF_H + 8, Math.min(HALF_H - 8, rtsFocus.z));
    camera.position.set(rtsFocus.x, rtsZoom * 0.88, rtsFocus.z + rtsZoom * 0.72);
    camera.lookAt(rtsFocus.x, 0, rtsFocus.z);
  } else {
    const hero = units.find((u) => u.id === fpUnitId && u.hp > 0);
    if (!hero) { showToast('Controlled unit fell — back to RTS Commander!'); exitFirstPerson(); return; }
    if (keys['q'] || keys['arrowleft']) fpYaw -= 2.2 * dt;
    if (keys['e'] || keys['arrowright']) fpYaw += 2.2 * dt;
    const blocking = Boolean(keys['shift'] || fpBlock);
    let fwd = 0, str = 0;
    if (keys['w'] || keys['arrowup']) fwd += 1;
    if (keys['s'] || keys['arrowdown']) fwd -= 1;
    if (keys['a']) str -= 1;
    if (keys['d']) str += 1;
    const mag = Math.hypot(fwd, str);
    if (mag > 0) {
      const sp = hero.speed * (blocking ? 0.6 : 1.35) * dt;
      const dx = (Math.cos(fpYaw) * (fwd / mag) - Math.sin(fpYaw) * (str / mag)) * sp;
      const dz = (Math.sin(fpYaw) * (fwd / mag) + Math.cos(fpYaw) * (str / mag)) * sp;
      const nx = Math.max(-HALF_W + 3, Math.min(HALF_W - 3, hero.x + dx));
      const nz = Math.max(-HALF_H + 3, Math.min(HALF_H - 3, hero.z + dz));
      if (!isInWater(nx, nz)) { hero.x = nx; hero.z = nz; }
      fpBob += dt * (hero.kind === 'knight' ? 12 : 9.5);
    }
    hero.yaw = fpYaw;
    fpStamina = Math.min(100, fpStamina + (blocking ? 8 : 22) * dt);
    if (fpShake > 0) fpShake = Math.max(0, fpShake - dt * 0.3);

    if (fpSwing > 0) {
      fpSwing = Math.max(0, fpSwing - dt * 2.8);
      if (!fpSwingHit && fpSwing < 0.62 && hero.kind !== 'xbow') {
        fpSwingHit = true;
        const reach = hero.kind === 'knight' ? 5.8 : 4.8;
        let hit = false;
        for (const e of units) {
          if (e.team === 0 || e.hp <= 0) continue;
          const d = Math.hypot(e.x - hero.x, e.z - hero.z);
          if (d > reach) continue;
          const ang = Math.atan2(e.z - hero.z, e.x - hero.x);
          if (Math.abs(Math.atan2(Math.sin(ang - fpYaw), Math.cos(ang - fpYaw))) < 0.78) {
            const mult = (hero.kind === 'pike' && e.kind === 'knight') ? 1.6 : 1.3;
            e.hp -= Math.round(hero.dmg * mult);
            spawnParticles(e.x, 1.3, e.z, 0xffd268, 8);
            hit = true;
          }
        }
        for (const b of buildings) {
          if (b.team !== 1 || b.hp <= 0) continue;
          if (Math.hypot(b.x - hero.x, b.z - hero.z) < b.r + 4.0) { b.hp -= Math.round(hero.dmg * 1.4); spawnParticles(b.x, 2, b.z, 0xe4b452, 7); hit = true; }
        }
        if (hit) fpShake = 0.08;
      }
    }

    // Position 3D First-Person camera + animate shield/weapon viewmodels
    const eyeH = UNIT_DEFS[hero.kind].eyeH + Math.sin(fpBob) * 0.06;
    const sx = (Math.random() - 0.5) * fpShake, sy = (Math.random() - 0.5) * fpShake;
    camera.position.set(hero.x + sx, eyeH + sy, hero.z);
    const look = new THREE.Vector3(
      hero.x + Math.cos(fpYaw) * Math.cos(fpPitch) * 10,
      eyeH + Math.sin(fpPitch) * 10,
      hero.z + Math.sin(fpYaw) * Math.cos(fpPitch) * 10
    );
    camera.lookAt(look);

    const bobX = Math.cos(fpBob * 0.5) * 0.025, bobY = Math.abs(Math.sin(fpBob * 0.5)) * 0.03;
    fpShieldGroup.position.set(blocking ? -0.18 : -0.52 + bobX, blocking ? -0.18 : -0.34 - bobY, blocking ? -0.62 : -0.78);
    fpShieldGroup.rotation.set(0, blocking ? 0.12 : 0.45, blocking ? -0.06 : 0.1);
    const thrust = Math.sin(fpSwing * Math.PI);
    fpWeaponGroup.position.set(0.44 - bobX - thrust * 0.14, -0.26 - bobY + thrust * 0.08, -0.52 - thrust * 0.48);
    fpWeaponGroup.rotation.set(-thrust * 0.25, -0.12 + thrust * 0.18, 0);
    fpHorseGroup.position.set(0, Math.sin(fpBob) * 0.035, 0);

    document.getElementById('fpHpFill').style.width = `${Math.max(0, (hero.hp / hero.maxHp) * 100)}%`;
    document.getElementById('fpStamFill').style.width = `${Math.max(0, fpStamina)}%`;
  }

  // Sync local commander / First-Person hero state at 10Hz to Cloudflare BattleRoom
  netSendTimer += dt;
  if (netSendTimer >= 0.1 && mpConnected) {
    netSendTimer = 0;
    const h = units.find((u) => u.id === fpUnitId) || units.find((u) => u.team === 0);
    if (h) {
      sendNet({ type: 'state', x: h.x, z: h.z, yaw: mode === 'fp' ? fpYaw : h.yaw, kind: h.kind, mode, swing: fpSwing > 0.3 });
    }
  }

  // Allied & Enemy AI Bot Commanders (auto-fill empty human slots so matches stay lively!)
  aiTimer -= dt;
  if (aiTimer <= 0) {
    aiTimer = 3.2;
    const allyBots = mpRoster.filter((r) => r.isBot && r.team === 0).length;
    const enemyBots = mpRoster.filter((r) => r.isBot && r.team === 1).length;
    const pUnits = units.filter((u) => u.team === 0);
    const eUnits = units.filter((u) => u.team === 1);

    // Allied AI Bot Lord sends free reinforcement waves if an allied slot is bot-filled
    if (allyBots > 0 && pUnits.length < 14 && Math.random() < 0.55) {
      const pick = Math.random() < 0.25 ? 'knight' : (Math.random() < 0.4 ? 'xbow' : 'pike');
      const au = spawnUnit(0, pick, -42, (Math.random() - 0.5) * 10);
      const br = BRIDGES[Math.random() < 0.5 ? 0 : 1];
      au.targetPos = { x: br.x + 8, z: br.z + (Math.random() - 0.5) * 4 };
    }

    if (enemyBots > 0 && enemyGold >= 75 && eUnits.length < 18) {
      const pick = enemyGold >= 130 && Math.random() < 0.35 ? 'knight' : (Math.random() < 0.42 ? 'xbow' : 'pike');
      enemyGold -= UNIT_DEFS[pick].costG;
      const nu = spawnUnit(1, pick, 43, (Math.random() - 0.5) * 10);
      const br = BRIDGES[Math.random() < 0.5 ? 0 : 1];
      nu.targetPos = { x: br.x - 10, z: br.z + (Math.random() - 0.5) * 4 };
    }
    eUnits.forEach((u) => {
      if (!u.targetPos && !u.targetId && Math.random() < 0.45) {
        const br = u.z < 0 ? BRIDGES[0] : BRIDGES[1];
        u.targetPos = u.x > 4 ? { x: br.x - 12, z: br.z } : { x: -46, z: 0 };
      }
    });
  }

  // Capture polder mills
  for (const b of buildings) {
    if (b.type !== 'mill') continue;
    let pN = 0, eN = 0;
    for (const u of units) {
      if (u.hp > 0 && Math.hypot(u.x - b.x, u.z - b.z) < 9.5) { if (u.team === 0) pN++; else eN++; }
    }
    if (pN > eN) {
      b.cap = Math.min(100, b.cap + (pN - eN) * 20 * dt);
      if (b.cap >= 100 && b.team !== 0) {
        b.team = 0;
        b.mesh.userData.flag.material.color.setHex(selectedFaction.hex);
        showToast(`🚩 Captured ${b.label}!`);
      }
    } else if (eN > pN) {
      b.cap = Math.max(-100, b.cap - (eN - pN) * 20 * dt);
      if (b.cap <= -100 && b.team !== 1) {
        b.team = 1;
        b.mesh.userData.flag.material.color.setHex(enemyFaction.hex);
      }
    }
  }

  // Unit AI & 3D sync
  for (const u of units) {
    if (u.hp <= 0) continue;
    if (u.cooldown > 0) u.cooldown -= dt;
    if (u.swingAnim > 0) u.swingAnim = Math.max(0, u.swingAnim - dt * 3);
    if (!(mode === 'fp' && u.id === fpUnitId)) {
      let target = null, bestD = u.kind === 'xbow' ? 24 : (u.stance === 'hold' ? 6.5 : 20);
      if (u.targetId) {
        const forced = units.find((o) => o.id === u.targetId && o.hp > 0);
        if (forced) { target = forced; bestD = Math.hypot(forced.x - u.x, forced.z - u.z); } else u.targetId = null;
      }
      if (!target) {
        for (const o of units) {
          if (o.team === u.team || o.hp <= 0) continue;
          const d = Math.hypot(o.x - u.x, o.z - u.z);
          if (d < bestD) { bestD = d; target = o; }
        }
      }
      const eKeep = buildings.find((b) => b.type === 'keep' && b.team !== u.team && b.hp > 0);
      let hitKeep = false;
      if (!target && eKeep && Math.hypot(eKeep.x - u.x, eKeep.z - u.z) < 22) {
        target = eKeep; bestD = Math.hypot(eKeep.x - u.x, eKeep.z - u.z) - eKeep.r; hitKeep = true;
      }
      if (target) {
        u.yaw = Math.atan2(target.z - u.z, target.x - u.x);
        if (bestD <= u.range + (hitKeep ? 1.5 : 0.4)) {
          if (u.cooldown <= 0) {
            u.cooldown = u.cd; u.swingAnim = 1.0;
            if (u.kind === 'xbow') {
              const ang = Math.atan2(target.z - u.z, target.x - u.x);
              const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.85, 5), matSteel);
              bolt.position.set(u.x, 1.4, u.z);
              bolt.rotation.set(0, -ang + Math.PI / 2, Math.PI / 2);
              worldGroup.add(bolt);
              projectiles.push({ team: u.team, mesh: bolt, vx: Math.cos(ang) * 34, vy: 2.2, vz: Math.sin(ang) * 34, dmg: u.dmg, life: 1.1 });
            } else {
              let dmg = u.dmg;
              if (u.kind === 'pike' && target.kind === 'knight') dmg = Math.round(dmg * 1.45);
              if (mode === 'fp' && target.id === fpUnitId && (fpBlock || keys['shift'])) {
                dmg = Math.round(dmg * 0.25); fpShake = 0.05;
                spawnParticles(target.x, 1.3, target.z, 0xeef2ff, 5);
              } else {
                spawnParticles(target.x, 1.2, target.z, 0xf2be54, 4);
              }
              target.hp -= dmg;
            }
          }
        } else if (u.stance !== 'hold') {
          moveUnit(u, target.x, target.z, dt);
        }
      } else if (u.targetPos && u.stance !== 'hold') {
        if (Math.hypot(u.targetPos.x - u.x, u.targetPos.z - u.z) > 0.9) moveUnit(u, u.targetPos.x, u.targetPos.z, dt);
        else u.targetPos = null;
      }
    }
    u.mesh.position.set(u.x, 0, u.z);
    u.mesh.rotation.y = -u.yaw + Math.PI / 2;
    u.mesh.userData.ring.visible = mode === 'rts' && u.team === 0 && u.selected;
    if (u.mesh.userData.arm) u.mesh.userData.arm.rotation.x = -Math.sin(u.swingAnim * Math.PI) * 0.8;
  }

  // Soft separation
  for (let i = 0; i < units.length; i++) {
    const a = units[i]; if (a.hp <= 0) continue;
    for (let j = i + 1; j < units.length; j++) {
      const b = units[j]; if (b.hp <= 0) continue;
      const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), minD = a.r + b.r;
      if (d > 0.05 && d < minD) {
        const push = (minD - d) * 0.25, px = (dx / d) * push, pz = (dz / d) * push;
        if (!isInWater(a.x - px, a.z - pz)) { a.x -= px; a.z -= pz; }
        if (!isInWater(b.x + px, b.z + pz)) { b.x += px; b.z += pz; }
      }
    }
  }

  // Projectiles
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    p.vy -= 9.5 * dt;
    p.mesh.position.x += p.vx * dt; p.mesh.position.y += p.vy * dt; p.mesh.position.z += p.vz * dt;
    p.life -= dt;
    let hit = p.mesh.position.y <= 0.1;
    if (!hit) {
      for (const u of units) {
        if (u.team === p.team || u.hp <= 0) continue;
        if (Math.hypot(u.x - p.mesh.position.x, u.z - p.mesh.position.z) < u.r + 0.55) {
          const dmg = (mode === 'fp' && u.id === fpUnitId && (fpBlock || keys['shift'])) ? Math.round(p.dmg * 0.2) : p.dmg;
          u.hp -= dmg; spawnParticles(u.x, 1.3, u.z, 0xf2d98a, 5); hit = true; break;
        }
      }
    }
    if (!hit) {
      for (const b of buildings) {
        if (b.type !== 'keep' || b.team === p.team || b.hp <= 0) continue;
        if (Math.hypot(b.x - p.mesh.position.x, b.z - p.mesh.position.z) < b.r) { b.hp -= p.dmg; hit = true; break; }
      }
    }
    if (hit || p.life <= 0) { worldGroup.remove(p.mesh); projectiles.splice(i, 1); }
  }

  // Remove dead units
  for (let i = units.length - 1; i >= 0; i--) {
    if (units[i].hp <= 0) {
      spawnParticles(units[i].x, 1.0, units[i].z, 0xa8332a, 10);
      if (units[i].team === 1) gold += 15;
      worldGroup.remove(units[i].mesh);
      units.splice(i, 1);
    }
  }

  // Particles
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i]; p.vy -= 12 * dt; p.life -= dt;
    p.mesh.position.x += p.vx * dt; p.mesh.position.y = Math.max(0.05, p.mesh.position.y + p.vy * dt); p.mesh.position.z += p.vz * dt;
    if (p.life <= 0) { worldGroup.remove(p.mesh); particles.splice(i, 1); }
  }

  const pk = buildings.find((b) => b.id === 'keep_p');
  const ek = buildings.find((b) => b.id === 'keep_e');
  if (ek && ek.hp <= 0) { gameOver = 'victory'; showToast(`🏆 VICTORY! ${selectedFaction.name} claims the Low Countries!`); if (mode === 'fp') exitFirstPerson(); }
  else if (pk && pk.hp <= 0) { gameOver = 'defeat'; showToast('💀 Your Keep fell — reload to battle again.'); if (mode === 'fp') exitFirstPerson(); }

  document.getElementById('goldVal').textContent = gold;
  document.getElementById('grainVal').textContent = grain;
  document.getElementById('popVal').textContent = units.filter((u) => u.team === 0).length;
  document.getElementById('enemyKeepVal').textContent = ek ? `${Math.max(0, Math.round((ek.hp / ek.maxHp) * 100))}%` : '0%';
}

function moveUnit(u, dxTarget, dzTarget, dt) {
  let tx = dxTarget, tz = dzTarget;
  const crosses = (u.x < -CANAL_HALF && tx > CANAL_HALF) || (u.x > CANAL_HALF && tx < -CANAL_HALF);
  if (crosses && !isOnBridge(u.x, u.z)) {
    const br = Math.abs(u.z - BRIDGES[0].z) < Math.abs(u.z - BRIDGES[1].z) ? BRIDGES[0] : BRIDGES[1];
    tx = br.x; tz = br.z;
  }
  const dx = tx - u.x, dz = tz - u.z, d = Math.hypot(dx, dz);
  if (d < 0.2) return;
  u.yaw = Math.atan2(dz, dx);
  const nx = u.x + (dx / d) * u.speed * dt, nz = u.z + (dz / d) * u.speed * dt;
  if (!isInWater(nx, nz)) { u.x = nx; u.z = nz; }
  else if (!isInWater(u.x, nz)) { u.z = nz; }
}

function renderMinimap() {
  mctx.fillStyle = '#2d3724'; mctx.fillRect(0, 0, mm.width, mm.height);
  const toX = (x) => ((x + HALF_W) / (HALF_W * 2)) * mm.width;
  const toY = (z) => ((z + HALF_H) / (HALF_H * 2)) * mm.height;
  mctx.fillStyle = '#24485a';
  mctx.fillRect(toX(-CANAL_HALF), 0, (CANAL_HALF * 2 / (HALF_W * 2)) * mm.width, mm.height);
  for (const b of buildings) {
    mctx.fillStyle = b.team === 0 ? '#e4b452' : (b.team === 1 ? '#d94d42' : '#9c9689');
    mctx.fillRect(toX(b.x) - 4, toY(b.z) - 4, 8, 8);
  }
  for (const u of units) {
    mctx.fillStyle = u.id === fpUnitId ? '#ffffff' : (u.team === 0 ? '#8ef066' : '#ff6659');
    mctx.fillRect(toX(u.x) - 1.5, toY(u.z) - 1.5, 3, 3);
  }
}

let lastT = performance.now();
function animate(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000);
  lastT = now;
  update(dt);
  renderer.render(scene, camera);
  renderMinimap();
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);

