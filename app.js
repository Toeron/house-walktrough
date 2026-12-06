import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// ============================================================================
// GRUTTO 4 — THREE.JS ARCHITECTURAL WALKTHROUGH
// Coordinates in meters (Y-up): x = SolidCraft X/1000, y = Z/1000, z = -Y/1000
// ============================================================================

const canvas = document.getElementById('viewport');
const roomLabelEl = document.getElementById('room-label');
const walkPrompt = document.getElementById('walk-prompt');
const crosshair = document.getElementById('crosshair');
const joystickEl = document.getElementById('joystick');
const joystickKnob = document.getElementById('joystick-knob');
const isTouchDevice = ('ontouchstart' in window) || navigator.maxTouchPoints > 0 || window.matchMedia('(pointer: coarse)').matches;
const btnMode = document.getElementById('btn-mode');
const btnDoors = document.getElementById('btn-doors');
const btnRoof = document.getElementById('btn-roof');
const btnLighting = document.getElementById('btn-lighting');
const roomButtons = [...document.querySelectorAll('.room-btn')];

// --- Renderer ---
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;

// --- Scene & Sky ---
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xc8dcf0);
scene.fog = new THREE.Fog(0xc8dcf0, 32, 95);

// --- Camera ---
const camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.12, 140);

// --- Orbit Controls (for Dollhouse / Orbit mode) ---
const orbit = new OrbitControls(camera, canvas);
orbit.enableDamping = true;
orbit.dampingFactor = 0.07;
orbit.maxPolarAngle = Math.PI * 0.495;
orbit.minDistance = 2.0;
orbit.maxDistance = 36.0;
orbit.target.set(1.4, 2.8, -4.7);
orbit.enabled = false;

// --- Lighting ---
const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x6b7265, 0.85);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfff5e4, 1.85);
sunLight.position.set(14, 22, 16);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.near = 2;
sunLight.shadow.camera.far = 60;
const d = 14;
sunLight.shadow.camera.left = -d;
sunLight.shadow.camera.right = d;
sunLight.shadow.camera.top = d;
sunLight.shadow.camera.bottom = -d;
sunLight.shadow.bias = -0.0005;
scene.add(sunLight);

// Warm interior room lights
const interiorLights = [];
const lightDefs = [
  [2.55, 2.25, -7.4, 8.5, 2.6],  // Woonkamer rear
  [3.80, 2.25, -2.2, 7.5, 2.0],  // Woonkamer front
  [1.20, 2.25, -1.0, 6.0, 2.2],  // Keuken
  [1.45, 2.25, -2.9, 5.5, 1.8],  // Entree
  [-1.82, 2.20, -6.5, 7.5, 2.0], // Garage
  [1.45, 4.95, -4.3, 5.5, 1.8],  // Overloop
  [1.15, 4.95, -2.3, 5.0, 2.2],  // Badkamer
  [3.70, 4.95, -2.9, 6.5, 2.0],  // Bed Front-R
  [3.55, 4.95, -6.8, 7.0, 2.2],  // Bed Rear-R
  [1.05, 4.95, -6.8, 6.0, 2.0],  // Bed Rear-L
  [2.60, 7.30, -4.7, 8.5, 2.4],  // Zolder
];
for (const [lx, ly, lz, dist, inten] of lightDefs) {
  const pl = new THREE.PointLight(0xffeed6, inten, dist, 1.6);
  pl.position.set(lx, ly, lz);
  scene.add(pl);
  interiorLights.push(pl);
}

// --- Exterior Ground (Lawn, Driveway, Path, Patio) ---
const envGroup = new THREE.Group();
const addGroundBox = (w, h, depth, x, y, z, color, rough = 0.9) => {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, depth),
    new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.0 })
  );
  mesh.position.set(x, y, z);
  mesh.receiveShadow = true;
  envGroup.add(mesh);
  return mesh;
};
const lawnMesh = addGroundBox(60, 0.1, 60, 1.0, -0.25, -4.5, 0x5c7d48, 0.95);
addGroundBox(3.5, 0.06, 11.0, -1.82, -0.19, 2.0, 0x8b8f96, 0.88); // Driveway
addGroundBox(1.4, 0.06, 4.5, -0.45, -0.19, -1.2, 0xb8b3a8, 0.85); // Front path
addGroundBox(6.4, 0.06, 4.6, 2.55, -0.19, -12.0, 0xb8b3a8, 0.85); // Rear patio
scene.add(envGroup);

// --- Room Presets (pos = feet position, yaw/pitch in radians) ---
const ROOMS = {
  woonkamer: { pos: new THREE.Vector3(3.1, 0.02, -7.2), yaw: 0.25, pitch: -0.04, label: 'Begane grond — Woonkamer' },
  keuken:    { pos: new THREE.Vector3(1.5, 0.02, -1.2), yaw: -2.45, pitch: -0.08, label: 'Begane grond — Keuken' },
  overloop:  { pos: new THREE.Vector3(1.5, 2.72, -4.35), yaw: -1.6, pitch: -0.05, label: '1e Verdieping — Overloop' },
  badkamer:  { pos: new THREE.Vector3(1.35, 2.72, -2.55), yaw: 1.85, pitch: -0.10, label: '1e Verdieping — Badkamer' },
  zolder:    { pos: new THREE.Vector3(2.8, 5.43, -4.7), yaw: 1.57, pitch: -0.06, label: '2e Verdieping — Zolder' },
  garage:    { pos: new THREE.Vector3(-1.82, 0.02, -6.6), yaw: Math.PI, pitch: -0.05, label: 'Begane grond — Garage' },
  exterior:  { pos: new THREE.Vector3(-2.6, 0.02, 6.6), yaw: -0.42, pitch: 0.16, label: 'Exterior — Front Yard' },
};

// --- State ---
let mode = 'walk'; // 'walk' | 'orbit'
let doorsOpen = false;
let roofHidden = false;
let eveningMode = false;
let pointerLocked = false;
let touchMoveX = 0; // -1..1 (left/right)
let touchMoveY = 0; // -1..1 (back/forward)
let joyTouchId = null;
let lookTouchId = null;
let lastLookX = 0;
let lastLookY = 0;

if (isTouchDevice) {
  walkPrompt.classList.add('fade-out');
  joystickEl.classList.remove('hidden');
}

const player = {
  pos: ROOMS.woonkamer.pos.clone(),
  velY: 0,
  yaw: ROOMS.woonkamer.yaw,
  pitch: ROOMS.woonkamer.pitch,
  crouching: false,
  eyeY: 1.62,
  bobTimer: 0,
};

const keys = new Set();
const doorMeshes = [];
const roofMeshes = [];
const solidColliders = [lawnMesh];
const floorColliders = [lawnMesh];

// --- Architectural PBR Material Palette ---
const MAT_OVERRIDES = {
  Glass_Panes: new THREE.MeshPhysicalMaterial({
    color: 0xaad8f5, transparent: true, opacity: 0.28, roughness: 0.06, metalness: 0.05, depthWrite: false, side: THREE.DoubleSide
  }),
  Velux_Glass: new THREE.MeshPhysicalMaterial({
    color: 0xaad8f5, transparent: true, opacity: 0.28, roughness: 0.06, metalness: 0.05, depthWrite: false, side: THREE.DoubleSide
  }),
  Shower_Glass: new THREE.MeshPhysicalMaterial({
    color: 0xc2e6fa, transparent: true, opacity: 0.24, roughness: 0.05, metalness: 0.05, depthWrite: false, side: THREE.DoubleSide
  }),
  Sanitary_Chrome: new THREE.MeshStandardMaterial({ color: 0xdce2e8, roughness: 0.16, metalness: 0.9 }),
  Sanitary_Porcelain: new THREE.MeshStandardMaterial({ color: 0xf8f9fb, roughness: 0.18, metalness: 0.0 }),
  Badkamer_Meubel: new THREE.MeshStandardMaterial({ color: 0xb68b5c, roughness: 0.55, metalness: 0.0 }),
  Roof_Front: new THREE.MeshStandardMaterial({ color: 0x84412b, roughness: 0.78, metalness: 0.0 }),
  Roof_Rear: new THREE.MeshStandardMaterial({ color: 0x84412b, roughness: 0.78, metalness: 0.0 }),
  Roof_Ridge_Cap: new THREE.MeshStandardMaterial({ color: 0x7a3a25, roughness: 0.78, metalness: 0.0 }),
  Garage_Pitched_Roof: new THREE.MeshStandardMaterial({ color: 0x84412b, roughness: 0.78, metalness: 0.0 }),
};

const NO_COLLIDE = new Set(['Glass_Panes', 'Velux_Glass', 'Shower_Glass']);
const DOOR_NAMES = new Set(['Exterior_Doors', 'Garage_Door']);
const ROOF_NAMES = new Set(['Roof_Front', 'Roof_Rear', 'Roof_Ridge_Cap', 'Garage_Pitched_Roof', 'Velux_Frame', 'Velux_Glass']);

// --- Load SolidCraft GLB ---
const loader = new GLTFLoader();
loader.load(
  './models/grutto4.glb',
  (gltf) => {
    const root = gltf.scene;
    // SolidCraft's GLB exporter already sets scale=0.001 and rotation=-90deg X on Node 0!
    root.updateMatrixWorld(true);

    root.traverse((obj) => {
      if (!obj.isMesh) return;
      const name = obj.name || obj.parent?.name || '';

      if (MAT_OVERRIDES[name]) {
        obj.material = MAT_OVERRIDES[name];
      } else if (obj.material) {
        obj.material.roughness = Math.max(obj.material.roughness ?? 0.75, 0.55);
      }

      const isGlass = NO_COLLIDE.has(name);
      obj.castShadow = !isGlass;
      obj.receiveShadow = true;

      if (DOOR_NAMES.has(name)) doorMeshes.push(obj);
      if (ROOF_NAMES.has(name)) roofMeshes.push(obj);

      if (!isGlass) {
        solidColliders.push(obj);
        floorColliders.push(obj);
      }
    });

    scene.add(root);
    teleportTo('woonkamer', false);
    updateRoomLabel();
  },
  undefined,
  (err) => {
    console.error('Failed to load grutto4.glb:', err);
    roomLabelEl.textContent = 'Model load error';
  }
);

// --- Teleport & Mode Switching ---
function teleportTo(roomKey, switchToWalk = false) {
  const r = ROOMS[roomKey];
  if (!r) return;
  player.pos.copy(r.pos);
  player.velY = 0;
  player.yaw = r.yaw;
  player.pitch = r.pitch;

  roomButtons.forEach((b) => b.classList.toggle('active', b.dataset.room === roomKey));

  if (switchToWalk && mode !== 'walk') setMode('walk');
  if (mode === 'orbit') {
    if (roomKey === 'exterior') {
      camera.position.set(-7.5, 7.5, 11.5);
      orbit.target.set(1.2, 2.8, -4.7);
    } else {
      camera.position.set(r.pos.x + 2.2, r.pos.y + 3.0, r.pos.z + 3.2);
      orbit.target.set(r.pos.x, r.pos.y + 1.2, r.pos.z);
    }
    orbit.update();
  } else {
    syncWalkCamera();
  }
  updateRoomLabel();
}

function setMode(nextMode) {
  mode = nextMode;
  const isWalk = mode === 'walk';
  orbit.enabled = !isWalk;
  btnMode.textContent = isWalk ? 'Walk' : 'Orbit';
  btnMode.classList.toggle('active', isWalk);
  canvas.classList.toggle('walk-ready', isWalk);

  if (!isWalk) {
    if (document.pointerLockElement) document.exitPointerLock();
    walkPrompt.classList.add('fade-out');
    crosshair.classList.add('hidden');
    joystickEl.classList.add('hidden');
    touchMoveX = 0;
    touchMoveY = 0;
    camera.position.set(-8.0, 8.0, 11.5);
    orbit.target.set(1.2, 2.8, -4.7);
    orbit.update();
  } else {
    syncWalkCamera();
    if (isTouchDevice) {
      joystickEl.classList.remove('hidden');
      walkPrompt.classList.add('fade-out');
    } else {
      walkPrompt.classList.remove('fade-out');
    }
  }
}

function toggleDoors() {
  doorsOpen = !doorsOpen;
  btnDoors.classList.toggle('active', doorsOpen);
  btnDoors.textContent = doorsOpen ? 'Doors: Open' : 'Doors';
  for (const m of doorMeshes) m.visible = !doorsOpen;
}

function toggleRoof() {
  roofHidden = !roofHidden;
  btnRoof.classList.toggle('active', roofHidden);
  btnRoof.textContent = roofHidden ? 'Roof: Off' : 'Roof';
  for (const m of roofMeshes) m.visible = !roofHidden;
}

function toggleLighting() {
  eveningMode = !eveningMode;
  btnLighting.classList.toggle('active', eveningMode);
  btnLighting.textContent = eveningMode ? 'Evening' : 'Daylight';
  if (eveningMode) {
    scene.background.setHex(0x182236);
    scene.fog.color.setHex(0x182236);
    sunLight.intensity = 0.25;
    hemiLight.intensity = 0.28;
    interiorLights.forEach((l) => (l.intensity = 4.2));
  } else {
    scene.background.setHex(0xc8dcf0);
    scene.fog.color.setHex(0xc8dcf0);
    sunLight.intensity = 1.85;
    hemiLight.intensity = 0.85;
    interiorLights.forEach((l) => (l.intensity = 2.1));
  }
}

// --- UI Events ---
btnMode.addEventListener('click', () => setMode(mode === 'walk' ? 'orbit' : 'walk'));
btnDoors.addEventListener('click', toggleDoors);
btnRoof.addEventListener('click', toggleRoof);
btnLighting.addEventListener('click', toggleLighting);
roomButtons.forEach((btn) =>
  btn.addEventListener('click', () => teleportTo(btn.dataset.room))
);

walkPrompt.addEventListener('click', () => {
  if (mode === 'walk') {
    if (isTouchDevice) walkPrompt.classList.add('fade-out');
    else canvas.requestPointerLock?.();
  }
});

canvas.addEventListener('click', () => {
  if (mode === 'walk' && !pointerLocked && !isTouchDevice) canvas.requestPointerLock?.();
});

// --- Mobile & Touch Controls (Pointer Events: Left Joystick = Walk, Canvas Drag = Look) ---
const JOY_MAX_R = 38;
function updateJoystick(clientX, clientY) {
  const rect = joystickEl.getBoundingClientRect();
  const cx = rect.left + rect.width * 0.5;
  const cy = rect.top + rect.height * 0.5;
  let dx = clientX - cx;
  let dy = clientY - cy;
  const dist = Math.hypot(dx, dy);
  if (dist > JOY_MAX_R) {
    dx = (dx / dist) * JOY_MAX_R;
    dy = (dy / dist) * JOY_MAX_R;
  }
  joystickKnob.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
  touchMoveX = dx / JOY_MAX_R;
  touchMoveY = -dy / JOY_MAX_R;
}

function resetJoystick() {
  joyTouchId = null;
  touchMoveX = 0;
  touchMoveY = 0;
  joystickKnob.style.transform = 'translate3d(0px, 0px, 0)';
}

function revealTouchControls() {
  if (mode === 'walk') {
    joystickEl.classList.remove('hidden');
    walkPrompt.classList.add('fade-out');
  }
}

joystickEl.addEventListener('pointerdown', (e) => {
  if (mode !== 'walk') return;
  e.preventDefault();
  e.stopPropagation();
  joyTouchId = e.pointerId;
  joystickEl.setPointerCapture?.(e.pointerId);
  updateJoystick(e.clientX, e.clientY);
});

joystickEl.addEventListener('pointermove', (e) => {
  if (mode !== 'walk' || e.pointerId !== joyTouchId) return;
  e.preventDefault();
  updateJoystick(e.clientX, e.clientY);
});

joystickEl.addEventListener('pointerup', (e) => {
  if (e.pointerId === joyTouchId) resetJoystick();
});
joystickEl.addEventListener('pointercancel', (e) => {
  if (e.pointerId === joyTouchId) resetJoystick();
});

canvas.addEventListener('pointerdown', (e) => {
  if (mode !== 'walk') return;
  if (e.pointerType === 'touch' || e.pointerType === 'pen') {
    revealTouchControls();
    if (lookTouchId === null && e.pointerId !== joyTouchId) {
      e.preventDefault();
      lookTouchId = e.pointerId;
      lastLookX = e.clientX;
      lastLookY = e.clientY;
      canvas.setPointerCapture?.(e.pointerId);
    }
  }
});

canvas.addEventListener('pointermove', (e) => {
  if (mode !== 'walk' || e.pointerId !== lookTouchId) return;
  e.preventDefault();
  const dx = e.clientX - lastLookX;
  const dy = e.clientY - lastLookY;
  lastLookX = e.clientX;
  lastLookY = e.clientY;
  const sens = 0.0055;
  player.yaw -= dx * sens;
  player.pitch = THREE.MathUtils.clamp(player.pitch - dy * sens, -1.42, 1.42);
});

const clearLookPointer = (e) => {
  if (e.pointerId === lookTouchId) lookTouchId = null;
};
canvas.addEventListener('pointerup', clearLookPointer);
canvas.addEventListener('pointercancel', clearLookPointer);

// Fallback: reveal joystick immediately on any touchstart anywhere
window.addEventListener('touchstart', revealTouchControls, { once: true, passive: true });

document.addEventListener('pointerlockchange', () => {
  pointerLocked = document.pointerLockElement === canvas;
  crosshair.classList.toggle('hidden', !pointerLocked);
  walkPrompt.classList.toggle('fade-out', pointerLocked || mode !== 'walk');
});

document.addEventListener('mousemove', (e) => {
  if (!pointerLocked || mode !== 'walk') return;
  const sens = 0.0022;
  player.yaw -= e.movementX * sens;
  player.pitch = THREE.MathUtils.clamp(player.pitch - e.movementY * sens, -1.42, 1.42);
});

window.addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (e.code === 'KeyE') toggleDoors();
  if (e.code === 'KeyR') toggleRoof();
  if (e.code === 'KeyL') toggleLighting();
  if (e.code === 'KeyC') player.crouching = !player.crouching;
  if (e.code === 'Tab') {
    e.preventDefault();
    setMode(mode === 'walk' ? 'orbit' : 'walk');
  }
  if (e.code === 'Digit1') teleportTo('woonkamer');
  if (e.code === 'Digit2') teleportTo('keuken');
  if (e.code === 'Digit3') teleportTo('overloop');
  if (e.code === 'Digit4') teleportTo('badkamer');
  if (e.code === 'Digit5') teleportTo('zolder');
  if (e.code === 'Digit6') teleportTo('garage');
  if (e.code === 'Digit7') teleportTo('exterior');
});

window.addEventListener('keyup', (e) => keys.delete(e.code));

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// --- First-Person Physics & Collision (with 180° Stair Climbing) ---
const raycaster = new THREE.Raycaster();
const downDir = new THREE.Vector3(0, -1, 0);
const tmpDir = new THREE.Vector3();
const tmpOrigin = new THREE.Vector3();

function getActiveColliders(list) {
  return list.filter((m) => m.visible);
}

function checkHorizontalBlocked(originPos, moveVec, radius = 0.25) {
  const len = moveVec.length();
  if (len < 1e-5) return false;
  tmpDir.copy(moveVec).divideScalar(len);
  const active = getActiveColliders(solidColliders);
  // Check at hip (0.55m) and chest (1.25m) height so stairs (<= 0.20m) are climbed smoothly while walls block
  for (const h of [0.55, 1.25]) {
    tmpOrigin.set(originPos.x, originPos.y + h, originPos.z);
    raycaster.set(tmpOrigin, tmpDir);
    raycaster.near = 0.01;
    raycaster.far = len + radius;
    if (raycaster.intersectObjects(active, false).length > 0) return true;
  }
  return false;
}

function sampleGroundY(x, curY, z) {
  const active = getActiveColliders(floorColliders);
  // Cast downward from 0.42m above feet so 180-deg stair treads (~0.193m rise) step up effortlessly
  tmpOrigin.set(x, curY + 0.42, z);
  raycaster.set(tmpOrigin, downDir);
  raycaster.near = 0.01;
  raycaster.far = 3.5;
  const hits = raycaster.intersectObjects(active, false);
  if (hits.length > 0) return hits[0].point.y;
  return -0.2;
}

function syncWalkCamera() {
  camera.position.set(player.pos.x, player.pos.y + player.eyeY, player.pos.z);
  camera.rotation.order = 'YXZ';
  camera.rotation.y = player.yaw;
  camera.rotation.x = player.pitch;
  camera.rotation.z = 0;
}

function updateRoomLabel() {
  const p = player.pos;
  let text = 'Exterior — Yard';
  if (p.z <= 0.35 && p.z >= -9.75 && p.x >= -3.6 && p.x <= 5.45) {
    if (p.x < -0.25 && p.y < 2.5) text = 'Begane grond — Garage';
    else if (p.y >= 5.2) text = '2e Verdieping — Zolder';
    else if (p.y >= 2.5) {
      if (p.x < 2.35 && p.z > -3.4) text = '1e Verdieping — Badkamer';
      else if (p.x < 2.05 && p.z > -5.4) text = '1e Verdieping — Overloop';
      else if (p.x < 2.05) text = '1e Verdieping — Slaapkamer (Rear L)';
      else if (p.z > -4.45) text = '1e Verdieping — Slaapkamer (Front R)';
      else text = '1e Verdieping — Slaapkamer (Rear R)';
    } else {
      if (p.x < 2.45 && p.z > -2.15) text = 'Begane grond — Keuken';
      else if (p.x < 2.45 && p.z > -4.40) text = 'Begane grond — Entree';
      else if (p.x < 2.45 && p.z > -5.45) text = 'Begane grond — Toilet / Kast';
      else text = 'Begane grond — Woonkamer';
    }
  }
  roomLabelEl.textContent = text;
}

// --- Animation Loop ---
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  if (mode === 'walk') {
    const forward = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
    const right = new THREE.Vector3(Math.cos(player.yaw), 0, -Math.sin(player.yaw));

    const move = new THREE.Vector3();
    if (keys.has('KeyW') || keys.has('ArrowUp')) move.add(forward);
    if (keys.has('KeyS') || keys.has('ArrowDown')) move.sub(forward);
    if (keys.has('KeyD') || keys.has('ArrowRight')) move.add(right);
    if (keys.has('KeyA') || keys.has('ArrowLeft')) move.sub(right);
    if (Math.abs(touchMoveY) > 0.08) move.addScaledVector(forward, touchMoveY);
    if (Math.abs(touchMoveX) > 0.08) move.addScaledVector(right, touchMoveX);

    const isMoving = move.lengthSq() > 0.002;
    if (isMoving) {
      if (move.lengthSq() > 1) move.normalize();
      const speed = player.crouching
        ? 1.4
        : (keys.has('ShiftLeft') || keys.has('ShiftRight')) ? 4.4 : 2.5;
      const step = move.multiplyScalar(speed * dt);

      // Slide cleanly along X and Z independently
      const stepX = new THREE.Vector3(step.x, 0, 0);
      if (!checkHorizontalBlocked(player.pos, stepX)) player.pos.x += step.x;
      const stepZ = new THREE.Vector3(0, 0, step.z);
      if (!checkHorizontalBlocked(player.pos, stepZ)) player.pos.z += step.z;
    }

    // Smooth floor / 180-deg stair vertical following
    const groundY = sampleGroundY(player.pos.x, player.pos.y, player.pos.z);
    if (groundY > player.pos.y) {
      // Climbing stairs smoothly
      player.pos.y = THREE.MathUtils.lerp(player.pos.y, groundY, Math.min(1, dt * 16));
      player.velY = 0;
    } else if (player.pos.y - groundY > 0.05) {
      player.velY -= 16 * dt;
      player.pos.y = Math.max(groundY, player.pos.y + player.velY * dt);
      if (player.pos.y <= groundY) player.velY = 0;
    } else {
      player.pos.y = groundY;
      player.velY = 0;
    }

    // Eye height + subtle head-bob
    const baseEye = player.crouching ? 1.04 : 1.62;
    let bob = 0;
    if (isMoving) {
      player.bobTimer += dt * 9.0;
      bob = Math.sin(player.bobTimer) * 0.022;
    } else {
      player.bobTimer = 0;
    }
    player.eyeY = THREE.MathUtils.lerp(player.eyeY, baseEye + bob, Math.min(1, dt * 12));

    syncWalkCamera();
    if (isMoving) updateRoomLabel();
  } else {
    orbit.update();
  }

  renderer.render(scene, camera);
}

animate();
