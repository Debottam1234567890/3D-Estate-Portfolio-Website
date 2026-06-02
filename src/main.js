import './style.css';
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { FontLoader } from 'three/examples/jsm/loaders/FontLoader.js';
import { TextGeometry } from 'three/examples/jsm/geometries/TextGeometry.js';

const gltfLoader = new GLTFLoader();
const fontLoader = new FontLoader();

// Web Audio API Synthesizer
let audioCtx = null;
let windOsc = null;
let windGain = null;

function initAudio() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  playAmbientWind();
}
window.addEventListener('keydown', initAudio, { once: true });

function playAmbientWind() {
  if (!audioCtx || windOsc) return;
  windOsc = audioCtx.createOscillator();
  windGain = audioCtx.createGain();
  windOsc.type = 'sine';
  windOsc.frequency.setValueAtTime(100, audioCtx.currentTime);
  windGain.gain.setValueAtTime(0.01, audioCtx.currentTime);
  windOsc.connect(windGain);
  windGain.connect(audioCtx.destination);
  windOsc.start();
}

function playSciFiDoor() {
  if (!audioCtx) return;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(150, audioCtx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(40, audioCtx.currentTime + 0.5);
  gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.5);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + 0.5);
}

function playZoneAlert() {
  if (!audioCtx) return;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(600, audioCtx.currentTime);
  osc.frequency.setValueAtTime(800, audioCtx.currentTime + 0.1);
  gain.gain.setValueAtTime(0, audioCtx.currentTime);
  gain.gain.linearRampToValueAtTime(0.1, audioCtx.currentTime + 0.05);
  gain.gain.linearRampToValueAtTime(0, audioCtx.currentTime + 0.3);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + 0.3);
}

// 1. The World - Three.js Scene Setup
const scene = new THREE.Scene();
scene.background = new THREE.Color('#87ceeb'); // Beautiful light blue background
scene.fog = new THREE.Fog('#87ceeb', 100, 800);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(0, 5, 10);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.appendChild(renderer.domElement);

// Lighting
const ambientLight = new THREE.AmbientLight(0xffffff, 0.65); // Slightly dimmer to let glows pop
scene.add(ambientLight);

const dirLight = new THREE.DirectionalLight(0xfff0dd, 2.0); // Brighter, warm sun
dirLight.position.set(100, 200, 50); // Move light high up for massive map
dirLight.castShadow = true;
dirLight.shadow.mapSize.width = 4096; // Huge shadow map
dirLight.shadow.mapSize.height = 4096;
dirLight.shadow.camera.near = 0.5;
dirLight.shadow.camera.far = 500;
const d = 300; // Frustum big enough to cover the massive 500x500 map!
dirLight.shadow.camera.left = -d;
dirLight.shadow.camera.right = d;
dirLight.shadow.camera.top = d;
dirLight.shadow.camera.bottom = -d;
dirLight.shadow.bias = -0.0005;
scene.add(dirLight);

// 2. The World - Cannon-es Physics Setup
const world = new CANNON.World();
world.gravity.set(0, -9.81, 0);

const dynamicProps = [];

// Physics Materials
const groundPhysMat = new CANNON.Material();
const cubePhysMat = new CANNON.Material();

const cubeGroundContactMat = new CANNON.ContactMaterial(groundPhysMat, cubePhysMat, {
  friction: 0.1,
  restitution: 0.1
});
world.addContactMaterial(cubeGroundContactMat);

// Ground (Three.js) - Bruno Simon's Slabs
const textureLoader = new THREE.TextureLoader();
const floorTexture = textureLoader.load('/textures/slabs.png');
floorTexture.wrapS = THREE.RepeatWrapping;
floorTexture.wrapT = THREE.RepeatWrapping;
floorTexture.repeat.set(50, 50); // Scale texture across massive map

const groundGeometry = new THREE.PlaneGeometry(1000, 1000);
const groundMaterial = new THREE.MeshStandardMaterial({ 
  map: floorTexture,
  roughness: 0.8,
  metalness: 0.1
});
const groundMesh = new THREE.Mesh(groundGeometry, groundMaterial);
groundMesh.rotation.x = -Math.PI / 2;
groundMesh.receiveShadow = true;
scene.add(groundMesh);

// Ground (Cannon-es)
const groundShape = new CANNON.Plane();
const groundBody = new CANNON.Body({ 
  mass: 0,
  material: groundPhysMat 
});
groundBody.addShape(groundShape);
groundBody.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
world.addBody(groundBody);

// --- ENVIRONMENT: Boundaries ---
const wallMaterial = new THREE.MeshStandardMaterial({ color: '#888888', roughness: 0.8 });

function createWall(x, z, width, depth) {
  const height = 20;
  // Visual
  const geometry = new THREE.BoxGeometry(width, height, depth);
  const mesh = new THREE.Mesh(geometry, wallMaterial);
  mesh.position.set(x, height / 2, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);

  // Physics
  const shape = new CANNON.Box(new CANNON.Vec3(width / 2, height / 2, depth / 2));
  const body = new CANNON.Body({ mass: 0, material: groundPhysMat, shape });
  body.position.copy(mesh.position);
  world.addBody(body);
}

// 1000x1000 area bounds
createWall(0, -500, 1000, 20);  // North wall
createWall(0, 500, 1000, 20);   // South wall
createWall(-500, 0, 20, 1000);  // West wall
createWall(500, 0, 20, 1000);   // East wall

// --- ENVIRONMENT: Zones (Floor Mats) ---
function createZone(x, z, color, width=100, depth=100) {
  const geometry = new THREE.PlaneGeometry(width, depth);
  const material = new THREE.MeshStandardMaterial({ color, roughness: 1 });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, 0.05, z); // Slightly raised to prevent z-fighting
  mesh.receiveShadow = true;
  scene.add(mesh);
}

createZone(-400, -400, '#ffd700'); // Trophy Hall (Golden-yellow)
createZone(400, -400, '#228b22');  // Botanical Atrium (Green)
createZone(400, 400, '#00008b');   // Engine Room (Deep blue)
createZone(-400, 400, '#4b0082');  // Neon Sanctum (Dark purple)
createZone(-450, 0, '#8b0000');  // Chess Hall (Red)
createZone(0, -400, '#8b4513');  // Bowling Alley (Wooden)

// --- ENVIRONMENT: Props (Engine Room) ---
function createProp(x, y, z, width, height, depth, color, mass = 0) {
  // Visual
  const geometry = new THREE.BoxGeometry(width, height, depth);
  const material = new THREE.MeshStandardMaterial({ color, roughness: 0.6 });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);

  // Physics
  const shape = new CANNON.Box(new CANNON.Vec3(width / 2, height / 2, depth / 2));
  const body = new CANNON.Body({ mass, material: groundPhysMat, shape });
  body.position.copy(mesh.position);
  if (mass > 0) {
    body.linearDamping = 0.5;
    body.angularDamping = 0.5;
  }
  world.addBody(body);
  
  if (mass > 0) {
    dynamicProps.push({ mesh, body, initialPos: new THREE.Vector3(x, y, z) });
  }
}

// Desk (centered roughly in Engine Room 400, 400)
createProp(400, 2.5, 400, 20, 5, 10, '#8b4513'); 

// --- PROCEDURAL COMPUTER MONITOR ---
const standGeo = new THREE.CylinderGeometry(0.5, 1, 2);
const standMat = new THREE.MeshStandardMaterial({ color: '#222222', roughness: 0.9 });
const standMesh = new THREE.Mesh(standGeo, standMat);
standMesh.position.set(400, 6, 398);
scene.add(standMesh);

const screenGeo = new THREE.BoxGeometry(10, 6, 0.5);
const screenMat = new THREE.MeshStandardMaterial({ color: '#111111', roughness: 0.9 });
const screenMesh = new THREE.Mesh(screenGeo, screenMat);
screenMesh.position.set(400, 8, 398);
// Glowing screen face
const screenFaceGeo = new THREE.PlaneGeometry(9.6, 5.6);
const screenFaceMat = new THREE.MeshBasicMaterial({ color: '#0055ff' });
const screenFaceMesh = new THREE.Mesh(screenFaceGeo, screenFaceMat);
screenFaceMesh.position.set(0, 0, 0.26);
screenMesh.add(screenFaceMesh);
scene.add(screenMesh);
// Physical body for computer
const compBody = new CANNON.Body({ mass: 0, shape: new CANNON.Box(new CANNON.Vec3(5, 4, 1)) });
compBody.position.set(400, 7, 398);
world.addBody(compBody);

// --- ALLEN MODULES (Dynamic Physics Books) ---
const allenBookColors = ['#006400', '#8B0000', '#00008B', '#006400', '#8B0000'];
for(let i=0; i<15; i++) {
  const bw = 3, bh = 0.8, bd = 4;
  const bookGeo = new THREE.BoxGeometry(bw, bh, bd);
  const bookMat = new THREE.MeshStandardMaterial({ color: allenBookColors[i % 5], roughness: 0.7 });
  const bookMesh = new THREE.Mesh(bookGeo, bookMat);
  
  // Messy stack
  const bx = 394 + Math.random() * 2;
  const by = 6 + i * 1.5;
  const bz = 400 + Math.random() * 2;
  bookMesh.position.set(bx, by, bz);
  bookMesh.rotation.y = Math.random() * 0.5 - 0.25;
  bookMesh.castShadow = true;
  scene.add(bookMesh);
  
  const bookBody = new CANNON.Body({ mass: 1, shape: new CANNON.Box(new CANNON.Vec3(bw/2, bh/2, bd/2)) });
  bookBody.position.copy(bookMesh.position);
  bookBody.quaternion.copy(bookMesh.quaternion);
  world.addBody(bookBody);
  dynamicProps.push({ mesh: bookMesh, body: bookBody, initialPos: new THREE.Vector3(bx, by, bz) });
}

// --- STATIONARY (Pens, Pencils) ---
const penGeo = new THREE.CylinderGeometry(0.1, 0.1, 1.5, 8);
const penMat = new THREE.MeshStandardMaterial({ color: '#ffcc00' });
for(let i=0; i<10; i++) {
  const penMesh = new THREE.Mesh(penGeo, penMat);
  const px = 398 + Math.random() * 4;
  const pz = 402 + Math.random() * 3;
  penMesh.position.set(px, 8, pz);
  penMesh.rotation.x = Math.PI / 2;
  penMesh.rotation.y = Math.random() * Math.PI;
  scene.add(penMesh);
  
  const pb = new CANNON.Body({ mass: 0.1, shape: new CANNON.Box(new CANNON.Vec3(0.1, 0.75, 0.1)) });
  pb.position.copy(penMesh.position);
  pb.quaternion.copy(penMesh.quaternion);
  world.addBody(pb);
  dynamicProps.push({ mesh: penMesh, body: pb, initialPos: new THREE.Vector3(px, 8, pz) });
}

// --- IIT & MOTIVATION POSTERS (Canvas Texture) ---
function createPoster(text, x, y, z) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#111111';
  ctx.fillRect(0, 0, 512, 1024);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 90px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  
  // Draw multiline text
  const words = text.split(' ');
  for(let i=0; i<words.length; i++) {
    ctx.fillText(words[i], 256, 300 + i * 120);
  }
  
  const tex = new THREE.CanvasTexture(canvas);
  const posterGeo = new THREE.PlaneGeometry(5, 10);
  const posterMat = new THREE.MeshBasicMaterial({ map: tex });
  const posterMesh = new THREE.Mesh(posterGeo, posterMat);
  posterMesh.position.set(x, y, z);
  scene.add(posterMesh);
}
createPoster("IIT JEE", 392, 12, 394);
createPoster("MONK MODE", 408, 12, 394);
createPoster("H.C. VERMA", 400, 12, 390);
createPoster("I.E. IRODOV", 396, 15, 392);
createPoster("GRIND!", 404, 15, 392);
createPoster("NO PAIN NO GAIN", 408, 15, 396);
createPoster("STAY FOCUSED", 392, 15, 396);

// --- Trophy Hall Props (-400, -400) ---
const pedestalGeo = new THREE.CylinderGeometry(5, 6, 5, 32);
const pedestalMat = new THREE.MeshStandardMaterial({ color: '#f5f5f5', roughness: 0.8, metalness: 0.1 });
const pedestalMesh = new THREE.Mesh(pedestalGeo, pedestalMat);
pedestalMesh.position.set(-400, 2.5, -400);
pedestalMesh.castShadow = true;
pedestalMesh.receiveShadow = true;
scene.add(pedestalMesh);

const pedLight = new THREE.PointLight(0xffffff, 50, 50);
pedLight.position.set(-400, 0.5, -400);
scene.add(pedLight);

const pedBoxShape = new CANNON.Box(new CANNON.Vec3(5, 2.5, 5));
const pedBody = new CANNON.Body({ mass: 0, material: groundPhysMat, shape: pedBoxShape });
pedBody.position.copy(pedestalMesh.position);
world.addBody(pedBody);

// Procedural Golden Trophy (Dynamic!)
const trophyMat = new THREE.MeshStandardMaterial({ 
  color: 0xffd700, metalness: 1.0, roughness: 0.1
});

const trophyMesh = new THREE.Group();
trophyMesh.scale.set(12.5, 12.5, 12.5);

const tBase = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.6, 0.5, 32), trophyMat);
tBase.position.y = -0.25;
tBase.castShadow = true;
trophyMesh.add(tBase);

const tBowl = new THREE.Mesh(new THREE.SphereGeometry(0.6, 32, 32), trophyMat);
tBowl.position.y = 0.4;
tBowl.scale.y = 0.8;
tBowl.castShadow = true;
trophyMesh.add(tBowl);

const tHandle1 = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.05, 16, 32), trophyMat);
tHandle1.position.set(-0.6, 0.4, 0);
tHandle1.castShadow = true;
trophyMesh.add(tHandle1);

const tHandle2 = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.05, 16, 32), trophyMat);
tHandle2.position.set(0.6, 0.4, 0);
tHandle2.castShadow = true;
trophyMesh.add(tHandle2);

scene.add(trophyMesh);

const trophyShape = new CANNON.Box(new CANNON.Vec3(7.5, 7.5, 7.5));
const trophyBody = new CANNON.Body({ mass: 20, material: groundPhysMat, shape: trophyShape });
trophyBody.position.set(-400, 12.5, -400);
world.addBody(trophyBody);
dynamicProps.push({ mesh: trophyMesh, body: trophyBody, initialPos: new THREE.Vector3(-400, 12.5, -400) });

// Easter Egg (Hardware Tablet) - Big fat 3D!
const tabletMesh = new THREE.Group();

const tabletGeo = new THREE.BoxGeometry(6, 1.0, 9);
const tabletBodyMat = new THREE.MeshStandardMaterial({ 
  color: '#222222', roughness: 0.6, metalness: 0.8 
});
const tabletBodyMesh = new THREE.Mesh(tabletGeo, tabletBodyMat);

const tabletScreenGeo = new THREE.PlaneGeometry(5.5, 8.5);
const tabletScreenMat = new THREE.MeshStandardMaterial({ 
  color: '#00ffff', emissive: '#0066cc', emissiveIntensity: 0.8, 
  transparent: true, opacity: 0.9, metalness: 0.9
});
const tabletScreenMesh = new THREE.Mesh(tabletScreenGeo, tabletScreenMat);
tabletScreenMesh.rotation.x = -Math.PI / 2;
tabletScreenMesh.position.y = 0.51; 

tabletMesh.add(tabletBodyMesh);
tabletMesh.add(tabletScreenMesh);
scene.add(tabletMesh);

const tabletShape = new CANNON.Box(new CANNON.Vec3(3, 0.5, 4.5));
const tabletBody = new CANNON.Body({ mass: 5, material: groundPhysMat, shape: tabletShape });
tabletBody.position.set(-390, 7.5, -400);
tabletBody.quaternion.setFromEuler(0.2, 0.5, 0.1);
tabletBody.linearDamping = 0.5;
tabletBody.angularDamping = 0.5;
world.addBody(tabletBody);

dynamicProps.push({ mesh: tabletMesh, body: tabletBody, initialPos: new THREE.Vector3(-390, 7.5, -400) });

// --- Botanical Atrium Props (400, -400) ---
let farmerModel = null;
gltfLoader.load('/avatar.glb', (gltf) => {
  const model = gltf.scene;
  
  const box = new THREE.Box3().setFromObject(model);
  const center = box.getCenter(new THREE.Vector3());
  model.position.x = -center.x;
  model.position.z = -center.z;
  model.position.y = -box.min.y;
  
  farmerModel = new THREE.Group();
  farmerModel.add(model);
  
  // Scale to match player drone size
  farmerModel.scale.set(10.0, 10.0, 10.0);
  farmerModel.position.set(400, 0, -375);
  farmerModel.rotation.y = -Math.PI / 1.5; // Turn towards the plants slightly

  model.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
      if (child.material) {
        child.material = child.material.clone();
        child.material.color.setHex(0xc68642); // Warm skin tone
      }
    }
  });

  scene.add(farmerModel);
});

// Physics for Farmer
const farmerShape = new CANNON.Box(new CANNON.Vec3(2.0, 4.75, 2.0));
const farmerBody = new CANNON.Body({ mass: 0, material: groundPhysMat, shape: farmerShape });
farmerBody.position.set(400, 4.75, -375);
world.addBody(farmerBody);

// Load and Scatter 3D Plants
gltfLoader.load('/plant.glb', (gltf) => {
  const basePlant = gltf.scene;
  
  const box = new THREE.Box3().setFromObject(basePlant);
  const size = box.getSize(new THREE.Vector3());
  
  // Normalize the plant scale so it's guaranteed to be a reasonable size (e.g., 1.5 units tall)
  const maxDim = Math.max(size.x, size.y, size.z);
  if (maxDim > 0 && maxDim !== Infinity) {
    const scaleFactor = 1.5 / maxDim;
    basePlant.scale.set(scaleFactor, scaleFactor, scaleFactor);
  }
  
  // Recompute bounding box after scaling
  const scaledBox = new THREE.Box3().setFromObject(basePlant);
  const center = scaledBox.getCenter(new THREE.Vector3());
  
  basePlant.position.x = -center.x;
  basePlant.position.z = -center.z;
  basePlant.position.y = -scaledBox.min.y;
  
  const plantWrapper = new THREE.Group();
  
  // 1. Add Procedural Soil Patch
  const soilGeo = new THREE.CylinderGeometry(0.8, 1.0, 0.2, 16);
  const soilMat = new THREE.MeshStandardMaterial({ color: '#2d1b11', roughness: 1.0 });
  const soil = new THREE.Mesh(soilGeo, soilMat);
  soil.position.y = 0.1;
  soil.receiveShadow = true;
  plantWrapper.add(soil);

  // 2. Add Plant GLB
  basePlant.position.y += 0.2; // Sit on top of the soil
  plantWrapper.add(basePlant);
  
  // 4x6 grid of randomized plants
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 6; j++) {
      const clone = plantWrapper.clone();
      
      // Make them significantly larger and chunkier
      const s = 5.0 + Math.random() * 4.0; 
      clone.scale.set(s, s, s);
      
      const px = 370 + i * 20 + (Math.random() - 0.5) * 5;
      const pz = -440 + j * 15 + (Math.random() - 0.5) * 5;
      clone.position.set(px, 0, pz);
      
      clone.rotation.y = Math.random() * Math.PI * 2;
      
      // Force materials to be hyper-visible, glowing, and double-sided
      clone.traverse((child) => {
        if (child.isMesh) {
          child.castShadow = true;
          child.receiveShadow = true;
          
          // Apply extreme vibrance to the GLB models (ignore the soil mesh)
          if (child.material && child.geometry !== soilGeo) { 
            const materials = Array.isArray(child.material) ? child.material : [child.material];
            
            const newMaterials = materials.map(mat => {
              const newMat = mat.clone();
              
              // Generate a vivid, bright green
              const brightGreen = new THREE.Color(
                0.1 + Math.random() * 0.3, 
                0.7 + Math.random() * 0.3, 
                0.1 + Math.random() * 0.3
              );
              newMat.color.copy(brightGreen);
              
              // Make it literally glow slightly in the dark
              newMat.emissive = brightGreen.clone().multiplyScalar(0.4);
              newMat.emissiveIntensity = 1.0;
              newMat.roughness = 0.2;
              
              // CRITICAL FIXES FOR INVISIBLE GLBs:
              newMat.side = THREE.DoubleSide; // Fix invisible thin leaves (backface culling)
              newMat.transparent = false;     // Fix alpha sorting/transparency bugs
              newMat.opacity = 1.0;
              newMat.alphaTest = 0.5;         // Just in case it's a leaf texture with an alpha mask
              
              return newMat;
            });
            
            child.material = Array.isArray(child.material) ? newMaterials : newMaterials[0];
          }
        }
      });
      
      scene.add(clone);
      
      const plantShape = new CANNON.Box(new CANNON.Vec3(0.5 * s, 0.8 * s, 0.5 * s));
      const plantBody = new CANNON.Body({ mass: 0, material: groundPhysMat, shape: plantShape });
      plantBody.position.set(px, 0.8 * s, pz);
      world.addBody(plantBody);
    }
  }
});

// --- Neon Sanctum Props (-400, 400) ---

// Dark angular desk (Lowered to height 1.0)
const neonDeskGeo = new THREE.BoxGeometry(20, 5.0, 10);
const neonDeskMat = new THREE.MeshStandardMaterial({ color: '#222222', metalness: 0.8, roughness: 0.2 });
const neonDesk = new THREE.Mesh(neonDeskGeo, neonDeskMat);
neonDesk.position.set(-400, 2.5, 400);
neonDesk.castShadow = true;
scene.add(neonDesk);

const neonDeskShape = new CANNON.Box(new CANNON.Vec3(10, 2.5, 5));
const neonDeskBody = new CANNON.Body({ mass: 0, material: groundPhysMat, shape: neonDeskShape });
neonDeskBody.position.copy(neonDesk.position);
world.addBody(neonDeskBody);

// Student NPC (Dynamic!)
const studentGroup = new THREE.Group();
const studentBodyGeo = new THREE.BoxGeometry(5, 7.5, 4);
const studentBodyMat = new THREE.MeshStandardMaterial({ color: '#111111', roughness: 0.8 }); // Dark hoodie
const sBody = new THREE.Mesh(studentBodyGeo, studentBodyMat);
sBody.position.y = 3.75;
sBody.castShadow = true;
studentGroup.add(sBody);

const studentHeadGeo = new THREE.BoxGeometry(3, 3, 3);
const studentHeadMat = new THREE.MeshStandardMaterial({ color: '#c68642', roughness: 0.5 });
const sHead = new THREE.Mesh(studentHeadGeo, studentHeadMat);
sHead.position.y = 9.0;
sHead.castShadow = true;
studentGroup.add(sHead);

const visorGeo = new THREE.BoxGeometry(3.25, 0.75, 1.0);
const visorMat = new THREE.MeshBasicMaterial({ color: '#00ffff' }); // Glowing cyan smart glasses
const sVisor = new THREE.Mesh(visorGeo, visorMat);
sVisor.position.set(0, 9.25, 1.3);
studentGroup.add(sVisor);

scene.add(studentGroup);

const studentShape = new CANNON.Box(new CANNON.Vec3(2.5, 5.25, 2.0));
const studentBodyPhys = new CANNON.Body({ mass: 20, material: groundPhysMat, shape: studentShape });
studentBodyPhys.position.set(-400, 5.25, 390);
studentBodyPhys.linearDamping = 0.5;
studentBodyPhys.angularDamping = 0.5;
world.addBody(studentBodyPhys);

dynamicProps.push({ mesh: studentGroup, body: studentBodyPhys, initialPos: new THREE.Vector3(-400, 5.25, 390) });

// Clean, Towering Command Center of Code Monitors
const codeCanvas = document.createElement('canvas');
codeCanvas.width = 512;
codeCanvas.height = 512;
const ctx = codeCanvas.getContext('2d');
ctx.fillStyle = '#000000';
ctx.fillRect(0, 0, 512, 512);
ctx.font = 'bold 24px monospace';
ctx.fillStyle = '#00ff66';
const lines = [
  "import asyncio",
  "from agents import WispenTutor",
  "",
  "async def compile_neural_pathway():",
  "    print('Initializing modules...')",
  "    await WispenTutor.analyze()",
  "    return True",
  "",
  "# Generating ASTs...",
  "# Evaluating context...",
  "status = 'ONLINE'"
];
lines.forEach((line, i) => ctx.fillText(line, 20, 50 + i * 35));
const codeTexture = new THREE.CanvasTexture(codeCanvas);

const monitorGeoBig = new THREE.BoxGeometry(20.0, 12.0, 2.0); 
const basePlastic = new THREE.MeshStandardMaterial({ color: '#111111' });
const screenGlow = new THREE.MeshBasicMaterial({ map: codeTexture });
const monitorMat = [basePlastic, basePlastic, basePlastic, basePlastic, screenGlow, basePlastic];

const monitorShapeBig = new CANNON.Box(new CANNON.Vec3(10.0, 6.0, 1.0));

// Build a clean, semi-circle array behind the desk
for (let row = 0; row < 2; row++) {
  for (let col = 0; col < 3; col++) {
    const mesh = new THREE.Mesh(monitorGeoBig, monitorMat);
    const angle = (col - 1.0) * (Math.PI / 6); 
    const radius = 25.0;
    
    const px = -400 + Math.sin(angle) * radius;
    const pz = 400 + Math.cos(angle) * radius; 
    const py = 6.0 + row * 13.0;
    
    mesh.position.set(px, py, pz);
    mesh.rotation.y = angle + Math.PI;
    mesh.castShadow = true;
    scene.add(mesh);
    
    const body = new CANNON.Body({ mass: 0, material: groundPhysMat, shape: monitorShapeBig }); // Static to look clean
    body.position.copy(mesh.position);
    body.quaternion.copy(mesh.quaternion);
    world.addBody(body);
  }
}

// Massive Structured Bookshelves
const shelfGeo = new THREE.BoxGeometry(40, 2, 8);
const shelfMat = new THREE.MeshStandardMaterial({ color: '#442211', roughness: 0.9 });
const shelfShape = new CANNON.Box(new CANNON.Vec3(20, 1, 4));

for (let s = 1; s <= 4; s++) {
  const shelfY = s * 10;
  const mesh = new THREE.Mesh(shelfGeo, shelfMat);
  mesh.position.set(-440, shelfY, 400);
  mesh.rotation.y = Math.PI / 2;
  mesh.castShadow = true;
  scene.add(mesh);
  
  const body = new CANNON.Body({ mass: 0, material: groundPhysMat, shape: shelfShape });
  body.position.copy(mesh.position);
  body.quaternion.copy(mesh.quaternion);
  world.addBody(body);
}

// Organized Dynamic Books on the shelves
const bookColors = ['#8b0000', '#00008b', '#006400', '#ffd700', '#8a2be2', '#aaaaaa'];
for (let i = 0; i < 40; i++) {
  const bw = 2.0;
  const bh = 5.0 + Math.random() * 2.0;
  const bd = 4.0;
  
  const bookGeo = new THREE.BoxGeometry(bw, bh, bd);
  const bookMat = new THREE.MeshStandardMaterial({ 
    color: bookColors[Math.floor(Math.random() * bookColors.length)], 
    roughness: 0.9 
  });
  const bookMesh = new THREE.Mesh(bookGeo, bookMat);
  
  const shelfLevel = Math.floor(i / 10) + 1;
  const bookPosOnShelf = (i % 10) * 3 - 13.5; 
  
  const px = -440;
  const pz = 400 + bookPosOnShelf;
  const py = shelfLevel * 10 + 1 + bh/2; 
  
  bookMesh.position.set(px, py, pz);
  bookMesh.castShadow = true;
  scene.add(bookMesh);
  
  const bookShape = new CANNON.Box(new CANNON.Vec3(bw/2, bh/2, bd/2));
  const bookBody = new CANNON.Body({ mass: 2, material: groundPhysMat, shape: bookShape });
  bookBody.position.copy(bookMesh.position);
  bookBody.linearDamping = 0.5;
  world.addBody(bookBody);
  
  dynamicProps.push({ mesh: bookMesh, body: bookBody, initialPos: new THREE.Vector3(px, py, pz) });
}

// Cyberpunk Lighting
const neonCyanLight = new THREE.PointLight('#00ffff', 25, 100);
neonCyanLight.position.set(-410, 20, 400);
scene.add(neonCyanLight);

const neonMagentaLight = new THREE.PointLight('#ff00ff', 25, 100);
neonMagentaLight.position.set(-390, 20, 400);
scene.add(neonMagentaLight);

// --- Grand Chess Hall (-450, 0) ---
const squareSize = 17.5;
const whiteSqMat = new THREE.MeshStandardMaterial({ color: '#eeeeee', roughness: 0.1 });
const blackSqMat = new THREE.MeshStandardMaterial({ color: '#222222', roughness: 0.1 });
const sqGeo = new THREE.BoxGeometry(squareSize, 1.0, squareSize);

for (let i = 0; i < 8; i++) {
  for (let j = 0; j < 8; j++) {
    const isWhite = (i + j) % 2 === 0;
    const mesh = new THREE.Mesh(sqGeo, isWhite ? whiteSqMat : blackSqMat);
    mesh.position.set(
      -450 - 70 + squareSize/2 + i * squareSize, 
      0.5, 
      0 - 70 + squareSize/2 + j * squareSize
    );
    mesh.receiveShadow = true;
    scene.add(mesh);
  }
}

const marbleMat = new THREE.MeshPhysicalMaterial({ 
  color: '#f8f8f8', 
  roughness: 0.1, 
  metalness: 0.1,
  clearcoat: 1.0,
  clearcoatRoughness: 0.2
});
const scaffoldMat = new THREE.MeshBasicMaterial({ color: '#ffcc00', wireframe: true, transparent: true, opacity: 0.5 });

function createChessPiece(x, z, hasScaffold) {
  const pieceGroup = new THREE.Group();
  
  const base = new THREE.Mesh(new THREE.CylinderGeometry(7.5, 7.5, 5.0, 16), marbleMat);
  base.position.set(0, -2.5, 0); 
  base.castShadow = true;
  pieceGroup.add(base);

  const top = new THREE.Mesh(new THREE.SphereGeometry(6.0, 16, 16), marbleMat);
  top.position.set(0, 5.0, 0);
  top.castShadow = true;
  pieceGroup.add(top);

  if (hasScaffold) {
    const scaffold = new THREE.Mesh(new THREE.BoxGeometry(20, 25, 20), scaffoldMat);
    scaffold.position.set(0, 5.0, 0);
    pieceGroup.add(scaffold);
  }
  
  pieceGroup.position.set(x, 7.5, z);
  scene.add(pieceGroup);

  const shape = new CANNON.Box(new CANNON.Vec3(7.5, 7.5, 7.5));
  const body = new CANNON.Body({ mass: 25, material: groundPhysMat, shape });
  body.position.copy(pieceGroup.position);
  body.linearDamping = 0.5;
  body.angularDamping = 0.5;
  world.addBody(body);
  
  dynamicProps.push({ mesh: pieceGroup, body, initialPos: new THREE.Vector3(x, 7.5, z) });
}

createChessPiece(-450 + 20, 0 + 20, true);
createChessPiece(-450 - 20, 0 - 25, true);
createChessPiece(-450 + 5, 0 - 45, false);

// --- FANTASY PLAYGROUNDS ---

// 1. The Bouncy Castle (Pink Zone)
createZone(350, 0, '#ff1493', 100, 100);
const bouncyPhysMat = new CANNON.Material();
const bouncyContactMat = new CANNON.ContactMaterial(groundPhysMat, bouncyPhysMat, {
  friction: 0.1, restitution: 1.2
});
world.addContactMaterial(bouncyContactMat);

const bouncyCubeContactMat = new CANNON.ContactMaterial(cubePhysMat, bouncyPhysMat, {
  friction: 0.1, restitution: 1.5 // Extra bouncy when drone hits it!
});
world.addContactMaterial(bouncyCubeContactMat);

// Beautiful Glass Spheres
const bouncySphereMat = new THREE.MeshPhysicalMaterial({ 
  color: '#ff69b4', 
  transmission: 0.9, // Glass-like
  opacity: 1, 
  metalness: 0, 
  roughness: 0.05, 
  ior: 1.5, 
  thickness: 2.0 
});

for (let i = 0; i < 20; i++) {
  const r = 3 + Math.random() * 5;
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(r, 64, 64), // High-poly for beautiful glass
    bouncySphereMat
  );
  const px = 350 + (Math.random()-0.5)*80;
  const pz = 0 + (Math.random()-0.5)*80;
  mesh.position.set(px, 50 + Math.random()*50, pz);
  mesh.castShadow = true;
  scene.add(mesh);
  
  const body = new CANNON.Body({
    mass: 5, material: bouncyPhysMat, shape: new CANNON.Sphere(r)
  });
  body.position.copy(mesh.position);
  body.linearDamping = 0.1;
  world.addBody(body);
  dynamicProps.push({ mesh, body, initialPos: mesh.position.clone() });
}

// 2. The Mystical Monolith (Cyan Zone with Zero-G Orbs)
createZone(0, 400, '#00ced1', 100, 100);

// Complex Monolith: Glowing inner core with physical glass outer shell!
const monolithGroup = new THREE.Group();

const innerCoreGeo = new THREE.CylinderGeometry(2, 2, 78, 16);
const innerCoreMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
const innerCore = new THREE.Mesh(innerCoreGeo, innerCoreMat);
monolithGroup.add(innerCore);

const monolithGeo = new THREE.BoxGeometry(10, 80, 10);
const monolithMat = new THREE.MeshPhysicalMaterial({ 
  color: '#00ffff', transmission: 0.9, opacity: 1, metalness: 0.2, roughness: 0.05, ior: 1.3 
});
const monolith = new THREE.Mesh(monolithGeo, monolithMat);
monolithGroup.add(monolith);

monolithGroup.position.set(0, 40, 400);
scene.add(monolithGroup);

const monolithBody = new CANNON.Body({ mass: 0, material: groundPhysMat, shape: new CANNON.Box(new CANNON.Vec3(5, 40, 5)) });
monolithBody.position.copy(monolithGroup.position);
world.addBody(monolithBody);

// Zero-G Floating Orbs (Glowing)
for (let i = 0; i < 30; i++) {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(2.5, 32, 32),
    new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#00ffff', emissiveIntensity: 2.0 })
  );
  const px = 0 + (Math.random()-0.5)*70;
  const pz = 400 + (Math.random()-0.5)*70;
  const py = 10 + Math.random()*50;
  mesh.position.set(px, py, pz);
  scene.add(mesh);
  
  const body = new CANNON.Body({ mass: 1, material: groundPhysMat, shape: new CANNON.Sphere(2.5) });
  body.position.copy(mesh.position);
  body.linearDamping = 0.5;
  world.addBody(body);
  
  dynamicProps.push({ mesh, body, initialPos: mesh.position.clone(), isZeroG: true });
}

// 3. The Grand Domino Trail
const dominoGeo = new THREE.BoxGeometry(2.5, 20, 10);
// Premium ceramic finish for dominoes!
const dominoMat = new THREE.MeshPhysicalMaterial({ 
  color: '#ff4500', 
  clearcoat: 1.0, 
  clearcoatRoughness: 0.1, 
  roughness: 0.4, 
  metalness: 0.1 
});
const dominoShape = new CANNON.Box(new CANNON.Vec3(1.25, 10, 5));

for (let i = 0; i < 75; i++) {
  const t = i / 75;
  const px = -200 + Math.sin(t * Math.PI * 6) * 60 + t * 200;
  const pz = 0 + Math.cos(t * Math.PI * 6) * 60 - t * 150;
  
  const mesh = new THREE.Mesh(dominoGeo, dominoMat);
  mesh.position.set(px, 10, pz);
  
  // Orient them facing along the curve
  const nextT = (i+1)/75;
  const npx = -200 + Math.sin(nextT * Math.PI * 6) * 60 + nextT * 200;
  const npz = 0 + Math.cos(nextT * Math.PI * 6) * 60 - nextT * 150;
  const angle = Math.atan2(npx - px, npz - pz);
  mesh.rotation.y = angle;
  
  mesh.castShadow = true;
  scene.add(mesh);
  
  const body = new CANNON.Body({ mass: 15, material: groundPhysMat, shape: dominoShape });
  body.position.copy(mesh.position);
  body.quaternion.copy(mesh.quaternion);
  body.linearDamping = 0.5;
  body.angularDamping = 0.5;
  world.addBody(body);
  
  dynamicProps.push({ mesh, body, initialPos: new THREE.Vector3(px, 10, pz) });
}

// 4. The Bowling Alley (0, -400)
const laneGeo = new THREE.BoxGeometry(30, 2, 120);
const laneMat = new THREE.MeshPhysicalMaterial({ 
  color: '#d2b48c', roughness: 0.1, clearcoat: 1.0, clearcoatRoughness: 0.1 
});
const laneMesh = new THREE.Mesh(laneGeo, laneMat);
laneMesh.position.set(0, 1, -400);
laneMesh.castShadow = true;
laneMesh.receiveShadow = true;
scene.add(laneMesh);

const laneShape = new CANNON.Box(new CANNON.Vec3(15, 1, 60));
const laneBody = new CANNON.Body({ mass: 0, material: groundPhysMat, shape: laneShape });
laneBody.position.copy(laneMesh.position);
world.addBody(laneBody);

// Bowling Pins
const pinGeo = new THREE.CylinderGeometry(1.5, 2.5, 10, 16);
const pinMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.2 });
const pinShape = new CANNON.Cylinder(1.5, 2.5, 10, 16);
// Rotate cannon cylinder to match THREE.js orientation (which is Y up, cannon cylinder is Z up by default... wait, cannon cylinder is Z up! We must rotate the shape!)
const pinQuat = new CANNON.Quaternion();
pinQuat.setFromEuler(-Math.PI / 2, 0, 0);

const pinRows = 4;
let pinCount = 0;
for (let r = 0; r < pinRows; r++) {
  for (let c = 0; c <= r; c++) {
    const px = 0 + (c * 6) - (r * 3);
    const pz = -445 + (r * 6);
    
    const mesh = new THREE.Mesh(pinGeo, pinMat);
    mesh.position.set(px, 7, pz);
    mesh.castShadow = true;
    scene.add(mesh);
    
    // Create body and add the rotated shape to align with THREE.js Cylinder (Y-axis up)
    const body = new CANNON.Body({ mass: 3, material: groundPhysMat });
    body.addShape(pinShape, new CANNON.Vec3(0,0,0), pinQuat);
    body.position.copy(mesh.position);
    body.linearDamping = 0.1;
    body.angularDamping = 0.5;
    world.addBody(body);
    
    dynamicProps.push({ mesh, body, initialPos: new THREE.Vector3(px, 7, pz) });
    pinCount++;
  }
}

// Giant Bowling Ball
const ballGeo = new THREE.SphereGeometry(4, 32, 32);
const ballMat = new THREE.MeshPhysicalMaterial({ 
  color: '#ff0044', roughness: 0.1, clearcoat: 1.0, metalness: 0.2
});
const ballMesh = new THREE.Mesh(ballGeo, ballMat);
ballMesh.position.set(0, 6, -350);
ballMesh.castShadow = true;
scene.add(ballMesh);

const ballBody = new CANNON.Body({ mass: 50, material: groundPhysMat, shape: new CANNON.Sphere(4) });
ballBody.position.copy(ballMesh.position);
ballBody.linearDamping = 0.1;
ballBody.angularDamping = 0.1;
world.addBody(ballBody);

dynamicProps.push({ mesh: ballMesh, body: ballBody, initialPos: new THREE.Vector3(0, 6, -350) });

// 3. The Player - Glowing Blue Cube (Three.js)
const cubeSize = 2.0; // Scaled down to match standard house scale
const cubeGeometry = new THREE.BoxGeometry(cubeSize, cubeSize, cubeSize);
const cubeMaterial = new THREE.MeshStandardMaterial({ 
  color: '#0077ff',
  emissive: '#0044aa',
  emissiveIntensity: 0.8,
  roughness: 0.1,
  metalness: 0.9
});
const cubeMesh = new THREE.Mesh(cubeGeometry, cubeMaterial);
cubeMesh.visible = false; // Make the placeholder invisible
cubeMesh.castShadow = true;
scene.add(cubeMesh);

// Load GLTF Model
let playerModel = null;
gltfLoader.load('/avatar.glb', (gltf) => {
  const innerModel = gltf.scene;
  
  // Center the pivot point using a bounding box
  const box = new THREE.Box3().setFromObject(innerModel);
  const center = box.getCenter(new THREE.Vector3());
  
  // Center X and Z, but align the lowest point to Y = 0
  innerModel.position.x = -center.x;
  innerModel.position.z = -center.z;
  innerModel.position.y = -box.min.y;
  
  // Create a wrapper group to act as the main visual player model
  playerModel = new THREE.Group();
  playerModel.add(innerModel);
  
  // Scale to standard size
  playerModel.scale.set(2.0, 2.0, 2.0); 
  
  innerModel.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
      if (child.material) {
        child.material = child.material.clone();
        child.material.color.setHex(0xc68642); // Warm skin tone
      }
    }
  });

  // Add the generated cyberpunk face screen!
  const textureLoader = new THREE.TextureLoader();
  textureLoader.load('/robot_face.png', (texture) => {
    const faceGeo = new THREE.PlaneGeometry(0.6, 0.6);
    const faceMat = new THREE.MeshBasicMaterial({ 
      map: texture, 
      transparent: true,
      side: THREE.DoubleSide
    });
    const faceMesh = new THREE.Mesh(faceGeo, faceMat);
    
    // Position the face slightly elevated and protruding from the front (+Z axis of the group)
    faceMesh.position.set(0, 0.5, 0.4); 
    // Rotate the mesh 180 degrees around Z to fix the upside-down texture
    faceMesh.rotation.z = Math.PI;
    playerModel.add(faceMesh);
  });

  scene.add(playerModel);
});

// Player (Cannon-es)
const cubeShape = new CANNON.Box(new CANNON.Vec3(cubeSize / 2, cubeSize / 2, cubeSize / 2));
const cubeBody = new CANNON.Body({
  mass: 200, // Make the player massively heavy for crushing objects!
  position: new CANNON.Vec3(0, 25, 0),
  shape: cubeShape,
  material: cubePhysMat
});
cubeBody.linearDamping = 0.4; // Reduced for drifting!
cubeBody.angularDamping = 0.4;
// Prevent the cube from tumbling/rolling over so it slides smoothly
cubeBody.fixedRotation = true;
cubeBody.updateMassProperties();
world.addBody(cubeBody);

// 4. Controls
const keys = {
  w: false,
  a: false,
  s: false,
  d: false,
  shift: false
};

window.addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  if (keys.hasOwnProperty(key)) keys[key] = true;
  if (key === ' ' && Math.abs(cubeBody.velocity.y) < 1.0) {
    cubeBody.velocity.y = 100;
  }
});

window.addEventListener('keyup', (e) => {
  const key = e.key.toLowerCase();
  if (keys.hasOwnProperty(key)) keys[key] = false;
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// UI Setup
const uiOverlay = document.getElementById('ui-overlay');
const uiText = document.getElementById('ui-text');
const flashOverlay = document.getElementById('flash-overlay');
const scanOverlay = document.getElementById('scan-overlay');

const deskPosition = new THREE.Vector3(400, 2.5, 400);
const trophyPosition = new THREE.Vector3(-400, 2.5, -400);
const farmerPosition = new THREE.Vector3(400, 2.5, -400);
const neonPosition = new THREE.Vector3(-400, 2.5, 400);
const chessPosition = new THREE.Vector3(-450, 2.5, 0);

// --- Glass Mansion Walls & Automated Doors ---
const glassGeo = new THREE.BoxGeometry(300, 50, 2);
const glassMat = new THREE.MeshPhysicalMaterial({ 
  color: '#ffff00', transmission: 0.8, opacity: 1, metalness: 0.1, roughness: 0.05, ior: 1.5, side: THREE.DoubleSide
});
const glassDoors = [];

function createGlassRoom(x, z, title) {
  const wall1 = new THREE.Mesh(glassGeo, glassMat);
  wall1.position.set(x, 25, z - 150);
  scene.add(wall1);

  const wall2 = new THREE.Mesh(glassGeo, glassMat);
  wall2.position.set(x, 25, z + 150);
  scene.add(wall2);

  const wall3 = new THREE.Mesh(new THREE.BoxGeometry(2, 50, 300), glassMat);
  wall3.position.set(x - 150, 25, z);
  scene.add(wall3);

  const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(2, 50, 60), glassMat);
  doorPanel.position.set(x + 150, 25, z);
  scene.add(doorPanel);

  const wall4a = new THREE.Mesh(new THREE.BoxGeometry(2, 50, 120), glassMat);
  wall4a.position.set(x + 150, 25, z - 90);
  scene.add(wall4a);

  const wall4b = new THREE.Mesh(new THREE.BoxGeometry(2, 50, 120), glassMat);
  wall4b.position.set(x + 150, 25, z + 90);
  scene.add(wall4b);

  glassDoors.push({ mesh: doorPanel, baseZ: z, isOpen: false, roomCenter: new THREE.Vector3(x, 0, z) });

  fontLoader.load('helvetiker_bold.typeface.json', (font) => {
    const textGeo = new TextGeometry(title, {
      font: font, size: 10, depth: 2, curveSegments: 4, bevelEnabled: true, bevelThickness: 0.5, bevelSize: 0.3
    });
    textGeo.computeBoundingBox();
    const size = new THREE.Vector3();
    textGeo.boundingBox.getSize(size);
    textGeo.translate(-size.x/2, -size.y/2, -size.z/2);

    const textMat = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#00ffff', emissiveIntensity: 0.5 });
    const textMesh = new THREE.Mesh(textGeo, textMat);
    const tz = z > 0 ? z - 120 : z + 120;
    textMesh.position.set(x, 5, tz);
    scene.add(textMesh);

    const textShape = new CANNON.Box(new CANNON.Vec3(size.x/2, size.y/2, size.z/2));
    const textBody = new CANNON.Body({ mass: 150, shape: textShape });
    textBody.position.copy(textMesh.position);
    textBody.linearDamping = 0.5;
    textBody.angularDamping = 0.5;
    textBody.fixedRotation = true;
    textBody.updateMassProperties();
    world.addBody(textBody);
    dynamicProps.push({ mesh: textMesh, body: textBody, initialPos: new THREE.Vector3(x, 5, tz) });
  });
}

createGlassRoom(400, 400, "ALLEN IIT JEE");
createGlassRoom(-400, -400, "Trophy Hall");
createGlassRoom(400, -400, "Plant Doctor");
createGlassRoom(-400, 400, "AI Tutor");
createGlassRoom(-450, 0, "Chess Hall");
createGlassRoom(0, -400, "Bowling Alley");

fontLoader.load('helvetiker_bold.typeface.json', (font) => {
  const nameGeo = new TextGeometry("DEBOTTAM GHOSH", {
    font: font, size: 20, depth: 5, curveSegments: 4, bevelEnabled: true, bevelThickness: 1, bevelSize: 0.5
  });
  nameGeo.computeBoundingBox();
  const nSize = new THREE.Vector3();
  nameGeo.boundingBox.getSize(nSize);
  nameGeo.translate(-nSize.x/2, -nSize.y/2, -nSize.z/2);

  const nameMat = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ff00ff', emissiveIntensity: 0.8 });
  const nameMesh = new THREE.Mesh(nameGeo, nameMat);
  nameMesh.position.set(0, 5, 0);
  scene.add(nameMesh);

  const nameShape = new CANNON.Box(new CANNON.Vec3(nSize.x/2, nSize.y/2, nSize.z/2));
  const nameBody = new CANNON.Body({ mass: 400, shape: nameShape });
  nameBody.position.copy(nameMesh.position);
  nameBody.linearDamping = 0.8;
  nameBody.fixedRotation = true;
  nameBody.updateMassProperties();
  world.addBody(nameBody);
  dynamicProps.push({ mesh: nameMesh, body: nameBody, initialPos: new THREE.Vector3(0, 5, 0) });

  const aspGeo = new TextGeometry("AI & ML | MIT | Google", {
    font: font, size: 10, depth: 2, curveSegments: 4
  });
  aspGeo.computeBoundingBox();
  const aSize = new THREE.Vector3();
  aspGeo.boundingBox.getSize(aSize);
  aspGeo.translate(-aSize.x/2, -aSize.y/2, -aSize.z/2);

  const aspMat = new THREE.MeshStandardMaterial({ color: '#00ffff', emissive: '#00ffff', emissiveIntensity: 0.4 });
  const aspMesh = new THREE.Mesh(aspGeo, aspMat);
  aspMesh.position.set(0, 5, 30);
  scene.add(aspMesh);

  const aspShape = new CANNON.Box(new CANNON.Vec3(aSize.x/2, aSize.y/2, aSize.z/2));
  const aspBody = new CANNON.Body({ mass: 200, shape: aspShape });
  aspBody.position.copy(aspMesh.position);
  aspBody.linearDamping = 0.8;
  aspBody.fixedRotation = true;
  aspBody.updateMassProperties();
  world.addBody(aspBody);
  dynamicProps.push({ mesh: aspMesh, body: aspBody, initialPos: new THREE.Vector3(0, 5, 30) });

  // --- CONTROLS INSTRUCTIONS ---
  function createControlText(text, zOffset, colorHex) {
    const geo = new TextGeometry(text, { font: font, size: 8, depth: 2, curveSegments: 4 });
    geo.computeBoundingBox();
    const sz = new THREE.Vector3();
    geo.boundingBox.getSize(sz);
    geo.translate(-sz.x/2, -sz.y/2, -sz.z/2);
    
    const mat = new THREE.MeshStandardMaterial({ color: colorHex, emissive: colorHex, emissiveIntensity: 0.5 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(0, 5, zOffset);
    scene.add(mesh);
    
    const shape = new CANNON.Box(new CANNON.Vec3(sz.x/2, sz.y/2, sz.z/2));
    const body = new CANNON.Body({ mass: 100, shape: shape });
    body.position.copy(mesh.position);
    body.linearDamping = 0.8;
    body.fixedRotation = true;
    body.updateMassProperties();
    world.addBody(body);
    dynamicProps.push({ mesh: mesh, body: body, initialPos: new THREE.Vector3(0, 5, zOffset) });
  }

  createControlText("[ W A S D ] to move", 60, '#00ff00');
  createControlText("[ SHIFT ] to dash", 80, '#ffaa00');
  createControlText("[ SPACE ] to jump", 100, '#ff0055');

  const tMat = new THREE.MeshStandardMaterial({ color: '#ffd700', metalness: 0.8, roughness: 0.2 });
  
  const c1Geo = new TextGeometry("CS50P", { font: font, size: 8, depth: 2 });
  c1Geo.computeBoundingBox();
  const c1Size = new THREE.Vector3();
  c1Geo.boundingBox.getSize(c1Size);
  c1Geo.translate(-c1Size.x/2, -c1Size.y/2, -c1Size.z/2);
  const c1 = new THREE.Mesh(c1Geo, tMat);
  c1.position.set(-430, 15, -430);
  scene.add(c1);
  const c1Body = new CANNON.Body({ mass: 100, shape: new CANNON.Box(new CANNON.Vec3(c1Size.x/2, c1Size.y/2, c1Size.z/2)) });
  c1Body.position.copy(c1.position);
  c1Body.fixedRotation = true;
  c1Body.updateMassProperties();
  world.addBody(c1Body);
  dynamicProps.push({ mesh: c1, body: c1Body, initialPos: new THREE.Vector3(-430, 15, -430) });

  const c2Geo = new TextGeometry("CS50AI", { font: font, size: 8, depth: 2 });
  c2Geo.computeBoundingBox();
  const c2Size = new THREE.Vector3();
  c2Geo.boundingBox.getSize(c2Size);
  c2Geo.translate(-c2Size.x/2, -c2Size.y/2, -c2Size.z/2);
  const c2 = new THREE.Mesh(c2Geo, tMat);
  c2.position.set(-370, 15, -430);
  scene.add(c2);
  const c2Body = new CANNON.Body({ mass: 100, shape: new CANNON.Box(new CANNON.Vec3(c2Size.x/2, c2Size.y/2, c2Size.z/2)) });
  c2Body.position.copy(c2.position);
  c2Body.fixedRotation = true;
  c2Body.updateMassProperties();
  world.addBody(c2Body);
  dynamicProps.push({ mesh: c2, body: c2Body, initialPos: new THREE.Vector3(-370, 15, -430) });
});

const texLoader = new THREE.TextureLoader();
function createImageBoard(img, x, z) {
  const tex = texLoader.load(img);
  const boardGeo = new THREE.BoxGeometry(40, 30, 2);
  const boardMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.2 });
  const boardMesh = new THREE.Mesh(boardGeo, boardMat);
  boardMesh.position.set(x, 20, z);
  scene.add(boardMesh);
  const boardBody = new CANNON.Body({ mass: 0, shape: new CANNON.Box(new CANNON.Vec3(20, 15, 1)) });
  boardBody.position.copy(boardMesh.position);
  world.addBody(boardBody);
}
createImageBoard('ai_tutor.png', -400, 350);
createImageBoard('plant-doctor.png', 400, -350);
createImageBoard('chess-tutor.png', -450, -30);

// --- Swimming Pool ---
const poolGeo = new THREE.BoxGeometry(100, 10, 150);
const poolWaterMat = new THREE.MeshPhysicalMaterial({ color: '#0055ff', transmission: 0.9, opacity: 1, roughness: 0.1, ior: 1.2 });
const poolMesh = new THREE.Mesh(poolGeo, poolWaterMat);
poolMesh.position.set(200, 5, 0);
scene.add(poolMesh);

const rimMat = new THREE.MeshStandardMaterial({ color: '#dddddd', roughness: 0.8 });
function addPoolWall(w, h, d, x, y, z) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), rimMat);
  mesh.position.set(x, y, z);
  scene.add(mesh);
  const shape = new CANNON.Box(new CANNON.Vec3(w/2, h/2, d/2));
  const body = new CANNON.Body({ mass: 0, shape: shape });
  body.position.copy(mesh.position);
  world.addBody(body);
}
addPoolWall(110, 10, 5, 200, 5, 80);
addPoolWall(110, 10, 5, 200, 5, -80);
addPoolWall(5, 10, 150, 250, 5, 0);
addPoolWall(5, 10, 150, 150, 5, 0);

// --- Flocking Birds ---
const birdGeo = new THREE.ConeGeometry(1, 3, 3);
birdGeo.rotateX(Math.PI / 2);
const birdMat = new THREE.MeshBasicMaterial({ color: '#000000' });
const birds = [];
for(let i = 0; i < 20; i++) {
  const bird = new THREE.Mesh(birdGeo, birdMat);
  bird.position.set((Math.random() - 0.5) * 200, 100 + Math.random() * 50, (Math.random() - 0.5) * 200);
  scene.add(bird);
  birds.push({ mesh: bird, speed: 20 + Math.random() * 10, angle: Math.random() * Math.PI * 2, radius: 100 + Math.random() * 200 });
}

// --- Custom Flora Decor & Floating Ducks ---
const treeTrunkGeo = new THREE.CylinderGeometry(2, 2, 10, 8);
const treeTrunkMat = new THREE.MeshStandardMaterial({ color: '#8B4513', roughness: 1.0 });
const treeLeavesGeo = new THREE.ConeGeometry(8, 20, 8);
const treeLeavesMat = new THREE.MeshStandardMaterial({ color: '#228B22', roughness: 0.8 });

for(let i=0; i<80; i++) {
  const x = (Math.random() - 0.5) * 800;
  const z = (Math.random() - 0.5) * 800;
  if (Math.abs(x) > 100 || Math.abs(z) > 100) {
    const trunk = new THREE.Mesh(treeTrunkGeo, treeTrunkMat);
    trunk.position.set(x, 5, z);
    scene.add(trunk);
    const leaves = new THREE.Mesh(treeLeavesGeo, treeLeavesMat);
    leaves.position.set(x, 15, z);
    scene.add(leaves);
  }
}

const duckMat = new THREE.MeshStandardMaterial({ color: '#FFD700', roughness: 0.3 });
const duckBeakMat = new THREE.MeshStandardMaterial({ color: '#FF8C00' });
const floatingToys = [];
for(let i=0; i<6; i++) {
  const duckGroup = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(2, 16, 16), duckMat);
  const head = new THREE.Mesh(new THREE.SphereGeometry(1.2, 16, 16), duckMat);
  head.position.set(0, 2, 1);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.5, 8), duckBeakMat);
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 2, 2.5);
  
  duckGroup.add(body);
  duckGroup.add(head);
  duckGroup.add(beak);
  
  const px = 200 + (Math.random() - 0.5) * 80;
  const pz = (Math.random() - 0.5) * 120;
  duckGroup.position.set(px, 10, pz);
  duckGroup.rotation.y = Math.random() * Math.PI * 2;
  scene.add(duckGroup);
  floatingToys.push({ mesh: duckGroup, baseY: 8, offset: Math.random() * Math.PI * 2 });
}

// --- Custom Flowers Decor ---
const flowerStemGeo = new THREE.CylinderGeometry(0.5, 0.5, 4, 8);
const flowerStemMat = new THREE.MeshStandardMaterial({ color: '#32CD32', roughness: 0.8 });
const flowerHeadGeo = new THREE.SphereGeometry(2, 8, 8);
const flowerHeadMat1 = new THREE.MeshStandardMaterial({ color: '#FF0000', roughness: 0.5 });
const flowerHeadMat2 = new THREE.MeshStandardMaterial({ color: '#FFFF00', roughness: 0.5 });

for(let i=0; i<100; i++) {
  const x = (Math.random() - 0.5) * 800;
  const z = (Math.random() - 0.5) * 800;
  if (Math.abs(x) > 100 || Math.abs(z) > 100) {
    const stem = new THREE.Mesh(flowerStemGeo, flowerStemMat);
    stem.position.set(x, 2, z);
    scene.add(stem);
    const headMat = Math.random() > 0.5 ? flowerHeadMat1 : flowerHeadMat2;
    const head = new THREE.Mesh(flowerHeadGeo, headMat);
    head.position.set(x, 4, z);
    scene.add(head);
  }
}

// --- Garage & Models ---
createWall(200, -250, 80, 5); // Back wall
createWall(160, -200, 5, 100); // Left wall
createWall(240, -200, 5, 100); // Right wall

gltfLoader.load('car.glb', (gltf) => {
  const car = gltf.scene;
  car.position.set(200, 5, -200); 
  car.scale.set(4, 4, 4);
  scene.add(car);
  const body = new CANNON.Body({ mass: 0, shape: new CANNON.Box(new CANNON.Vec3(10, 10, 15)) });
  body.position.copy(car.position);
  body.position.y += 10;
  world.addBody(body);
});

gltfLoader.load('bruno.glb', (gltf) => {
  const bruno = gltf.scene;
  bruno.position.set(100, 5, -200); 
  bruno.scale.set(6, 6, 6);
  scene.add(bruno);
  const body = new CANNON.Body({ mass: 0, shape: new CANNON.Box(new CANNON.Vec3(5, 15, 5)) });
  body.position.copy(bruno.position);
  body.position.y += 15;
  world.addBody(body);
});

gltfLoader.load('sudo.glb', (gltf) => {
  const sudo = gltf.scene;
  sudo.position.set(80, 5, -180); 
  sudo.scale.set(6, 6, 6);
  scene.add(sudo);
});

let currentZone = null;

// 5. Animation Loop
const clock = new THREE.Clock();
const forceMagnitude = 400; // Increased to overcome sliding friction and damping

function animate() {
  requestAnimationFrame(animate);

  const delta = Math.min(clock.getDelta(), 0.1);
  const time = Date.now() * 0.001;

  if (windGain && windOsc && audioCtx) {
    windGain.gain.setTargetAtTime(0.01 + Math.sin(time) * 0.005, audioCtx.currentTime, 0.1);
    windOsc.frequency.setTargetAtTime(100 + Math.sin(time * 0.5) * 50, audioCtx.currentTime, 0.1);
  }

  birds.forEach((bird, idx) => {
    bird.angle += (bird.speed * 0.01) * delta;
    bird.mesh.position.x = Math.cos(bird.angle) * bird.radius;
    bird.mesh.position.z = Math.sin(bird.angle) * bird.radius;
    bird.mesh.scale.x = 1 + Math.sin(time * 15 + idx) * 0.5;
    const nextX = Math.cos(bird.angle + 0.1) * bird.radius;
    const nextZ = Math.sin(bird.angle + 0.1) * bird.radius;
    bird.mesh.lookAt(nextX, bird.mesh.position.y, nextZ);
  });

  floatingToys.forEach((duck) => {
    duck.mesh.position.y = duck.baseY + Math.sin(time * 2 + duck.offset) * 1.5;
    duck.mesh.rotation.y += 0.5 * delta;
  });


  // Apply forces based on input relative to the camera's orientation
  const inputDir = new THREE.Vector3(0, 0, 0);
  
  // Get camera's forward and right vectors, flattened to the XZ plane
  const camForward = new THREE.Vector3();
  camera.getWorldDirection(camForward);
  camForward.y = 0;
  camForward.normalize();
  
  const camRight = new THREE.Vector3();
  camRight.crossVectors(camForward, new THREE.Vector3(0, 1, 0)).normalize();
  
  if (keys.w) inputDir.add(camForward);
  if (keys.s) inputDir.add(camForward.clone().multiplyScalar(-1));
  if (keys.a) inputDir.add(camRight.clone().multiplyScalar(-1));
  if (keys.d) inputDir.add(camRight);
  
  if (inputDir.lengthSq() > 0) {
    inputDir.normalize();
    const speed = keys.shift ? 450 : 100; // Sprint when holding shift, otherwise slower default
    // Lerp velocity for drifting effect (increased factor for faster acceleration)
    cubeBody.velocity.x += (inputDir.x * speed - cubeBody.velocity.x) * 0.2;
    cubeBody.velocity.z += (inputDir.z * speed - cubeBody.velocity.z) * 0.2;
    // Wake up the body just in case it fell asleep
    cubeBody.wakeUp();
  } else {
    // Apply gradual friction when no keys are pressed so it drifts snappily
    cubeBody.velocity.x *= 0.96;
    cubeBody.velocity.z *= 0.96;
  }

  // Step physics world
  world.step(1 / 60, delta, 3);

  // Sync visual mesh with physics body
  cubeMesh.position.copy(cubeBody.position);
  cubeMesh.quaternion.copy(cubeBody.quaternion);

  if (playerModel) {
    playerModel.position.copy(cubeBody.position);
    // Align the group's origin to the bottom of the physics cube (which has size 2.0, so center is at 1.0)
    playerModel.position.y -= 1.0; 

    // Smoothly rotate the player model to face the direction of travel
    if (Math.abs(cubeBody.velocity.x) > 0.1 || Math.abs(cubeBody.velocity.z) > 0.1) {
      // Calculate angle based on velocity vector
      const angle = Math.atan2(cubeBody.velocity.x, cubeBody.velocity.z);
      
      const targetQuat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), angle);
      
      // Fixed rotational offset to ensure the model faces the right way
      // (Change Math.PI to 0, Math.PI/2, etc., depending on how avatar.glb was exported)
      const fixedOffset = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
      targetQuat.multiply(fixedOffset);

      // Slerp for smooth turning
      playerModel.quaternion.slerp(targetQuat, 0.15);
    }
  }

  // Multi-Zone Proximity Detection
  const distDesk = cubeMesh.position.distanceTo(deskPosition);
  const distTrophy = cubeMesh.position.distanceTo(trophyPosition);
  const distFarmer = cubeMesh.position.distanceTo(farmerPosition);
  const distNeon = cubeMesh.position.distanceTo(neonPosition);
  const distChess = cubeMesh.position.distanceTo(chessPosition);

  let activeZone = null;
  if (distDesk < 40) activeZone = 'engine';
  else if (distTrophy < 40) activeZone = 'trophy';
  else if (distFarmer < 30) activeZone = 'botanical';
  else if (distNeon < 40) activeZone = 'neon';
  else if (distChess < 50) activeZone = 'chess';

  // Handle Zone Transitions
  if (activeZone !== currentZone) {
    // Hide all UIs
    uiOverlay.classList.add('hidden');
    uiOverlay.classList.remove('terminal-mode');
    scanOverlay.classList.add('hidden');
    scanOverlay.classList.remove('active');

    if (activeZone === 'engine') {
      uiOverlay.classList.remove('hidden');
      playZoneAlert();
      uiText.innerHTML = 'Alert: You are in the ALLEN IIT-JEE Foundation Study Room.<br><br>📚 ALLEN FOUNDATION // IIT-JEE PREP<br>Status: Monk Mode Active. Compiling Python scripts and solving Olympiad modules.';
    } 
    else if (activeZone === 'trophy') {
      uiOverlay.classList.remove('hidden');
      playZoneAlert();
      uiText.innerHTML = 'Alert: You are in the Trophy Hall.<br><br>🏆 NATIONAL AI OLYMPIAD 2025<br>Status: 3rd Place Nationally - Foundation Category';
    }
    else if (activeZone === 'botanical') {
      playZoneAlert();
      // Trigger camera flash
      flashOverlay.style.transition = 'none';
      flashOverlay.style.opacity = '1';
      setTimeout(() => {
        flashOverlay.style.transition = 'opacity 0.5s ease-out';
        flashOverlay.style.opacity = '0';
      }, 50);

      // Show scan UI
      scanOverlay.classList.remove('hidden');
      setTimeout(() => {
        scanOverlay.classList.add('active'); // triggers status bar animation
      }, 100);
    }
    else if (activeZone === 'neon') {
      uiOverlay.classList.remove('hidden');
      playZoneAlert();
      uiText.innerHTML = 'Alert: You are in the AI Tutor room.<br><br>🌌 WISPEN AI TUTOR // Compiling neural pathways...';
    }
    else if (activeZone === 'chess') {
      uiOverlay.classList.remove('hidden');
      uiOverlay.classList.add('terminal-mode');
      playZoneAlert();
      uiText.innerHTML = 'Alert: You are in the Chess Hall.<br><br>[TERMINAL] ENGINE_STATUS: ONLINE // LOADING CHESS_TUTOR_LOGS...';
    }
    
    currentZone = activeZone;
  }

  // Directional Light Dimming for Neon Sanctum
  let targetIntensity = (activeZone === 'neon') ? 0.15 : 1.5;
  dirLight.intensity += (targetIntensity - dirLight.intensity) * 0.05;

  // Sync dynamic props physics
  dynamicProps.forEach(prop => {
    prop.mesh.position.copy(prop.body.position);
    prop.mesh.quaternion.copy(prop.body.quaternion);
    
    // Custom Zero Gravity for Mystical Monolith Orbs
    if (prop.isZeroG) {
      prop.body.force.y += prop.body.mass * 9.81; // exactly counteracts gravity
    }
    
    // Reset if it falls off the map
    if (prop.body.position.y < -50) {
      prop.body.position.copy(prop.initialPos);
      prop.body.velocity.set(0, 0, 0);
      prop.body.angularVelocity.set(0, 0, 0);
    }
  });

  // Handle sliding doors (visual only now)
  glassDoors.forEach(door => {
    const dist = cubeMesh.position.distanceTo(door.roomCenter);
    const shouldOpen = dist < 150 && dist > 70; 
    if (shouldOpen && !door.isOpen) {
      door.isOpen = true;
      playSciFiDoor();
    } else if (!shouldOpen && door.isOpen) {
      door.isOpen = false;
      playSciFiDoor();
    }
    const targetZ = door.isOpen ? door.baseZ + 60 : door.baseZ;
    door.mesh.position.z += (targetZ - door.mesh.position.z) * 0.1;
  });

  // Smooth Third-Person Camera with Slerp Interpolation
  const cameraOffset = new THREE.Vector3(0, 10, 15);
  let targetIdealPos = cubeMesh.position.clone().add(cameraOffset);
  
  // Smoothly lerp position
  camera.position.lerp(targetIdealPos, 0.05);
  
  // Smoothly slerp rotation
  const targetLookAt = cubeMesh.position.clone();
  targetLookAt.y += 2.5; 
  
  const currentQuat = camera.quaternion.clone();
  
  // We temporarily look at the target to get the ideal quaternion, then restore and slerp
  camera.lookAt(targetLookAt);
  const targetQuat = camera.quaternion.clone();
  camera.quaternion.copy(currentQuat);
  
  camera.quaternion.slerp(targetQuat, 0.08);

  renderer.render(scene, camera);
}

animate();
