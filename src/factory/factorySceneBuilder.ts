import * as THREE from 'three';
import { GLTF, GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { FactoryAssetSpec, PipeRouteSpec } from './factoryCatalog';

export type RoofMode = 'skylight' | 'closed' | 'open';

export interface AnimatedAssetHandle {
  spec: FactoryAssetSpec;
  group: THREE.Group;
  rotors: THREE.Object3D[];
  armJoints: THREE.Object3D[];
  wheels: THREE.Object3D[];
  steamPuffs: THREE.Mesh[];
  thermalMeshes?: THREE.Mesh[];
  packerArms?: THREE.Object3D[];
  statusBeacon?: THREE.Mesh;
  flameMesh?: THREE.Mesh;
  padRing?: THREE.Mesh;
  humanParts?: {
    armL: THREE.Object3D;
    armR: THREE.Object3D;
    hipL: THREE.Object3D;
    hipR: THREE.Object3D;
    torso: THREE.Object3D;
    head: THREE.Object3D;
  };
  forkParts?: {
    forkGroup: THREE.Object3D;
    baseY: number;
    loadGroup?: THREE.Object3D;
    loadBaseY?: number;
    worldScaleY?: number;
    currentLiftM?: number;
  };
  mobilePhase?: number;
  basePos?: THREE.Vector3;
  baseTempC?: number;
  centerWorld: THREE.Vector3;
  topWorld: THREE.Vector3;
}

export interface MovingCargoItem {
  mesh: THREE.Mesh;
  lane: 'X' | 'Z';
  progress: number;
  speed: number;
}

export interface FlowBead {
  mesh: THREE.Mesh;
  points: THREE.Vector3[];
  cumDist: number[];
  totalDist: number;
  t: number;
  speed: number;
  routeId: string;
  driverId: string;
}

export interface BuiltFactoryRuntime {
  assetHandles: Map<string, AnimatedAssetHandle>;
  clickableMeshes: THREE.Object3D[];
  cargoItems: MovingCargoItem[];
  flowBeads: FlowBead[];
  convXRange: [number, number];
  convZRange: [number, number];
  convTurnArc?: {
    cx: number;
    cz: number;
    rx: number;
    rz: number;
  };
  bridgeCrane?: THREE.Group;
  agvHandle?: AnimatedAssetHandle;
  agvPhase: number;
  cranePhase: number;
  armPhases: Map<string, number>;
  roofMode: RoofMode;
  setRoofMode: (mode: RoofMode) => void;
}

function tagInteractive(obj: THREE.Object3D, assetId: string) {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    mesh.userData.assetId = assetId;
    if (mesh.isMesh) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((m) => {
        if (m && 'envMapIntensity' in m) {
          (m as THREE.MeshStandardMaterial).envMapIntensity = 1.15;
        }
      });
    }
  });
}

function drawHazardBorder(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  stripeColor = '#f59e0b',
  bg = 'rgba(248, 250, 252, 0.92)'
) {
  ctx.save();
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = stripeColor;
  ctx.lineWidth = 4;
  ctx.setLineDash([14, 10]);
  ctx.strokeRect(x + 2, y + 2, w - 4, h - 4);
  ctx.restore();
}

export function createArchitecturalSkyDome(scene: THREE.Scene) {
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 2048;
  skyCanvas.height = 1024;
  const ctx = skyCanvas.getContext('2d')!;

  // Smooth photoreal daylight architectural sky gradient
  const grad = ctx.createLinearGradient(0, 0, 0, skyCanvas.height);
  grad.addColorStop(0.0, '#60a5fa');   // Crisp azure zenith
  grad.addColorStop(0.28, '#93c5fd');  // Bright mid sky
  grad.addColorStop(0.47, '#dbeafe');  // Soft architectural haze
  grad.addColorStop(0.515, '#f8fafc'); // Sunlit warm-white horizon
  grad.addColorStop(0.56, '#e2e8f0');  // Ground reflection apron
  grad.addColorStop(1.0, '#cbd5e1');   // Nadir bounce
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, skyCanvas.width, skyCanvas.height);

  // Subtle solar glow in upper-right azimuth
  const sunGrad = ctx.createRadialGradient(1420, 310, 12, 1420, 310, 260);
  sunGrad.addColorStop(0, 'rgba(255, 253, 240, 0.95)');
  sunGrad.addColorStop(0.22, 'rgba(255, 250, 224, 0.45)');
  sunGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = sunGrad;
  ctx.fillRect(1100, 30, 640, 560);

  // Soft wispy cumulus cloud banks along horizon band
  const cloudSeeds = [
    [180, 415, 240, 44], [340, 402, 180, 36], [620, 422, 290, 50],
    [890, 395, 210, 38], [1180, 418, 260, 46], [1620, 408, 300, 48],
    [1870, 420, 220, 40], [490, 438, 170, 28], [1490, 434, 210, 30]
  ];
  cloudSeeds.forEach(([cx, cy, rx, ry]) => {
    const cg = ctx.createRadialGradient(cx, cy - ry * 0.15, ry * 0.2, cx, cy, rx);
    cg.addColorStop(0, 'rgba(255, 255, 255, 0.78)');
    cg.addColorStop(0.55, 'rgba(241, 245, 249, 0.36)');
    cg.addColorStop(1, 'rgba(241, 245, 249, 0)');
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    ctx.translate(-cx, -cy);
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(cx, cy, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  const skyTex = new THREE.CanvasTexture(skyCanvas);
  skyTex.colorSpace = THREE.SRGBColorSpace;
  skyTex.mapping = THREE.EquirectangularReflectionMapping;

  const skyMesh = new THREE.Mesh(
    new THREE.SphereGeometry(235, 48, 32),
    new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, depthWrite: false, fog: false })
  );
  scene.add(skyMesh);

  // Endless light architectural concrete campus ground surround beneath main slab
  const surround = new THREE.Mesh(
    new THREE.CircleGeometry(225, 64),
    new THREE.MeshStandardMaterial({ color: 0xeef2f7, roughness: 0.92, metalness: 0.02 })
  );
  surround.rotation.x = -Math.PI / 2;
  surround.position.y = -0.45;
  surround.receiveShadow = true;
  scene.add(surround);
}

function buildRoadTexture(widthPx: number, heightPx: number, drawFn: (ctx: CanvasRenderingContext2D, w: number, h: number) => void) {
  const c = document.createElement('canvas');
  c.width = widthPx;
  c.height = heightPx;
  const ctx = c.getContext('2d')!;
  drawFn(ctx, widthPx, heightPx);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function createSignTexture(text: string, bg = '#0f172a', fg = '#f8fafc'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, c.width - 8, c.height - 8);
  ctx.fillStyle = fg;
  ctx.font = '800 32px Inter, Segoe UI, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, c.width / 2, c.height / 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createFactoryFloor(scene: THREE.Scene) {
  createArchitecturalSkyDome(scene);
  const floorW = 92;
  const floorD = 56;

  // Wide surrounding industrial plant site ground plane (prevents horizon void under trucks/yards)
  const surroundGround = new THREE.Mesh(
    new THREE.CircleGeometry(280, 64),
    new THREE.MeshStandardMaterial({ color: 0xdbe2ea, roughness: 0.94, metalness: 0.02 })
  );
  surroundGround.rotation.x = -Math.PI / 2;
  surroundGround.position.y = -0.04;
  surroundGround.receiveShadow = true;
  surroundGround.userData.isPlinth = true;
  scene.add(surroundGround);

  // Extended Campus Concrete Foundation Plinth spanning West Tanker Road -> East Shipping Yard -> South Boulevard
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(124, 0.38, 80),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.88, metalness: 0.06 })
  );
  plinth.position.set(1.0, -0.19, 3.0);
  plinth.receiveShadow = true;
  plinth.userData.isPlinth = true;
  scene.add(plinth);

  // South Two-Lane Asphalt Haul Boulevard (X = -56 .. +58, Z = 28.0 .. 37.0)
  const southRoadTex = buildRoadTexture(1280, 192, (ctx, w, h) => {
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    for (let x = 0; x < w; x += 6) {
      ctx.fillRect(x, (x * 17) % h, 2, 2);
    }
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(0, 8, w, 5);
    ctx.fillRect(0, h - 13, w, 5);
    ctx.fillStyle = '#facc15';
    for (let x = 18; x < w; x += 48) {
      ctx.fillRect(x, h / 2 - 3, 26, 6);
    }
  });
  const southRoad = new THREE.Mesh(
    new THREE.PlaneGeometry(114, 9.0),
    new THREE.MeshStandardMaterial({ map: southRoadTex, roughness: 0.85, metalness: 0.04 })
  );
  southRoad.rotation.x = -Math.PI / 2;
  southRoad.position.set(1.0, 0.003, 32.5);
  southRoad.receiveShadow = true;
  scene.add(southRoad);

  // East Shipping Dock Asphalt Yard (X = 46.0 .. 58.0, Z = -27.0 .. 28.0)
  const eastYardTex = buildRoadTexture(384, 768, (ctx, w, h) => {
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 0, w, h);
    // Yellow dock approach guide bay for DOCK_830 centered at Z = +3.0 inside -27..+28 => ratio 30/55
    const bayY = Math.round(((3.0 + 27.0) / 55.0) * h);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 6;
    ctx.strokeRect(18, bayY - 56, w - 48, 112);
    ctx.fillStyle = 'rgba(250, 204, 21, 0.16)';
    ctx.fillRect(18, bayY - 56, w - 48, 112);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 22px Inter, sans-serif';
    ctx.fillText('BAY DCK-01', 34, bayY + 7);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 4;
    ctx.strokeRect(6, 6, w - 12, h - 12);
  });
  const eastYard = new THREE.Mesh(
    new THREE.PlaneGeometry(12.0, 55.0),
    new THREE.MeshStandardMaterial({ map: eastYardTex, roughness: 0.85, metalness: 0.04 })
  );
  eastYard.rotation.x = -Math.PI / 2;
  eastYard.position.set(52.0, 0.0025, 0.5);
  eastYard.receiveShadow = true;
  scene.add(eastYard);

  // West Tanker Unloading Asphalt Apron (X = -56.0 .. -46.0, Z = -27.0 .. 28.0)
  const westYardTex = buildRoadTexture(320, 768, (ctx, w, h) => {
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 0, w, h);
    // Hazmat Tanker TRK-02 stall centered around Z = -14.5 inside -27..+28 => ratio 12.5/55
    const bayY = Math.round(((-14.5 + 27.0) / 55.0) * h);
    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 6;
    ctx.setLineDash([14, 10]);
    ctx.strokeRect(20, bayY - 78, w - 44, 156);
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(249, 115, 22, 0.16)';
    ctx.fillRect(20, bayY - 78, w - 44, 156);
    ctx.fillStyle = '#fed7aa';
    ctx.font = 'bold 18px Inter, sans-serif';
    ctx.fillText('UNL-112 HAZMAT', 30, bayY + 5);
  });
  const westYard = new THREE.Mesh(
    new THREE.PlaneGeometry(10.0, 55.0),
    new THREE.MeshStandardMaterial({ map: westYardTex, roughness: 0.85, metalness: 0.04 })
  );
  westYard.rotation.x = -Math.PI / 2;
  westYard.position.set(-51.0, 0.0025, 0.5);
  westYard.receiveShadow = true;
  scene.add(westYard);

  // High-res procedural factory floor slab CanvasTexture (2048 x 1248)
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1248;
  const ctx = canvas.getContext('2d')!;
  const px = (worldX: number) => ((worldX + floorW / 2) / floorW) * canvas.width;
  const py = (worldZ: number) => ((worldZ + floorD / 2) / floorD) * canvas.height;
  const pw = (m: number) => (m / floorW) * canvas.width;
  const ph = (m: number) => (m / floorD) * canvas.height;

  // Base industrial concrete
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Distinct Outdoor Open-Sky Concrete Yard Apron background (X = -45.5..+11.2, Z = -27.5..-0.2)
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(px(-45.5), py(-27.5), pw(56.7), ph(27.3));

  // Concrete expansion grid (every 2m thin, every 4m slightly darker)
  for (let gx = -46; gx <= 46; gx += 2) {
    ctx.strokeStyle = gx % 4 === 0 ? 'rgba(148, 163, 184, 0.28)' : 'rgba(203, 213, 225, 0.22)';
    ctx.lineWidth = gx % 4 === 0 ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(px(gx), 0);
    ctx.lineTo(px(gx), canvas.height);
    ctx.stroke();
  }
  for (let gz = -28; gz <= 28; gz += 2) {
    ctx.strokeStyle = gz % 4 === 0 ? 'rgba(148, 163, 184, 0.28)' : 'rgba(203, 213, 225, 0.22)';
    ctx.lineWidth = gz % 4 === 0 ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(0, py(gz));
    ctx.lineTo(canvas.width, py(gz));
    ctx.stroke();
  }

  // Painted Section Aprons: OUTDOOR SECTION vs INDOOR BUILDINGS A / B / C
  // Outdoor Z1 Tank Farm
  drawHazardBorder(ctx, px(-42.5), py(-24.2), pw(22.2), ph(20.6), '#0284c7', '#eff6ff');
  // Outdoor Z3 Reaction, Distillation & Silo Pad
  drawHazardBorder(ctx, px(-19.5), py(-24.8), pw(29.8), ph(21.2), '#d97706', '#fffbeb');
  // Outdoor Silo Sub-Pad Highlight
  drawHazardBorder(ctx, px(4.8), py(-24.2), pw(5.3), ph(17.4), '#ca8a04', '#fefce8');
  // Indoor Building B · Pump & HX Wing (Z2)
  drawHazardBorder(ctx, px(-42.8), py(1.2), pw(27.6), ph(11.1), '#2563eb', '#f0f9ff');
  // Indoor Building B · Compressor Wing (Z4)
  drawHazardBorder(ctx, px(-14.8), py(1.2), pw(24.8), ph(11.1), '#059669', '#ecfdf5');
  // Indoor Building A · Packaging, Conveyor & High-Bay AS/RS (Z5)
  drawHazardBorder(ctx, px(12.7), py(-26.2), pw(32.6), ph(49.4), '#7c3aed', '#f8fafc');
  // Internal Bay Divider Lines inside Building A
  ctx.strokeStyle = 'rgba(124, 58, 237, 0.35)';
  ctx.setLineDash([12, 10]);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(px(13.0), py(-8.2));
  ctx.lineTo(px(45.0), py(-8.2));
  ctx.moveTo(px(13.0), py(5.8));
  ctx.lineTo(px(45.0), py(5.8));
  ctx.stroke();
  ctx.setLineDash([]);
  // Indoor Building C · Control & 11kV MCC (Z6)
  drawHazardBorder(ctx, px(-42.2), py(17.6), pw(36.4), ph(7.4), '#e11d48', '#fff1f2');

  // Painted Yellow Forklift / AGV Haulage Corridors (Z = 12.8..16.8 connecting into Building A West Arch)
  ctx.fillStyle = '#fef08a';
  ctx.globalAlpha = 0.44;
  ctx.fillRect(px(-42.5), py(13.0), pw(68.0), ph(3.4)); // AGV Corridor into Building A
  ctx.fillRect(px(10.6), py(-25.0), pw(1.6), ph(49.0)); // Pipe Rack / Perimeter Fire Lane
  ctx.globalAlpha = 1.0;

  ctx.strokeStyle = '#eab308';
  ctx.lineWidth = 4;
  ctx.strokeRect(px(-42.5), py(13.0), pw(68.0), ph(3.4));
  ctx.setLineDash([18, 14]);
  ctx.beginPath();
  ctx.moveTo(px(-41.5), py(14.7));
  ctx.lineTo(px(24.5), py(14.7));
  ctx.stroke();
  ctx.setLineDash([]);

  // Emerald Pedestrian Walkway along South Campus Apron (Z = 25.6..27.2)
  ctx.fillStyle = 'rgba(16, 185, 129, 0.24)';
  ctx.fillRect(px(-42.0), py(25.6), pw(86.0), ph(1.6));
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  for (let cx = -40; cx <= 40; cx += 6) {
    ctx.fillRect(px(cx), py(25.85), pw(1.8), ph(1.1));
  }

  // Clear Section Banner & Architectural Floor Labels
  const drawBanner = (x: number, z: number, wM: number, label: string, bg: string, fg: string) => {
    ctx.save();
    ctx.fillStyle = bg;
    ctx.fillRect(px(x), py(z), pw(wM), ph(1.5));
    ctx.font = '800 18px Inter, Segoe UI, sans-serif';
    ctx.fillStyle = fg;
    ctx.fillText(label, px(x + 0.8), py(z + 1.05));
    ctx.restore();
  };
  drawBanner(-42.5, -26.8, 52.8, 'OUTDOOR OPEN-SKY SECTION · TANK FARM, REACTORS, BOILER, CDU & BULK SILOS', '#0f172a', '#fde047');
  drawBanner(-42.0, -23.9, 21.0, 'ZONE 1 · TANK FARM & UNLOADING', '#0369a1', '#ffffff');
  drawBanner(-19.0, -24.5, 23.2, 'ZONE 3 · REACTION, BOILER, CDU & COOLING', '#b45309', '#ffffff');
  drawBanner(5.0, -23.9, 4.9, 'SILOS', '#854d0e', '#fef08a');
  drawBanner(-42.2, 11.0, 26.6, 'BLDG B (INDOOR) · PUMPS & HX (Z2)', '#1d4ed8', '#ffffff');
  drawBanner(-14.4, 11.0, 24.0, 'BLDG B (INDOOR) · COMPRESSORS (Z4)', '#047857', '#ffffff');
  drawBanner(13.2, -25.8, 31.6, 'BLDG A (INDOOR) · PACKAGING, ROBOTICS & AS/RS WAREHOUSE (Z5)', '#6d28d9', '#ffffff');
  drawBanner(-41.8, 23.6, 35.6, 'BLDG C (INDOOR) · SCADA CONTROL ROOM & 11KV MCC SUBSTATION (Z6)', '#be123c', '#ffffff');

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  const slabMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(floorW, floorD),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.72, metalness: 0.04 })
  );
  slabMesh.rotation.x = -Math.PI / 2;
  slabMesh.position.y = 0.002;
  slabMesh.receiveShadow = true;
  slabMesh.userData.isPlinth = true;
  scene.add(slabMesh);

  // Tank Farm secondary containment bund curb around Z1 (-42.5..-20.3, Z=-24.2..-3.6)
  const curbMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.55, metalness: 0.15 });
  const bundWalls: Array<[number, number, number, number]> = [
    [-31.4, -24.2, 22.2, 0.24],
    [-31.4, -3.6, 22.2, 0.24],
    [-42.5, -13.9, 0.24, 20.6],
    [-20.3, -13.9, 0.24, 20.6],
  ];
  bundWalls.forEach(([x, z, w, d]) => {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(w, 0.26, d), curbMat);
    curb.position.set(x, 0.13, z);
    curb.castShadow = true;
    curb.receiveShadow = true;
    scene.add(curb);
  });
}

interface PortalDef {
  wall: 'north' | 'south' | 'west' | 'east';
  center: number; // X offset for N/S walls, Z offset for E/W walls
  span: number;
  yBottom: number;
  yTop: number;
}

export function createFactoryStructures(scene: THREE.Scene): {
  bridgeCrane: THREE.Group;
  setRoofMode: (mode: RoofMode) => void;
  initialRoofMode: RoofMode;
} {
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.65, roughness: 0.35 });
  const darkSteelMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.35 });
  const craneYellowMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.45, roughness: 0.3 });
  const wallCladMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.62, metalness: 0.28 });
  const dadoMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.78, metalness: 0.12 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.28,
    roughness: 0.12,
    metalness: 0.1,
    depthWrite: false,
  });
  const roofTrimMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.45 });

  const solidRoofPanels: THREE.Mesh[] = [];
  const skylightRoofPanels: THREE.Mesh[] = [];
  const roofDeckGroups: THREE.Group[] = [];

  const skylightMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.22,
    roughness: 0.15,
    metalness: 0.15,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const buildEnclosedHall = (opts: {
    title: string;
    xMin: number;
    xMax: number;
    zMin: number;
    zMax: number;
    wallH: number;
    accentHex: string;
    portals?: PortalDef[];
    interiorDividers?: Array<{ x?: number; z?: number; min: number; max: number; height: number }>;
    skylightCols?: number;
  }) => {
    const { title, xMin, xMax, zMin, zMax, wallH, accentHex, portals = [], interiorDividers = [], skylightCols = 3 } = opts;
    const w = xMax - xMin;
    const d = zMax - zMin;
    const cx = (xMin + xMax) / 2;
    const cz = (zMin + zMax) / 2;
    const hall = new THREE.Group();

    // Structural perimeter columns along X & Z
    const stepX = Math.max(5.5, w / Math.max(2, Math.round(w / 6.5)));
    const stepZ = Math.max(5.5, d / Math.max(2, Math.round(d / 6.5)));
    for (let x = xMin; x <= xMax + 0.05; x += stepX) {
      const clampedX = Math.min(x, xMax);
      [zMin, zMax].forEach((z) => {
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.34, wallH, 0.34), darkSteelMat);
        col.position.set(clampedX, wallH / 2, z);
        col.castShadow = true;
        hall.add(col);
      });
    }
    for (let z = zMin + stepZ; z < zMax - 0.1; z += stepZ) {
      [xMin, xMax].forEach((x) => {
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.34, wallH, 0.34), darkSteelMat);
        col.position.set(x, wallH / 2, z);
        col.castShadow = true;
        hall.add(col);
      });
    }

    // Wall builder that carves exact portal openings cleanly
    const addWallSegments = (wallName: 'north' | 'south' | 'west' | 'east', wallPos: number, minCoord: number, maxCoord: number) => {
      const isHorizontal = wallName === 'north' || wallName === 'south';
      const wPortals = portals.filter((p) => p.wall === wallName).sort((a, b) => a.center - b.center);
      const addSolidPanel = (c0: number, c1: number, y0: number, y1: number, isGlass = false) => {
        const span = c1 - c0;
        const h = y1 - y0;
        if (span <= 0.1 || h <= 0.08) return;
        const cMid = (c0 + c1) / 2;
        const thick = isGlass ? 0.08 : 0.22;
        const geo = isHorizontal ? new THREE.BoxGeometry(span, h, thick) : new THREE.BoxGeometry(thick, h, span);
        const mat = isGlass ? glassMat : y0 < 1.0 ? dadoMat : wallCladMat;
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(isHorizontal ? cMid : wallPos, (y0 + y1) / 2, isHorizontal ? wallPos : cMid);
        if (!isGlass) {
          mesh.castShadow = true;
          mesh.receiveShadow = true;
        }
        hall.add(mesh);
      };

      let cursor = minCoord;
      const dadoTop = Math.min(1.55, wallH * 0.26);
      const winTop = Math.max(dadoTop + 1.2, wallH * 0.68);
      for (const p of wPortals) {
        const pStart = Math.max(minCoord, p.center - p.span / 2);
        const pEnd = Math.min(maxCoord, p.center + p.span / 2);
        if (pStart > cursor + 0.1) {
          addSolidPanel(cursor, pStart, 0, dadoTop, false);
          addSolidPanel(cursor, pStart, dadoTop, winTop, true);
          addSolidPanel(cursor, pStart, winTop, wallH, false);
        }
        // Portal bottom apron if raised (e.g. elevated pipe penetration window)
        if (p.yBottom > 0.05) {
          addSolidPanel(pStart, pEnd, 0, p.yBottom, false);
        }
        // Portal lintel above opening
        if (p.yTop < wallH - 0.05) {
          addSolidPanel(pStart, pEnd, p.yTop, wallH, false);
        }
        // Yellow/slate door jamb trim around portal
        const lintel = new THREE.Mesh(
          isHorizontal ? new THREE.BoxGeometry(pEnd - pStart + 0.2, 0.22, 0.32) : new THREE.BoxGeometry(0.32, 0.22, pEnd - pStart + 0.2),
          craneYellowMat
        );
        lintel.position.set(isHorizontal ? (pStart + pEnd) / 2 : wallPos, p.yTop, isHorizontal ? wallPos : (pStart + pEnd) / 2);
        hall.add(lintel);
        cursor = pEnd;
      }
      if (cursor < maxCoord - 0.1) {
        addSolidPanel(cursor, maxCoord, 0, dadoTop, false);
        addSolidPanel(cursor, maxCoord, dadoTop, winTop, true);
        addSolidPanel(cursor, maxCoord, winTop, wallH, false);
      }
    };

    addWallSegments('north', zMin, xMin, xMax);
    addWallSegments('south', zMax, xMin, xMax);
    addWallSegments('west', xMin, zMin, zMax);
    addWallSegments('east', xMax, zMin, zMax);

    // Internal Section Dividers (e.g., Pump vs Compressor Fire-Wall, SCADA vs MCC glass wall)
    interiorDividers.forEach((div) => {
      const len = div.max - div.min;
      const mid = (div.min + div.max) / 2;
      const isX = div.x !== undefined;
      const wall = new THREE.Mesh(
        isX ? new THREE.BoxGeometry(0.14, div.height, len) : new THREE.BoxGeometry(len, div.height, 0.14),
        glassMat
      );
      wall.position.set(isX ? div.x! : mid, div.height / 2, isX ? mid : div.z!);
      const base = new THREE.Mesh(
        isX ? new THREE.BoxGeometry(0.18, 1.15, len) : new THREE.BoxGeometry(len, 1.15, 0.18),
        dadoMat
      );
      base.position.set(isX ? div.x! : mid, 0.575, isX ? mid : div.z!);
      hall.add(wall, base);
    });

    // Architectural Fascia & Accent Band around Roof Eave
    const accentMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.4, metalness: 0.35 });
    [zMin, zMax].forEach((z) => {
      const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 0.28, 0.36), accentMat);
      band.position.set(cx, wallH + 0.08, z);
      hall.add(band);
    });
    [xMin, xMax].forEach((x) => {
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, d + 0.5), accentMat);
      band.position.set(x, wallH + 0.08, cz);
      hall.add(band);
    });

    // Building Exterior Identification Fascia Signboard (Facing South + West)
    const signTex = createSignTexture(title, '#0f172a', '#f8fafc');
    const signBoard = new THREE.Mesh(
      new THREE.PlaneGeometry(Math.min(w * 0.72, 16.0), 1.35),
      new THREE.MeshBasicMaterial({ map: signTex })
    );
    signBoard.position.set(cx, wallH - 0.55, zMax + 0.22);
    hall.add(signBoard);

    // Closed Structural Roof Assembly (Trusses + Eave Aprons + Rooftop HVAC + Toggleable Skylights)
    const roofGroup = new THREE.Group();
    const eaveOverhang = 0.45;
    const roofW = w + eaveOverhang * 2;
    const roofD = d + eaveOverhang * 2;

    // Steel trusses spanning roof every bay
    for (let x = xMin + 3; x <= xMax - 2.5; x += 6.2) {
      const chord = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.26, d), steelMat);
      chord.position.set(x, wallH - 0.2, cz);
      roofGroup.add(chord);
    }

    // Perimeter opaque corrugated standing-seam eave trim + center structural ridge
    const eaveStripD = Math.min(2.2, d * 0.18);
    [-1, 1].forEach((side) => {
      const rimZ = new THREE.Mesh(new THREE.BoxGeometry(roofW, 0.16, eaveStripD), roofTrimMat);
      rimZ.position.set(cx, wallH + 0.28, cz + side * (roofD / 2 - eaveStripD / 2));
      rimZ.castShadow = true;
      solidRoofPanels.push(rimZ);
      roofGroup.add(rimZ);
    });
    const ridgeSpine = new THREE.Mesh(new THREE.BoxGeometry(roofW, 0.24, Math.min(2.0, d * 0.14)), roofTrimMat);
    ridgeSpine.position.set(cx, wallH + 0.36, cz);
    ridgeSpine.castShadow = true;
    solidRoofPanels.push(ridgeSpine);
    roofGroup.add(ridgeSpine);

    // Rooftop Industrial HVAC / Exhaust Fans on ridge
    const hvacCount = Math.max(2, Math.round(w / 10));
    for (let i = 0; i < hvacCount; i++) {
      const hx = xMin + ((i + 0.5) / hvacCount) * w;
      const unit = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.85, 1.4), dadoMat);
      unit.position.set(hx, wallH + 0.82, cz);
      unit.castShadow = true;
      const louver = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.35, 14), darkSteelMat);
      louver.position.set(hx, wallH + 1.35, cz);
      roofGroup.add(unit, louver);
    }

    // Translucent Skylight / Solid Corrugated Roof Bays (toggled cleanly by setRoofMode)
    const innerSpanZ = roofD - eaveStripD * 2;
    const halfBayZ = Math.max(1.0, (innerSpanZ - Math.min(2.0, d * 0.14)) / 2);
    const bayOffsetZ = Math.min(2.0, d * 0.14) / 2 + halfBayZ / 2;
    const panelStepX = (roofW - 1.6) / skylightCols;

    [-1, 1].forEach((zSide) => {
      for (let i = 0; i < skylightCols; i++) {
        const px = cx - (roofW - 1.6) / 2 + (i + 0.5) * panelStepX;
        const sky = new THREE.Mesh(
          new THREE.BoxGeometry(panelStepX - 0.32, 0.08, halfBayZ - 0.24),
          skylightMat.clone()
        );
        sky.position.set(px, wallH + 0.26, cz + zSide * bayOffsetZ);
        skylightRoofPanels.push(sky);
        roofGroup.add(sky);

        // Steel purlin mullion rib between skylight bays
        if (i > 0) {
          const rib = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, halfBayZ), roofTrimMat);
          rib.position.set(px - panelStepX / 2, wallH + 0.28, cz + zSide * bayOffsetZ);
          roofGroup.add(rib);
        }
      }
    });

    roofDeckGroups.push(roofGroup);
    hall.add(roofGroup);
    scene.add(hall);
  };

  // --- BUILDING A: Enclosed Packaging, Conveyor, Robotics & High-Bay AS/RS (X: 12.5..45.5, Z: -26.5..23.5, H: 9.8) ---
  buildEnclosedHall({
    title: 'BLDG A · PACKAGING, ROBOTICS & HIGH-BAY AS/RS',
    xMin: 12.5,
    xMax: 45.5,
    zMin: -26.5,
    zMax: 23.5,
    wallH: 9.8,
    accentHex: '#7c3aed',
    skylightCols: 5,
    portals: [
      { wall: 'west', center: -1.6, span: 4.4, yBottom: 2.8, yTop: 6.2 }, // Elevated Silo Chute & Air Bridge sleeve
      { wall: 'west', center: 14.6, span: 4.4, yBottom: 0.0, yTop: 4.4 }, // AGV-01 Entry Shutter Arch
      { wall: 'east', center: 3.0, span: 5.2, yBottom: 0.0, yTop: 4.8 }, // Shipping Dock Leveler DCK-01
    ],
    interiorDividers: [{ z: -8.0, min: 13.5, max: 35.0, height: 3.0 }],
  });

  // --- BUILDING B: Enclosed Pump, HX & Compression Hall (X: -43.0..10.2, Z: 1.0..12.5, H: 7.2) ---
  buildEnclosedHall({
    title: 'BLDG B · PUMPS, HEAT EXCHANGER & COMPRESSOR HALL',
    xMin: -43.0,
    xMax: 10.2,
    zMin: 1.0,
    zMax: 12.5,
    wallH: 7.2,
    accentHex: '#0284c7',
    skylightCols: 6,
    portals: [
      { wall: 'north', center: -29.0, span: 20.0, yBottom: 2.4, yTop: 5.8 }, // Overhead pipe rack entry Pump Wing
      { wall: 'north', center: -3.5, span: 20.0, yBottom: 2.4, yTop: 5.8 }, // Overhead pipe rack entry Compressor Wing
      { wall: 'south', center: -29.0, span: 3.4, yBottom: 0.0, yTop: 3.4 }, // Pump bay roll-up maintenance door
      { wall: 'south', center: -3.0, span: 3.4, yBottom: 0.0, yTop: 3.4 }, // Compressor bay roll-up maintenance door
    ],
    interiorDividers: [{ x: -15.0, min: 1.2, max: 12.3, height: 6.5 }],
  });

  // --- BUILDING C: Enclosed SCADA Control Center & 11kV MCC Substation (X: -42.5..-5.5, Z: 17.4..25.2, H: 5.2) ---
  buildEnclosedHall({
    title: 'BLDG C · SCADA CONTROL ROOM & 11KV MCC SUBSTATION',
    xMin: -42.5,
    xMax: -5.5,
    zMin: 17.4,
    zMax: 25.2,
    wallH: 5.2,
    accentHex: '#e11d48',
    skylightCols: 4,
    portals: [
      { wall: 'north', center: -24.0, span: 3.2, yBottom: 0.0, yTop: 3.0 }, // Control Room Corridor Entry
    ],
    interiorDividers: [{ x: -28.0, min: 17.6, max: 25.0, height: 4.8 }],
  });

  // Outdoor vs Indoor Security Chain-Link / Bollard Barrier at Z = -0.3 (X = -43.5..+10.5)
  const fencePostMat = darkSteelMat;
  for (let fx = -43.0; fx <= 10.0; fx += 4.5) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.5, 8), fencePostMat);
    post.position.set(fx, 0.75, -0.3);
    scene.add(post);
  }
  [0.65, 1.35].forEach((ry) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(53.5, 0.06, 0.06), craneYellowMat);
    rail.position.set(-16.5, ry, -0.3);
    scene.add(rail);
  });

  // High-Bay Overhead Bridge Crane inside Building A North-Center Warehouse (X = 14.2..43.8, Z = -24.5..-9.0)
  const railSpanZ = 16.5;
  const railCenterZ = -16.75;
  [14.2, 43.8].forEach((rx) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, railSpanZ + 1.0), darkSteelMat);
    rail.position.set(rx, 7.75, railCenterZ);
    scene.add(rail);
  });

  const bridgeCrane = new THREE.Group();
  bridgeCrane.position.set(29.0, 8.15, railCenterZ);
  const girderSpanX = 29.6;
  [-0.36, 0.36].forEach((gz) => {
    const girder = new THREE.Mesh(new THREE.BoxGeometry(girderSpanX, 0.52, 0.42), craneYellowMat);
    girder.position.z = gz;
    girder.castShadow = true;
    bridgeCrane.add(girder);
  });
  const hoistTrolley = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.72, 1.35), darkSteelMat);
  hoistTrolley.position.set(0, 0.12, 0);
  const hoistCable = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.35, 8), darkSteelMat);
  hoistCable.position.set(0, -1.25, 0);
  const hookBlock = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.34, 0.3), craneYellowMat);
  hookBlock.position.set(0, -2.45, 0);
  const spreaderBar = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.1, 0.16), craneYellowMat);
  spreaderBar.position.set(0, -2.72, 0);
  const woodMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.75 });
  const wrapMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.42, metalness: 0.2 });
  const cranePallet = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.15, 1.2), woodMat);
  cranePallet.position.set(0, -3.55, 0);
  cranePallet.castShadow = true;
  const craneCrate = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.75, 1.0), wrapMat);
  craneCrate.position.set(0, -3.12, 0);
  craneCrate.castShadow = true;
  [-0.58, 0.58].forEach((sx) => {
    const sling = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.92, 6), darkSteelMat);
    sling.position.set(sx, -3.12, 0);
    sling.rotation.z = sx > 0 ? 0.15 : -0.15;
    bridgeCrane.add(sling);
  });
  bridgeCrane.add(hoistTrolley, hoistCable, hookBlock, spreaderBar, cranePallet, craneCrate);
  scene.add(bridgeCrane);

  // Elevated Pipe Rack H-Bents spanning Outdoor Yard -> Building B (Z = -2.6..-1.0, X = -39..+11) & Silo Feed Stanchions (X = 10.2)
  const bentXs = [-38.0, -32.5, -26.5, -20.5, -14.5, -8.5, -2.5, 3.5, 9.5];
  bentXs.forEach((bx) => {
    [-2.7, -1.3].forEach((bz) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.2, 5.4, 0.2), darkSteelMat);
      post.position.set(bx, 2.7, bz);
      post.castShadow = true;
      scene.add(post);
    });
    [3.8, 4.45, 5.1].forEach((by) => {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.16, 1.75), steelMat);
      beam.position.set(bx, by, -2.0);
      scene.add(beam);
    });
  });
  [-2.7, -1.3].forEach((bz) => {
    const stringer = new THREE.Mesh(new THREE.BoxGeometry(52.0, 0.16, 0.16), steelMat);
    stringer.position.set(-14.0, 4.15, bz);
    scene.add(stringer);
  });
  // Stanchions supporting overhead Silo -> PKG-801 Bridge along X = 9.5..12.5
  [-21.5, -15.8, -10.0, -2.0].forEach((sz) => {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.22, 4.9, 0.22), darkSteelMat);
    col.position.set(10.0, 2.45, sz);
    col.castShadow = true;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.18, 0.22), steelMat);
    arm.position.set(9.0, 4.5, sz);
    scene.add(col, arm);
  });

  // Toggleable Roof Display Mode helper
  let currentRoofMode: RoofMode = 'skylight';
  const setRoofMode = (mode: RoofMode) => {
    currentRoofMode = mode;
    const isVisible = mode !== 'open';
    roofDeckGroups.forEach((rg) => {
      rg.visible = isVisible;
    });
    skylightRoofPanels.forEach((mesh) => {
      const mat = mesh.material as THREE.MeshPhysicalMaterial;
      if (mode === 'closed') {
        mat.transparent = false;
        mat.opacity = 1.0;
        mat.depthWrite = true;
        mat.color.setHex(0x64748b);
        mat.roughness = 0.55;
      } else {
        mat.transparent = true;
        mat.opacity = 0.22;
        mat.depthWrite = false;
        mat.color.setHex(0xe0f2fe);
        mat.roughness = 0.15;
      }
      mat.needsUpdate = true;
    });
  };
  setRoofMode('skylight');

  return { bridgeCrane, setRoofMode, initialRoofMode: currentRoofMode };
}

function buildEngineeredColumn(spec: FactoryAssetSpec): AnimatedAssetHandle {
  const group = new THREE.Group();
  group.position.set(spec.position[0], 0, spec.position[2]);

  const silverMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.72, roughness: 0.28 });
  const darkBandMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6, roughness: 0.4 });
  const yellowRailMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35, metalness: 0.25 });

  // Octagonal concrete skirt base
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.65, 1.2, 16), darkBandMat);
  skirt.position.y = 0.6;
  group.add(skirt);

  // Main Column Shell + Upper Section + Dome Head
  const lowerDrum = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 5.4, 32), silverMat);
  lowerDrum.position.y = 3.9;
  const upperDrum = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.25, 3.8, 32), silverMat);
  upperDrum.position.y = 8.5;
  const domeHead = new THREE.Mesh(
    new THREE.SphereGeometry(1.02, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2),
    silverMat
  );
  domeHead.position.y = 10.4;
  group.add(lowerDrum, upperDrum, domeHead);

  // Stiffening flange rings & 3 circular inspection catwalk decks with yellow handrails
  [3.2, 6.2, 9.0].forEach((py, idx) => {
    const rad = idx === 2 ? 1.55 : 1.8;
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, 0.12, 24), darkBandMat);
    deck.position.y = py;
    const railRing = new THREE.Mesh(new THREE.TorusGeometry(rad - 0.05, 0.045, 8, 28), yellowRailMat);
    railRing.rotation.x = Math.PI / 2;
    railRing.position.y = py + 0.85;
    group.add(deck, railRing);
  });

  // Side Reboiler Heat Exchanger horizontal vessel cleanly mounted beside base
  const reboiler = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 2.8, 20), silverMat);
  reboiler.rotation.z = Math.PI / 2;
  reboiler.position.set(1.9, 1.1, 0);
  const reboilerStand = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.85, 0.7), darkBandMat);
  reboilerStand.position.set(1.9, 0.42, 0);
  group.add(reboiler, reboilerStand);

  tagInteractive(group, spec.id);
  return {
    spec,
    group,
    rotors: [],
    armJoints: [],
    wheels: [],
    steamPuffs: [],
    centerWorld: new THREE.Vector3(spec.position[0], 5.2, spec.position[2]),
    topWorld: new THREE.Vector3(spec.position[0], 11.4, spec.position[2])
  };
}

function buildEngineeredCoolingTower(spec: FactoryAssetSpec): AnimatedAssetHandle {
  const group = new THREE.Group();
  group.position.set(spec.position[0], 0, spec.position[2]);

  const shellMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.28, roughness: 0.42 });
  const louverMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.45, roughness: 0.5 });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, metalness: 0.35, roughness: 0.35 });
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.65, roughness: 0.3 });

  // Deep water basin
  const basin = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.5, 3.0), louverMat);
  basin.position.y = 0.25;
  group.add(basin);

  const rotors: THREE.Object3D[] = [];
  const steamPuffs: THREE.Mesh[] = [];

  [-1.3, 1.3].forEach((cx) => {
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.35, 3.2, 2.7), shellMat);
    body.position.set(cx, 2.1, 0);
    group.add(body);

    // Side air intake louvers
    for (let ly = 0.9; ly <= 2.9; ly += 0.42) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.08, 2.8), louverMat);
      slat.position.set(cx, ly, 0);
      group.add(slat);
    }

    // Blue top header collar + Fan Stack Cowl
    const collar = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.24, 2.8), frameMat);
    collar.position.set(cx, 3.8, 0);
    const shroud = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.85, 24, 1, true), shellMat);
    shroud.material.side = THREE.DoubleSide;
    shroud.position.set(cx, 4.3, 0);
    group.add(collar, shroud);

    // 6-Blade Spinning Extraction Fan Rotor
    const fanHub = new THREE.Group();
    fanHub.position.set(cx, 4.15, 0);
    const centerCap = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.16, 12), bladeMat);
    fanHub.add(centerCap);
    for (let b = 0; b < 6; b++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.03, 0.18), bladeMat);
      const angle = (b / 6) * Math.PI * 2;
      blade.position.set(Math.cos(angle) * 0.44, 0, Math.sin(angle) * 0.44);
      blade.rotation.y = -angle;
      blade.rotation.x = 0.35;
      fanHub.add(blade);
    }
    group.add(fanHub);
    rotors.push(fanHub);

    // Soft rising vapor/steam plumes
    for (let s = 0; s < 3; s++) {
      const puff = new THREE.Mesh(
        new THREE.SphereGeometry(0.32 + s * 0.08, 12, 10),
        new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.38 })
      );
      puff.position.set(cx, 4.8 + s * 0.65, 0);
      puff.userData.baseX = cx;
      puff.userData.phase = s * 2.1 + (cx > 0 ? 1.0 : 0);
      group.add(puff);
      steamPuffs.push(puff);
    }
  });

  tagInteractive(group, spec.id);
  return {
    spec,
    group,
    rotors,
    armJoints: [],
    wheels: [],
    steamPuffs,
    centerWorld: new THREE.Vector3(spec.position[0], 2.5, spec.position[2]),
    topWorld: new THREE.Vector3(spec.position[0], 5.1, spec.position[2])
  };
}

function buildEngineeredFlare(spec: FactoryAssetSpec): AnimatedAssetHandle {
  const group = new THREE.Group();
  group.position.set(spec.position[0], 0, spec.position[2]);

  const stackMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.7, roughness: 0.35 });
  const redBandMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 });
  const whiteBandMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });

  const basePed = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.85, 0.9, 16), stackMat);
  basePed.position.y = 0.45;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.46, 9.8, 20), stackMat);
  shaft.position.y = 5.3;
  const redTop = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.25, 0.7, 16), redBandMat);
  redTop.position.y = 10.55;
  const whiteTop = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.23, 0.65, 16), whiteBandMat);
  whiteTop.position.y = 11.2;

  const flameMesh = new THREE.Mesh(
    new THREE.ConeGeometry(0.32, 1.15, 12),
    new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.85 })
  );
  flameMesh.position.y = 12.0;

  group.add(basePed, shaft, redTop, whiteTop, flameMesh);
  tagInteractive(group, spec.id);
  return {
    spec,
    group,
    rotors: [],
    armJoints: [],
    wheels: [],
    steamPuffs: [],
    flameMesh,
    centerWorld: new THREE.Vector3(spec.position[0], 6.0, spec.position[2]),
    topWorld: new THREE.Vector3(spec.position[0], 12.6, spec.position[2])
  };
}

function buildEngineeredControlRoom(spec: FactoryAssetSpec): AnimatedAssetHandle {
  const group = new THREE.Group();
  group.position.set(spec.position[0], 0, spec.position[2]);

  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.42, metalness: 0.14 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.55 });
  const safetyMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.25 });
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.4, metalness: 0.6 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0ea5e9,
    transparent: true,
    opacity: 0.48,
    roughness: 0.12,
    metalness: 0.2
  });

  // Main insulated modular structure
  const body = new THREE.Mesh(new THREE.BoxGeometry(6.4, 3.2, 3.6), wallMat);
  body.position.y = 1.6;
  const plinthBase = new THREE.Mesh(new THREE.BoxGeometry(6.55, 0.18, 3.75), trimMat);
  plinthBase.position.y = 0.09;
  const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(6.65, 0.28, 3.85), trimMat);
  roofTrim.position.y = 3.34;

  // Panoramic North & South Observation Windows with mullions
  const glassFront = new THREE.Mesh(new THREE.BoxGeometry(5.4, 1.4, 0.12), glassMat);
  glassFront.position.set(0, 1.9, -1.78);
  const glassSouth = new THREE.Mesh(new THREE.BoxGeometry(4.8, 1.35, 0.12), glassMat);
  glassSouth.position.set(-0.3, 1.9, 1.78);
  [-2.2, 0.0, 2.2].forEach((mx) => {
    const mullionN = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.48, 0.16), trimMat);
    mullionN.position.set(mx, 1.9, -1.79);
    const mullionS = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.42, 0.16), trimMat);
    mullionS.position.set(mx - 0.25, 1.9, 1.79);
    group.add(mullionN, mullionS);
  });

  // Architectural Signboard along South & North Roof Fascia
  const signTex = buildRoadTexture(512, 72, (ctx, w, h) => {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(0, h - 8, w, 8);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 26px Inter, sans-serif';
    ctx.fillText('SCADA CONTROL CENTER · CTRL-900', 22, 44);
  });
  const signSouth = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 0.52), new THREE.MeshBasicMaterial({ map: signTex }));
  signSouth.position.set(0, 2.95, 1.82);
  const signNorth = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 0.52), new THREE.MeshBasicMaterial({ map: signTex }));
  signNorth.position.set(0, 2.95, -1.82);
  signNorth.rotation.y = Math.PI;

  // East Personnel Security Entrance Door + Awning Canopy + Yellow Guard Bollards
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.15, 1.05), doorMat);
  door.position.set(3.2, 1.12, 0.35);
  const doorAwning = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.1, 1.55), trimMat);
  doorAwning.position.set(3.6, 2.38, 0.35);
  const stepPad = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.12, 1.65), trimMat);
  stepPad.position.set(3.65, 0.06, 0.35);
  [-0.55, 1.25].forEach((bz) => {
    const bol = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.95, 10), safetyMat);
    bol.position.set(3.85, 0.48, bz);
    group.add(bol);
  });

  // Exterior Cable Conduit Riser on West Wall
  const conduitBox = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.4, 0.9), trimMat);
  conduitBox.position.set(-3.26, 1.35, 0);

  // Rooftop HVAC Chiller Boxes
  const hvac1 = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.55, 1.1), trimMat);
  hvac1.position.set(-1.5, 3.72, 0.2);
  const hvac2 = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.55, 1.1), trimMat);
  hvac2.position.set(1.5, 3.72, 0.2);
  // Illuminated internal SCADA wall screen visible behind glass
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(4.2, 1.0),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
  );
  screen.position.set(0, 1.95, 0.0);

  group.add(
    body, plinthBase, roofTrim, glassFront, glassSouth,
    signSouth, signNorth, door, doorAwning, stepPad, conduitBox,
    hvac1, hvac2, screen
  );
  tagInteractive(group, spec.id);
  return {
    spec,
    group,
    rotors: [],
    armJoints: [],
    wheels: [],
    steamPuffs: [],
    centerWorld: new THREE.Vector3(spec.position[0], 2.0, spec.position[2]),
    topWorld: new THREE.Vector3(spec.position[0], 4.2, spec.position[2])
  };
}

function buildEngineeredSwitchgear(spec: FactoryAssetSpec): AnimatedAssetHandle {
  const group = new THREE.Group();
  group.position.set(spec.position[0], 0, spec.position[2]);

  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.55, roughness: 0.35 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.35 });
  const copperMat = new THREE.MeshStandardMaterial({ color: 0xb45309, metalness: 0.8, roughness: 0.25 });
  const greenLed = new THREE.MeshBasicMaterial({ color: 0x10b981 });
  const amberWarn = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.3 });

  // Steel base skid
  const skid = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.16, 1.45), darkMat);
  skid.position.y = 0.08;
  group.add(skid);

  // Twin industrial NEMA switchgear doors
  const cabinet = new THREE.Mesh(new THREE.BoxGeometry(2.15, 1.85, 1.3), bodyMat);
  cabinet.position.y = 1.08;
  group.add(cabinet);

  // Side radiator fins & top trim hood
  const hood = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.14, 1.38), darkMat);
  hood.position.y = 2.05;
  group.add(hood);

  // Safety hazard stripe & telemetry indicator bar on North face (-Z facing aisle)
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.09, 0.04), amberWarn);
  stripe.position.set(0, 1.72, -0.66);
  const meter = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.05), greenLed);
  meter.position.set(-0.55, 1.45, -0.66);
  group.add(stripe, meter);

  // 3 HV Ceramic/Copper Porcelain Bushings on top
  [-0.55, 0, 0.55].forEach((bx) => {
    const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.36, 12), copperMat);
    ins.position.set(bx, 2.28, 0);
    group.add(ins);
  });

  tagInteractive(group, spec.id);
  return {
    spec,
    group,
    rotors: [],
    armJoints: [],
    wheels: [],
    steamPuffs: [],
    centerWorld: new THREE.Vector3(spec.position[0], 1.2, spec.position[2]),
    topWorld: new THREE.Vector3(spec.position[0], 2.55, spec.position[2])
  };
}

function buildEngineeredTank(spec: FactoryAssetSpec): AnimatedAssetHandle {
  const group = new THREE.Group();
  group.position.set(spec.position[0], 0, spec.position[2]);

  const shellMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.45, roughness: 0.3 });
  const ringMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.35 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35, metalness: 0.2 });
  const levelMat = new THREE.MeshBasicMaterial({ color: 0x0ea5e9 });

  const basePad = new THREE.Mesh(new THREE.CylinderGeometry(1.68, 1.78, 0.26, 28), ringMat);
  basePad.position.y = 0.13;
  const tankBody = new THREE.Mesh(new THREE.CylinderGeometry(1.48, 1.48, 2.85, 32), shellMat);
  tankBody.position.y = 1.68;
  const domeRoof = new THREE.Mesh(new THREE.ConeGeometry(1.52, 0.68, 32), shellMat);
  domeRoof.position.y = 3.44;

  // Stiffening steel rings & top perimeter safety rail
  [0.75, 1.85, 2.98].forEach((ry) => {
    const band = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.04, 8, 32), ringMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = ry;
    group.add(band);
  });
  const topRail = new THREE.Mesh(new THREE.TorusGeometry(1.32, 0.04, 8, 28), railMat);
  topRail.rotation.x = Math.PI / 2;
  topRail.position.y = 3.75;
  const ventCap = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.34, 14), ringMat);
  ventCap.position.y = 3.88;

  // Vertical sight-level telemetry gauge & discharge manifold stub
  const gaugeBacking = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.1, 0.12), ringMat);
  gaugeBacking.position.set(0, 1.65, 1.48);
  const gaugeFluid = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.75, 0.14), levelMat);
  gaugeFluid.position.set(0, 1.52, 1.5);
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.55, 12), ringMat);
  nozzle.rotation.x = Math.PI / 2;
  nozzle.position.set(0, 0.62, 1.68);

  group.add(basePad, tankBody, domeRoof, topRail, ventCap, gaugeBacking, gaugeFluid, nozzle);
  tagInteractive(group, spec.id);
  return {
    spec,
    group,
    rotors: [],
    armJoints: [],
    wheels: [],
    steamPuffs: [],
    centerWorld: new THREE.Vector3(spec.position[0], 1.9, spec.position[2]),
    topWorld: new THREE.Vector3(spec.position[0], 4.25, spec.position[2])
  };
}

function buildEngineeredEsdPanel(spec: FactoryAssetSpec): AnimatedAssetHandle {
  const group = new THREE.Group();
  group.position.set(spec.position[0], 0, spec.position[2]);

  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6, roughness: 0.35 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35, metalness: 0.2 });
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35, metalness: 0.2 });
  const screenMat = new THREE.MeshBasicMaterial({ color: 0x10b981 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.18, 1.15), darkMat);
  base.position.y = 0.09;
  const cabinet = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.72, 0.92), darkMat);
  cabinet.position.y = 1.04;
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.14, 1.04), yellowMat);
  hood.position.y = 1.95;

  // Dual red E-Stop mushroom actuators & SIL-3 live status indicator
  [-0.36, 0.36].forEach((bx) => {
    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.08), yellowMat);
    collar.position.set(bx, 1.12, -0.47);
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.12, 16), redMat);
    btn.rotation.x = Math.PI / 2;
    btn.position.set(bx, 1.12, -0.53);
    group.add(collar, btn);
  });
  const mimicScreen = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.36, 0.05), screenMat);
  mimicScreen.position.set(0, 1.54, -0.47);
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.22, 14), redMat);
  beacon.position.set(0, 2.12, 0);

  group.add(base, cabinet, hood, mimicScreen, beacon);
  tagInteractive(group, spec.id);
  return {
    spec,
    group,
    rotors: [],
    armJoints: [],
    wheels: [],
    steamPuffs: [],
    centerWorld: new THREE.Vector3(spec.position[0], 1.15, spec.position[2]),
    topWorld: new THREE.Vector3(spec.position[0], 2.45, spec.position[2])
  };
}

function buildEngineeredPumpSkid(spec: FactoryAssetSpec): AnimatedAssetHandle {
  const group = new THREE.Group();
  group.position.set(spec.position[0], 0, spec.position[2]);

  const skidMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.72, roughness: 0.34 });
  const pumpMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.58, roughness: 0.28 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.78, roughness: 0.24 });
  const guardMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.22 });
  const valveMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35, metalness: 0.3 });

  // Structural carbon-steel skid frame & corner mounting pads
  const basePlate = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.16, 1.65), skidMat);
  basePlate.position.y = 0.08;
  group.add(basePlate);
  [[-1.05, -0.7], [1.05, -0.7], [-1.05, 0.7], [1.05, 0.7]].forEach(([px, pz]) => {
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.08, 12), guardMat);
    bolt.position.set(px, 0.2, pz);
    group.add(bolt);
  });

  // Left: TEFC Finned Electric Drive Motor
  const motorBody = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.74, 20), skidMat);
  motorBody.rotation.z = Math.PI / 2;
  motorBody.position.set(-0.62, 0.62, 0.22);
  const motorFeet = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.24, 0.48), skidMat);
  motorFeet.position.set(-0.62, 0.28, 0.22);
  const junctionBox = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.22, 0.2), pumpMat);
  junctionBox.position.set(-0.62, 0.98, 0.22);
  group.add(motorBody, motorFeet, junctionBox);

  // Exposed rotating drive shaft + fluted coupler inside safety-yellow coupling guard
  const shaftCoupler = new THREE.Group();
  shaftCoupler.position.set(-0.08, 0.62, 0.22);
  const shaftRod = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.44, 14), steelMat);
  shaftRod.rotation.z = Math.PI / 2;
  const splineHub = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.18), steelMat);
  shaftCoupler.add(shaftRod, splineHub);
  group.add(shaftCoupler);

  const couplerArch = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.22, 16, 1, true, 0, Math.PI), guardMat);
  couplerArch.rotation.z = Math.PI / 2;
  couplerArch.position.set(-0.08, 0.65, 0.22);
  couplerArch.material.side = THREE.DoubleSide;
  group.add(couplerArch);

  // Center-Right: Industrial ANSI Centrifugal Pump Volute + Suction/Discharge Manifold
  const volute = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.34, 24), pumpMat);
  volute.rotation.z = Math.PI / 2;
  volute.position.set(0.32, 0.64, 0.22);
  const pumpBase = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.46), skidMat);
  pumpBase.position.set(0.32, 0.28, 0.22);
  const dischargePipe = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.72, 16), steelMat);
  dischargePipe.position.set(0.32, 1.18, 0.22);
  const dischargeFlange = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.07, 16), skidMat);
  dischargeFlange.position.set(0.32, 1.54, 0.22);
  const valveWheel = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.028, 8, 18), valveMat);
  valveWheel.position.set(0.56, 1.24, 0.22);
  valveWheel.rotation.y = Math.PI / 2;
  group.add(volute, pumpBase, dischargePipe, dischargeFlange, valveWheel);

  // Rear: Stainless Condensate Receiver Vessel & Analog Pressure Gauge
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 1.05, 22), steelMat);
  drum.position.set(-0.42, 0.76, -0.38);
  const drumDome = new THREE.Mesh(new THREE.SphereGeometry(0.34, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2), pumpMat);
  drumDome.position.set(-0.42, 1.28, -0.38);
  const crossPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.72, 14), steelMat);
  crossPipe.rotation.x = Math.PI / 2;
  crossPipe.position.set(0.32, 0.64, -0.14);
  const gaugeHead = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.06, 16), guardMat);
  gaugeHead.rotation.x = Math.PI / 2;
  gaugeHead.position.set(0.75, 1.15, -0.36);
  const gaugeStem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.9, 8), skidMat);
  gaugeStem.position.set(0.75, 0.62, -0.36);
  group.add(drum, drumDome, crossPipe, gaugeHead, gaugeStem);

  tagInteractive(group, spec.id);
  return {
    spec,
    group,
    rotors: [shaftCoupler],
    armJoints: [],
    wheels: [],
    steamPuffs: [],
    centerWorld: new THREE.Vector3(spec.position[0], 0.85, spec.position[2]),
    topWorld: new THREE.Vector3(spec.position[0], 1.95, spec.position[2])
  };
}

export function buildOrthogonalPipes(scene: THREE.Scene, routes: PipeRouteSpec[]): FlowBead[] {
  const beads: FlowBead[] = [];
  const flangeMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8, roughness: 0.25 });
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.08, roughness: 0.85 });
  const stanchionMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.65, roughness: 0.35 });

  // Footprints to avoid dropping stanchion legs directly into major equipment, halls, or driveways
  const keepClear: Array<[number, number, number]> = [
    [-33.5, -16.5, 3.0], [-26.5, -16.5, 3.0], [-40.5, -14.5, 2.8], [-17.0, -12.5, 3.0],
    [-11.0, -14.5, 3.2], [-14.5, -21.0, 3.4], [-4.2, -13.5, 3.2], [1.8, -20.5, 3.2],
    [7.6, -21.5, 2.8], [7.6, -15.8, 2.8], [7.6, -10.0, 2.8]
  ];
  const isClearSpot = (x: number, z: number) => {
    if (z > 12.4 && z < 17.3) return false; // Never block AGV E-W Highway
    if (x > 12.2) return false; // Never drop outdoor stanchions inside Building A Packaging/Warehouse
    if (z > 0.8 && z < 12.6) return false; // Never drop pipe stanchions inside Building B floor walkways
    return keepClear.every(([kx, kz, r]) => Math.hypot(x - kx, z - kz) > r);
  };

  routes.forEach((route) => {
    const mat = new THREE.MeshStandardMaterial({
      color: route.color,
      metalness: 0.52,
      roughness: 0.28
    });
    const pts = route.points.map(([x, y, z]) => new THREE.Vector3(x, y, z));
    const cumDist: number[] = [0];
    let totalDist = 0;

    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const len = a.distanceTo(b);
      totalDist += len;
      cumDist.push(totalDist);
      if (len < 0.02) continue;

      const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
      const cyl = new THREE.Mesh(
        new THREE.CylinderGeometry(route.radius, route.radius, len, 14),
        mat
      );
      cyl.position.copy(mid);
      cyl.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        new THREE.Vector3().subVectors(b, a).normalize()
      );
      cyl.castShadow = true;
      cyl.receiveShadow = true;
      scene.add(cyl);

      // Machined elbow sphere joint at intermediate corners
      if (i > 0) {
        const elbow = new THREE.Mesh(new THREE.SphereGeometry(route.radius * 1.18, 12, 12), mat);
        elbow.position.copy(a);
        scene.add(elbow);
      }

      // Bolted flange collars at segment endpoints & start/exit connections
      if (len > 0.45) {
        const fA = new THREE.Mesh(
          new THREE.CylinderGeometry(route.radius * 1.48, route.radius * 1.48, 0.08, 14),
          flangeMat
        );
        fA.position.copy(a).lerp(b, i === 0 ? 0.04 : 0.08);
        fA.quaternion.copy(cyl.quaternion);
        scene.add(fA);

        if (i === pts.length - 2 || len > 5.0) {
          const fB = new THREE.Mesh(
            new THREE.CylinderGeometry(route.radius * 1.48, route.radius * 1.48, 0.08, 14),
            flangeMat
          );
          fB.position.copy(a).lerp(b, i === pts.length - 2 ? 0.96 : 0.92);
          fB.quaternion.copy(cyl.quaternion);
          scene.add(fB);
        }
      }

      // Ground concrete sleepers under low horizontal process pipe runs
      const isHoriz = Math.abs(a.y - b.y) < 0.05;
      if (isHoriz && a.y > 0.14 && a.y < 0.72 && len > 0.85) {
        const sleeperH = Math.max(0.08, a.y - route.radius);
        const yaw = Math.atan2(b.x - a.x, b.z - a.z);
        const count = Math.max(1, Math.floor(len / 3.2));
        for (let s = 1; s <= count; s++) {
          const t = s / (count + 1);
          const pos = new THREE.Vector3().lerpVectors(a, b, t);
          if (!isClearSpot(pos.x, pos.z)) continue;
          const sleeper = new THREE.Mesh(new THREE.BoxGeometry(0.56, sleeperH, 0.26), concreteMat);
          sleeper.position.set(pos.x, sleeperH / 2, pos.z);
          sleeper.rotation.y = yaw;
          sleeper.castShadow = true;
          sleeper.receiveShadow = true;
          scene.add(sleeper);
        }
      }

      // Grounded vertical steel T-stanchions under elevated branches outside the central rack
      if (isHoriz && a.y >= 3.15 && len > 2.0) {
        const yaw = Math.atan2(b.x - a.x, b.z - a.z);
        const postH = Math.max(0.5, a.y - route.radius);
        const count = len > 5.5 ? 2 : 1;
        for (let s = 1; s <= count; s++) {
          const t = s / (count + 1);
          const pos = new THREE.Vector3().lerpVectors(a, b, t);
          const onCentralRack = pos.x >= -39.5 && pos.x <= 11.5 && pos.z >= -3.0 && pos.z <= -0.8;
          if (onCentralRack || !isClearSpot(pos.x, pos.z)) continue;

          const stanchion = new THREE.Group();
          stanchion.position.set(pos.x, 0, pos.z);
          stanchion.rotation.y = yaw;
          const base = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.07, 0.38), flangeMat);
          base.position.y = 0.035;
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, postH, 0.11), stanchionMat);
          post.position.y = postH / 2;
          post.castShadow = true;
          const cross = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.1, 0.12), stanchionMat);
          cross.position.y = postH - 0.03;
          stanchion.add(base, post, cross);
          scene.add(stanchion);
        }
      }
    }

    // Animated medium pulse beads flowing along each pipe
    const driverMap: Record<string, string> = {
      TANKER_UNLOAD_LINE: 'MANF_112',
      CRUDE_FEED_LINE: 'PUMP_301A',
      NAPHTHA_PUMP_C_LINE: 'PUMP_301C',
      PUMP_CROSSOVER_MANIFOLD: 'PUMP_301B',
      CHARGE_PREHEAT_LINE: 'BURN_401',
      STEAM_UTILITY_HEADER: 'BOILER_403',
      COOLANT_LOOP_LINE: 'CT_402',
      CHILLED_WATER_SUPPLY: 'COOL_201',
      OVERHEAD_VAPOR_GAS: 'COMPRESSOR_102',
      GAS_SEPARATION_TRAIN: 'COMPRESSOR_102',
      FLUE_CATALYST_HEADER: 'FURNACE_BLOWER_401',
      CATALYST_REGEN_RETURN: 'REACTOR_401',
      FLARE_RELIEF_HEADER: 'CDU_501',
      SILO_FEED_BRIDGE: 'SILO_103',
      INSTRUMENT_AIR_PACKER: 'PKG_801',
      INSTRUMENT_AIR_HEADER: 'COMP_302'
    };
    const driverId = driverMap[route.id] ?? 'PUMP_301A';
    const beadCount = 4;
    for (let k = 0; k < beadCount; k++) {
      const bead = new THREE.Mesh(
        new THREE.SphereGeometry(route.radius * 1.35, 10, 10),
        new THREE.MeshBasicMaterial({ color: route.beadColor })
      );
      scene.add(bead);
      beads.push({
        mesh: bead,
        points: pts,
        cumDist,
        totalDist,
        t: k / beadCount,
        speed: route.speed,
        routeId: route.id,
        driverId
      });
    }
  });

  return beads;
}

export function createConveyorCargo(scene: THREE.Scene): MovingCargoItem[] {
  const cargoItems: MovingCargoItem[] = [];
  const boxColors = [0xd97706, 0x0284c7, 0x475569, 0xb45309];

  // 5 boxes riding smoothly along Conveyor Line 1 -> Line 2 (X = 17.5 .. 25.0 at Z = -2.0)
  for (let i = 0; i < 5; i++) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.36, 0.42),
      new THREE.MeshStandardMaterial({
        color: boxColors[i % boxColors.length],
        roughness: 0.45,
        metalness: 0.1
      })
    );
    mesh.castShadow = true;
    mesh.position.set(17.5, 1.078, -2.0);
    scene.add(mesh);
    cargoItems.push({ mesh, lane: 'X', progress: i / 5, speed: 0.11 });
  }

  // 3 boxes riding flush atop Dispatch Conveyor Line 3 rollers (Z = +0.18 .. +3.42 at X = 28.55)
  for (let i = 0; i < 3; i++) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.36, 0.46),
      new THREE.MeshStandardMaterial({
        color: boxColors[(i + 1) % boxColors.length],
        roughness: 0.45,
        metalness: 0.1
      })
    );
    mesh.castShadow = true;
    mesh.position.set(28.55, 1.078, 0.18);
    scene.add(mesh);
    cargoItems.push({ mesh, lane: 'Z', progress: i / 3, speed: 0.14 });
  }

  return cargoItems;
}

function createSeatedOperator(helmetColor = 0xfacc15, shirtColor = 0xf97316): THREE.Group {
  const op = new THREE.Group();
  const vestMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.55 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.65 });
  const helmMat = new THREE.MeshStandardMaterial({ color: helmetColor, roughness: 0.3, metalness: 0.1 });
  const pantMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });

  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.28), pantMat);
  pelvis.position.set(0, 0.08, 0);
  const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.14, 0.34), pantMat);
  thigh.position.set(0, 0.07, 0.22);
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.15, 0.44, 12), vestMat);
  torso.position.set(0, 0.38, -0.02);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 12), skinMat);
  head.position.set(0, 0.71, 0);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.125, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), helmMat);
  helmet.position.set(0, 0.74, 0);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.02, 14), helmMat);
  brim.position.set(0, 0.73, 0.02);
  [-0.18, 0.18].forEach((ax) => {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.36, 8), vestMat);
    arm.position.set(ax, 0.42, 0.16);
    arm.rotation.x = -Math.PI * 0.32;
    op.add(arm);
  });
  op.add(pelvis, thigh, torso, head, helmet, brim);
  return op;
}

function buildWheelAssembly(radius: number, width: number): THREE.Group {
  const wg = new THREE.Group();
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85, metalness: 0.08 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.32, metalness: 0.75 });
  const hubMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.65 });

  const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 18), tireMat);
  tire.rotation.z = Math.PI / 2;
  tire.castShadow = true;
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, width + 0.02, 14), rimMat);
  rim.rotation.z = Math.PI / 2;
  const lugBar = new THREE.Mesh(new THREE.BoxGeometry(width + 0.04, radius * 0.72, radius * 0.16), hubMat);
  wg.add(tire, rim, lugBar);
  return wg;
}

function buildEngineeredDock(spec: FactoryAssetSpec): AnimatedAssetHandle {
  const group = new THREE.Group();
  group.position.set(spec.position[0], 0, spec.position[2]);

  const concreteMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.78, metalness: 0.05 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.55 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.38, metalness: 0.65 });
  const rubberMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9 });
  const safetyMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 });

  // Raised concrete loading platform & warehouse forklift slope ramp on -X
  const deck = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.12, 6.2), concreteMat);
  deck.position.set(0, 0.56, 0);
  const edgeTrim = new THREE.Mesh(new THREE.BoxGeometry(3.26, 0.14, 6.26), trimMat);
  edgeTrim.position.set(0, 1.07, 0);
  const ramp = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.24, 3.2), concreteMat);
  ramp.position.set(-2.55, 0.52, 0);
  ramp.rotation.z = 0.42;

  // Rollup insulated door housing & black cushion weather-seal facing TRK-01 (+X)
  const portalFrame = new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.25, 3.35), steelMat);
  portalFrame.position.set(1.38, 2.74, 0);
  const shutterDoor = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.55, 2.75), concreteMat);
  shutterDoor.position.set(1.52, 2.45, 0);
  const sealTop = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.32, 3.05), rubberMat);
  sealTop.position.set(1.68, 3.72, 0);
  [-1.38, 1.38].forEach((sz) => {
    const sealSide = new THREE.Mesh(new THREE.BoxGeometry(0.35, 2.7, 0.28), rubberMat);
    sealSide.position.set(1.68, 2.45, sz);
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.42, 0.32), rubberMat);
    bumper.position.set(1.66, 1.0, sz * 0.88);
    const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.25, 10), safetyMat);
    bollard.position.set(1.75, 0.62, sz * 1.35);
    group.add(sealSide, bumper, bollard);
  });

  // Steel dock leveler bridge plate & awning roof
  const leveler = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.08, 2.3), trimMat);
  leveler.position.set(1.45, 1.15, 0);
  const awning = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.14, 4.4), trimMat);
  awning.position.set(1.85, 4.25, 0);
  awning.rotation.z = -0.08;

  const dockSignTex = buildRoadTexture(320, 64, (ctx, w, h) => {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#10b981';
    ctx.fillRect(0, h - 8, w, 8);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 26px Inter, sans-serif';
    ctx.fillText('SHIPPING BAY DCK-01', 22, 42);
  });
  const dockSign = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.46), new THREE.MeshBasicMaterial({ map: dockSignTex }));
  dockSign.position.set(2.64, 4.25, 0);
  dockSign.rotation.y = Math.PI * 0.5;

  const goLight = new THREE.Mesh(
    new THREE.SphereGeometry(0.1, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0x10b981 })
  );
  goLight.position.set(1.75, 3.9, 1.68);

  group.add(deck, edgeTrim, ramp, portalFrame, shutterDoor, sealTop, leveler, awning, dockSign, goLight);
  tagInteractive(group, spec.id);
  return {
    spec,
    group,
    rotors: [],
    armJoints: [],
    wheels: [],
    steamPuffs: [],
    centerWorld: new THREE.Vector3(spec.position[0], 2.0, spec.position[2]),
    topWorld: new THREE.Vector3(spec.position[0], 4.65, spec.position[2])
  };
}

function buildEngineeredTruck(spec: FactoryAssetSpec): AnimatedAssetHandle {
  const group = new THREE.Group();
  group.position.set(spec.position[0], 0, spec.position[2]);
  group.rotation.y = spec.rotY ?? 0;

  const isFlatbed = spec.truckVariant === 'flatbed';
  const cabMat = new THREE.MeshStandardMaterial({
    color: isFlatbed ? 0xd97706 : 0x1e3a8a,
    roughness: 0.34,
    metalness: 0.45
  });
  const chassisMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.65 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.88 });
  const boxMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.38, metalness: 0.2 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x0f172a, roughness: 0.1, metalness: 0.4, opacity: 0.85, transparent: true });
  const headlightMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

  const wheels: THREE.Object3D[] = [];

  // Heavy Tractor Frame Rails (local +Z = forward nose, -Z = trailer rear)
  const frameLen = isFlatbed ? 8.2 : 9.6;
  const frameZ = isFlatbed ? -0.1 : -0.2;
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.28, frameLen), chassisMat);
  chassis.position.set(0, 0.72, frameZ);
  group.add(chassis);

  // Tractor Cab Nose (+Z)
  const cabZ = isFlatbed ? 2.85 : 3.4;
  const sleeperCab = new THREE.Mesh(new THREE.BoxGeometry(2.18, 2.15, 1.85), cabMat);
  sleeperCab.position.set(0, 1.9, cabZ - 0.55);
  const hood = new THREE.Mesh(new THREE.BoxGeometry(2.05, 1.15, 1.35), cabMat);
  hood.position.set(0, 1.4, cabZ + 0.95);
  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.35, 1.65), boxMat);
  roofCap.position.set(0, 3.12, cabZ - 0.55);
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.72, 0.08), glassMat);
  windshield.position.set(0, 2.38, cabZ + 0.38);
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.82, 0.08), chromeMat);
  grille.position.set(0, 1.35, cabZ + 1.64);
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.34, 0.22), chromeMat);
  bumper.position.set(0, 0.72, cabZ + 1.68);
  group.add(sleeperCab, hood, roofCap, windshield, grille, bumper);

  // Twin Chrome Exhaust Stacks, Mirrors, Headlights & Tank
  [-1.08, 1.08].forEach((sx) => {
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.35, 10), chromeMat);
    stack.position.set(sx, 2.25, cabZ - 1.38);
    const fuelTank = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 1.35, 14), chromeMat);
    fuelTank.rotation.x = Math.PI / 2;
    fuelTank.position.set(sx * 0.85, 0.72, cabZ - 0.75);
    const headlight = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.08), headlightMat);
    headlight.position.set(sx * 0.72, 1.05, cabZ + 1.65);
    group.add(stack, fuelTank, headlight);
  });

  if (isFlatbed) {
    // Timber & Steel Flatbed Deck (-Z) Loaded with Secured Pallets, Crates & Drums
    const bed = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.22, 5.4), chassisMat);
    bed.position.set(0, 1.12, -1.35);
    const headboard = new THREE.Mesh(new THREE.BoxGeometry(2.34, 1.45, 0.14), chassisMat);
    headboard.position.set(0, 1.85, 1.28);
    const deckWood = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.08, 5.25), new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.8 }));
    deckWood.position.set(0, 1.26, -1.35);
    const crate1 = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.05, 1.45), new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.55 }));
    crate1.position.set(0, 1.82, 0.2);
    const crate2 = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.92, 1.35), new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.45 }));
    crate2.position.set(0, 1.76, -1.55);
    const drumMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.4, metalness: 0.5 });
    [-0.5, 0.5].forEach((dx) => {
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.86, 14), drumMat);
      drum.position.set(dx, 1.72, -3.15);
      group.add(drum);
    });
    const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.18, 12), new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
    beacon.position.set(0, 3.38, cabZ - 0.55);
    group.add(bed, headboard, deckWood, crate1, crate2, beacon);

    const axleZs = [cabZ + 0.9, cabZ - 1.15, -1.8, -3.1];
    axleZs.forEach((az) => {
      [-1.02, 1.02].forEach((wx) => {
        const w = buildWheelAssembly(0.46, 0.28);
        w.position.set(wx, 0.46, az);
        wheels.push(w);
        group.add(w);
      });
    });
  } else {
    // 53-Ft Corrugated Freight Box Trailer (-Z backed cleanly to Dock DCK-01)
    const trailerBody = new THREE.Mesh(new THREE.BoxGeometry(2.38, 2.55, 6.45), boxMat);
    trailerBody.position.set(0, 2.38, -1.78);
    const liveryTex = buildRoadTexture(512, 128, (ctx, w, h) => {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(0, 0, 28, h);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(28, 0, 10, h);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 34px Inter, sans-serif';
      ctx.fillText('NEXUS FREIGHT · TRK-01', 54, 74);
    });
    const sideMat = new THREE.MeshBasicMaterial({ map: liveryTex });
    const leftDecal = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.25), sideMat);
    leftDecal.position.set(-1.21, 2.5, -1.78);
    leftDecal.rotation.y = -Math.PI * 0.5;
    const rightDecal = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.25), sideMat);
    rightDecal.position.set(1.21, 2.5, -1.78);
    rightDecal.rotation.y = Math.PI * 0.5;
    const rearDoors = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.35, 0.08), chromeMat);
    rearDoors.position.set(0, 2.36, -5.01);
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.42, 3.2), chassisMat);
    skirt.position.set(0, 0.92, -1.1);
    group.add(trailerBody, leftDecal, rightDecal, rearDoors, skirt);

    const axleZs = [cabZ + 0.95, cabZ - 1.1, cabZ - 2.15, -3.5, -4.55];
    axleZs.forEach((az) => {
      [-1.06, 1.06].forEach((wx) => {
        const w = buildWheelAssembly(0.47, 0.3);
        w.position.set(wx, 0.47, az);
        wheels.push(w);
        group.add(w);
      });
    });
  }

  tagInteractive(group, spec.id);
  return {
    spec,
    group,
    rotors: [],
    armJoints: [],
    wheels,
    steamPuffs: [],
    mobilePhase: 0.45,
    centerWorld: new THREE.Vector3(spec.position[0], 1.85, spec.position[2]),
    topWorld: new THREE.Vector3(spec.position[0], 3.85, spec.position[2])
  };
}

function buildEngineeredTanker(spec: FactoryAssetSpec): AnimatedAssetHandle {
  const group = new THREE.Group();
  group.position.set(spec.position[0], 0, spec.position[2]);
  group.rotation.y = spec.rotY ?? 0;

  const cabMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.34, metalness: 0.42 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.18, metalness: 0.85 });
  const chassisMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.65 });
  const hazMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x0f172a, roughness: 0.1, metalness: 0.4, opacity: 0.85, transparent: true });
  const wheels: THREE.Object3D[] = [];

  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.28, 9.4), chassisMat);
  frame.position.set(0, 0.72, -0.2);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.15, 2.05, 1.75), cabMat);
  cab.position.set(0, 1.86, 3.0);
  const hood = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.12, 1.25), cabMat);
  hood.position.set(0, 1.38, 4.15);
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.68, 0.08), glassMat);
  windshield.position.set(0, 2.34, 3.88);
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.78, 0.08), steelMat);
  grille.position.set(0, 1.32, 4.78);
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.3, 0.22), steelMat);
  bumper.position.set(0, 0.72, 4.82);
  [-0.78, 0.78].forEach((sx) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.15, 0.08), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
    hl.position.set(sx, 1.04, 4.8);
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.2, 10), steelMat);
    stack.position.set(sx > 0 ? 1.06 : -1.06, 2.2, 2.18);
    group.add(hl, stack);
  });
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.18, 12), new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
  beacon.position.set(0, 2.98, 3.0);

  // Polished Stainless Steel Crude Tank Barrel (-Z)
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.12, 6.0, 24), steelMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 2.15, -1.65);
  const capF = new THREE.Mesh(new THREE.SphereGeometry(1.12, 20, 14), steelMat);
  capF.scale.set(1, 1, 0.35);
  capF.position.set(0, 2.15, 1.35);
  const capR = new THREE.Mesh(new THREE.SphereGeometry(1.12, 20, 14), steelMat);
  capR.scale.set(1, 1, 0.35);
  capR.position.set(0, 2.15, -4.65);

  // Structural Baffle Ring Bands + Top Spill Dome + East Unloading Manifold Valve Box
  [-3.8, -1.65, 0.5].forEach((rz) => {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(1.16, 1.16, 0.12, 24), chassisMat);
    band.rotation.x = Math.PI / 2;
    band.position.set(0, 2.15, rz);
    group.add(band);
  });
  const topHatch = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.25, 16), chassisMat);
  topHatch.position.set(0, 3.32, -1.65);
  const placardE = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.55, 0.55), hazMat);
  placardE.rotation.x = Math.PI / 4;
  placardE.position.set(1.14, 2.15, -1.65);
  const placardW = placardE.clone();
  placardW.position.x = -1.14;
  const hoseBox = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.65, 1.2), chassisMat);
  hoseBox.position.set(1.06, 1.15, -1.9);

  [4.0, 2.35, -3.2, -4.3].forEach((az) => {
    [-1.04, 1.04].forEach((wx) => {
      const w = buildWheelAssembly(0.47, 0.29);
      w.position.set(wx, 0.47, az);
      wheels.push(w);
      group.add(w);
    });
  });

  group.add(frame, cab, hood, windshield, grille, bumper, beacon, barrel, capF, capR, topHatch, placardE, placardW, hoseBox);
  tagInteractive(group, spec.id);
  return {
    spec,
    group,
    rotors: [],
    armJoints: [],
    wheels,
    steamPuffs: [],
    centerWorld: new THREE.Vector3(spec.position[0], 1.85, spec.position[2]),
    topWorld: new THREE.Vector3(spec.position[0], 3.85, spec.position[2])
  };
}

function buildEngineeredUnloader(spec: FactoryAssetSpec): AnimatedAssetHandle {
  const group = new THREE.Group();
  group.position.set(spec.position[0], 0, spec.position[2]);

  const padMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.75 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.4, metalness: 0.7 });
  const orangeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.38, metalness: 0.35 });
  const silverMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.22, metalness: 0.85 });
  const rubberMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.88 });

  const pad = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 2.2), padMat);
  pad.position.y = 0.07;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 2.9, 14), steelMat);
  mast.position.set(0, 1.55, 0);
  const meterBody = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.88, 0.62), orangeMat);
  meterBody.position.set(0.55, 1.45, 0);
  const sightGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.35, 16), silverMat);
  sightGlass.rotation.z = Math.PI / 2;
  sightGlass.position.set(-0.35, 1.45, 0);

  // Turbine impeller wheel inside sight glass (rotors)
  const spinRotor = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.14, 8), orangeMat);
  spinRotor.rotation.z = Math.PI / 2;
  spinRotor.position.set(-0.56, 1.45, 0);

  // Articulating top boom swiveling West toward Tanker TRK-02 (-X)
  const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.2, 12), silverMat);
  boom.rotation.z = Math.PI / 2;
  boom.position.set(-1.1, 2.9, 0);
  const dropPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 1.4, 12), rubberMat);
  dropPipe.position.set(-2.15, 2.25, 0);
  const coupler = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.22, 12), orangeMat);
  coupler.position.set(-2.15, 1.52, 0);

  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.28), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
  screen.position.set(0.55, 1.62, 0.32);

  group.add(pad, mast, meterBody, sightGlass, spinRotor, boom, dropPipe, coupler, screen);
  tagInteractive(group, spec.id);
  return {
    spec,
    group,
    rotors: [spinRotor],
    armJoints: [],
    wheels: [],
    steamPuffs: [],
    centerWorld: new THREE.Vector3(spec.position[0], 1.6, spec.position[2]),
    topWorld: new THREE.Vector3(spec.position[0], 3.35, spec.position[2])
  };
}

function buildEngineeredForklift(spec: FactoryAssetSpec): AnimatedAssetHandle {
  const group = new THREE.Group();
  group.position.set(spec.position[0], 0, spec.position[2]);
  group.rotation.y = spec.rotY ?? 0;

  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.36, metalness: 0.35 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.65 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.32, metalness: 0.78 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.78 });
  const cargoMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.42, metalness: 0.18 });
  const wheels: THREE.Object3D[] = [];

  // Counterbalance Body (+Z forward, -Z counterweight rear)
  const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.62, 1.85), yellowMat);
  lowerBody.position.set(0, 0.56, -0.05);
  const counterweight = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.78, 0.52), darkMat);
  counterweight.position.set(0, 0.68, -0.92);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 0.45), darkMat);
  seat.position.set(0, 1.05, -0.22);

  // ROPS 4-Post Roll Cage & Beacon
  [[-0.48, -0.78], [0.48, -0.78], [-0.48, 0.52], [0.48, 0.52]].forEach(([px, pz]) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 1.25, 8), darkMat);
    post.position.set(px, 1.48, pz);
    group.add(post);
  });
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.08, 1.38), darkMat);
  roof.position.set(0, 2.12, -0.14);
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.12, 10), new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
  beacon.position.set(0, 2.22, -0.5);

  // Helmeted Operator inside Cockpit
  const driver = createSeatedOperator(0xf8fafc, 0x84cc16);
  driver.position.set(0, 0.92, -0.15);

  // Front Mast Rails & Articulating Hydraulic Fork Carriage (+Z)
  [-0.32, 0.32].forEach((mx) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.05, 0.12), darkMat);
    rail.position.set(mx, 1.15, 0.95);
    group.add(rail);
  });
  const forkGroup = new THREE.Group();
  forkGroup.position.set(0, 0.25, 1.02);
  const carriage = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.42, 0.08), darkMat);
  carriage.position.set(0, 0.2, 0);
  [-0.24, 0.24].forEach((fx) => {
    const tine = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, 1.08), steelMat);
    tine.position.set(fx, 0.02, 0.52);
    forkGroup.add(tine);
  });
  const pallet = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.11, 0.95), woodMat);
  pallet.position.set(0, 0.1, 0.56);
  const cargoBox = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.58, 0.82), cargoMat);
  cargoBox.position.set(0, 0.45, 0.56);
  forkGroup.add(carriage, pallet, cargoBox);

  // 4 Industrial Cushion Wheels
  [[0.52, 0.62, 0.25], [-0.52, 0.62, 0.25], [0.46, -0.78, 0.2], [-0.46, -0.78, 0.2]].forEach(([wx, wz, r]) => {
    const w = buildWheelAssembly(r, 0.18);
    w.position.set(wx, r, wz);
    wheels.push(w);
    group.add(w);
  });

  group.add(lowerBody, counterweight, seat, roof, beacon, driver, forkGroup);
  tagInteractive(group, spec.id);
  return {
    spec,
    group,
    rotors: [],
    armJoints: [],
    wheels,
    steamPuffs: [],
    forkParts: { forkGroup, baseY: 0.25 },
    mobilePhase: 0.35,
    centerWorld: new THREE.Vector3(spec.position[0], 1.15, spec.position[2]),
    topWorld: new THREE.Vector3(spec.position[0], 2.55, spec.position[2])
  };
}

function buildEngineeredHuman(spec: FactoryAssetSpec): AnimatedAssetHandle {
  const group = new THREE.Group();
  group.position.set(spec.position[0], 0, spec.position[2]);
  group.rotation.y = spec.rotY ?? 0;

  const vestMat = new THREE.MeshStandardMaterial({ color: spec.shirtColor ?? 0x84cc16, roughness: 0.55 });
  const reflectorMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.45 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.65 });
  const pantMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.72 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.62 });
  const helmMat = new THREE.MeshStandardMaterial({ color: spec.helmetColor ?? 0xf8fafc, roughness: 0.28, metalness: 0.12 });

  const makeLeg = (x: number) => {
    const hip = new THREE.Group();
    hip.position.set(x, 0.84, 0);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.068, 0.74, 10), pantMat);
    leg.position.y = -0.37;
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.11, 0.24), bootMat);
    boot.position.set(0, -0.785, 0.04);
    hip.add(leg, boot);
    return hip;
  };
  const hipL = makeLeg(-0.11);
  const hipR = makeLeg(0.11);

  const torso = new THREE.Group();
  torso.position.set(0, 0.86, 0);
  const vest = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.16, 0.54, 14), vestMat);
  vest.position.y = 0.27;
  const stripe1 = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.175, 0.06, 14), reflectorMat);
  stripe1.position.y = 0.18;
  const stripe2 = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.185, 0.06, 14), reflectorMat);
  stripe2.position.y = 0.36;
  torso.add(vest, stripe1, stripe2);

  const head = new THREE.Group();
  head.position.set(0, 0.58, 0);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.125, 16, 14), skinMat);
  skull.position.y = 0.13;
  const goggles = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.045, 0.11), bootMat);
  goggles.position.set(0, 0.15, 0.085);
  const helm = new THREE.Mesh(new THREE.SphereGeometry(0.142, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), helmMat);
  helm.position.y = 0.165;
  const helmBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.02, 16), helmMat);
  helmBrim.position.set(0, 0.155, 0.03);
  head.add(skull, goggles, helm, helmBrim);
  torso.add(head);

  const makeArm = (x: number, withTool: boolean) => {
    const sh = new THREE.Group();
    sh.position.set(x, 0.49, 0);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.052, 0.46, 10), shirtMat);
    upper.position.y = -0.22;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), skinMat);
    hand.position.y = -0.46;
    sh.add(upper, hand);
    if (withTool && spec.humanRole === 'wrench') {
      const wrench = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.34), reflectorMat);
      wrench.position.set(0, -0.46, 0.16);
      sh.add(wrench);
    } else if (withTool && spec.humanRole === 'inspect') {
      const tablet = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.025, 0.28), bootMat);
      tablet.position.set(0, -0.45, 0.14);
      sh.add(tablet);
    }
    return sh;
  };
  const armL = makeArm(-0.23, false);
  const armR = makeArm(0.23, true);
  torso.add(armL, armR);

  group.add(hipL, hipR, torso);
  tagInteractive(group, spec.id);
  const phaseMap: Record<string, number> = { HMN_960: 0.2, HMN_962: 0.75, HMN_964: 0.4 };
  return {
    spec,
    group,
    rotors: [],
    armJoints: [],
    wheels: [],
    steamPuffs: [],
    humanParts: { armL, armR, hipL, hipR, torso, head },
    mobilePhase: phaseMap[spec.id] ?? 0,
    centerWorld: new THREE.Vector3(spec.position[0], 0.95, spec.position[2]),
    topWorld: new THREE.Vector3(spec.position[0], 2.05, spec.position[2])
  };
}

function buildEngineeredValveManifold(spec: FactoryAssetSpec): AnimatedAssetHandle {
  const group = new THREE.Group();
  group.position.set(spec.position[0], 0, spec.position[2]);

  const skidMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.65 });
  const pipeMat = new THREE.MeshStandardMaterial({ color: 0x0d9488, roughness: 0.28, metalness: 0.55 });
  const flangeMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.3, metalness: 0.78 });
  const valveMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.32, metalness: 0.25 });
  const gaugeMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35, metalness: 0.2 });

  const pad = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 1.5), skidMat);
  pad.position.y = 0.07;
  const header = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 2.25, 16), pipeMat);
  header.rotation.z = Math.PI / 2;
  header.position.set(0, 1.15, 0);
  group.add(pad, header);

  [-0.78, 0, 0.78].forEach((vx) => {
    const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 1.05, 14), flangeMat);
    riser.position.set(vx, 0.65, 0);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.48, 10), flangeMat);
    stem.position.set(vx, 1.48, 0);
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.035, 8, 18), valveMat);
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(vx, 1.72, 0);
    const gauge = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 14), gaugeMat);
    gauge.rotation.x = Math.PI / 2;
    gauge.position.set(vx, 1.38, 0.32);
    group.add(riser, stem, wheel, gauge);
  });

  [-1.12, 1.12].forEach((bx) => {
    const bol = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.9, 10), gaugeMat);
    bol.position.set(bx, 0.48, 0.64);
    group.add(bol);
  });

  tagInteractive(group, spec.id);
  return {
    spec,
    group,
    rotors: [],
    armJoints: [],
    wheels: [],
    steamPuffs: [],
    centerWorld: new THREE.Vector3(spec.position[0], 1.15, spec.position[2]),
    topWorld: new THREE.Vector3(spec.position[0], 2.25, spec.position[2])
  };
}

function buildEngineeredQcScanner(spec: FactoryAssetSpec): AnimatedAssetHandle {
  const group = new THREE.Group();
  group.position.set(spec.position[0], 0, spec.position[2]);

  const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.38, metalness: 0.68 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.3, metalness: 0.45 });
  const laserMat = new THREE.MeshBasicMaterial({
    color: 0x10b981,
    transparent: true,
    opacity: 0.36,
    side: THREE.DoubleSide
  });

  // Portal straddling the X-lane conveyor cleanly at Z = ±0.78
  [-0.78, 0.78].forEach((lz) => {
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.28), frameMat);
    foot.position.set(0, 0.04, lz);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.05, 0.12), frameMat);
    leg.position.set(0, 1.05, lz);
    group.add(foot, leg);
  });
  const archTop = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 1.72), frameMat);
  archTop.position.set(0, 2.08, 0);
  const camPod = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.56), accentMat);
  camPod.position.set(0, 1.94, 0);
  const laserCurtain = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.78), laserMat);
  laserCurtain.rotation.y = Math.PI / 2;
  laserCurtain.position.set(0, 1.48, 0);
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.28, 10), new THREE.MeshBasicMaterial({ color: 0x22c55e }));
  tower.position.set(0, 2.28, 0.76);
  group.add(archTop, camPod, laserCurtain, tower);

  tagInteractive(group, spec.id);
  return {
    spec,
    group,
    rotors: [],
    armJoints: [],
    wheels: [],
    steamPuffs: [],
    centerWorld: new THREE.Vector3(spec.position[0], 1.5, spec.position[2]),
    topWorld: new THREE.Vector3(spec.position[0], 2.55, spec.position[2])
  };
}

function buildEngineeredGate(spec: FactoryAssetSpec): AnimatedAssetHandle {
  const group = new THREE.Group();
  group.position.set(spec.position[0], 0, spec.position[2]);

  const boothMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.4, metalness: 0.2 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.6 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.48, roughness: 0.15 });
  const barMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35 });

  // Roadside Guard Booth + Weighbridge Scale Strip
  const booth = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.45, 1.8), boothMat);
  booth.position.set(0, 1.28, 0);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.16, 2.05), trimMat);
  roof.position.set(0, 2.58, 0);
  const win = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.85, 1.84), glassMat);
  win.position.set(0, 1.72, 0);
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.15, 0.28), barMat);
  post.position.set(0.2, 0.58, 1.35);
  // Open raised barrier arm above haul lane
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 3.6, 10), barMat);
  arm.position.set(0.2, 2.55, 2.1);
  arm.rotation.x = 0.55;
  group.add(booth, roof, win, post, arm);

  tagInteractive(group, spec.id);
  return {
    spec,
    group,
    rotors: [],
    armJoints: [],
    wheels: [],
    steamPuffs: [],
    centerWorld: new THREE.Vector3(spec.position[0], 1.4, spec.position[2]),
    topWorld: new THREE.Vector3(spec.position[0], 2.95, spec.position[2])
  };
}

function buildEngineeredLight(spec: FactoryAssetSpec): AnimatedAssetHandle {
  const group = new THREE.Group();
  group.position.set(spec.position[0], 0, spec.position[2]);
  group.rotation.y = spec.rotY ?? 0;

  const concMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85 });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.35, metalness: 0.72 });
  const ledMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });

  const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.48, 12), concMat);
  pier.position.y = 0.24;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.11, 5.4, 10), poleMat);
  mast.position.y = 3.15;
  const crossArm = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.09), poleMat);
  crossArm.position.set(0, 5.85, -0.08);
  [-0.36, 0.36].forEach((lx) => {
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.26), poleMat);
    housing.position.set(lx, 5.9, -0.22);
    housing.rotation.x = 0.38;
    const lens = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.18), ledMat);
    lens.position.set(lx, 5.83, -0.25);
    lens.rotation.x = Math.PI * 0.5 + 0.38;
    group.add(housing, lens);
  });

  group.add(pier, mast, crossArm);
  tagInteractive(group, spec.id);
  return {
    spec,
    group,
    rotors: [],
    armJoints: [],
    wheels: [],
    steamPuffs: [],
    centerWorld: new THREE.Vector3(spec.position[0], 3.0, spec.position[2]),
    topWorld: new THREE.Vector3(spec.position[0], 6.4, spec.position[2])
  };
}

function finalizeEngineeredHandle(
  spec: FactoryAssetSpec,
  group: THREE.Group,
  centerH: number,
  topH: number,
  extras: Omit<AnimatedAssetHandle, 'spec' | 'group' | 'centerWorld' | 'topWorld' | 'basePos'>
): AnimatedAssetHandle {
  group.position.set(spec.position[0], 0, spec.position[2]);
  if (spec.rotY) group.rotation.y = spec.rotY;
  if (spec.aiControllable !== false) {
    tagInteractive(group, spec.id);
  }
  return {
    spec,
    group,
    ...extras,
    basePos: new THREE.Vector3(spec.position[0], 0, spec.position[2]),
    centerWorld: new THREE.Vector3(spec.position[0], centerH, spec.position[2]),
    topWorld: new THREE.Vector3(spec.position[0], topH, spec.position[2]),
  };
}

function buildEngineeredSilo(spec: FactoryAssetSpec): AnimatedAssetHandle {
  const g = new THREE.Group();
  const h = spec.targetHeight || 8.8;
  const r = 1.48;
  const siloMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.55, roughness: 0.32 });
  const coneMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.6, roughness: 0.35 });
  const legMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.35 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.4, roughness: 0.35 });
  const thermalMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.55, roughness: 0.38 });

  // 4 Structural Support Legs + Ring Skirt
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 2.4, 10), legMat);
    leg.position.set(Math.cos(a) * (r * 0.88), 1.2, Math.sin(a) * (r * 0.88));
    leg.castShadow = true;
    g.add(leg);
  }
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.08, r + 0.08, 0.28, 24), legMat);
  skirt.position.y = 2.3;
  g.add(skirt);

  // Conical Bottom Discharge Hopper & Rotary Airlock Valve
  const botCone = new THREE.Mesh(new THREE.ConeGeometry(r, 1.5, 24), coneMat);
  botCone.rotation.x = Math.PI;
  botCone.position.y = 1.55;
  botCone.castShadow = true;
  g.add(botCone);

  const feeder = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.55, 14), accentMat);
  feeder.rotation.z = Math.PI / 2;
  feeder.position.y = 0.75;
  g.add(feeder);

  const rotor = new THREE.Group();
  rotor.position.set(0.35, 0.75, 0);
  for (let i = 0; i < 4; i++) {
    const vane = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.46, 0.08), legMat);
    vane.rotation.x = (i / 4) * Math.PI;
    rotor.add(vane);
  }
  g.add(rotor);

  // Ribbed Cylindrical Body + Conical Roof
  const bodyH = h - 3.6;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, bodyH, 28), siloMat);
  body.position.y = 2.4 + bodyH / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  for (let i = 0; i < 4; i++) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(r + 0.03, 0.04, 8, 28), thermalMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = 3.0 + (i / 3) * (bodyH - 1.0);
    g.add(band);
  }

  const roofCone = new THREE.Mesh(new THREE.ConeGeometry(r + 0.06, 1.1, 28), coneMat);
  roofCone.position.y = 2.4 + bodyH + 0.55;
  roofCone.castShadow = true;
  g.add(roofCone);

  // Side Inspection Ladder + Top Filter Vent + Beacon
  const ladder = new THREE.Mesh(new THREE.BoxGeometry(0.35, bodyH + 1.2, 0.08), accentMat);
  ladder.position.set(r + 0.14, 2.4 + bodyH / 2, 0);
  g.add(ladder);

  const vent = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.65, 12), legMat);
  vent.position.set(0, 2.4 + bodyH + 1.15, 0);
  g.add(vent);

  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 12, 12),
    new THREE.MeshBasicMaterial({ color: 0x10b981 })
  );
  beacon.position.set(0, 2.4 + bodyH + 1.58, 0);
  g.add(beacon);

  return finalizeEngineeredHandle(spec, g, h * 0.5, h + 0.6, {
    rotors: [rotor],
    armJoints: [],
    wheels: [],
    steamPuffs: [],
    thermalMeshes: [body],
    statusBeacon: beacon,
    baseTempC: 35,
  });
}

function buildEngineeredPacker(spec: FactoryAssetSpec): AnimatedAssetHandle {
  const g = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.72, roughness: 0.3 });
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, metalness: 0.45, roughness: 0.35 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.7, roughness: 0.25 });
  const heatMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.4, roughness: 0.35, emissive: 0x451a03, emissiveIntensity: 0.2 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.32, roughness: 0.1, depthWrite: false });

  // Heavy Machine Skid Base
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.75, 1.9), frameMat);
  base.position.y = 0.375;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  // Main Enclosure Frame
  const housing = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.45, 1.65), bodyMat);
  housing.position.set(-0.05, 1.45, 0);
  housing.castShadow = true;
  g.add(housing);

  // Glazed Side Safety Viewing Window revealing internal Pusher Mechanism
  const windowPane = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.72, 1.7), glassMat);
  windowPane.position.set(-0.05, 1.5, 0);
  g.add(windowPane);

  // Heated Shrink-Sealer Tunnel Ring at Discharge
  const tunnel = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.92, 1.15), heatMat);
  tunnel.position.set(1.05, 1.18, 0);
  tunnel.castShadow = true;
  g.add(tunnel);

  // East Discharge Portal Hood + Black PVC Strip Curtain (+X onto CV-101)
  const portalArch = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.05, 1.18), frameMat);
  portalArch.position.set(1.42, 1.25, 0);
  g.add(portalArch);

  const curtainMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6, side: THREE.DoubleSide });
  for (let s = -2; s <= 2; s++) {
    const flap = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.72, 0.16), curtainMat);
    flap.position.set(1.52, 1.24, s * 0.18);
    g.add(flap);
  }

  // Top Stainless Conical Weigh-Fill Hopper (catches SILO_FEED_BRIDGE cleanly at Y = 2.35)
  const hopper = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.24, 0.78, 16), steelMat);
  hopper.position.set(-0.15, 2.55, 0);
  hopper.castShadow = true;
  g.add(hopper);
  const hopperCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.45, 16), steelMat);
  hopperCollar.position.set(0, 2.25, 0);
  g.add(hopperCollar);

  // Rear Instrument Air Manifold Stub (Z = -0.75, matches INSTRUMENT_AIR_HEADER)
  const manifold = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.36, 0.24), steelMat);
  manifold.position.set(0, 1.75, -0.75);
  g.add(manifold);

  // Animated Carton Pusher Arm + Rotary Drive Wheel
  const pusherArm = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.24, 0.48), steelMat);
  pusherArm.position.set(0.2, 1.28, 0);
  g.add(pusherArm);

  const flyWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.1, 14), heatMat);
  flyWheel.rotation.x = Math.PI / 2;
  flyWheel.position.set(-0.65, 1.48, 0.88);
  g.add(flyWheel);

  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), new THREE.MeshBasicMaterial({ color: 0x10b981 }));
  beacon.position.set(1.15, 2.35, 0.72);
  g.add(beacon);

  return finalizeEngineeredHandle(spec, g, 1.5, 3.25, {
    rotors: [flyWheel],
    packerArms: [pusherArm],
    armJoints: [],
    wheels: [],
    steamPuffs: [],
    thermalMeshes: [tunnel],
    statusBeacon: beacon,
    baseTempC: 68,
  });
}

function buildEngineeredReactor(spec: FactoryAssetSpec): AnimatedAssetHandle {
  const g = new THREE.Group();
  const h = spec.targetHeight || 7.2;
  const r = 1.42;
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.72, roughness: 0.25 });
  const jacketMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.65, roughness: 0.35 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.4, roughness: 0.35 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.75, roughness: 0.35 });

  // Heavy Cylindrical Ring Skirt
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.96, r * 1.06, 1.6, 24), darkMat);
  skirt.position.y = 0.8;
  skirt.castShadow = true;
  g.add(skirt);

  // Pressure Vessel Core + Thermal Jacket Bands
  const vesselH = h - 3.0;
  const vessel = new THREE.Mesh(new THREE.CylinderGeometry(r, r, vesselH, 28), steelMat);
  vessel.position.y = 1.6 + vesselH / 2;
  vessel.castShadow = true;
  g.add(vessel);

  const jacket = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.08, r + 0.08, vesselH * 0.72, 24), jacketMat);
  jacket.position.y = 1.6 + vesselH * 0.45;
  g.add(jacket);

  // Hemispherical Top Dome + Agitator Gearbox & Spinning Rotor
  const dome = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), steelMat);
  dome.position.y = 1.6 + vesselH;
  dome.castShadow = true;
  g.add(dome);

  const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.52, 1.05, 14), accentMat);
  motor.position.y = 1.6 + vesselH + r + 0.45;
  g.add(motor);

  const agitatorCoupling = new THREE.Group();
  agitatorCoupling.position.y = 1.6 + vesselH + r + 1.02;
  for (let i = 0; i < 4; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.14, 0.12), darkMat);
    blade.rotation.y = (i / 4) * Math.PI;
    agitatorCoupling.add(blade);
  }
  g.add(agitatorCoupling);

  // Relief Stack & Rising Vapor Puffs
  const reliefPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.4, 10), darkMat);
  reliefPipe.position.set(0.85, 1.6 + vesselH + 0.9, 0);
  g.add(reliefPipe);

  const steamPuffs: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const puff = new THREE.Mesh(
      new THREE.SphereGeometry(0.24 + i * 0.06, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.45, depthWrite: false })
    );
    puff.position.set(0.85, h + 0.3 + i * 0.55, 0);
    puff.userData.baseY = h + 0.1;
    puff.userData.baseX = 0.85;
    puff.userData.phase = i / 4;
    steamPuffs.push(puff);
    g.add(puff);
  }

  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), new THREE.MeshBasicMaterial({ color: 0x10b981 }));
  beacon.position.set(0, h + 0.35, 0);
  g.add(beacon);

  return finalizeEngineeredHandle(spec, g, h * 0.5, h + 0.5, {
    rotors: [agitatorCoupling],
    armJoints: [],
    wheels: [],
    steamPuffs,
    thermalMeshes: [jacket, vessel],
    statusBeacon: beacon,
    baseTempC: 342,
  });
}

function buildEngineeredBoiler(spec: FactoryAssetSpec): AnimatedAssetHandle {
  const g = new THREE.Group();
  const skidMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.75, roughness: 0.35 });
  const drumMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, metalness: 0.48, roughness: 0.32 });
  const burnerMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.5, roughness: 0.3, emissive: 0x9a3412, emissiveIntensity: 0.35 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.7, roughness: 0.28 });

  // Heavy I-beam Skid Base
  const skid = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.35, 2.5), skidMat);
  skid.position.y = 0.175;
  skid.castShadow = true;
  g.add(skid);

  // Horizontal Insulated Boiler Pressure Shell
  const mainDrum = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 3.6, 24), drumMat);
  mainDrum.rotation.z = Math.PI / 2;
  mainDrum.position.set(0, 1.55, 0);
  mainDrum.castShadow = true;
  g.add(mainDrum);

  // Upper Steam Drum
  const steamDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 2.8, 18), steelMat);
  steamDrum.rotation.z = Math.PI / 2;
  steamDrum.position.set(-0.2, 2.95, 0);
  steamDrum.castShadow = true;
  g.add(steamDrum);

  // Front Forced-Draft Firebox & Glowing Sight Port + Spinning Air Fan
  const firebox = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.35, 1.35), burnerMat);
  firebox.position.set(-2.1, 1.45, 0);
  firebox.castShadow = true;
  g.add(firebox);

  const fanCowl = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.35, 16), skidMat);
  fanCowl.rotation.z = Math.PI / 2;
  fanCowl.position.set(-2.6, 1.45, 0);
  g.add(fanCowl);

  const fanRotor = new THREE.Group();
  fanRotor.position.set(-2.78, 1.45, 0);
  for (let i = 0; i < 6; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.72, 0.12), steelMat);
    b.rotation.x = (i / 6) * Math.PI;
    fanRotor.add(b);
  }
  g.add(fanRotor);

  // Exhaust Flue Stack + Rising Steam Plumes
  const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.44, 3.3, 18), skidMat);
  stack.position.set(1.5, 3.55, 0);
  stack.castShadow = true;
  g.add(stack);

  const steamPuffs: THREE.Mesh[] = [];
  for (let i = 0; i < 5; i++) {
    const puff = new THREE.Mesh(
      new THREE.SphereGeometry(0.28 + i * 0.08, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.5, depthWrite: false })
    );
    puff.position.set(1.5, 5.25 + i * 0.65, 0);
    puff.userData.baseY = 5.2;
    puff.userData.baseX = 1.5;
    puff.userData.phase = i / 5;
    steamPuffs.push(puff);
    g.add(puff);
  }

  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), new THREE.MeshBasicMaterial({ color: 0x10b981 }));
  beacon.position.set(-0.2, 3.7, 0.6);
  g.add(beacon);

  return finalizeEngineeredHandle(spec, g, 2.8, 5.7, {
    rotors: [fanRotor],
    armJoints: [],
    wheels: [],
    steamPuffs,
    thermalMeshes: [firebox, mainDrum],
    statusBeacon: beacon,
    baseTempC: 295,
  });
}

function buildEngineeredExchanger(spec: FactoryAssetSpec): AnimatedAssetHandle {
  const g = new THREE.Group();
  const saddleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.35 });
  const shellMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.55, roughness: 0.3 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.75, roughness: 0.25 });

  [-1.1, 1.1].forEach((sx) => {
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.95, 1.45), saddleMat);
    saddle.position.set(sx, 0.475, 0);
    saddle.castShadow = true;
    g.add(saddle);
  });

  const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 3.2, 24), shellMat);
  shell.rotation.z = Math.PI / 2;
  shell.position.y = 1.45;
  shell.castShadow = true;
  g.add(shell);

  [-1.72, 1.72].forEach((ex) => {
    const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.82, 0.22, 24), steelMat);
    flange.rotation.z = Math.PI / 2;
    flange.position.set(ex, 1.45, 0);
    g.add(flange);
  });

  [-0.75, 0.75].forEach((nx) => {
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.65, 12), steelMat);
    nozzle.position.set(nx, 2.35, 0);
    g.add(nozzle);
  });

  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 10), new THREE.MeshBasicMaterial({ color: 0x10b981 }));
  beacon.position.set(0, 2.48, 0.65);
  g.add(beacon);

  return finalizeEngineeredHandle(spec, g, 1.45, 2.9, {
    rotors: [],
    armJoints: [],
    wheels: [],
    steamPuffs: [],
    thermalMeshes: [shell],
    statusBeacon: beacon,
    baseTempC: 148,
  });
}

function buildEngineeredCrane(spec: FactoryAssetSpec): AnimatedAssetHandle {
  const g = new THREE.Group();
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.35 });
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.45, roughness: 0.3 });

  // Floor-anchored Crane Control Pendant Pedestal at local origin inside AS/RS aisle + overhead hoist drum indicator
  const pedestal = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.45, 0.55), darkMat);
  pedestal.position.y = 0.725;
  pedestal.castShadow = true;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.22, 0.65), yellowMat);
  cap.position.y = 1.52;
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), new THREE.MeshBasicMaterial({ color: 0x10b981 }));
  beacon.position.y = 1.82;
  const winDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.45, 14), yellowMat);
  winDrum.rotation.z = Math.PI / 2;
  winDrum.position.set(0, 8.2, 0);
  g.add(pedestal, cap, beacon, winDrum);

  return finalizeEngineeredHandle(spec, g, 2.2, 8.4, {
    rotors: [winDrum],
    armJoints: [],
    wheels: [],
    steamPuffs: [],
    statusBeacon: beacon,
    baseTempC: 41,
  });
}

function createSelectionRing(group: THREE.Group, spec: FactoryAssetSpec, yPos: number): THREE.Mesh {
  const ringRad = Math.max((spec.padSize?.[0] ?? 1.6) * 0.62, 1.0);
  const padRing = new THREE.Mesh(
    new THREE.RingGeometry(ringRad, ringRad + 0.14, 36),
    new THREE.MeshBasicMaterial({
      color: 0x0284c7,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.0
    })
  );
  padRing.rotation.x = -Math.PI / 2;
  padRing.position.y = yPos;
  group.add(padRing);
  return padRing;
}

export async function buildFullFactoryScene(
  scene: THREE.Scene,
  assets: FactoryAssetSpec[],
  pipeRoutes: PipeRouteSpec[],
  onProgress?: (loaded: number, total: number) => void
): Promise<BuiltFactoryRuntime> {
  createFactoryFloor(scene);
  const { bridgeCrane, setRoofMode, initialRoofMode } = createFactoryStructures(scene);
  const flowBeads = buildOrthogonalPipes(scene, pipeRoutes);
  const cargoItems = createConveyorCargo(scene);

  const assetHandles = new Map<string, AnimatedAssetHandle>();
  const clickableMeshes: THREE.Object3D[] = [];
  let agvHandle: AnimatedAssetHandle | undefined;

  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const gltfCache = new Map<string, Promise<GLTF>>();

  const loadCached = (file: string): Promise<GLTF> => {
    const existing = gltfCache.get(file);
    if (existing) return existing;
    const p = loader.loadAsync(file);
    gltfCache.set(file, p);
    return p;
  };

  let completed = 0;
  const total = assets.length;
  const padMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.7, metalness: 0.08 });
  const padTrimMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.55 });

  let convXRange: [number, number] = [17.2, 24.8];
  let convZRange: [number, number] = [0.22, 3.38];
  let convTurnArc: BuiltFactoryRuntime['convTurnArc'] = undefined;

  await Promise.all(
    assets.map(async (spec) => {
      if (spec.kind !== 'simready') {
        let handle: AnimatedAssetHandle;
        if (spec.kind === 'engineered_column') handle = buildEngineeredColumn(spec);
        else if (spec.kind === 'engineered_cooling') handle = buildEngineeredCoolingTower(spec);
        else if (spec.kind === 'engineered_flare') handle = buildEngineeredFlare(spec);
        else if (spec.kind === 'engineered_switchgear') handle = buildEngineeredSwitchgear(spec);
        else if (spec.kind === 'engineered_tank') handle = buildEngineeredTank(spec);
        else if (spec.kind === 'engineered_esd') handle = buildEngineeredEsdPanel(spec);
        else if (spec.kind === 'engineered_pump_skid') handle = buildEngineeredPumpSkid(spec);
        else if (spec.kind === 'engineered_dock') handle = buildEngineeredDock(spec);
        else if (spec.kind === 'engineered_truck') handle = buildEngineeredTruck(spec);
        else if (spec.kind === 'engineered_tanker') handle = buildEngineeredTanker(spec);
        else if (spec.kind === 'engineered_unloader') handle = buildEngineeredUnloader(spec);
        else if (spec.kind === 'engineered_forklift') handle = buildEngineeredForklift(spec);
        else if (spec.kind === 'engineered_human') handle = buildEngineeredHuman(spec);
        else if (spec.kind === 'engineered_light') handle = buildEngineeredLight(spec);
        else if (spec.kind === 'engineered_valve_manifold') handle = buildEngineeredValveManifold(spec);
        else if (spec.kind === 'engineered_qc_scanner') handle = buildEngineeredQcScanner(spec);
        else if (spec.kind === 'engineered_gate') handle = buildEngineeredGate(spec);
        else if (spec.kind === 'engineered_silo') handle = buildEngineeredSilo(spec);
        else if (spec.kind === 'engineered_packer') handle = buildEngineeredPacker(spec);
        else if (spec.kind === 'engineered_reactor') handle = buildEngineeredReactor(spec);
        else if (spec.kind === 'engineered_boiler') handle = buildEngineeredBoiler(spec);
        else if (spec.kind === 'engineered_exchanger') handle = buildEngineeredExchanger(spec);
        else if (spec.kind === 'engineered_crane') handle = buildEngineeredCrane(spec);
        else handle = buildEngineeredControlRoom(spec);

        if (spec.aiControllable !== false) {
          handle.padRing = createSelectionRing(handle.group, spec, 0.04);
          clickableMeshes.push(handle.group);
        }
        handle.basePos = handle.group.position.clone();
        scene.add(handle.group);
        assetHandles.set(spec.id, handle);
        completed++;
        onProgress?.(completed, total);
        return;
      }

      const group = new THREE.Group();
      group.position.set(spec.position[0], 0, spec.position[2]);
      let padTopY = 0.005;

      // Clean raised equipment foundation plinth if specified
      if (spec.padSize) {
        const [pw, pd] = spec.padSize;
        const plinth = new THREE.Mesh(new THREE.BoxGeometry(pw, 0.14, pd), padMat);
        plinth.position.y = 0.07;
        plinth.receiveShadow = true;
        plinth.userData.isPlinth = true;
        const rim = new THREE.Mesh(new THREE.BoxGeometry(pw + 0.08, 0.05, pd + 0.08), padTrimMat);
        rim.position.y = 0.025;
        rim.userData.isPlinth = true;
        group.add(plinth, rim);
        padTopY = 0.14;
      }

      try {
        const gltf = await loadCached(spec.file!);
        const model = gltf.scene.clone(true);

        // Measure initial bounding box before aligning/scaling
        const rawBox = new THREE.Box3().setFromObject(model);
        const rawSize = new THREE.Vector3();
        rawBox.getSize(rawSize);

        // Align longest horizontal dimension if conveyor, barrier, workbench, rail, or rack
        let yaw = spec.rotY ?? 0;
        if (spec.alignLongAxis === 'x' && rawSize.z > rawSize.x * 1.15) {
          yaw += Math.PI / 2;
        } else if (spec.alignLongAxis === 'z' && rawSize.x > rawSize.z * 1.15) {
          yaw += Math.PI / 2;
        }
        model.rotation.y = yaw;

        // Uniform scale to exact architectural targetHeight (clamping horizontal span if configured)
        const scaleH = spec.targetHeight / Math.max(rawSize.y, 0.05);
        const scale = spec.maxSpan
          ? Math.min(scaleH, spec.maxSpan / Math.max(rawSize.x, rawSize.z, 0.05))
          : scaleH;
        model.scale.setScalar(scale);
        model.updateMatrixWorld(true);

        // Center horizontally on local (0, 0) & ground flush on padTopY
        const scaledBox = new THREE.Box3().setFromObject(model);
        const center = new THREE.Vector3();
        scaledBox.getCenter(center);

        // For asymmetric robotic cells with cantilevered arms, center by the pedestal footprint instead of overall AABB
        if (spec.id === 'ROBO_804') {
          const baseBox = new THREE.Box3();
          const pt = new THREE.Vector3();
          const baseCutoffY = scaledBox.min.y + 0.55;
          model.traverse((obj) => {
            if ((obj as THREE.Mesh).isMesh) {
              const mesh = obj as THREE.Mesh;
              const posAttr = mesh.geometry?.attributes?.position;
              if (!posAttr) return;
              for (let i = 0; i < posAttr.count; i++) {
                pt.fromBufferAttribute(posAttr, i).applyMatrix4(mesh.matrixWorld);
                if (pt.y <= baseCutoffY) baseBox.expandByPoint(pt);
              }
            }
          });
          if (!baseBox.isEmpty()) baseBox.getCenter(center);
        }

        model.position.x -= center.x;
        model.position.z -= center.z;
        model.position.y += padTopY - scaledBox.min.y;

        const repeatCount = spec.repeatCount ?? 1;
        const armJoints: THREE.Object3D[] = [];
        if (repeatCount > 1) {
          const segSize = new THREE.Vector3();
          scaledBox.getSize(segSize);
          const spanLen = spec.alignLongAxis === 'z' ? segSize.z : segSize.x;
          const step = spanLen * 0.99;
          const startOff = -((repeatCount - 1) * step) / 2;
          for (let r = 0; r < repeatCount; r++) {
            const seg = r === 0 ? model : model.clone(true);
            const off = startOff + r * step;
            if (spec.alignLongAxis === 'z') seg.position.z += off;
            else seg.position.x += off;
            group.add(seg);
          }
        } else if (spec.id === 'ROBO_804') {
          // Dark Graphite Machined Riser Pedestal + Hazard Trim so RB-804 stands cleanly and pivots smoothly
          const riserMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.72, roughness: 0.3 });
          const trimMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.2 });
          const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.7, 0.32, 24), riserMat);
          riser.position.y = padTopY + 0.16;
          riser.castShadow = true;
          riser.receiveShadow = true;
          const hazardRing = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 0.05, 24), trimMat);
          hazardRing.position.y = padTopY + 0.32;
          group.add(riser, hazardRing);

          model.position.y += 0.34;
          const robotPivot = new THREE.Group();
          robotPivot.add(model);
          group.add(robotPivot);
          armJoints.push(robotPivot);
        } else {
          group.add(model);
        }

        // Equip SimReady Forklifts (FLT-822 / FLT-823) with Driver + Liftable Fork Carriage + Palletized Crate Load
        let forkParts: AnimatedAssetHandle['forkParts'] = undefined;
        if (spec.id === 'FORK_822' || spec.id === 'FORK_823') {
          group.updateMatrixWorld(true);
          const forkBox = new THREE.Box3();
          const bodyBox = new THREE.Box3();
          let forkCarrierObj: THREE.Object3D | undefined;
          model.traverse((obj) => {
            const n = obj.name.toLowerCase();
            if (!forkCarrierObj && n.startsWith('sm_fork') && n.includes('_obj_')) {
              forkCarrierObj = obj;
            }
            if (!(obj as THREE.Mesh).isMesh) return;
            if (n.includes('fork') && !n.includes('wheel')) forkBox.expandByObject(obj);
            if (n.includes('body')) bodyBox.expandByObject(obj);
          });
          if (!forkBox.isEmpty() && !bodyBox.isEmpty()) {
            const fc = new THREE.Vector3();
            const bc = new THREE.Vector3();
            forkBox.getCenter(fc);
            bodyBox.getCenter(bc);
            group.worldToLocal(fc);
            group.worldToLocal(bc);

            // Place wooden pallet + strapped industrial crate on the forks
            const loadWrap = new THREE.Group();
            const baseLoadY = Math.max(0.16, forkBox.min.y + 0.06);
            loadWrap.position.set(fc.x, baseLoadY, fc.z);
            const pallet = new THREE.Mesh(
              new THREE.BoxGeometry(0.95, 0.11, 0.95),
              new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.78 })
            );
            pallet.position.y = 0.055;
            const boxMesh = new THREE.Mesh(
              new THREE.BoxGeometry(0.8, 0.56, 0.8),
              new THREE.MeshStandardMaterial({
                color: spec.id === 'FORK_822' ? 0xd97706 : 0x0284c7,
                roughness: 0.45
              })
            );
            boxMesh.position.y = 0.39;
            loadWrap.add(pallet, boxMesh);
            group.add(loadWrap);

            if (forkCarrierObj) {
              forkParts = {
                forkGroup: forkCarrierObj,
                baseY: forkCarrierObj.position.y,
                loadGroup: loadWrap,
                loadBaseY: baseLoadY,
                worldScaleY: model.scale.y || 1
              };
            }

            // Place helmeted operator seated inside ROPS cabin facing the mast
            const driver = createSeatedOperator(0xfacc15, 0xf97316);
            driver.position.set(bc.x, 0.9, bc.z);
            const fwdYaw = Math.atan2(fc.x - bc.x, fc.z - bc.z);
            driver.rotation.y = fwdYaw;
            driver.scale.setScalar(0.92);
            group.add(driver);
            group.userData.baseForwardYaw = fwdYaw;
          }
        }

        if (spec.aiControllable !== false) {
          tagInteractive(group, spec.id);
        }

        // Discover rotary/arm/wheel nodes dynamically for animation across all segments
        const rotors: THREE.Object3D[] = [];
        const wheels: THREE.Object3D[] = [];
        const isMobileFork = spec.id === 'FORK_822' || spec.id === 'FORK_823';

        group.traverse((child) => {
          const n = child.name.toLowerCase();
          if (
            !isMobileFork &&
            (child as THREE.Mesh).isMesh &&
            !n.includes('joint') &&
            !n.includes('support') &&
            !n.includes('frame') &&
            spec.rotKeywords &&
            spec.rotKeywords.some((kw) => n.includes(kw))
          ) {
            const mesh = child as THREE.Mesh;
            if (n.includes('roller') && mesh.geometry) {
              mesh.geometry.computeBoundingBox();
              const bb = mesh.geometry.boundingBox;
              if (bb) {
                const sz = new THREE.Vector3();
                bb.getSize(sz);
                mesh.userData.spinAxis = sz.x >= sz.y && sz.x >= sz.z ? 'x' : sz.z >= sz.y ? 'z' : 'y';
              }
            }
            rotors.push(child);
          }
          if ((spec.id === 'AGV_825' && n.includes('wheel') && n.includes('mesh')) || (isMobileFork && n.startsWith('sm_wheel') && n.includes('mesh'))) {
            const mesh = child as THREE.Mesh;
            if (mesh.geometry) {
              mesh.geometry.computeBoundingBox();
              const bb = mesh.geometry.boundingBox;
              if (bb) {
                const sz = new THREE.Vector3();
                bb.getSize(sz);
                mesh.userData.spinAxis = sz.x <= sz.y && sz.x <= sz.z ? 'x' : sz.z <= sz.y ? 'z' : 'y';
              }
            }
            wheels.push(child);
          }
        });

        const finalBox = new THREE.Box3().setFromObject(group);
        const worldCenter = new THREE.Vector3();
        finalBox.getCenter(worldCenter);
        const worldTop = new THREE.Vector3(
          spec.position[0],
          finalBox.max.y + 0.45,
          spec.position[2]
        );

        const isAiActive = spec.aiControllable !== false;
        const thermalMeshes: THREE.Mesh[] = [];
        const heatSteamPuffs: THREE.Mesh[] = [];
        if (isAiActive) {
          group.traverse((child) => {
            const m = child as THREE.Mesh;
            if (!m.isMesh || m.userData.isPlinth || m.geometry?.type === 'RingGeometry') return;
            if (thermalMeshes.length < 8 && m.material && !Array.isArray(m.material) && (m.material as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
              m.material = (m.material as THREE.MeshStandardMaterial).clone();
              thermalMeshes.push(m);
            }
          });
          // Attach 3 hidden thermal heat-shimmer puffs that only appear when heated/HOT
          for (let pIdx = 0; pIdx < 3; pIdx++) {
            const puff = new THREE.Mesh(
              new THREE.SphereGeometry(0.22 + pIdx * 0.05, 8, 8),
              new THREE.MeshBasicMaterial({ color: 0xfef3c7, transparent: true, opacity: 0.0, depthWrite: false })
            );
            const relTop = Math.max(1.2, finalBox.max.y);
            puff.position.set(0, relTop + 0.15 + pIdx * 0.4, 0);
            puff.visible = false;
            puff.userData.baseY = relTop + 0.12;
            puff.userData.baseX = 0;
            puff.userData.phase = pIdx / 3;
            puff.userData.onlyWhenHot = true;
            group.add(puff);
            heatSteamPuffs.push(puff);
          }
        }

        const padRing = isAiActive ? createSelectionRing(group, spec, padTopY + 0.02) : undefined;

        const handle: AnimatedAssetHandle = {
          spec,
          group,
          rotors,
          armJoints,
          wheels,
          steamPuffs: heatSteamPuffs,
          thermalMeshes,
          forkParts,
          padRing,
          basePos: group.position.clone(),
          baseTempC: parseFloat(spec.temp) || 40,
          mobilePhase: spec.id === 'FORK_822' ? 0.25 : spec.id === 'FORK_823' ? 0.65 : 0,
          centerWorld: worldCenter,
          topWorld: worldTop
        };

        scene.add(group);
        assetHandles.set(spec.id, handle);
        if (isAiActive) {
          clickableMeshes.push(group);
        }
        if (spec.id === 'AGV_825') {
          agvHandle = handle;
        }
      } catch (err) {
        console.warn(`Failed loading SimReady asset ${spec.file}:`, err);
      }

      completed++;
      onProgress?.(completed, total);
    })
  );

  // Seam-Weld CV-102 flush against CV-101 so zero gap or floating crate can occur
  const getNonPlinthBox = (root: THREE.Object3D): THREE.Box3 => {
    const b = new THREE.Box3();
    root.updateMatrixWorld(true);
    root.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (!m.isMesh || m.userData.isPlinth || m.geometry?.type === 'RingGeometry') return;
      b.expandByObject(m);
    });
    return b;
  };
  const h1 = assetHandles.get('CONVEYOR_101');
  const hPkg = assetHandles.get('PKG_801');
  const h2 = assetHandles.get('CONV_802');
  const h3 = assetHandles.get('CONV_803');
  const h4 = assetHandles.get('CONV_804');
  const hScan = assetHandles.get('SCAN_808');
  if (h1 && h2) {
    const b1 = getNonPlinthBox(h1.group);
    if (hPkg && !b1.isEmpty()) {
      const targetPkgX = b1.min.x - 1.54;
      const dxPkg = targetPkgX - hPkg.group.position.x;
      hPkg.group.position.x = targetPkgX;
      hPkg.group.position.z = h1.spec.position[2];
      hPkg.centerWorld.x += dxPkg;
      hPkg.centerWorld.z = h1.spec.position[2];
      hPkg.topWorld.x += dxPkg;
      hPkg.topWorld.z = h1.spec.position[2];
      if (hPkg.basePos) hPkg.basePos.set(targetPkgX, 0, h1.spec.position[2]);
    }
    const b2 = getNonPlinthBox(h2.group);
    if (!b1.isEmpty() && !b2.isEmpty()) {
      const shiftX = (b1.max.x - 0.04) - b2.min.x;
      h2.group.position.x += shiftX;
      h2.centerWorld.x += shiftX;
      h2.topWorld.x += shiftX;
      // Add steel bridge splice guard covering the joint between CV-101 & CV-102
      const splice = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.07, 0.78),
        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.7 })
      );
      splice.position.set(b1.max.x - 0.02, 0.87, h1.spec.position[2]);
      scene.add(splice);
      const b2Welded = getNonPlinthBox(h2.group);
      const boxSpawnX = hPkg ? b1.min.x - 0.35 : b1.min.x + 0.30;
      convXRange = [boxSpawnX, b2Welded.max.x - 0.08];

      // Center Laser QC Gantry cleanly over CV-102 mid-span
      if (hScan) {
        const mid2X = (b2Welded.min.x + b2Welded.max.x) * 0.5;
        hScan.group.position.x = mid2X;
        hScan.group.position.z = h1.spec.position[2];
        hScan.centerWorld.set(mid2X, 1.5, h1.spec.position[2]);
        hScan.topWorld.set(mid2X, 2.55, h1.spec.position[2]);
      }

      // Snap Curved 90° Transfer Conveyor (CV-104) flush between CV-102 (+X) & CV-103 (-Z)
      if (h4) {
        const b4 = getNonPlinthBox(h4.group);
        if (!b4.isEmpty()) {
          const dx4 = (b2Welded.max.x - 0.05) - b4.min.x;
          const dz4 = b2Welded.min.z - b4.min.z;
          h4.group.position.x += dx4;
          h4.group.position.z += dz4;
          h4.centerWorld.x += dx4;
          h4.centerWorld.z += dz4;
          h4.topWorld.x += dx4;
          h4.topWorld.z += dz4;
          const b4Welded = getNonPlinthBox(h4.group);

          if (h3) {
            const b3 = getNonPlinthBox(h3.group);
            if (!b3.isEmpty()) {
              const dx3 = b4Welded.max.x - b3.max.x;
              const dz3 = (b4Welded.max.z - 0.05) - b3.min.z;
              h3.group.position.x += dx3;
              h3.group.position.z += dz3;
              h3.centerWorld.x += dx3;
              h3.centerWorld.z += dz3;
              h3.topWorld.x += dx3;
              h3.topWorld.z += dz3;
            }
          }
          const cornerX = b2Welded.max.x - 0.05;
          const b3Post = h3 ? getNonPlinthBox(h3.group) : null;
          const laneZCenter = b3Post && !b3Post.isEmpty() ? (b3Post.min.x + b3Post.max.x) * 0.5 : 28.55;
          const arcExitZ = b4Welded.max.z - 0.05;
          convTurnArc = {
            cx: cornerX,
            cz: arcExitZ,
            rx: laneZCenter - cornerX,
            rz: arcExitZ - h1.spec.position[2]
          };
          // Extend X-range smoothly from PKG-801 exit curtain to corner entry
          convXRange = [boxSpawnX, cornerX];
        }
      }
    }
  }
  if (h3) {
    const b3 = getNonPlinthBox(h3.group);
    if (!b3.isEmpty()) {
      const zStart = convTurnArc ? convTurnArc.cz : b3.min.z + 0.30;
      convZRange = [zStart, b3.max.z - 0.30];

      // Anchor RB-804 and its west/south ISO-10218 light-curtain guards cleanly inside the conveyor L-turn
      const shiftHandleXZ = (h: AnimatedAssetHandle | undefined, targetX: number, targetZ: number) => {
        if (!h) return;
        const dx = targetX - h.group.position.x;
        const dz = targetZ - h.group.position.z;
        if (Math.abs(dx) <= 0.005 && Math.abs(dz) <= 0.005) return;
        h.group.position.x += dx;
        h.group.position.z += dz;
        h.centerWorld.x += dx;
        h.centerWorld.z += dz;
        h.topWorld.x += dx;
        h.topWorld.z += dz;
      };
      const b2Box = h2 ? getNonPlinthBox(h2.group) : null;
      const northClearZ = (b2Box && !b2Box.isEmpty() ? b2Box.max.z : -1.35) + 2.15;
      const hRobot = assetHandles.get('ROBO_804');
      if (hRobot) {
        const rx = Math.min(hRobot.group.position.x, b3.min.x - 1.7);
        const rz = Math.max(hRobot.group.position.z, northClearZ, (b3.min.z + b3.max.z) * 0.5 - 0.1);
        shiftHandleXZ(hRobot, rx, rz);
        shiftHandleXZ(assetHandles.get('GRD_805'), rx - 1.6, rz);
        const hG6 = assetHandles.get('GRD_806');
        if (hG6) {
          const bG6 = getNonPlinthBox(hG6.group);
          const g6HalfX = !bG6.isEmpty() ? Math.max(0.95, (bG6.max.x - bG6.min.x) * 0.5) : 1.05;
          shiftHandleXZ(hG6, Math.min(rx, b3.min.x - g6HalfX - 0.45), rz + 1.6);
        }
      }
    }
  }
  if (convTurnArc) {
    // Unify L-loop crates at identical speed & even spacing so crates never collide around CV-104
    while (cargoItems.length > 6) {
      const extra = cargoItems.pop();
      if (extra) scene.remove(extra.mesh);
    }
    cargoItems.forEach((c, idx) => {
      c.lane = 'X';
      c.speed = 0.11;
      c.progress = idx / Math.max(1, cargoItems.length);
    });
  } else {
    cargoItems.forEach((c) => {
      if (c.lane === 'X') {
        c.mesh.position.x = convXRange[0] + c.progress * (convXRange[1] - convXRange[0]);
      } else {
        const xCenter = 28.55;
        c.mesh.position.x = xCenter;
        c.mesh.position.z = convZRange[0] + c.progress * (convZRange[1] - convZRange[0]);
      }
    });
  }

  return {
    assetHandles,
    clickableMeshes,
    cargoItems,
    flowBeads,
    convXRange,
    convZRange,
    convTurnArc,
    bridgeCrane,
    agvHandle,
    agvPhase: 0.65,
    cranePhase: 0,
    armPhases: new Map<string, number>(),
    roofMode: initialRoofMode,
    setRoofMode
  };
}

export interface LiveAssetState {
  status: string;
  rpm: number;
  pressure_bar?: number;
  temperature_c?: number;
  fork_height_m?: number;
}

export function stepFactoryAnimations(
  runtime: BuiltFactoryRuntime,
  dt: number,
  elapsed: number,
  activeStatusMap?: Record<string, LiveAssetState>,
  selectedId?: string | null
) {
  const getSpeedFactor = (assetId: string): number => {
    const h = runtime.assetHandles.get(assetId);
    const live = activeStatusMap?.[assetId];
    const st = live?.status ?? h?.spec.status ?? 'RUNNING';
    if (st === 'STOPPED' || st === 'TRIPPED') return 0;
    const baseRpm = h?.spec.rpm ?? 0;
    if (baseRpm > 0 && live?.rpm !== undefined) {
      const rpmRatio = Math.min(2.4, Math.max(0.0, live.rpm / baseRpm));
      if (st === 'THROTTLED' && live.rpm >= baseRpm) return 0.55;
      return rpmRatio;
    }
    if (st === 'THROTTLED') return 0.55;
    if (st === 'STANDBY') return 0.15;
    return 1.0;
  };

  const getPressureFactor = (assetId: string): number => {
    const h = runtime.assetHandles.get(assetId);
    const liveP = activeStatusMap?.[assetId]?.pressure_bar;
    if (liveP === undefined) return 1.0;
    const parsedBase = parseFloat(h?.spec.pressure ?? '') || 1.0;
    const baseP = Math.max(0.5, parsedBase);
    return Math.min(1.85, Math.max(0.35, liveP / baseP));
  };

  // 1. Rotate equipment rotors, packer rams, thermal glow, steam plumes, vibration & status beacons
  const shouldVibrateOnBoost = (spec: FactoryAssetSpec) =>
    spec.aiControllable !== false &&
    /PUMP|COMP|BLOW|BURN|REACTOR|BOILER|EXPANDER|SILO/.test(spec.id);

  runtime.assetHandles.forEach((h) => {
    const live = activeStatusMap?.[h.spec.id];
    const status = live?.status ?? h.spec.status;
    const rpm = live?.rpm ?? h.spec.rpm;
    const speedFactor = getSpeedFactor(h.spec.id);
    const pressureFactor = getPressureFactor(h.spec.id);
    const baseTemp = h.baseTempC ?? (parseFloat(h.spec.temp) || 35);
    const liveTemp = live?.temperature_c ?? baseTemp;
    const tempDelta = Math.max(0, liveTemp - baseTemp);
    const heatFactor = Math.min(1.0, Math.max(0, (tempDelta - 6) / 34));

    if (h.rotors.length > 0 && speedFactor > 0 && (rpm > 0 || h.spec.kind === 'engineered_cooling' || h.spec.kind === 'engineered_silo' || h.spec.kind === 'engineered_packer' || h.spec.kind === 'engineered_reactor' || h.spec.kind === 'engineered_boiler')) {
      const effectiveRpm = rpm > 0 ? rpm : 600 * speedFactor;
      const omega = (Math.max(effectiveRpm, 250) / 600) * (h.spec.rotSpeedMult ?? 1.0) * dt * 2.4 * Math.max(0.25, speedFactor);
      const axis = h.spec.rotAxis ?? 'y';
      h.rotors.forEach((r) => {
        if (h.spec.kind === 'engineered_cooling' || h.spec.kind === 'engineered_reactor') {
          r.rotation.y += omega;
        } else if (h.spec.kind === 'engineered_boiler' || h.spec.kind === 'engineered_silo') {
          r.rotation.x += omega;
        } else if (h.spec.kind === 'engineered_packer') {
          r.rotation.z += omega;
        } else {
          const effAxis = (r.userData.spinAxis as 'x' | 'y' | 'z') ?? axis;
          if (effAxis === 'x') r.rotation.x += omega;
          else if (effAxis === 'z') r.rotation.z += omega;
          else r.rotation.y += omega;
        }
      });
    }

    // Reciprocating carton pusher arm inside Case Packer PKG-801
    if (h.packerArms && h.packerArms.length > 0 && speedFactor > 0) {
      const nextPhase = (runtime.armPhases.get(h.spec.id) ?? 0) + dt * 4.2 * speedFactor;
      runtime.armPhases.set(h.spec.id, nextPhase);
      h.packerArms.forEach((arm) => {
        arm.position.x = 0.05 + Math.sin(nextPhase) * 0.44;
      });
    }

    // Articulated robotic arm integrated dt pick-and-place sweep (freezes strictly in place on STOP)
    if (h.armJoints.length > 0) {
      const prevPhase = runtime.armPhases.get(h.spec.id) ?? 0;
      const nextPhase = prevPhase + dt * 1.15 * speedFactor;
      runtime.armPhases.set(h.spec.id, nextPhase);
      h.armJoints.forEach((j, idx) => {
        j.rotation.y = Math.sin(nextPhase + idx * 0.4) * 0.62;
      });
    }

    // High-RPM Boost vibration tremor on heavy rotating equipment (>1.22x speed)
    if (h.basePos && shouldVibrateOnBoost(h.spec)) {
      if (speedFactor > 1.22) {
        const amp = Math.min(0.032, (speedFactor - 1.22) * 0.04);
        const phase = elapsed * 46.0 + h.spec.position[0];
        h.group.position.x = h.basePos.x + Math.sin(phase) * amp;
        h.group.position.z = h.basePos.z + Math.cos(phase * 1.3) * amp * 0.7;
      } else {
        h.group.position.x = h.basePos.x;
        h.group.position.z = h.basePos.z;
      }
    }

    // Thermal emissive glow on heated / HOT units
    if (h.thermalMeshes && h.thermalMeshes.length > 0) {
      const pulse = heatFactor > 0.05 ? heatFactor * (0.42 + 0.16 * Math.sin(elapsed * 5.2)) : 0;
      h.thermalMeshes.forEach((m) => {
        const mat = m.material as THREE.MeshStandardMaterial;
        if (!mat || !mat.isMeshStandardMaterial) return;
        if (pulse > 0.02) {
          mat.emissive.setHex(heatFactor > 0.55 ? 0xdc2626 : 0xea580c);
          mat.emissiveIntensity = pulse;
        } else if (status === 'STOPPED' || status === 'TRIPPED') {
          mat.emissive.setHex(0x000000);
          mat.emissiveIntensity = 0;
        } else {
          mat.emissive.setHex(0x000000);
          mat.emissiveIntensity = 0;
        }
      });
    }

    // Status beacon LED color (Red=OFF, Orange=HOT, Amber=SLOW/THROTTLED, Cyan=FAST, Emerald=ON)
    if (h.statusBeacon) {
      const bMat = h.statusBeacon.material as THREE.MeshBasicMaterial;
      if (status === 'STOPPED' || status === 'TRIPPED') bMat.color.setHex(0xef4444);
      else if (heatFactor > 0.35) bMat.color.setHex(Math.sin(elapsed * 8) > 0 ? 0xf97316 : 0xef4444);
      else if (status === 'THROTTLED' || (speedFactor > 0 && speedFactor < 0.78)) bMat.color.setHex(0xf59e0b);
      else if (speedFactor > 1.22) bMat.color.setHex(0x0ea5e9);
      else bMat.color.setHex(0x10b981);
    }

    // Vapor / Heat plumes (always active on stacks/cooling tower when ON, plus triggered on any unit when HOT)
    if (h.steamPuffs.length > 0) {
      const tempScale = liveTemp !== undefined ? Math.min(1.65, Math.max(0.6, liveTemp / Math.max(20, baseTemp))) : 1.0;
      h.steamPuffs.forEach((p) => {
        const onlyHot = p.userData.onlyWhenHot === true;
        const shouldShow = onlyHot ? (heatFactor > 0.18 && status !== 'STOPPED') : speedFactor > 0;
        if (!shouldShow) {
          p.visible = false;
          return;
        }
        p.visible = true;
        const pBaseY = typeof p.userData.baseY === 'number' ? p.userData.baseY : 4.65;
        const ph = (elapsed * 0.55 * Math.max(0.5, speedFactor) + (p.userData.phase ?? 0)) % 1;
        p.position.y = pBaseY + ph * 2.4 * Math.max(1.0, tempScale);
        p.position.x = (p.userData.baseX ?? 0) + Math.sin(elapsed * 1.4 + ph * 4) * 0.24;
        p.scale.setScalar((0.75 + ph * 1.15) * (0.9 + heatFactor * 0.55));
        const pMat = p.material as THREE.MeshBasicMaterial;
        pMat.color.setHex(onlyHot && heatFactor > 0.4 ? 0xfdba74 : 0xf8fafc);
        pMat.opacity = Math.min(0.62, (1 - ph) * (onlyHot ? 0.38 * heatFactor : 0.42 * Math.min(1.4, speedFactor) * tempScale));
      });
    }

    // Flare pilot & thermal burner flame flicker (scales with pressure & heat; diminishes on STOP)
    if (h.flameMesh) {
      h.flameMesh.visible = speedFactor > 0;
      if (speedFactor > 0) {
        const heatMult = 1.0 + heatFactor * 0.45;
        const flicker = (0.9 + Math.sin(elapsed * 14) * 0.14 + Math.cos(elapsed * 23) * 0.08) * (0.85 + 0.2 * pressureFactor) * heatMult;
        h.flameMesh.scale.set(0.95 * Math.min(1.3, pressureFactor) * heatMult, flicker, 0.95 * Math.min(1.3, pressureFactor) * heatMult);
      }
    }

    // Highlight floor ring on selected unit
    if (h.padRing) {
      const mat = h.padRing.material as THREE.MeshBasicMaterial;
      const isSel = selectedId === h.spec.id;
      mat.opacity = isSel ? 0.65 + Math.sin(elapsed * 4) * 0.25 : 0;
    }
  });

  // 2. Patrolling Autonomous AGV Robot along painted yellow corridor Z = +14.6 entering Building A West Arch
  if (runtime.agvHandle) {
    const agv = runtime.agvHandle;
    const agvFactor = getSpeedFactor('AGV_825');
    runtime.agvPhase = (runtime.agvPhase + dt * 0.08 * agvFactor) % 2;
    const minX = -20.0;
    const maxX = 21.0;
    const cycle = runtime.agvPhase;
    const dir = cycle <= 1 ? 1 : -1;
    const u = cycle <= 1 ? cycle : 2 - cycle;
    const eased = u * u * (3 - 2 * u);
    const posX = minX + (maxX - minX) * eased;
    agv.group.position.x = posX;
    agv.group.position.z = 14.6;
    agv.group.rotation.y = dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    agv.centerWorld.set(posX, 0.65, 14.6);
    agv.topWorld.set(posX, 1.85, 14.6);
    agv.wheels.forEach((w) => {
      const spinAxis = (w.userData.spinAxis as 'x' | 'y' | 'z') || 'z';
      w.rotation[spinAxis] += dt * 4.5 * dir * agvFactor;
    });
  }

  // 3. Moving Freight Crates along Continuous L-Path (PKG-801 -> CV-101 -> CV-102 -> CV-104 Turn -> CV-103)
  const pkgFactor = runtime.assetHandles.has('PKG_801') ? getSpeedFactor('PKG_801') : 1.0;
  const laneXFactor = Math.min(pkgFactor, getSpeedFactor('CONVEYOR_101'), getSpeedFactor('CONV_802'));
  const laneTurnFactor = runtime.assetHandles.has('CONV_804') ? getSpeedFactor('CONV_804') : laneXFactor;
  const laneZFactor = getSpeedFactor('CONV_803');
  const [xMin, xMax] = runtime.convXRange;
  const [zMin, zMax] = runtime.convZRange;
  const turn = runtime.convTurnArc;
  runtime.cargoItems.forEach((c) => {
    if (turn) {
      const xLen = Math.max(0.5, xMax - xMin);
      const zLen = Math.max(0.5, zMax - zMin);
      const avgR = Math.max(0.5, (Math.abs(turn.rx) + Math.abs(turn.rz)) * 0.5);
      const arcLen = Math.PI * 0.5 * avgR;
      const totLen = xLen + arcLen + zLen;
      const curS = c.progress * totLen;
      const activeFactor = curS < xLen ? laneXFactor : curS < xLen + arcLen ? laneTurnFactor : laneZFactor;
      c.progress = (c.progress + dt * (c.speed * 0.55) * activeFactor) % 1;
      const dist = c.progress * totLen;
      if (dist <= xLen) {
        c.mesh.position.set(xMin + dist, c.mesh.position.y, -2.0);
        c.mesh.rotation.y = 0;
      } else if (dist <= xLen + arcLen) {
        const arcU = (dist - xLen) / arcLen;
        const theta = arcU * (Math.PI * 0.5);
        c.mesh.position.set(turn.cx + Math.sin(theta) * turn.rx, c.mesh.position.y, turn.cz - Math.cos(theta) * turn.rz);
        c.mesh.rotation.y = -theta;
      } else {
        const zOff = dist - xLen - arcLen;
        c.mesh.position.set(turn.cx + turn.rx, c.mesh.position.y, zMin + zOff);
        c.mesh.rotation.y = -Math.PI * 0.5;
      }
      return;
    }

    const laneFactor = c.lane === 'X' ? laneXFactor : laneZFactor;
    c.progress = (c.progress + dt * c.speed * laneFactor) % 1;
    if (c.lane === 'X') {
      c.mesh.position.x = xMin + c.progress * (xMax - xMin);
      c.mesh.position.z = -2.0;
    } else {
      c.mesh.position.x = 28.55;
      c.mesh.position.z = zMin + c.progress * (zMax - zMin);
    }
  });

  // 4. Overhead North High-Bay Bridge Crane traverse inside Building A (driven by CRANE_801 & MCC-903)
  if (runtime.bridgeCrane) {
    const craneSelf = runtime.assetHandles.has('CRANE_801') ? getSpeedFactor('CRANE_801') : 1.0;
    const mccPower = getSpeedFactor('ELEC_903') > 0 ? 1.0 : 0.0;
    const craneFactor = craneSelf * mccPower;
    runtime.cranePhase += dt * 0.22 * craneFactor;
    runtime.bridgeCrane.position.z = -16.75 + Math.sin(runtime.cranePhase) * 5.2;
  }

  // 5. Working Forklifts inside Building A Dispatch & Haul Road Truck on South Boulevard
  const mobilePaths: Record<string, { axis: 'x' | 'z'; min: number; max: number; fixed: number; speed: number; wheelSpin: number; topY: number }> = {
    FORK_822: { axis: 'x', min: 15.5, max: 26.5, fixed: 18.0, speed: 0.14, wheelSpin: 4.6, topY: 2.65 },
    FORK_823: { axis: 'z', min: 7.5, max: 14.5, fixed: 31.5, speed: 0.22, wheelSpin: 4.2, topY: 2.65 },
    FORK_826: { axis: 'z', min: 0.5, max: 7.0, fixed: 33.5, speed: 0.24, wheelSpin: 4.0, topY: 2.55 },
    TRUCK_952: { axis: 'x', min: -38.0, max: 38.0, fixed: 32.5, speed: 0.065, wheelSpin: 6.4, topY: 3.85 }
  };

  Object.entries(mobilePaths).forEach(([id, cfg]) => {
    const h = runtime.assetHandles.get(id);
    if (!h) return;
    const fFactor = getSpeedFactor(id);
    const prev = h.mobilePhase ?? 0;
    const next = (prev + dt * cfg.speed * fFactor) % 2;
    h.mobilePhase = next;
    const dir = next <= 1 ? 1 : -1;
    const u = next <= 1 ? next : 2 - next;
    const eased = u * u * (3 - 2 * u);
    const posCoord = cfg.min + (cfg.max - cfg.min) * eased;

    if (cfg.axis === 'x') {
      h.group.position.x = posCoord;
      h.group.position.z = cfg.fixed;
      const targetYaw = dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      h.group.rotation.y = targetYaw - (h.group.userData.baseForwardYaw ?? 0);
      h.centerWorld.set(posCoord, 1.15, cfg.fixed);
      h.topWorld.set(posCoord, cfg.topY, cfg.fixed);
    } else {
      h.group.position.x = cfg.fixed;
      h.group.position.z = posCoord;
      const targetYaw = dir > 0 ? 0 : Math.PI;
      h.group.rotation.y = targetYaw - (h.group.userData.baseForwardYaw ?? 0);
      h.centerWorld.set(cfg.fixed, 1.15, posCoord);
      h.topWorld.set(cfg.fixed, cfg.topY, posCoord);
    }

    h.wheels.forEach((w) => {
      const spinAxis = (w.userData.spinAxis as 'x' | 'y' | 'z') || 'x';
      w.rotation[spinAxis] += dt * cfg.wheelSpin * dir * fFactor;
    });

    if (h.forkParts) {
      const fp = h.forkParts;
      const liveHeight = activeStatusMap?.[id]?.fork_height_m;
      const targetLift =
        typeof liveHeight === 'number'
          ? Math.max(0, Math.min(1.8, liveHeight))
          : Math.max(0, Math.sin(next * Math.PI * 2)) * 0.34;
      const prevLift = fp.currentLiftM ?? targetLift;
      const smoothLift = prevLift + (targetLift - prevLift) * Math.min(1, dt * 6.0);
      fp.currentLiftM = smoothLift;
      const scaleDiv = fp.worldScaleY && fp.worldScaleY > 0.05 ? fp.worldScaleY : 1;
      fp.forkGroup.position.y = fp.baseY + smoothLift / scaleDiv;
      if (fp.loadGroup !== undefined && fp.loadBaseY !== undefined) {
        fp.loadGroup.position.y = fp.loadBaseY + smoothLift;
      }
    }
  });

  // 6. Articulated Working Humans (Patrolling & Stationed Engineers)
  runtime.assetHandles.forEach((h) => {
    if (!h.humanParts) return;
    const hp = h.humanParts;
    const hFactor = getSpeedFactor(h.spec.id);
    const prev = h.mobilePhase ?? 0;
    const phaseStep = dt * (h.spec.humanRole === 'walk' ? 0.14 : 1.4) * hFactor;
    const next = prev + phaseStep;
    h.mobilePhase = next;

    if (h.spec.humanRole === 'walk' && h.spec.walkBounds) {
      const cyc = next % 2;
      const [bMin, bMax, fixedCoord] = h.spec.walkBounds;
      const dir = cyc <= 1 ? 1 : -1;
      const u = cyc <= 1 ? cyc : 2 - cyc;
      const eased = u * u * (3 - 2 * u);
      const val = bMin + (bMax - bMin) * eased;
      const isX = h.spec.walkAxis === 'x';
      const wx = isX ? val : fixedCoord;
      const wz = isX ? fixedCoord : val;
      h.group.position.set(wx, 0, wz);
      h.group.rotation.y = isX ? (dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5) : dir > 0 ? 0 : Math.PI;
      h.centerWorld.set(wx, 0.95, wz);
      h.topWorld.set(wx, 2.05, wz);

      // Gait stride
      const gait = next * 18.0;
      const swing = Math.sin(gait) * 0.42 * (hFactor > 0 ? 1 : 0);
      hp.hipL.rotation.x = swing;
      hp.hipR.rotation.x = -swing;
      hp.armL.rotation.x = -swing * 0.7;
      hp.armR.rotation.x = swing * 0.7;
      hp.torso.position.y = 0.86 + Math.abs(Math.sin(gait)) * 0.025 * (hFactor > 0 ? 1 : 0);
      hp.head.rotation.y = Math.sin(next * 5.0) * 0.24;
    } else if (hFactor > 0) {
      // Stationed field gauge / bench / dock worker inspection motion
      const isWrench = h.spec.humanRole === 'wrench';
      hp.armR.rotation.x = -0.65 + Math.sin(next * 2.4) * (isWrench ? 0.34 : 0.14);
      hp.armR.rotation.z = isWrench ? Math.cos(next * 2.4) * 0.18 : 0.06;
      hp.armL.rotation.x = -0.35 + Math.sin(next * 1.3) * 0.08;
      hp.torso.rotation.y = Math.sin(next * 0.9) * 0.12;
      hp.head.rotation.y = Math.sin(next * 1.4) * 0.28;
      hp.head.rotation.x = Math.sin(next * 1.8) * 0.1;
    }
  });

  // 7. Flowing Fluid Pulse Beads along Orthogonal Process Pipes (scales with driver speed & pressure)
  runtime.flowBeads.forEach((b) => {
    const driverFactor = getSpeedFactor(b.driverId);
    const pressureFactor = getPressureFactor(b.driverId);
    b.mesh.visible = driverFactor > 0;
    if (driverFactor <= 0) return;
    b.t = (b.t + dt * b.speed * driverFactor * Math.sqrt(pressureFactor)) % 1;
    b.mesh.scale.setScalar(0.95 + Math.min(0.45, Math.max(-0.2, (pressureFactor - 1) * 0.35)));
    const targetDist = b.t * b.totalDist;
    let segIdx = 0;
    for (let i = 0; i < b.cumDist.length - 1; i++) {
      if (targetDist >= b.cumDist[i] && targetDist <= b.cumDist[i + 1]) {
        segIdx = i;
        break;
      }
    }
    const segStart = b.cumDist[segIdx];
    const segLen = Math.max(b.cumDist[segIdx + 1] - segStart, 0.0001);
    const alpha = (targetDist - segStart) / segLen;
    b.mesh.position.lerpVectors(b.points[segIdx], b.points[segIdx + 1], alpha);
  });
}
