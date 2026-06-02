import * as fs from 'fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { JSDOM } from 'jsdom';

// We need a dummy DOM for GLTFLoader
const dom = new JSDOM();
global.window = dom.window;
global.document = window.document;
global.self = window;
global.Blob = window.Blob;
global.FileReader = window.FileReader;
global.atob = window.atob;
global.btoa = window.btoa;

const loader = new GLTFLoader();
const data = fs.readFileSync('public/plant.glb');
const arrayBuffer = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength);

loader.parse(arrayBuffer, '', (gltf) => {
  const box = new THREE.Box3().setFromObject(gltf.scene);
  const size = box.getSize(new THREE.Vector3());
  console.log("Plant size:", size);
}, (e) => console.error("Error", e));
