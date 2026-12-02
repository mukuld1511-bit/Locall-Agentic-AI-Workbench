import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { SMART_MACHINES, LiveMachineState } from './smartFactoryCatalog';

export interface MachineLabelAnchor {
  id: string;
  tag: string;
  anchor: THREE.Object3D;
}

interface SparkSystem {
  points: THREE.Points;
  positions: Float32Array;
  velocities: Float32Array;
  lifetimes: Float32Array;
  count: number;
  origin: THREE.Vector3;
  spread: number;
  upBias: number;
  gravity: number;
  maxLife: number;
}

interface FlowTracer {
  mesh: THREE.Mesh;
  pts: THREE.Vector3[];
  offset: number;
  phase: number;
  speedMult: number;
}

interface FactoryAnimState {
  amrPrevPos: THREE.Vector2;
  amrVel: THREE.Vector2;
  amrCargoScale: number;
  asrsForkExt: number;
  convPhase: number;
  convDiverterAngle: number;
  convScanFlash: number;
  robotJ1: number;
  robotJ2: number;
  robotJ3: number;
  robotJ4: number;
  robotJ5: number;
  robotJ6: number;
  robotGripGap: number;
  robotPartScale: number;
  cncSpindleVel: number;
  cncDoorFrac: number;
  cncCoolantOpacity: number;
  cncTableX: number;
  cncTableZ: number;
  cncSpindleY: number;
  laserChuckVel: number;
  laserHeadX: number;
  laserBridgeZ: number;
  laserPowerFrac: number;
  packCyclePhase: number;
  packBridgeX: number;
  packHeadZ: number;
  packQuillY: number;
  utilFanVel: number;
  utilSocFrac: number;
}

export interface SmartFactoryRuntime {
  root: THREE.Group;
  pickables: THREE.Object3D[];
  labels: MachineLabelAnchor[];
  beacons: Record<string, THREE.MeshStandardMaterial>;
  selectionRing: THREE.Mesh;
  selectionRingInner: THREE.Mesh;
  anim: FactoryAnimState;
  // ASRS
  asrsCrane: THREE.Group;
  asrsCarriage: THREE.Group;
  asrsFork: THREE.Group;
  asrsHeldTote: THREE.Mesh;
  asrsBayHighlight: THREE.Mesh;
  asrsStrobe: THREE.MeshStandardMaterial;
  asrsSlots: THREE.Mesh[];
  // AMR
  amrRoot: THREE.Group;
  amrLidarHead: THREE.Group;
  amrScanFan: THREE.Mesh;
  amrWheels: THREE.Mesh[];
  amrCargo: THREE.Mesh;
  amrHalo: THREE.MeshStandardMaterial;
  amrLedMat: THREE.MeshStandardMaterial;
  // Conveyor
  convBeltRollers: THREE.Mesh[];
  convParts: THREE.Mesh[];
  convDiverterPivot: THREE.Group;
  convScanBeam: THREE.Mesh;
  convScanLine: THREE.Mesh;
  // Robot (Procedural fallback + SimReady FANUC R-2000iC articulated GLB nodes)
  robotBaseYaw: THREE.Group;
  robotShoulder: THREE.Group;
  robotElbow: THREE.Group;
  robotWrist: THREE.Group;
  robotGripperL: THREE.Mesh;
  robotGripperR: THREE.Mesh;
  robotHeldPart: THREE.Mesh;
  fanucJ1: THREE.Object3D | null;
  fanucJ2: THREE.Object3D | null;
  fanucJ3: THREE.Object3D | null;
  fanucJ4: THREE.Object3D | null;
  fanucJ5: THREE.Object3D | null;
  fanucJ6: THREE.Object3D | null;
  // CNC
  cncSpindle: THREE.Group;
  cncTable: THREE.Group;
  cncPart: THREE.Mesh;
  cncDoorL: THREE.Mesh;
  cncDoorR: THREE.Mesh;
  cncGlbGlassMeshes: THREE.Mesh[];
  cncSparkMesh: THREE.Mesh;
  cncCoolantCone: THREE.Mesh;
  cncSparkLight: THREE.PointLight;
  cncSparkSystem: SparkSystem;
  cncCoolantMist: SparkSystem;
  // Laser
  laserBridge: THREE.Group;
  laserHead: THREE.Group;
  laserChuck: THREE.Mesh;
  laserBeam: THREE.Mesh;
  laserBeamOuter: THREE.Mesh;
  laserSpark: THREE.Mesh;
  laserWeldGlow: THREE.Mesh;
  laserPointLight: THREE.PointLight;
  laserFan: THREE.Group;
  laserSparkSystem: SparkSystem;
  // Palletizer
  packBridgeX: THREE.Group;
  packHeadZ: THREE.Group;
  packQuill: THREE.Group;
  packVacLed: THREE.MeshStandardMaterial;
  packHeldCrate: THREE.Mesh;
  packCrates: THREE.Mesh[];
  // Utility
  utilFan1: THREE.Group;
  utilFan2: THREE.Group;
  utilSocFill: THREE.Mesh;
  utilModeBar: THREE.MeshStandardMaterial;
  flowTracers: FlowTracer[];
  // Cleanup helper
  dispose: () => void;
}

const gltfLoader = new GLTFLoader();
const texLoader = new THREE.TextureLoader();

function loadRepeatingTexture(
  url: string,
  rx: number,
  ry: number,
  isColor: boolean,
  trackedTextures: THREE.Texture[]
): THREE.Texture {
  const tex = texLoader.load(url);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.anisotropy = 8;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  trackedTextures.push(tex);
  return tex;
}

function createRadialGlowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
    grad.addColorStop(0.0, 'rgba(255,255,255,1.0)');
    grad.addColorStop(0.28, 'rgba(255,235,175,0.92)');
    grad.addColorStop(0.65, 'rgba(255,140,40,0.35)');
    grad.addColorStop(1.0, 'rgba(0,0,0,0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHazardStripeTexture(trackedTextures: THREE.Texture[]): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#18181b';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#eab308';
    ctx.beginPath();
    for (let x = -128; x < 256; x += 42) {
      ctx.moveTo(x, 128);
      ctx.lineTo(x + 21, 128);
      ctx.lineTo(x + 149, 0);
      ctx.lineTo(x + 128, 0);
    }
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  trackedTextures.push(tex);
  return tex;
}

function createSparkSystem(
  count: number,
  color: number,
  size: number,
  spriteTex: THREE.Texture,
  origin: THREE.Vector3,
  spread: number,
  upBias: number,
  gravity: number,
  maxLife: number,
  additive = true
): SparkSystem {
  const positions = new Float32Array(count * 3);
  const velocities = new Float32Array(count * 3);
  const lifetimes = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    lifetimes[i] = Math.random() * maxLife;
    positions[i * 3] = origin.x;
    positions[i * 3 + 1] = origin.y;
    positions[i * 3 + 2] = origin.z;
    velocities[i * 3] = (Math.random() - 0.5) * spread;
    velocities[i * 3 + 1] = (Math.random() * 0.8 + 0.2) * upBias;
    velocities[i * 3 + 2] = (Math.random() - 0.5) * spread;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color,
    size,
    map: spriteTex,
    transparent: true,
    opacity: 0.98,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return { points, positions, velocities, lifetimes, count, origin, spread, upBias, gravity, maxLife };
}

function updateSparkSystem(sys: SparkSystem, active: boolean, dt: number, intensity = 1.0) {
  sys.points.visible = active;
  if (!active) return;
  const stepDt = Math.min(dt, 0.05);
  for (let i = 0; i < sys.count; i++) {
    sys.lifetimes[i] -= stepDt;
    const i3 = i * 3;
    if (sys.lifetimes[i] <= 0 || sys.positions[i3 + 1] < -0.55) {
      sys.lifetimes[i] = (0.35 + Math.random() * 0.65) * sys.maxLife;
      sys.positions[i3] = sys.origin.x + (Math.random() - 0.5) * 0.08;
      sys.positions[i3 + 1] = sys.origin.y + (Math.random() - 0.5) * 0.06;
      sys.positions[i3 + 2] = sys.origin.z + (Math.random() - 0.5) * 0.08;
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.45 + Math.random() * 0.85) * sys.spread * intensity;
      sys.velocities[i3] = Math.cos(ang) * spd;
      sys.velocities[i3 + 1] = (Math.random() - 0.15) * sys.upBias * intensity;
      sys.velocities[i3 + 2] = Math.sin(ang) * spd;
    } else {
      sys.velocities[i3 + 1] -= sys.gravity * stepDt;
      sys.positions[i3] += sys.velocities[i3] * stepDt;
      sys.positions[i3 + 1] += sys.velocities[i3 + 1] * stepDt;
      sys.positions[i3 + 2] += sys.velocities[i3 + 2] * stepDt;
    }
  }
  const posAttr = sys.points.geometry.getAttribute('position') as THREE.BufferAttribute;
  posAttr.needsUpdate = true;
}

function tagObjectTree(obj: THREE.Object3D, machineId: string) {
  obj.userData.machineId = machineId;
  obj.traverse((child) => {
    child.userData.machineId = machineId;
  });
}

function prepareGlbHierarchy(root: THREE.Object3D, machineId: string, envIntensity = 1.25) {
  root.traverse((child) => {
    child.userData.machineId = machineId;
    if ((child as THREE.Mesh).isMesh) {
      const m = child as THREE.Mesh;
      m.castShadow = true;
      m.receiveShadow = true;
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      for (const mat of mats) {
        if (mat && 'envMapIntensity' in mat) {
          (mat as THREE.MeshStandardMaterial).envMapIntensity = envIntensity;
        }
      }
    }
  });
}

function addTreadplatePad(
  parent: THREE.Group,
  w: number,
  d: number,
  padMat: THREE.MeshStandardMaterial,
  hazardTex: THREE.Texture
) {
  const pad = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, d), padMat);
  pad.position.y = 0.03;
  pad.receiveShadow = true;
  parent.add(pad);

  const trimTex = hazardTex.clone();
  trimTex.needsUpdate = true;
  trimTex.repeat.set(Math.max(2, Math.round((w + d) * 0.9)), 1);
  const trimMat = new THREE.MeshStandardMaterial({
    map: trimTex,
    roughness: 0.45,
    metalness: 0.15,
  });
  const borderT = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, 0.025, 0.09), trimMat);
  borderT.position.set(0, 0.012, d / 2 + 0.045);
  const borderB = borderT.clone();
  borderB.position.z = -(d / 2 + 0.045);
  parent.add(borderT, borderB);
}

export function buildSmartFactoryScene(scene: THREE.Scene): SmartFactoryRuntime {
  let disposed = false;
  const trackedTextures: THREE.Texture[] = [];
  const sparkSprite = createRadialGlowTexture();
  trackedTextures.push(sparkSprite);
  const hazardTex = createHazardStripeTexture(trackedTextures);

  const root = new THREE.Group();
  root.name = 'SmartMicrofactoryRoot';
  scene.add(root);

  const pickables: THREE.Object3D[] = [];
  const labels: MachineLabelAnchor[] = [];
  const beacons: Record<string, THREE.MeshStandardMaterial> = {};

  // -------------------------------------------------------------------------
  // NVIDIA SimReady PBR Texture Suite
  // -------------------------------------------------------------------------
  const texFloorAlb = loadRepeatingTexture('/textures/simready/floor_concrete_albedo.webp', 12, 9, true, trackedTextures);
  const texFloorNorm = loadRepeatingTexture('/textures/simready/floor_concrete_normal.webp', 12, 9, false, trackedTextures);
  const texFloorRough = loadRepeatingTexture('/textures/simready/floor_concrete_roughness.webp', 12, 9, false, trackedTextures);

  const texTreadAlb = loadRepeatingTexture('/textures/simready/treadplate_albedo.webp', 3, 3, true, trackedTextures);
  const texTreadNorm = loadRepeatingTexture('/textures/simready/treadplate_normal.webp', 3, 3, false, trackedTextures);
  const texTreadOrm = loadRepeatingTexture('/textures/simready/treadplate_orm.webp', 3, 3, false, trackedTextures);

  const texSteelAlb = loadRepeatingTexture('/textures/simready/steel_albedo.webp', 2, 2, true, trackedTextures);
  const texSteelNorm = loadRepeatingTexture('/textures/simready/steel_normal.webp', 2, 2, false, trackedTextures);
  const texSteelOrm = loadRepeatingTexture('/textures/simready/steel_orm.webp', 2, 2, false, trackedTextures);

  const texAlumAlb = loadRepeatingTexture('/textures/simready/alum_brushed_albedo.webp', 2, 2, true, trackedTextures);
  const texAlumNorm = loadRepeatingTexture('/textures/simready/alum_brushed_normal.webp', 2, 2, false, trackedTextures);
  const texAlumOrm = loadRepeatingTexture('/textures/simready/alum_brushed_orm.webp', 2, 2, false, trackedTextures);

  const texPaintNorm = loadRepeatingTexture('/textures/simready/painted_metal_normal.webp', 2, 2, false, trackedTextures);
  const texPaintOrm = loadRepeatingTexture('/textures/simready/painted_metal_orm.webp', 2, 2, false, trackedTextures);

  const texLightCurtain = texLoader.load('/textures/simready/light_curtain.png');
  texLightCurtain.colorSpace = THREE.SRGBColorSpace;
  trackedTextures.push(texLightCurtain);

  const texLaserBeam = texLoader.load('/textures/simready/laser_beam.png');
  texLaserBeam.colorSpace = THREE.SRGBColorSpace;
  trackedTextures.push(texLaserBeam);

  // PBR Materials
  const matTreadplate = new THREE.MeshStandardMaterial({
    map: texTreadAlb,
    normalMap: texTreadNorm,
    normalScale: new THREE.Vector2(0.85, 0.85),
    aoMap: texTreadOrm,
    roughnessMap: texTreadOrm,
    metalnessMap: texTreadOrm,
    color: 0x94a3b8,
    metalness: 0.9,
    roughness: 0.72,
    envMapIntensity: 1.3,
  });
  const matSteelDark = new THREE.MeshStandardMaterial({
    map: texSteelAlb,
    normalMap: texSteelNorm,
    roughnessMap: texSteelOrm,
    metalnessMap: texSteelOrm,
    color: 0x334155,
    metalness: 0.82,
    roughness: 0.45,
    envMapIntensity: 1.35,
  });
  const matSteelMid = new THREE.MeshStandardMaterial({
    map: texSteelAlb,
    normalMap: texSteelNorm,
    roughnessMap: texSteelOrm,
    metalnessMap: texSteelOrm,
    color: 0x64748b,
    metalness: 0.78,
    roughness: 0.4,
    envMapIntensity: 1.35,
  });
  const matAlum = new THREE.MeshStandardMaterial({
    map: texAlumAlb,
    normalMap: texAlumNorm,
    roughnessMap: texAlumOrm,
    metalnessMap: texAlumOrm,
    color: 0xdbeafe,
    metalness: 0.88,
    roughness: 0.28,
    envMapIntensity: 1.4,
  });
  const matWhiteEnamel = new THREE.MeshStandardMaterial({
    normalMap: texPaintNorm,
    roughnessMap: texPaintOrm,
    color: 0xe2e8f0,
    metalness: 0.25,
    roughness: 0.32,
    envMapIntensity: 1.2,
  });
  const matKukaOrange = new THREE.MeshStandardMaterial({
    normalMap: texPaintNorm,
    roughnessMap: texPaintOrm,
    color: 0xf97316,
    metalness: 0.28,
    roughness: 0.3,
    envMapIntensity: 1.2,
  });
  const matSafetyYellow = new THREE.MeshStandardMaterial({
    normalMap: texPaintNorm,
    roughnessMap: texPaintOrm,
    color: 0xeab308,
    metalness: 0.22,
    roughness: 0.34,
    envMapIntensity: 1.15,
  });
  const matBlueRack = new THREE.MeshStandardMaterial({
    normalMap: texPaintNorm,
    roughnessMap: texPaintOrm,
    color: 0x1d4ed8,
    metalness: 0.42,
    roughness: 0.36,
    envMapIntensity: 1.2,
  });
  const matGlassCyan = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.22,
    roughness: 0.08,
    metalness: 0.1,
    reflectivity: 0.9,
    depthWrite: false,
  });
  const matLaserGlass = new THREE.MeshPhysicalMaterial({
    color: 0xf59e0b,
    transparent: true,
    opacity: 0.26,
    roughness: 0.08,
    metalness: 0.12,
    depthWrite: false,
  });
  const matBillet = new THREE.MeshStandardMaterial({
    map: texAlumAlb,
    normalMap: texAlumNorm,
    color: 0xe2e8f0,
    metalness: 0.94,
    roughness: 0.2,
    envMapIntensity: 1.45,
  });
  const matCopper = new THREE.MeshStandardMaterial({
    normalMap: texAlumNorm,
    color: 0xd97706,
    metalness: 0.92,
    roughness: 0.24,
    envMapIntensity: 1.4,
  });

  // -------------------------------------------------------------------------
  // 1. Industrial Epoxy Concrete Shopfloor, AGV Lanes, Conduits & Framing Props
  // -------------------------------------------------------------------------
  const floorMat = new THREE.MeshStandardMaterial({
    map: texFloorAlb,
    normalMap: texFloorNorm,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughnessMap: texFloorRough,
    color: 0x9aa4b2,
    roughness: 0.78,
    metalness: 0.14,
    envMapIntensity: 0.9,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(44, 34), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  root.add(floor);

  const grid = new THREE.GridHelper(42, 42, 0x38bdf8, 0x334155);
  grid.position.y = 0.008;
  const gMats = Array.isArray(grid.material) ? grid.material : [grid.material];
  for (const gm of gMats) {
    gm.transparent = true;
    gm.opacity = 0.14;
  }
  root.add(grid);

  // Perimeter yellow hazard border framing the automated floor cell (30m x 19m)
  const borderGeoH = new THREE.PlaneGeometry(31.0, 0.22);
  const borderGeoV = new THREE.PlaneGeometry(0.22, 19.6);
  const borderTexH = hazardTex.clone();
  borderTexH.needsUpdate = true;
  borderTexH.repeat.set(36, 1);
  const borderMatH = new THREE.MeshStandardMaterial({ map: borderTexH, roughness: 0.55 });
  const borderTexV = hazardTex.clone();
  borderTexV.needsUpdate = true;
  borderTexV.repeat.set(22, 1);
  const borderMatV = new THREE.MeshStandardMaterial({ map: borderTexV, roughness: 0.55 });

  for (const bz of [-9.8, 9.8]) {
    const b = new THREE.Mesh(borderGeoH, borderMatH);
    b.rotation.x = -Math.PI / 2;
    b.position.set(0.5, 0.012, bz);
    root.add(b);
  }
  for (const bx of [-15.0, 16.0]) {
    const b = new THREE.Mesh(borderGeoV, borderMatV);
    b.rotation.x = -Math.PI / 2;
    b.position.set(bx, 0.012, 0);
    root.add(b);
  }

  // AGV illuminated guide lanes on epoxy floor
  const laneMat = new THREE.MeshStandardMaterial({
    color: 0x06b6d4,
    emissive: 0x06b6d4,
    emissiveIntensity: 0.55,
    roughness: 0.3,
  });
  const addLane = (x1: number, z1: number, x2: number, z2: number) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const seg = new THREE.Mesh(new THREE.BoxGeometry(len, 0.018, 0.11), laneMat);
    seg.position.set((x1 + x2) / 2, 0.014, (z1 + z2) / 2);
    seg.rotation.y = -Math.atan2(dz, dx);
    root.add(seg);
  };
  addLane(-11.2, -3.5, -11.2, 6.2);
  addLane(-11.2, 1.5, 11.5, 1.5);
  addLane(-5.4, -2.0, -5.4, 4.4);
  addLane(4.5, -3.0, 4.5, 3.2);

  // Coolant / Power Pipe Conduit Runs connecting UTILITY_GRID_01 -> Cells
  const pipeCyan = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.32, metalness: 0.65 });
  const pipeAmber = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.35, metalness: 0.6 });
  const flowTracers: FlowTracer[] = [];

  const addConduitWithFlow = (pts: [number, number, number][], mat: THREE.Material, color: number, speedMult: number) => {
    const vecs = pts.map(([x, y, z]) => new THREE.Vector3(x, y, z));
    for (let i = 0; i < vecs.length - 1; i++) {
      const a = vecs[i];
      const b = vecs[i + 1];
      const len = a.distanceTo(b);
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, len, 10), mat);
      pipe.position.copy(a).lerp(b, 0.5);
      pipe.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      pipe.castShadow = true;
      root.add(pipe);
    }
    const pulseMat = new THREE.MeshBasicMaterial({ color });
    const tracerGeo = new THREE.CapsuleGeometry(0.055, 0.18, 4, 8);
    tracerGeo.rotateX(Math.PI / 2);
    for (let j = 0; j < 3; j++) {
      const tracer = new THREE.Mesh(tracerGeo, pulseMat);
      root.add(tracer);
      flowTracers.push({ mesh: tracer, pts: vecs, offset: j / 3, phase: j / 3, speedMult });
    }
  };

  addConduitWithFlow(
    [
      [10.2, 0.14, -4.5],
      [6.4, 0.14, -4.5],
      [1.8, 0.14, -4.8],
      [-0.4, 0.14, -3.1],
    ],
    pipeCyan,
    0x38bdf8,
    0.22
  );
  addConduitWithFlow(
    [
      [11.6, 0.14, -2.8],
      [11.6, 0.14, 1.5],
      [9.8, 0.14, 1.5],
    ],
    pipeAmber,
    0xfacc15,
    0.18
  );

  // Selection Ring (Double concentric animated radar target)
  const selectionRing = new THREE.Mesh(
    new THREE.RingGeometry(1.75, 2.02, 56),
    new THREE.MeshBasicMaterial({ color: 0x00f0ff, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
  );
  selectionRing.rotation.x = -Math.PI / 2;
  selectionRing.position.y = 0.055;
  root.add(selectionRing);

  const selectionRingInner = new THREE.Mesh(
    new THREE.RingGeometry(1.42, 1.52, 48),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.55 })
  );
  selectionRingInner.rotation.x = -Math.PI / 2;
  selectionRingInner.position.y = 0.056;
  root.add(selectionRingInner);

  // -------------------------------------------------------------------------
  // 2. ASRS_RACK_01 (SimReady Heavy Rack + Animated Stacker Crane & Telescoping Fork)
  // -------------------------------------------------------------------------
  const asrsRoot = new THREE.Group();
  asrsRoot.position.set(-11.0, 0, -6.0);
  root.add(asrsRoot);
  addTreadplatePad(asrsRoot, 6.4, 4.0, matTreadplate, hazardTex);

  const asrsPlaceholder = new THREE.Mesh(new THREE.BoxGeometry(5.2, 4.1, 2.5), new THREE.MeshBasicMaterial({ visible: false }));
  asrsPlaceholder.position.y = 2.05;
  asrsRoot.add(asrsPlaceholder);

  // 3 aligned mezzanine shelf decks matching scaled SimReady rack bays (A: 0.44, B: 1.66, C: 2.88)
  for (const shelfY of [0.44, 1.66, 2.88]) {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.06, 2.15), matTreadplate);
    deck.position.set(0, shelfY, 0);
    deck.receiveShadow = true;
    deck.castShadow = true;
    asrsRoot.add(deck);
  }

  // Load real NVIDIA SimReady asrs_rack.glb scaled so all 3 tiers sit cleanly inside rack uprights
  const asrsSlot = new THREE.Group();
  asrsSlot.position.y = 0.06;
  asrsRoot.add(asrsSlot);
  gltfLoader.load('/models/simready_v2/asrs_rack.glb', (gltf) => {
    if (disposed) return;
    const mdl = gltf.scene;
    mdl.scale.set(1.22, 1.28, 1.08);
    prepareGlbHierarchy(mdl, 'ASRS_RACK_01', 1.3);
    asrsSlot.add(mdl);
  });

  // 9 Material Totes / Inventory Slots (3 cols x 3 rows) seated squarely on the 3 shelf decks
  const asrsSlots: THREE.Mesh[] = [];
  for (let row = 0; row < 3; row++) {
    const rowY = row === 0 ? 0.72 : row === 1 ? 1.94 : 3.16;
    for (let col = 0; col < 3; col++) {
      const tote = new THREE.Mesh(
        new THREE.BoxGeometry(1.06, 0.50, 1.38),
        row === 0 ? matBillet : row === 1 ? matAlum : matCopper
      );
      tote.position.set(-1.62 + col * 1.62, rowY, 0);
      tote.castShadow = true;
      asrsRoot.add(tote);
      asrsSlots.push(tote);
    }
  }

  // Bay target highlight reticle floating just in front of active slot
  const asrsBayHighlight = new THREE.Mesh(
    new THREE.RingGeometry(0.45, 0.54, 4),
    new THREE.MeshBasicMaterial({ color: 0x00f0ff, transparent: true, opacity: 0.75, side: THREE.DoubleSide })
  );
  asrsBayHighlight.rotation.z = Math.PI / 4;
  asrsBayHighlight.position.set(-1.62, 0.72, 1.12);
  asrsRoot.add(asrsBayHighlight);

  // Animated Stacker Crane Mast + Carriage + Telescoping Fork + Carried Tote + Amber Strobe
  const asrsCrane = new THREE.Group();
  asrsCrane.position.set(-1.62, 0.06, 1.68);
  asrsRoot.add(asrsCrane);
  const mastRailF = new THREE.Mesh(new THREE.BoxGeometry(0.16, 4.15, 0.16), matSafetyYellow);
  mastRailF.position.y = 2.08;
  mastRailF.castShadow = true;
  asrsCrane.add(mastRailF);

  const asrsStrobe = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xfacc15, emissiveIntensity: 0.8 });
  const strobeBulb = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.16, 12), asrsStrobe);
  strobeBulb.position.set(0, 4.24, 0);
  asrsCrane.add(strobeBulb);

  const asrsCarriage = new THREE.Group();
  asrsCarriage.position.y = 0.72;
  asrsCrane.add(asrsCarriage);
  const carriagePlate = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.24, 0.62), matSteelMid);
  asrsCarriage.add(carriagePlate);

  const asrsFork = new THREE.Group();
  asrsCarriage.add(asrsFork);
  const forkTineL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 1.15), matAlum);
  forkTineL.position.set(-0.22, -0.05, -0.45);
  const forkTineR = forkTineL.clone();
  forkTineR.position.x = 0.22;
  const asrsHeldTote = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.36, 0.84), matCopper);
  asrsHeldTote.position.set(0, 0.2, -0.45);
  asrsHeldTote.castShadow = true;
  asrsHeldTote.visible = false;
  asrsFork.add(forkTineL, forkTineR, asrsHeldTote);

  const asrsBeaconMat = new THREE.MeshStandardMaterial({ color: 0x00e676, emissive: 0x00e676, emissiveIntensity: 0.95 });
  const asrsBeacon = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.28, 16), asrsBeaconMat);
  asrsBeacon.position.set(2.55, 4.15, 1.15);
  asrsRoot.add(asrsBeacon);
  beacons.ASRS_RACK_01 = asrsBeaconMat;

  tagObjectTree(asrsRoot, 'ASRS_RACK_01');
  pickables.push(asrsRoot);

  // -------------------------------------------------------------------------
  // 3. AMR_SHUTTLE_01 (SimReady Autonomous Carrier + Spinning LiDAR Scan Fan)
  // -------------------------------------------------------------------------
  const amrRoot = new THREE.Group();
  amrRoot.position.set(-10.8, 0, -2.0);
  root.add(amrRoot);

  const amrPlaceholder = new THREE.Group();
  const amrBodyFallback = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.28, 1.38), matWhiteEnamel);
  amrBodyFallback.position.y = 0.24;
  amrBodyFallback.castShadow = true;
  amrPlaceholder.add(amrBodyFallback);
  amrRoot.add(amrPlaceholder);

  const amrHalo = new THREE.MeshStandardMaterial({
    color: 0x00e676,
    emissive: 0x00e676,
    emissiveIntensity: 1.1,
    transparent: true,
    opacity: 0.88,
  });
  const amrRing = new THREE.Mesh(new THREE.RingGeometry(0.88, 1.0, 36), amrHalo);
  amrRing.rotation.x = -Math.PI / 2;
  amrRing.position.y = 0.03;
  amrRoot.add(amrRing);

  const amrLedMat = new THREE.MeshStandardMaterial({ color: 0x00f0ff, emissive: 0x00f0ff, emissiveIntensity: 1.2 });
  const frontLedBar = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.035, 0.045), amrLedMat);
  frontLedBar.position.set(0, 0.13, 0.52);
  amrRoot.add(frontLedBar);

  // Fallback compact wheels hidden once SimReady GLB chassis (with native wheels) mounts
  const amrWheels: THREE.Mesh[] = [];
  const wheelGeo = new THREE.CylinderGeometry(0.095, 0.095, 0.07, 16);
  wheelGeo.rotateZ(Math.PI / 2);
  for (const [wx, wz] of [[-0.46, -0.36], [0.46, -0.36], [-0.46, 0.36], [0.46, 0.36]]) {
    const w = new THREE.Mesh(wheelGeo, matSteelDark);
    w.position.set(wx, 0.095, wz);
    w.castShadow = true;
    amrRoot.add(w);
    amrWheels.push(w);
  }

  // Load SimReady robotics_small_bot_a01.glb scaled cleanly (~1.09m x 0.29m x 1.00m)
  const amrModelSlot = new THREE.Group();
  amrRoot.add(amrModelSlot);
  gltfLoader.load('/models/simready_v2/amr_shuttle.glb', (gltf) => {
    if (disposed) return;
    const mdl = gltf.scene;
    mdl.scale.set(1.45, 1.45, 1.45);
    // Align forward copper nose (+X in GLB) to +Z forward axis in heading_deg
    mdl.rotation.y = -Math.PI / 2;
    prepareGlbHierarchy(mdl, 'AMR_SHUTTLE_01', 1.35);
    amrModelSlot.add(mdl);
    amrPlaceholder.visible = false;
    amrWheels.forEach((w) => {
      w.visible = false;
    });
  });

  // Rotating LiDAR Cupola + Volumetric Cyan Scan Fan mounted flush on top deck
  const amrLidarHead = new THREE.Group();
  amrLidarHead.position.set(0, 0.34, 0.34);
  amrRoot.add(amrLidarHead);
  const lidarCap = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.115, 0.12, 18), matSteelDark);
  amrLidarHead.add(lidarCap);
  const lidarRing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.105, 0.105, 0.035, 18),
    new THREE.MeshBasicMaterial({ color: 0x00f0ff })
  );
  lidarRing.position.y = 0.02;
  amrLidarHead.add(lidarRing);

  const amrScanFan = new THREE.Mesh(
    new THREE.CircleGeometry(1.9, 24, -0.48, 0.96),
    new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.25,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  amrScanFan.rotation.x = -Math.PI / 2;
  amrScanFan.rotation.z = Math.PI / 2;
  amrScanFan.position.y = -0.24;
  amrLidarHead.add(amrScanFan);

  // Billet cargo seated flush on AMR cargo saddle (y=0.28 deck + 0.14 half-box)
  const amrCargo = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.28, 0.48), matBillet);
  amrCargo.position.set(0, 0.42, -0.06);
  amrCargo.castShadow = true;
  amrCargo.visible = false;
  amrRoot.add(amrCargo);

  const amrBeaconMat = new THREE.MeshStandardMaterial({ color: 0x00e676, emissive: 0x00e676, emissiveIntensity: 0.95 });
  const amrBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 10), amrBeaconMat);
  amrBeacon.position.set(0, 0.46, 0.34);
  amrRoot.add(amrBeacon);
  beacons.AMR_SHUTTLE_01 = amrBeaconMat;

  tagObjectTree(amrRoot, 'AMR_SHUTTLE_01');
  pickables.push(amrRoot);

  // -------------------------------------------------------------------------
  // 4. INFEED_CONV_01 (Centered SimReady Conveyor + Optical QC Portal + Diverter)
  // -------------------------------------------------------------------------
  const convRoot = new THREE.Group();
  convRoot.position.set(-4.8, 0, 4.4);
  root.add(convRoot);
  addTreadplatePad(convRoot, 5.4, 2.2, matTreadplate, hazardTex);

  const convFallback = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.18, 1.05), matSteelMid);
  convFallback.position.y = 0.86;
  convFallback.castShadow = true;
  convRoot.add(convFallback);

  // Load SimReady conveyor_belt.glb centered symmetrically over convRoot (raw center x=0.502, z=1.356)
  const convSlot = new THREE.Group();
  convSlot.position.y = 0.06;
  convRoot.add(convSlot);
  gltfLoader.load('/models/simready_v2/conveyor_belt.glb', (gltf) => {
    if (disposed) return;
    const mdl = gltf.scene;
    const pivot = new THREE.Group();
    const box = new THREE.Box3().setFromObject(mdl);
    const center = new THREE.Vector3();
    box.getCenter(center);
    mdl.position.set(-center.x, -box.min.y, -center.z);
    pivot.add(mdl);
    pivot.rotation.y = Math.PI / 2;
    pivot.scale.set(0.96, 1.18, 1.58);
    prepareGlbHierarchy(pivot, 'INFEED_CONV_01', 1.3);
    convSlot.add(pivot);
    convFallback.visible = false;
  });

  // True axle-spinning rollers flush with belt top (geometry pre-rotated so rotation.z spins cleanly)
  const convBeltRollers: THREE.Mesh[] = [];
  const rollerGeo = new THREE.CylinderGeometry(0.042, 0.042, 0.88, 10);
  rollerGeo.rotateX(Math.PI / 2);
  for (let i = -5; i <= 5; i++) {
    const r = new THREE.Mesh(rollerGeo, matAlum);
    r.position.set(i * 0.39, 0.955, 0);
    convRoot.add(r);
    convBeltRollers.push(r);
  }

  // Overhead Vision Inspection Portal Arch + Animated Light Curtain + Active Sweep Laser Line
  const archL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.55, 0.11), matAlum);
  archL.position.set(0.15, 1.72, -0.78);
  const archR = archL.clone();
  archR.position.z = 0.78;
  const archTop = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 1.72), matSteelDark);
  archTop.position.set(0.15, 2.52, 0);
  convRoot.add(archL, archR, archTop);

  const convBeacon = new THREE.MeshStandardMaterial({ color: 0x00e676, emissive: 0x00e676, emissiveIntensity: 0.95 });
  const convBeaconMesh = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), convBeacon);
  convBeaconMesh.position.set(0.15, 2.7, 0);
  convRoot.add(convBeaconMesh);
  beacons.INFEED_CONV_01 = convBeacon;

  const convScanBeam = new THREE.Mesh(
    new THREE.PlaneGeometry(0.68, 1.38),
    new THREE.MeshBasicMaterial({
      map: texLightCurtain,
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  convScanBeam.position.set(0.15, 1.76, 0);
  convRoot.add(convScanBeam);

  const convScanLine = new THREE.Mesh(
    new THREE.BoxGeometry(0.04, 0.04, 1.4),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9 })
  );
  convScanLine.position.set(0.15, 1.8, 0);
  convRoot.add(convScanLine);

  // Pivoted Pneumatic Diverter Gate Arm
  const convDiverterPivot = new THREE.Group();
  convDiverterPivot.position.set(1.15, 1.13, -0.48);
  const convDiverterBlade = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.12, 0.08), matSafetyYellow);
  convDiverterBlade.position.set(0.42, 0, 0);
  convDiverterPivot.add(convDiverterBlade);
  convRoot.add(convDiverterPivot);

  // 3 Animated metallic billets gliding smoothly along the belt (fade in/out scales cleanly at ends)
  const convParts: THREE.Mesh[] = [];
  const convMats = [matBillet, matCopper, matAlum];
  for (let i = 0; i < 3; i++) {
    const part = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.3, 0.42), convMats[i]);
    part.position.set(-1.5 + i * 1.4, 1.12, 0);
    part.castShadow = true;
    convRoot.add(part);
    convParts.push(part);
  }

  tagObjectTree(convRoot, 'INFEED_CONV_01');
  pickables.push(convRoot);

  // -------------------------------------------------------------------------
  // 5. ROBOT_ARM_01 (Articulated SimReady FANUC R-2000iC + Wire Safety Cage)
  // -------------------------------------------------------------------------
  const robotRoot = new THREE.Group();
  robotRoot.position.set(-0.6, 0, 1.8);
  root.add(robotRoot);
  addTreadplatePad(robotRoot, 3.6, 3.6, matTreadplate, hazardTex);

  const safetyRingFloor = new THREE.Mesh(
    new THREE.RingGeometry(1.55, 1.72, 48),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })
  );
  safetyRingFloor.rotation.x = -Math.PI / 2;
  safetyRingFloor.position.y = 0.064;
  robotRoot.add(safetyRingFloor);

  // Brushed Steel Robot Plinth + Clickable fallback arm while GLB streams
  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.78, 0.45, 24), matSteelDark);
  pedestal.position.y = 0.285;
  pedestal.castShadow = true;
  pedestal.receiveShadow = true;
  robotRoot.add(pedestal);

  const robotBeaconMat = new THREE.MeshStandardMaterial({ color: 0x00e676, emissive: 0x00e676, emissiveIntensity: 0.95 });
  const rLight = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.18, 12), robotBeaconMat);
  rLight.position.set(-0.65, 0.6, 0.5);
  robotRoot.add(rLight);
  beacons.ROBOT_ARM_01 = robotBeaconMat;

  // Procedural fallback kinematic chain (hidden as soon as FANUC R-2000iC GLB mounts)
  const fallbackChain = new THREE.Group();
  robotRoot.add(fallbackChain);

  const robotBaseYaw = new THREE.Group();
  robotBaseYaw.position.y = 0.52;
  fallbackChain.add(robotBaseYaw);

  const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.52, 20), matSafetyYellow);
  turret.position.y = 0.26;
  robotBaseYaw.add(turret);

  const robotShoulder = new THREE.Group();
  robotShoulder.position.set(0, 0.52, 0);
  robotBaseYaw.add(robotShoulder);

  const upperArm = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.4, 0.32), matSafetyYellow);
  upperArm.position.y = 0.7;
  robotShoulder.add(upperArm);

  const robotElbow = new THREE.Group();
  robotElbow.position.set(0, 1.4, 0);
  robotShoulder.add(robotElbow);

  const forearm = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.24, 0.26), matSafetyYellow);
  forearm.position.set(0.65, 0, 0);
  robotElbow.add(forearm);

  const robotWrist = new THREE.Group();
  robotWrist.position.set(1.3, 0, 0);
  robotElbow.add(robotWrist);

  // Pneumatic Parallel Gripper + Held Billet (re-parented onto J6_link once FANUC GLB loads!)
  const gripperAssembly = new THREE.Group();
  const gripperMount = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.18, 16), matSteelDark);
  gripperMount.rotation.z = Math.PI / 2;
  gripperAssembly.add(gripperMount);

  const robotGripperL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.14), matAlum);
  robotGripperL.position.set(0.2, 0.12, 0);
  const robotGripperR = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.14), matAlum);
  robotGripperR.position.set(0.2, -0.12, 0);
  const robotHeldPart = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.34), matBillet);
  robotHeldPart.position.set(0.28, 0, 0);
  robotHeldPart.castShadow = true;
  robotHeldPart.visible = false;
  gripperAssembly.add(robotGripperL, robotGripperR, robotHeldPart);
  robotWrist.add(gripperAssembly);

  const fanucJoints: {
    j1: THREE.Object3D | null;
    j2: THREE.Object3D | null;
    j3: THREE.Object3D | null;
    j4: THREE.Object3D | null;
    j5: THREE.Object3D | null;
    j6: THREE.Object3D | null;
  } = { j1: null, j2: null, j3: null, j4: null, j5: null, j6: null };

  const fanucMount = new THREE.Group();
  fanucMount.position.y = 0.51;
  robotRoot.add(fanucMount);
  gltfLoader.load('/models/simready_v2/fanuc_r2000ic.glb', (gltf) => {
    if (disposed) return;
    const mdl = gltf.scene;
    mdl.scale.setScalar(1.06);
    prepareGlbHierarchy(mdl, 'ROBOT_ARM_01', 1.35);
    fanucMount.add(mdl);

    fanucJoints.j1 = mdl.getObjectByName('J1_link') ?? null;
    fanucJoints.j2 = mdl.getObjectByName('J2_link') ?? null;
    fanucJoints.j3 = mdl.getObjectByName('J3_link') ?? null;
    fanucJoints.j4 = mdl.getObjectByName('J4_link') ?? null;
    fanucJoints.j5 = mdl.getObjectByName('J5_link') ?? null;
    fanucJoints.j6 = mdl.getObjectByName('J6_link') ?? null;

    if (fanucJoints.j6) {
      gripperAssembly.position.set(0.254, 0, 0);
      fanucJoints.j6.add(gripperAssembly);
      fallbackChain.visible = false;
    }
  });

  // Surround robot cell perimeter with real NVIDIA wire_guard.glb safety fencing!
  gltfLoader.load('/models/simready_v2/wire_guard.glb', (gltf) => {
    if (disposed) return;
    const template = gltf.scene;
    const addFence = (x: number, z: number, ry: number) => {
      const f = template.clone(true);
      f.position.set(x, 0.06, z);
      f.rotation.y = ry;
      f.scale.set(0.95, 0.85, 1.0);
      prepareGlbHierarchy(f, 'ROBOT_ARM_01', 1.2);
      robotRoot.add(f);
    };
    addFence(-1.95, -0.3, Math.PI / 2);
    addFence(1.95, -0.3, -Math.PI / 2);
  });

  tagObjectTree(robotRoot, 'ROBOT_ARM_01');
  pickables.push(robotRoot);

  // -------------------------------------------------------------------------
  // 6. CNC_MILL_01 (SimReady Cabinet Shell + Live Spindle + Sparks + Coolant Mist)
  // -------------------------------------------------------------------------
  const cncRoot = new THREE.Group();
  cncRoot.position.set(0.0, 0, -4.8);
  root.add(cncRoot);
  addTreadplatePad(cncRoot, 5.2, 4.0, matTreadplate, hazardTex);

  // Main high-contrast CNC machining bay shell (always interactive immediately)
  const cncPlinth = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.62, 3.1), matSteelDark);
  cncPlinth.position.y = 0.37;
  cncPlinth.castShadow = true;
  cncPlinth.receiveShadow = true;
  cncRoot.add(cncPlinth);

  const cncBack = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.75, 0.35), matWhiteEnamel);
  cncBack.position.set(0, 2.02, -1.38);
  cncBack.castShadow = true;
  const cncInnerLiner = new THREE.Mesh(new THREE.BoxGeometry(3.15, 2.58, 0.08), matSteelDark);
  cncInnerLiner.position.set(0, 1.98, -1.16);
  const cncSideL = new THREE.Mesh(new THREE.BoxGeometry(0.34, 2.75, 3.1), matWhiteEnamel);
  cncSideL.position.set(-1.73, 2.02, 0);
  cncSideL.castShadow = true;
  const cncSideR = cncSideL.clone();
  cncSideR.position.x = 1.73;
  const cncRoof = new THREE.Mesh(new THREE.BoxGeometry(3.86, 0.34, 3.14), matSteelDark);
  cncRoof.position.set(0, 3.56, 0);
  cncRoot.add(cncBack, cncInnerLiner, cncSideL, cncSideR, cncRoof);

  // Bright LED light strip inside machining bay so workpiece & sparks pop!
  const bayLightBar = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 0.06, 0.16),
    new THREE.MeshBasicMaterial({ color: 0xe0f2fe })
  );
  bayLightBar.position.set(0, 3.34, 0.6);
  cncRoot.add(bayLightBar);

  const cncBeaconMat = new THREE.MeshStandardMaterial({ color: 0x00e676, emissive: 0x00e676, emissiveIntensity: 0.95 });
  const cncBeacon = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.34, 16), cncBeaconMat);
  cncBeacon.position.set(1.6, 3.9, 1.25);
  cncRoot.add(cncBeacon);
  beacons.CNC_MILL_01 = cncBeaconMat;

  // SimReady electric_panel.glb mounted beside CNC facing front camera
  gltfLoader.load('/models/simready_v2/electric_panel.glb', (gltf) => {
    if (disposed) return;
    const panel = gltf.scene;
    panel.position.set(-2.35, 0.06, 0.35);
    panel.rotation.y = 0.25;
    panel.scale.setScalar(1.02);
    prepareGlbHierarchy(panel, 'CNC_MILL_01', 1.25);
    cncRoot.add(panel);
  });

  // SimReady cnc_enclosure.glb placed beside as Precision Companion Probe/Additive Unit OR subtle bay frame
  const cncGlbGlassMeshes: THREE.Mesh[] = [];
  gltfLoader.load('/models/simready_v2/cnc_enclosure.glb', (gltf) => {
    if (disposed) return;
    const subCell = gltf.scene;
    subCell.position.set(2.8, 0.06, -0.5);
    subCell.rotation.y = -Math.PI / 2;
    subCell.scale.setScalar(0.68);
    prepareGlbHierarchy(subCell, 'CNC_MILL_01', 1.3);
    subCell.traverse((c) => {
      if ((c as THREE.Mesh).isMesh) {
        const m = c as THREE.Mesh;
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        for (const mt of mats) {
          if (mt && /glass/i.test(mt.name)) {
            const st = mt as THREE.MeshStandardMaterial;
            st.transparent = true;
            st.opacity = 0.25;
            st.depthWrite = false;
            cncGlbGlassMeshes.push(m);
          }
        }
      }
    });
    cncRoot.add(subCell);
  });

  // Animated Sliding Glass Inspection Doors
  const cncDoorL = new THREE.Mesh(new THREE.BoxGeometry(1.56, 2.55, 0.06), matGlassCyan);
  cncDoorL.position.set(-0.78, 1.98, 1.48);
  const cncDoorR = new THREE.Mesh(new THREE.BoxGeometry(1.56, 2.55, 0.06), matGlassCyan);
  cncDoorR.position.set(0.78, 1.98, 1.48);
  cncRoot.add(cncDoorL, cncDoorR);

  // Moving XYZ Machining Table + Brushed Aluminum Billet
  const cncTable = new THREE.Group();
  cncTable.position.set(0, 0.8, 0);
  cncRoot.add(cncTable);
  const millTable = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.16, 1.2), matTreadplate);
  const cncPart = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.42, 0.68), matBillet);
  cncPart.position.y = 0.29;
  cncPart.castShadow = true;
  cncTable.add(millTable, cncPart);

  // Spinning Carbide Spindle + Spark Particle Burst + Blue Coolant Mist Particles
  const cncSpindle = new THREE.Group();
  cncSpindle.position.set(0, 2.42, 0);
  cncRoot.add(cncSpindle);
  const spindleBody = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.92, 20), matAlum);
  const toolBit = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.04, 0.68, 10), matSafetyYellow);
  toolBit.position.y = -0.68;
  cncSpindle.add(spindleBody, toolBit);

  const cncSparkMesh = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.18, 0),
    new THREE.MeshBasicMaterial({ color: 0xfef08a, wireframe: true })
  );
  cncSparkMesh.position.set(0, -1.0, 0);
  cncSparkMesh.visible = false;
  cncSpindle.add(cncSparkMesh);

  const cncCoolantCone = new THREE.Mesh(
    new THREE.ConeGeometry(0.52, 0.96, 18, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x0ea5e9,
      transparent: true,
      opacity: 0.36,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  cncCoolantCone.position.set(0, -0.78, 0);
  cncCoolantCone.visible = false;
  cncSpindle.add(cncCoolantCone);

  const cncSparkLight = new THREE.PointLight(0xfbbf24, 0, 8.5);
  cncSparkLight.position.set(0, -0.92, 0.15);
  cncSpindle.add(cncSparkLight);

  const cncSparkSystem = createSparkSystem(56, 0xfb923c, 0.28, sparkSprite, new THREE.Vector3(0, -0.98, 0), 2.1, 1.8, 5.2, 0.68, false);
  cncSpindle.add(cncSparkSystem.points);

  const cncCoolantMist = createSparkSystem(42, 0x38bdf8, 0.32, sparkSprite, new THREE.Vector3(0, -0.78, 0), 1.35, 0.45, 1.4, 0.72, false);
  cncSpindle.add(cncCoolantMist.points);

  tagObjectTree(cncRoot, 'CNC_MILL_01');
  pickables.push(cncRoot);

  // -------------------------------------------------------------------------
  // 7. LASER_CELL_01 (SimReady Fiber-Laser Console + Weld Spatter & Optical Beam)
  // -------------------------------------------------------------------------
  const laserRoot = new THREE.Group();
  laserRoot.position.set(6.4, 0, -4.2);
  root.add(laserRoot);
  addTreadplatePad(laserRoot, 5.2, 3.8, matTreadplate, hazardTex);

  const laserBase = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.68, 2.85), matSteelDark);
  laserBase.position.y = 0.4;
  laserBase.castShadow = true;
  laserRoot.add(laserBase);

  for (const px of [-1.5, 1.5]) {
    for (const pz of [-1.32, 1.32]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.13, 2.75, 0.13), matSteelMid);
      post.position.set(px, 2.08, pz);
      laserRoot.add(post);
    }
  }
  const glassFront = new THREE.Mesh(new THREE.BoxGeometry(2.85, 2.15, 0.05), matLaserGlass);
  glassFront.position.set(0, 2.05, 1.32);
  const laserRoof = new THREE.Mesh(new THREE.BoxGeometry(3.32, 0.2, 2.95), matSteelDark);
  laserRoof.position.set(0, 3.55, 0);
  laserRoot.add(glassFront, laserRoof);

  // Real SimReady laser_console.glb + welding_station.glb beside enclosure
  gltfLoader.load('/models/simready_v2/laser_console.glb', (gltf) => {
    if (disposed) return;
    const consoleMdl = gltf.scene;
    consoleMdl.position.set(2.1, 0.06, 0.65);
    consoleMdl.rotation.y = -0.38;
    prepareGlbHierarchy(consoleMdl, 'LASER_CELL_01', 1.35);
    laserRoot.add(consoleMdl);
  });

  gltfLoader.load('/models/simready_v2/welding_station.glb', (gltf) => {
    if (disposed) return;
    const welder = gltf.scene;
    welder.position.set(-2.05, 0.06, 0.9);
    welder.rotation.y = 0.55;
    welder.scale.setScalar(0.8);
    prepareGlbHierarchy(welder, 'LASER_CELL_01', 1.3);
    laserRoot.add(welder);
  });

  const lsrBeaconMat = new THREE.MeshStandardMaterial({ color: 0x00e676, emissive: 0x00e676, emissiveIntensity: 0.95 });
  const lsrBeacon = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.3, 16), lsrBeaconMat);
  lsrBeacon.position.set(1.38, 3.82, 1.18);
  laserRoot.add(lsrBeacon);
  beacons.LASER_CELL_01 = lsrBeaconMat;

  const laserFan = new THREE.Group();
  laserFan.position.set(-0.85, 3.68, -0.5);
  laserRoot.add(laserFan);
  const fb = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.06, 0.12), matAlum);
  laserFan.add(fb, fb.clone().rotateY(Math.PI / 2));

  const laserChuck = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.62, 0.24, 24), matAlum);
  laserChuck.position.set(0, 0.86, 0);
  laserRoot.add(laserChuck);
  const lsrPart = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.36, 20), matCopper);
  lsrPart.position.y = 0.3;
  lsrPart.castShadow = true;
  laserChuck.add(lsrPart);
  const laserWeldGlow = new THREE.Mesh(
    new THREE.RingGeometry(0.14, 0.24, 28),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.8,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  laserWeldGlow.rotation.x = -Math.PI / 2;
  laserWeldGlow.position.y = 0.49;
  laserChuck.add(laserWeldGlow);

  const laserBridge = new THREE.Group();
  laserBridge.position.set(0, 2.95, 0);
  laserRoot.add(laserBridge);
  laserBridge.add(new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.14, 0.22), matSafetyYellow));

  const laserHead = new THREE.Group();
  laserBridge.add(laserHead);
  const optics = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.075, 0.58, 16), matKukaOrange);
  optics.position.y = -0.32;
  laserHead.add(optics);

  const laserBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.048, 1.06, 12),
    new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.95,
    })
  );
  laserBeam.position.y = -1.1;

  const laserBeamOuter = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.13, 1.08, 14, 1, true),
    new THREE.MeshBasicMaterial({
      map: texLaserBeam,
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.52,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  laserBeamOuter.position.y = -1.1;
  laserHead.add(laserBeam, laserBeamOuter);

  const laserSpark = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 12, 10),
    new THREE.MeshBasicMaterial({ color: 0xe0f2fe })
  );
  laserSpark.position.y = -1.6;
  laserHead.add(laserSpark);

  const laserPointLight = new THREE.PointLight(0x38bdf8, 0, 9.5);
  laserPointLight.position.set(0, -1.52, 0);
  laserHead.add(laserPointLight);

  const laserSparkSystem = createSparkSystem(64, 0x38bdf8, 0.26, sparkSprite, new THREE.Vector3(0, -1.58, 0), 2.3, 1.9, 4.8, 0.6, false);
  laserHead.add(laserSparkSystem.points);

  tagObjectTree(laserRoot, 'LASER_CELL_01');
  pickables.push(laserRoot);

  // -------------------------------------------------------------------------
  // 8. PACK_GANTRY_01 (SimReady Pallet, Packing Table, Reach Forklift & Gantry)
  // -------------------------------------------------------------------------
  const packRoot = new THREE.Group();
  packRoot.position.set(9.8, 0, 3.2);
  root.add(packRoot);
  addTreadplatePad(packRoot, 5.8, 4.6, matTreadplate, hazardTex);

  for (const gx of [-1.7, 1.7]) {
    for (const gz of [-1.7, 1.7]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.15, 3.6, 0.15), matSafetyYellow);
      col.position.set(gx, 1.86, gz);
      col.castShadow = true;
      packRoot.add(col);
    }
  }
  const railF = new THREE.Mesh(new THREE.BoxGeometry(3.55, 0.16, 0.16), matSteelDark);
  railF.position.set(0, 3.64, 1.7);
  const railB = railF.clone();
  railB.position.z = -1.7;
  packRoot.add(railF, railB);

  const packBridgeX = new THREE.Group();
  packBridgeX.position.set(0, 3.5, 0);
  packRoot.add(packBridgeX);
  packBridgeX.add(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 3.45), matKukaOrange));

  const packHeadZ = new THREE.Group();
  packBridgeX.add(packHeadZ);
  const headCarriage = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.22, 0.34), matSteelDark);
  packHeadZ.add(headCarriage);

  const packQuill = new THREE.Group();
  packHeadZ.add(packQuill);
  const quillShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 1.35, 14), matAlum);
  quillShaft.position.y = -0.68;
  const vacManifold = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.08, 0.54), matSteelMid);
  vacManifold.position.y = -1.36;
  const packVacLed = new THREE.MeshStandardMaterial({ color: 0x00f0ff, emissive: 0x00f0ff, emissiveIntensity: 0.4 });
  const vacLedRing = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.06, 16), packVacLed);
  vacLedRing.position.y = -1.32;
  const packHeldCrate = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.42, 0.7), matCopper);
  packHeldCrate.position.y = -1.62;
  packHeldCrate.castShadow = true;
  packHeldCrate.visible = false;
  packQuill.add(quillShaft, vacManifold, vacLedRing, packHeldCrate);

  const pckBeaconMat = new THREE.MeshStandardMaterial({ color: 0x00e676, emissive: 0x00e676, emissiveIntensity: 0.95 });
  const pckLight = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.28, 12), pckBeaconMat);
  pckLight.position.set(1.7, 3.84, 1.7);
  packRoot.add(pckLight);
  beacons.PACK_GANTRY_01 = pckBeaconMat;

  // Real SimReady pallet_blue.glb + packing_table.glb + forklift_orange.glb
  gltfLoader.load('/models/simready_v2/pallet_blue.glb', (gltf) => {
    if (disposed) return;
    const pallet = gltf.scene;
    pallet.position.y = 0.06;
    pallet.scale.set(1.12, 0.9, 1.12);
    prepareGlbHierarchy(pallet, 'PACK_GANTRY_01', 1.25);
    packRoot.add(pallet);
  });

  gltfLoader.load('/models/simready_v2/packing_table.glb', (gltf) => {
    if (disposed) return;
    const tbl = gltf.scene;
    tbl.position.set(-2.95, 0.06, -0.4);
    tbl.rotation.y = Math.PI / 2;
    tbl.scale.setScalar(0.86);
    prepareGlbHierarchy(tbl, 'PACK_GANTRY_01', 1.25);
    packRoot.add(tbl);
  });

  gltfLoader.load('/models/simready_v2/forklift_orange.glb', (gltf) => {
    if (disposed) return;
    const fork = gltf.scene;
    fork.position.set(2.95, 0.06, 0.9);
    fork.rotation.y = -Math.PI * 0.65;
    fork.scale.setScalar(0.92);
    prepareGlbHierarchy(fork, 'PACK_GANTRY_01', 1.3);
    packRoot.add(fork);
  });

  // 12 Stackable Finished Crates (sitting on pallet deck at y=0.27)
  const packCrates: THREE.Mesh[] = [];
  const crateMat = new THREE.MeshStandardMaterial({
    map: texAlumAlb,
    normalMap: texPaintNorm,
    color: 0x10b981,
    roughness: 0.36,
    metalness: 0.28,
    envMapIntensity: 1.25,
  });
  for (let i = 0; i < 12; i++) {
    const layer = Math.floor(i / 4);
    const slot = i % 4;
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.44, 0.74), crateMat);
    box.position.set(slot % 2 === 0 ? -0.44 : 0.44, 0.49 + layer * 0.46, slot < 2 ? -0.44 : 0.44);
    box.castShadow = true;
    packRoot.add(box);
    packCrates.push(box);
  }

  tagObjectTree(packRoot, 'PACK_GANTRY_01');
  pickables.push(packRoot);

  // -------------------------------------------------------------------------
  // 9. UTILITY_GRID_01 (SimReady Air Compressor + Electrical Panel + BESS + Fans)
  // -------------------------------------------------------------------------
  const utilRoot = new THREE.Group();
  utilRoot.position.set(11.6, 0, -4.5);
  root.add(utilRoot);
  addTreadplatePad(utilRoot, 4.8, 3.6, matTreadplate, hazardTex);

  const utilFallback = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.6, 1.7), matAlum);
  utilFallback.position.set(-0.55, 0.86, 0);
  utilFallback.castShadow = true;
  utilRoot.add(utilFallback);

  gltfLoader.load('/models/simready_v2/air_compressor.glb', (gltf) => {
    if (disposed) return;
    const comp = gltf.scene;
    comp.position.set(-0.65, 0.06, 0);
    comp.scale.setScalar(1.05);
    prepareGlbHierarchy(comp, 'UTILITY_GRID_01', 1.35);
    utilRoot.add(comp);
    utilFallback.visible = false;
  });

  gltfLoader.load('/models/simready_v2/electric_panel.glb', (gltf) => {
    if (disposed) return;
    const pan = gltf.scene;
    pan.position.set(1.65, 0.06, -0.9);
    pan.scale.setScalar(1.02);
    prepareGlbHierarchy(pan, 'UTILITY_GRID_01', 1.25);
    utilRoot.add(pan);
  });

  const makeFan = (fx: number): THREE.Group => {
    const shroud = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.16, 20), matSteelDark);
    shroud.position.set(fx, 2.08, 0.05);
    utilRoot.add(shroud);
    const g = new THREE.Group();
    g.position.set(fx, 2.13, 0.05);
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.05, 0.14), matBlueRack);
    const b2 = b1.clone();
    b2.rotation.y = Math.PI / 2;
    g.add(b1, b2);
    utilRoot.add(g);
    return g;
  };
  const utilFan1 = makeFan(-1.1);
  const utilFan2 = makeFan(-0.05);

  const gridCab = new THREE.Mesh(new THREE.BoxGeometry(1.05, 2.3, 1.55), matSteelDark);
  gridCab.position.set(1.55, 1.21, 0.65);
  gridCab.castShadow = true;
  utilRoot.add(gridCab);

  const utilModeBar = new THREE.MeshStandardMaterial({ color: 0x00e676, emissive: 0x00e676, emissiveIntensity: 1.0 });
  const modeStrip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.25, 1.35), utilModeBar);
  modeStrip.position.set(1.55, 2.24, 0.65);
  utilRoot.add(modeStrip);
  beacons.UTILITY_GRID_01 = utilModeBar;

  const utilSocFill = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 1.35, 0.3),
    new THREE.MeshBasicMaterial({ color: 0x00f0ff })
  );
  utilSocFill.position.set(1.55, 1.18, 1.44);
  utilRoot.add(utilSocFill);

  tagObjectTree(utilRoot, 'UTILITY_GRID_01');
  pickables.push(utilRoot);

  // Label anchors matching SMART_MACHINES
  const objById: Record<string, THREE.Object3D> = {
    ASRS_RACK_01: asrsRoot,
    AMR_SHUTTLE_01: amrRoot,
    INFEED_CONV_01: convRoot,
    ROBOT_ARM_01: robotRoot,
    CNC_MILL_01: cncRoot,
    LASER_CELL_01: laserRoot,
    PACK_GANTRY_01: packRoot,
    UTILITY_GRID_01: utilRoot,
  };
  for (const spec of SMART_MACHINES) {
    const obj = objById[spec.id];
    const anchor = new THREE.Object3D();
    anchor.position.set(0, spec.labelHeight, 0);
    obj.add(anchor);
    labels.push({ id: spec.id, tag: spec.tag, anchor });
  }

  const anim: FactoryAnimState = {
    amrPrevPos: new THREE.Vector2(amrRoot.position.x, amrRoot.position.z),
    amrVel: new THREE.Vector2(0, 0),
    amrCargoScale: 0,
    asrsForkExt: 0,
    convPhase: 0,
    convDiverterAngle: 0,
    convScanFlash: 0,
    robotJ1: THREE.MathUtils.degToRad(85),
    robotJ2: THREE.MathUtils.degToRad(-14),
    robotJ3: THREE.MathUtils.degToRad(36),
    robotJ4: 0,
    robotJ5: 0,
    robotJ6: 0,
    robotGripGap: 0.145,
    robotPartScale: 0,
    cncSpindleVel: 45,
    cncDoorFrac: 0,
    cncCoolantOpacity: 0.36,
    cncTableX: 0,
    cncTableZ: 0,
    cncSpindleY: 2.34,
    laserChuckVel: 2,
    laserHeadX: 0,
    laserBridgeZ: 0,
    laserPowerFrac: 0.65,
    packCyclePhase: 0,
    packBridgeX: 0,
    packHeadZ: 0,
    packQuillY: 0,
    utilFanVel: 10,
    utilSocFrac: 0.88,
  };

  return {
    root,
    pickables,
    labels,
    beacons,
    selectionRing,
    selectionRingInner,
    anim,
    asrsCrane,
    asrsCarriage,
    asrsFork,
    asrsHeldTote,
    asrsBayHighlight,
    asrsStrobe,
    asrsSlots,
    amrRoot,
    amrLidarHead,
    amrScanFan,
    amrWheels,
    amrCargo,
    amrHalo,
    amrLedMat,
    convBeltRollers,
    convParts,
    convDiverterPivot,
    convScanBeam,
    convScanLine,
    robotBaseYaw,
    robotShoulder,
    robotElbow,
    robotWrist,
    robotGripperL,
    robotGripperR,
    robotHeldPart,
    get fanucJ1() {
      return fanucJoints.j1;
    },
    get fanucJ2() {
      return fanucJoints.j2;
    },
    get fanucJ3() {
      return fanucJoints.j3;
    },
    get fanucJ4() {
      return fanucJoints.j4;
    },
    get fanucJ5() {
      return fanucJoints.j5;
    },
    get fanucJ6() {
      return fanucJoints.j6;
    },
    cncSpindle,
    cncTable,
    cncPart,
    cncDoorL,
    cncDoorR,
    cncGlbGlassMeshes,
    cncSparkMesh,
    cncCoolantCone,
    cncSparkLight,
    cncSparkSystem,
    cncCoolantMist,
    laserBridge,
    laserHead,
    laserChuck,
    laserBeam,
    laserBeamOuter,
    laserSpark,
    laserWeldGlow,
    laserPointLight,
    laserFan,
    laserSparkSystem,
    packBridgeX,
    packHeadZ,
    packQuill,
    packVacLed,
    packHeldCrate,
    packCrates,
    utilFan1,
    utilFan2,
    utilSocFill,
    utilModeBar,
    flowTracers,
    dispose: () => {
      disposed = true;
      for (const t of trackedTextures) t.dispose();
    },
  };
}

function getStatusColor(status?: string): number {
  const s = (status || '').toUpperCase();
  if (s === 'RUNNING' || s === 'NORMAL') return 0x00e676;
  if (s === 'IDLE' || s === 'STANDBY' || s === 'PAUSED' || s === 'THROTTLED' || s === 'WARNING') return 0xfacc15;
  return 0xf43f5e;
}

function setBeaconColor(mat: THREE.MeshStandardMaterial | undefined, hex: number) {
  if (!mat) return;
  mat.color.setHex(hex);
  mat.emissive.setHex(hex);
}

function dampScalar(current: number, target: number, lambda: number, dt: number): number {
  return THREE.MathUtils.lerp(current, target, 1 - Math.exp(-lambda * dt));
}

function dampAngle(current: number, target: number, lambda: number, dt: number): number {
  const diff = Math.atan2(Math.sin(target - current), Math.cos(target - current));
  return current + diff * (1 - Math.exp(-lambda * dt));
}

function smoothstep01(x: number): number {
  const t = THREE.MathUtils.clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
}

function samplePolylineTangent(pts: THREE.Vector3[], t: number, outPos: THREE.Vector3, outNext: THREE.Vector3) {
  const n = pts.length - 1;
  if (n <= 0) return;
  const wrapped = ((t % 1) + 1) % 1;
  const scaled = wrapped * n;
  const idx = Math.min(n - 1, Math.floor(scaled));
  const frac = scaled - idx;
  outPos.copy(pts[idx]).lerp(pts[idx + 1], frac);
  outNext.copy(pts[idx + 1]);
}

const tmpVec = new THREE.Vector3();
const tmpNext = new THREE.Vector3();

// Smooth multi-station robotic tending keyframes (CONVEYOR -> LIFT -> CNC -> LASER -> HOME)
const ROBOT_TEND_KEYS: Array<{
  t: number;
  j1Deg: number;
  j2Deg: number;
  j3Deg: number;
  j4Deg: number;
  j5Deg: number;
  gripOpen: boolean;
  hasPart: boolean;
}> = [
  { t: 0.0, j1Deg: -148, j2Deg: 18, j3Deg: 32, j4Deg: -15, j5Deg: -10, gripOpen: true, hasPart: false },
  { t: 0.14, j1Deg: -148, j2Deg: 36, j3Deg: 38, j4Deg: -15, j5Deg: -18, gripOpen: false, hasPart: true },
  { t: 0.30, j1Deg: -165, j2Deg: 4, j3Deg: 28, j4Deg: 0, j5Deg: 0, gripOpen: false, hasPart: true },
  { t: 0.46, j1Deg: 85, j2Deg: 40, j3Deg: 26, j4Deg: 10, j5Deg: -8, gripOpen: true, hasPart: false },
  { t: 0.62, j1Deg: 62, j2Deg: 10, j3Deg: 34, j4Deg: 15, j5Deg: 0, gripOpen: true, hasPart: false },
  { t: 0.78, j1Deg: 41, j2Deg: 36, j3Deg: 32, j4Deg: -10, j5Deg: -10, gripOpen: false, hasPart: true },
  { t: 0.90, j1Deg: 95, j2Deg: 6, j3Deg: 32, j4Deg: 0, j5Deg: 4, gripOpen: false, hasPart: true },
  { t: 1.0, j1Deg: -148, j2Deg: 18, j3Deg: 32, j4Deg: -15, j5Deg: -10, gripOpen: true, hasPart: false },
];

export function stepSmartFactoryAnimations(
  rt: SmartFactoryRuntime,
  dtRaw: number,
  elapsed: number,
  states: Record<string, LiveMachineState>,
  selectedId: string
) {
  const dt = Math.min(Math.max(dtRaw, 0.001), 0.05);

  for (const id of Object.keys(rt.beacons)) {
    setBeaconColor(rt.beacons[id], getStatusColor(states[id]?.status));
  }

  // Selection ring track & pulse
  const selAnchor = rt.labels.find((l) => l.id === selectedId);
  if (selAnchor && selAnchor.anchor.parent) {
    const p = selAnchor.anchor.parent.position;
    rt.selectionRing.position.set(p.x, 0.06, p.z);
    rt.selectionRingInner.position.set(p.x, 0.062, p.z);
    const pulse = 1.0 + 0.07 * Math.sin(elapsed * 4.2);
    rt.selectionRing.scale.set(pulse, pulse, 1);
    rt.selectionRingInner.scale.set(1.05 - 0.05 * Math.sin(elapsed * 4.2), 1.05 - 0.05 * Math.sin(elapsed * 4.2), 1);
    rt.selectionRing.visible = true;
    rt.selectionRingInner.visible = true;
  }

  // 1. ASRS Stacker Crane, Aligned 9 Bay Totes & Telescoping Fork Shuttle
  const asrs = states.ASRS_RACK_01;
  if (asrs) {
    const inv = (asrs.inventory || {}) as Record<string, { qty?: number }>;
    const legacyBays = ((asrs as any).bays || {}) as Record<string, { occupied?: boolean }>;
    const bayKeys = ['A1', 'A2', 'A3', 'B1', 'B2', 'B3', 'C1', 'C2', 'C3'];
    bayKeys.forEach((k, idx) => {
      const slot = rt.asrsSlots[idx];
      if (!slot) return;
      const occupied = inv[k] ? (inv[k].qty ?? 0) > 0 : (legacyBays[k]?.occupied ?? idx < 6);
      const tgtScale = occupied ? 1.0 : 0.001;
      const sc = dampScalar(slot.scale.x, tgtScale, 8.0, dt);
      slot.scale.setScalar(sc);
      slot.visible = sc > 0.02;
    });

    const colMap: Record<string, number> = { '1': -1.62, '2': 0.0, '3': 1.62 };
    const rowMap: Record<string, number> = { A: 0.72, B: 1.94, C: 3.16 };
    const bayStr = String(asrs.active_bay || 'A1');
    const tgtX = colMap[bayStr[1]] ?? 0;
    const tgtY = rowMap[bayStr[0]] ?? 1.94;
    const asrsRunning = asrs.status === 'RUNNING' || asrs.status === 'THROTTLED';

    if (asrsRunning) {
      rt.asrsCrane.position.x = dampScalar(rt.asrsCrane.position.x, tgtX, 4.2, dt);
      rt.asrsCarriage.position.y = dampScalar(rt.asrsCarriage.position.y, tgtY, 4.2, dt);
    }
    const atBay = Math.hypot(rt.asrsCrane.position.x - tgtX, rt.asrsCarriage.position.y - tgtY) < 0.22;
    const reqExt = asrsRunning && atBay ? Number(asrs.shuttle_ext || 0) : 0;
    rt.anim.asrsForkExt = dampScalar(rt.anim.asrsForkExt, reqExt, 6.5, dt);
    rt.asrsFork.position.z = -0.82 * rt.anim.asrsForkExt;
    rt.asrsHeldTote.visible = Boolean(asrs.holding_item || rt.anim.asrsForkExt > 0.35);

    rt.asrsBayHighlight.position.set(tgtX, tgtY, 1.12);
    const hlScale = 0.92 + 0.1 * Math.sin(elapsed * 4.5);
    rt.asrsBayHighlight.scale.setScalar(hlScale);
    rt.asrsBayHighlight.visible = asrs.status !== 'TRIPPED';
    rt.asrsStrobe.emissiveIntensity = asrsRunning ? 0.55 + 0.85 * Math.abs(Math.sin(elapsed * 5.2)) : 0.15;
  }

  // 2. AMR Mobile Shuttle Navigation (Shortest-Angle Steering, Velocity-Coupled Wheels & LiDAR)
  const amr = states.AMR_SHUTTLE_01;
  if (amr) {
    const tgtX = typeof amr.pos_x === 'number' ? amr.pos_x : -10.8;
    const tgtZ = typeof amr.pos_z === 'number' ? amr.pos_z : -2.0;
    const amrRunning = amr.status === 'RUNNING' || amr.status === 'THROTTLED';

    const prevX = rt.amrRoot.position.x;
    const prevZ = rt.amrRoot.position.z;
    if (amrRunning || Math.hypot(tgtX - prevX, tgtZ - prevZ) > 0.01) {
      rt.amrRoot.position.x = dampScalar(prevX, tgtX, 4.8, dt);
      rt.amrRoot.position.z = dampScalar(prevZ, tgtZ, 4.8, dt);
    }
    const instVx = (rt.amrRoot.position.x - prevX) / dt;
    const instVz = (rt.amrRoot.position.z - prevZ) / dt;
    rt.anim.amrVel.set(
      dampScalar(rt.anim.amrVel.x, instVx, 8.0, dt),
      dampScalar(rt.anim.amrVel.y, instVz, 8.0, dt)
    );
    const groundSpeed = rt.anim.amrVel.length();
    const moving = amrRunning && groundSpeed > 0.08;

    const yawRad = THREE.MathUtils.degToRad(amr.heading_deg ?? 0);
    rt.amrRoot.rotation.y = dampAngle(rt.amrRoot.rotation.y, yawRad, 6.0, dt);
    // Subtle physical suspension pitch/dive when cruising or accelerating
    rt.amrRoot.rotation.x = dampScalar(rt.amrRoot.rotation.x, moving ? THREE.MathUtils.clamp(-groundSpeed * 0.014, -0.04, 0) : 0, 7.0, dt);

    const amrCol = getStatusColor(amr.status);
    rt.amrHalo.color.setHex(amrCol);
    rt.amrHalo.emissive.setHex(amrCol);
    rt.amrHalo.emissiveIntensity = moving ? 1.1 + 0.45 * Math.sin(elapsed * 7.0) : 0.7 + 0.3 * Math.sin(elapsed * 3.0);
    rt.amrLedMat.color.setHex(moving ? 0x00f0ff : 0xfacc15);
    rt.amrLedMat.emissive.setHex(moving ? 0x00f0ff : 0xfacc15);
    rt.amrLedMat.emissiveIntensity = moving ? 1.4 : 0.65;

    // Spin wheels proportionally to true linear velocity (wheel radius = 0.11m)
    const wheelAngStep = (groundSpeed / 0.11) * dt;
    for (const w of rt.amrWheels) w.rotation.x += wheelAngStep;

    rt.amrLidarHead.rotation.y += (amrRunning ? (moving ? 5.2 : 2.6) : 0.4) * dt;
    rt.amrScanFan.visible = amr.status !== 'TRIPPED' && amr.status !== 'STOPPED';
    (rt.amrScanFan.material as THREE.MeshBasicMaterial).opacity = moving ? 0.34 : 0.18 + 0.06 * Math.sin(elapsed * 3.2);

    rt.anim.amrCargoScale = dampScalar(rt.anim.amrCargoScale, amr.carrying_part ? 1.0 : 0.001, 9.0, dt);
    rt.amrCargo.visible = rt.anim.amrCargoScale > 0.03;
    rt.amrCargo.scale.setScalar(rt.anim.amrCargoScale);
  }

  // 3. Indexed Conveyor, True Axial Rollers, Optical Curtain & Reject Diverter
  const conv = states.INFEED_CONV_01;
  if (conv) {
    const active = conv.status === 'RUNNING' || conv.status === 'THROTTLED';
    const spd = active ? (conv.belt_speed_mps ?? 0.85) : 0;
    rt.anim.convPhase += spd * 0.24 * dt;

    // Rollers rotate cleanly around local Z axis (cylinder pre-oriented along Z)
    for (const r of rt.convBeltRollers) {
      r.rotation.z -= (spd / 0.042) * 0.22 * dt;
    }

    const rejectMode = conv.diverter_mode === 'REJECT';
    rt.anim.convDiverterAngle = dampScalar(rt.anim.convDiverterAngle, rejectMode ? -0.58 : 0.0, 9.0, dt);
    rt.convDiverterPivot.rotation.y = rt.anim.convDiverterAngle;

    let underPortal = false;
    rt.convParts.forEach((part, idx) => {
      const t = ((rt.anim.convPhase + idx / rt.convParts.length) % 1 + 1) % 1;
      const x = -2.05 + t * 4.1;
      let z = 0;
      if (rejectMode && idx % 2 === 1 && t > 0.74) {
        z = -(t - 0.74) * 3.4;
      }
      const fadeIn = smoothstep01(t / 0.09);
      const fadeOut = 1 - smoothstep01((t - 0.91) / 0.09);
      const scale = Math.max(0.001, Math.min(fadeIn, fadeOut));
      part.position.set(x, 1.12, z);
      part.scale.setScalar(scale);
      part.visible = scale > 0.03;
      if (Math.abs(x - 0.15) < 0.3 && active) underPortal = true;
    });

    const scanOn = Boolean((conv.laser_scan_active ?? (conv as any).vision_qc_active ?? true) && active);
    rt.convScanBeam.visible = scanOn;
    rt.convScanLine.visible = scanOn;
    if (scanOn) {
      rt.anim.convScanFlash = dampScalar(rt.anim.convScanFlash, underPortal ? 1.0 : 0.0, 12.0, dt);
      (rt.convScanBeam.material as THREE.MeshBasicMaterial).opacity =
        0.38 + 0.18 * Math.sin(elapsed * 6.5) + 0.34 * rt.anim.convScanFlash;
      (rt.convScanBeam.material as THREE.MeshBasicMaterial).color.setHex(underPortal && rejectMode ? 0xf59e0b : 0x00f0ff);
      rt.convScanLine.position.y = 1.72 + Math.sin(elapsed * 7.2) * 0.56;
    }
  }

  // 4. 6-DOF Articulated FANUC Robot Arm (All 6 Joints + Smooth Tending Cycle / Commanded Servo)
  const rob = states.ROBOT_ARM_01;
  if (rob) {
    const robRunning = rob.status === 'RUNNING' || rob.status === 'THROTTLED';
    const isAutoTend = (rob.pose_name || '').toUpperCase() === 'AUTO_TEND' && robRunning;

    let tgtJ1Rad: number;
    let tgtJ2Rad: number;
    let tgtJ3Rad: number;
    let tgtJ4Rad: number;
    let tgtJ5Rad: number;
    let gripOpen: boolean;
    let hasPart: boolean;

    if (isAutoTend) {
      const cycle = (elapsed * 0.095) % 1;
      let k0 = ROBOT_TEND_KEYS[0];
      let k1 = ROBOT_TEND_KEYS[1];
      for (let i = 0; i < ROBOT_TEND_KEYS.length - 1; i++) {
        if (cycle >= ROBOT_TEND_KEYS[i].t && cycle <= ROBOT_TEND_KEYS[i + 1].t) {
          k0 = ROBOT_TEND_KEYS[i];
          k1 = ROBOT_TEND_KEYS[i + 1];
          break;
        }
      }
      const span = Math.max(0.001, k1.t - k0.t);
      const u = smoothstep01((cycle - k0.t) / span);
      tgtJ1Rad = THREE.MathUtils.degToRad(k0.j1Deg) + Math.atan2(
        Math.sin(THREE.MathUtils.degToRad(k1.j1Deg - k0.j1Deg)),
        Math.cos(THREE.MathUtils.degToRad(k1.j1Deg - k0.j1Deg))
      ) * u;
      tgtJ2Rad = THREE.MathUtils.degToRad(THREE.MathUtils.lerp(k0.j2Deg, k1.j2Deg, u));
      tgtJ3Rad = THREE.MathUtils.degToRad(THREE.MathUtils.lerp(k0.j3Deg, k1.j3Deg, u));
      tgtJ4Rad = THREE.MathUtils.degToRad(THREE.MathUtils.lerp(k0.j4Deg, k1.j4Deg, u));
      tgtJ5Rad = THREE.MathUtils.degToRad(THREE.MathUtils.lerp(k0.j5Deg, k1.j5Deg, u));
      gripOpen = u < 0.5 ? k0.gripOpen : k1.gripOpen;
      hasPart = u < 0.5 ? k0.hasPart : k1.hasPart;
    } else {
      const subtleAlive = robRunning ? Math.sin(elapsed * 1.4) * 0.018 : 0;
      tgtJ1Rad = THREE.MathUtils.degToRad(rob.joint_base_deg ?? 85) + subtleAlive;
      tgtJ2Rad = THREE.MathUtils.degToRad(rob.joint_shoulder_deg ?? -14) + subtleAlive * 0.5;
      tgtJ3Rad = THREE.MathUtils.degToRad(rob.joint_elbow_deg ?? 36) - subtleAlive * 0.5;
      tgtJ4Rad = THREE.MathUtils.degToRad((rob.joint_wrist_deg ?? 0) * 0.4);
      tgtJ5Rad = THREE.MathUtils.degToRad(rob.joint_wrist_deg ?? 0);
      gripOpen = rob.gripper_open !== undefined ? Boolean(rob.gripper_open) : !(rob as any).gripper_closed;
      hasPart = Boolean(rob.holding_part || (rob as any).carrying_part || !gripOpen);
    }

    const servoRate = robRunning ? 4.8 : 2.0;
    rt.anim.robotJ1 = dampAngle(rt.anim.robotJ1, tgtJ1Rad, servoRate, dt);
    rt.anim.robotJ2 = dampScalar(rt.anim.robotJ2, tgtJ2Rad, servoRate, dt);
    rt.anim.robotJ3 = dampScalar(rt.anim.robotJ3, tgtJ3Rad, servoRate, dt);
    rt.anim.robotJ4 = dampScalar(rt.anim.robotJ4, tgtJ4Rad, servoRate, dt);
    // Keep forearm & wrist clear of floor (J2 boom extends +Y, J3 forearm extends +X)
    const j2Pitch = THREE.MathUtils.clamp(rt.anim.robotJ2, -0.78, 0.95);
    const j3LocalRz = THREE.MathUtils.clamp(j2Pitch * 0.68 - (rt.anim.robotJ3 - 0.55) * 0.65, -0.35, 0.78);
    const worldForearmPitch = -j2Pitch + j3LocalRz;
    const levelCompJ5 = -worldForearmPitch + tgtJ5Rad * 0.5 - 0.16;
    rt.anim.robotJ5 = dampScalar(rt.anim.robotJ5, levelCompJ5, servoRate, dt);
    if (robRunning) rt.anim.robotJ6 = (rt.anim.robotJ6 + 0.35 * dt) % (Math.PI * 2);

    if (rt.fanucJ1 && rt.fanucJ2 && rt.fanucJ3 && rt.fanucJ5) {
      rt.fanucJ1.rotation.y = rt.anim.robotJ1;
      rt.fanucJ2.rotation.z = -j2Pitch;
      rt.fanucJ3.rotation.z = j3LocalRz;
      if (rt.fanucJ4) rt.fanucJ4.rotation.x = rt.anim.robotJ4;
      rt.fanucJ5.rotation.z = rt.anim.robotJ5;
      if (rt.fanucJ6) rt.fanucJ6.rotation.x = rt.anim.robotJ6;
    } else {
      rt.robotBaseYaw.rotation.y = rt.anim.robotJ1;
      rt.robotShoulder.rotation.z = -j2Pitch;
      rt.robotElbow.rotation.z = j3LocalRz;
      rt.robotWrist.rotation.z = rt.anim.robotJ5;
    }

    rt.anim.robotGripGap = dampScalar(rt.anim.robotGripGap, gripOpen ? 0.15 : 0.062, 10.0, dt);
    rt.robotGripperL.position.y = rt.anim.robotGripGap;
    rt.robotGripperR.position.y = -rt.anim.robotGripGap;

    rt.anim.robotPartScale = dampScalar(rt.anim.robotPartScale, hasPart ? 1.0 : 0.001, 11.0, dt);
    rt.robotHeldPart.visible = rt.anim.robotPartScale > 0.03;
    rt.robotHeldPart.scale.setScalar(rt.anim.robotPartScale);
  }

  // 5. 5-Axis CNC Mill (Synced spindle_rpm / door_open / coolant_active + Inertia & Helical Toolpath)
  const cnc = states.CNC_MILL_01;
  if (cnc) {
    const spindleRpm = cnc.spindle_rpm ?? cnc.rpm ?? 0;
    const running = (cnc.status === 'RUNNING' || cnc.status === 'THROTTLED') && spindleRpm > 80;
    const doorOpen = Boolean(cnc.door_open ?? ((cnc as any).cnc_door === 'OPEN'));

    rt.anim.cncDoorFrac = dampScalar(rt.anim.cncDoorFrac, doorOpen ? 1.0 : 0.0, 6.5, dt);
    rt.cncDoorL.position.x = THREE.MathUtils.lerp(-0.78, -1.84, rt.anim.cncDoorFrac);
    rt.cncDoorR.position.x = THREE.MathUtils.lerp(0.78, 1.84, rt.anim.cncDoorFrac);

    const tgtSpindleVel = running && !doorOpen ? spindleRpm / 145 : 0;
    rt.anim.cncSpindleVel = dampScalar(rt.anim.cncSpindleVel, tgtSpindleVel, tgtSpindleVel > rt.anim.cncSpindleVel ? 4.5 : 1.6, dt);
    rt.cncSpindle.rotation.y += rt.anim.cncSpindleVel * dt;

    const cutting = running && !doorOpen;
    const tgtTableX = cutting ? Math.sin(elapsed * 2.1) * 0.34 + Math.cos(elapsed * 4.2) * 0.1 : 0;
    const tgtTableZ = cutting ? Math.cos(elapsed * 1.45) * 0.24 : 0;
    const tgtSpindleY = cutting ? 2.28 + Math.sin(elapsed * 2.8) * 0.085 : 2.66;

    rt.anim.cncTableX = dampScalar(rt.anim.cncTableX, tgtTableX, 6.5, dt);
    rt.anim.cncTableZ = dampScalar(rt.anim.cncTableZ, tgtTableZ, 6.5, dt);
    rt.anim.cncSpindleY = dampScalar(rt.anim.cncSpindleY, tgtSpindleY, 5.5, dt);
    rt.cncTable.position.x = rt.anim.cncTableX;
    rt.cncTable.position.z = rt.anim.cncTableZ;
    rt.cncSpindle.position.y = rt.anim.cncSpindleY;
    rt.cncPart.visible = cnc.loaded_part !== null;

    if (cutting) {
      rt.cncSparkMesh.visible = true;
      rt.cncSparkMesh.rotation.y += 18 * dt;
      rt.cncSparkLight.intensity = 3.2 + 1.9 * Math.sin(elapsed * 28.0);
    } else {
      rt.cncSparkMesh.visible = false;
      rt.cncSparkLight.intensity = dampScalar(rt.cncSparkLight.intensity, 0, 10.0, dt);
    }

    const coolantActive = Boolean((cnc.coolant_active ?? (cnc as any).coolant_on) && cutting);
    rt.anim.cncCoolantOpacity = dampScalar(rt.anim.cncCoolantOpacity, coolantActive ? 0.34 : 0.0, 7.0, dt);
    rt.cncCoolantCone.visible = rt.anim.cncCoolantOpacity > 0.02;
    (rt.cncCoolantCone.material as THREE.MeshBasicMaterial).opacity = rt.anim.cncCoolantOpacity;
    rt.cncCoolantCone.rotation.y += coolantActive ? 2.4 * dt : 0;

    updateSparkSystem(rt.cncSparkSystem, cutting, dt, Math.min(1.4, Math.max(0.6, spindleRpm / 8000)));
    updateSparkSystem(rt.cncCoolantMist, coolantActive, dt, 1.0);
  }

  // 6. 4kW Fiber-Laser Cell (2D Contour Scan, Smooth Power Ramp & Rotary Chuck Inertia)
  const lsr = states.LASER_CELL_01;
  if (lsr) {
    const lsrRunning = lsr.status === 'RUNNING' || lsr.status === 'THROTTLED';
    const powerW = lsr.laser_power_w ?? 0;
    const active = lsrRunning && powerW > 50;
    const chuckRpm = lsr.chuck_rpm ?? lsr.rpm ?? 0;

    rt.anim.laserChuckVel = dampScalar(rt.anim.laserChuckVel, lsrRunning ? chuckRpm / 22 : 0, 3.2, dt);
    rt.laserChuck.rotation.y += rt.anim.laserChuckVel * dt;
    rt.laserFan.rotation.y += (lsrRunning ? (lsr.fume_extractor_on ? 12.0 : 3.0) : 0.3) * dt;

    const baseBridgeZ = THREE.MathUtils.clamp(((lsr.gantry_x ?? (lsr as any).gantry_x_mm ?? 0) / 200) * 0.85, -0.85, 0.85);
    const tgtBridgeZ = active ? baseBridgeZ + Math.sin(elapsed * 2.4) * 0.24 : baseBridgeZ;
    const tgtHeadX = active ? Math.sin(elapsed * 3.8) * 0.44 + Math.cos(elapsed * 1.9) * 0.14 : 0;

    rt.anim.laserBridgeZ = dampScalar(rt.anim.laserBridgeZ, tgtBridgeZ, 5.5, dt);
    rt.anim.laserHeadX = dampScalar(rt.anim.laserHeadX, tgtHeadX, 6.0, dt);
    rt.laserBridge.position.z = rt.anim.laserBridgeZ;
    rt.laserHead.position.x = rt.anim.laserHeadX;

    const pwrScale = Math.min(1.5, Math.max(0.45, powerW / 2400));
    rt.anim.laserPowerFrac = dampScalar(rt.anim.laserPowerFrac, active ? pwrScale : 0.0, 9.0, dt);

    const beamVis = rt.anim.laserPowerFrac > 0.05;
    rt.laserBeam.visible = beamVis;
    rt.laserBeamOuter.visible = beamVis;
    rt.laserSpark.visible = beamVis;
    rt.laserWeldGlow.visible = beamVis;
    if (beamVis) {
      const frac = rt.anim.laserPowerFrac;
      const pulse = 0.78 + 0.32 * Math.sin(elapsed * 32);
      rt.laserSpark.scale.setScalar(pulse * frac);
      rt.laserPointLight.intensity = 3.8 * frac * (0.85 + 0.28 * Math.sin(elapsed * 42));
      (rt.laserBeam.material as THREE.MeshBasicMaterial).opacity = (0.7 + 0.25 * Math.sin(elapsed * 36)) * Math.min(1, frac);
      (rt.laserBeamOuter.material as THREE.MeshBasicMaterial).opacity = 0.48 * Math.min(1, frac);
      (rt.laserWeldGlow.material as THREE.MeshBasicMaterial).opacity = 0.55 + 0.3 * Math.sin(elapsed * 20);
      rt.laserWeldGlow.scale.setScalar(0.85 + 0.25 * Math.sin(elapsed * 18));
    } else {
      rt.laserPointLight.intensity = 0;
    }
    updateSparkSystem(rt.laserSparkSystem, active, dt, pwrScale);
  }

  // 7. 4-Post Vacuum Palletizer Gantry (True 4-Phase Pick-Lift-Carry-Drop Cycle)
  const pck = states.PACK_GANTRY_01;
  if (pck) {
    const cnt = Math.max(0, Math.min(12, Math.round(pck.pallet_count ?? 4)));
    rt.packCrates.forEach((box, idx) => {
      box.visible = idx < cnt;
    });

    const pckRunning = pck.status === 'RUNNING' || pck.status === 'THROTTLED';
    const cycleRate = Math.max(0.08, ((pck.cycle_rate_ppm ?? 12) / 60) * 1.15);
    if (pckRunning) {
      rt.anim.packCyclePhase = (rt.anim.packCyclePhase + cycleRate * dt) % 1;
    }
    const ph = rt.anim.packCyclePhase;
    // Next drop target slot on the 2x2x3 pallet
    const dropIdx = cnt % 12;
    const slot = dropIdx % 4;
    const layer = Math.floor(dropIdx / 4);
    const dropX = slot % 2 === 0 ? -0.44 : 0.44;
    const dropZ = slot < 2 ? -0.44 : 0.44;
    const dropQuillY = -(2.4 - (0.49 + layer * 0.46));

    let tgtBX = 0;
    let tgtHZ = 0;
    let tgtQY = 0;
    let vacOn = false;
    let holdBox = false;

    if (!pckRunning) {
      tgtBX = 0;
      tgtHZ = 0;
      tgtQY = 0;
    } else if (ph < 0.22) {
      // Phase 1: Move over packing table infeed & lower quill to pick crate
      const u = smoothstep01(ph / 0.22);
      tgtBX = -1.35;
      tgtHZ = -0.35;
      tgtQY = THREE.MathUtils.lerp(0.0, -0.78, u);
    } else if (ph < 0.45) {
      // Phase 2: Engage vacuum suction & lift crate above pallet
      const u = smoothstep01((ph - 0.22) / 0.23);
      tgtBX = THREE.MathUtils.lerp(-1.35, dropX, Math.max(0, (u - 0.35) / 0.65));
      tgtHZ = THREE.MathUtils.lerp(-0.35, dropZ, Math.max(0, (u - 0.35) / 0.65));
      tgtQY = THREE.MathUtils.lerp(-0.78, 0.05, Math.min(1, u * 1.8));
      vacOn = true;
      holdBox = true;
    } else if (ph < 0.72) {
      // Phase 3: Align cleanly above drop slot & lower crate onto stack
      const u = smoothstep01((ph - 0.45) / 0.27);
      tgtBX = dropX;
      tgtHZ = dropZ;
      tgtQY = THREE.MathUtils.lerp(0.05, Math.max(-0.95, dropQuillY * 0.55), u);
      vacOn = u < 0.85;
      holdBox = u < 0.85;
    } else {
      // Phase 4: Retract quill upward & return to home ready
      const u = smoothstep01((ph - 0.72) / 0.28);
      tgtBX = THREE.MathUtils.lerp(dropX, -1.35, u);
      tgtHZ = THREE.MathUtils.lerp(dropZ, -0.35, u);
      tgtQY = THREE.MathUtils.lerp(-0.85, 0.0, Math.min(1, u * 1.8));
    }

    rt.anim.packBridgeX = dampScalar(rt.anim.packBridgeX, tgtBX, 7.0, dt);
    rt.anim.packHeadZ = dampScalar(rt.anim.packHeadZ, tgtHZ, 7.0, dt);
    rt.anim.packQuillY = dampScalar(rt.anim.packQuillY, tgtQY, 8.0, dt);

    rt.packBridgeX.position.x = rt.anim.packBridgeX;
    rt.packHeadZ.position.z = rt.anim.packHeadZ;
    rt.packQuill.position.y = rt.anim.packQuillY;
    rt.packHeldCrate.visible = holdBox;
    rt.packVacLed.emissiveIntensity = vacOn ? 1.8 : 0.25;
  }

  // 8. Utility Chiller (Inertia Fans, Lerped SOC Bar) & Tangent-Aligned Conduit Fluid Flow
  const util = states.UTILITY_GRID_01;
  if (util) {
    const utilRunning = util.status === 'RUNNING' || util.status === 'THROTTLED';
    const chillerRpm = util.chiller_rpm ?? util.rpm ?? 1200;
    rt.anim.utilFanVel = dampScalar(rt.anim.utilFanVel, utilRunning ? chillerRpm / 135 : 0, 2.8, dt);
    rt.utilFan1.rotation.y += rt.anim.utilFanVel * dt;
    rt.utilFan2.rotation.y -= rt.anim.utilFanVel * 1.12 * dt;

    const tgtSoc = Math.max(0.08, Math.min(1, (util.battery_soc_pct ?? 84) / 100));
    rt.anim.utilSocFrac = dampScalar(rt.anim.utilSocFrac, tgtSoc, 4.0, dt);
    rt.utilSocFill.scale.y = rt.anim.utilSocFrac;
    rt.utilSocFill.position.y = 0.5 + rt.anim.utilSocFrac * 0.675;

    const col = util.grid_mode === 'ISLAND_BATTERY' ? 0xf59e0b : util.grid_mode === 'ECO_PEAK_SHAVE' ? 0x38bdf8 : 0x00e676;
    rt.utilModeBar.color.setHex(col);
    rt.utilModeBar.emissive.setHex(col);

    const flowFactor = utilRunning ? Math.max(0.35, chillerRpm / 1400) : 0.08;
    for (const ft of rt.flowTracers) {
      ft.phase = (ft.phase + dt * ft.speedMult * flowFactor) % 1;
      samplePolylineTangent(ft.pts, ft.phase, tmpVec, tmpNext);
      ft.mesh.position.copy(tmpVec);
      ft.mesh.lookAt(tmpNext);
    }
  }
}
