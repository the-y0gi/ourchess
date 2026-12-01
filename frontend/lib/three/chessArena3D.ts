import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export const SQUARE_SIZE = 0.56;

export const getTargetDpr = (): number =>
  typeof window === 'undefined' ? 2 : Math.min(Math.max(window.devicePixelRatio || 1, 2), 3);

export const squareToWorld = (sq: string): THREE.Vector3 => {
  const file = 'abcdefgh'.indexOf(sq[0]);
  const rank = Number(sq[1]) - 1;
  const x = (file - 3.5) * SQUARE_SIZE;
  const z = (3.5 - rank) * SQUARE_SIZE;
  return new THREE.Vector3(x, 0.05, z);
};

export interface ShatterChunk {
  mesh: THREE.Mesh;
  originPos: THREE.Vector3;
  originRot: THREE.Euler;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  initialScale: THREE.Vector3;
}

export const createStudioBackdropTexture = (): THREE.CanvasTexture => {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(256, 215, 25, 256, 256, 360);
    grad.addColorStop(0, '#5a6070');
    grad.addColorStop(0.55, '#343844');
    grad.addColorStop(1, '#181a22');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
};

const createCoordinateStripTexture = (
  labels: string[],
  maxAnisotropy: number
): THREE.CanvasTexture => {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 2048, 192);
    ctx.fillStyle = '#d4d4d8';
    ctx.font = '800 84px Urbanist, system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const step = 2048 / labels.length;
    labels.forEach((lbl, idx) => {
      ctx.fillText(lbl, step * idx + step * 0.5, 96);
    });
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(16, maxAnisotropy);
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  return tex;
};

export const createFull8x8Board = (maxAnisotropy: number) => {
  const boardGroup = new THREE.Group();
  const extraTextures: THREE.Texture[] = [];

  const darkTileMat = new THREE.MeshStandardMaterial({
    color: 0x626572,
    roughness: 0.44,
    metalness: 0.14,
  });
  const lightTileMat = new THREE.MeshStandardMaterial({
    color: 0xdcdfe6,
    roughness: 0.36,
    metalness: 0.06,
  });

  const tileGeo = new RoundedBoxGeometry(SQUARE_SIZE - 0.013, 0.1, SQUARE_SIZE - 0.013, 2, 0.01);

  for (let file = 0; file < 8; file++) {
    for (let rank = 0; rank < 8; rank++) {
      const isLight = (file + rank) % 2 === 1;
      const tile = new THREE.Mesh(tileGeo, isLight ? lightTileMat : darkTileMat);
      const x = (file - 3.5) * SQUARE_SIZE;
      const z = (3.5 - rank) * SQUARE_SIZE;
      tile.position.set(x, 0, z);
      tile.receiveShadow = true;
      boardGroup.add(tile);
    }
  }

  const boardSpan = 8 * SQUARE_SIZE;

  const inlayGeo = new THREE.BoxGeometry(boardSpan + 0.06, 0.095, boardSpan + 0.06);
  const inlayMat = new THREE.MeshBasicMaterial({ color: 0x8ea800 });
  const inlay = new THREE.Mesh(inlayGeo, inlayMat);
  inlay.position.y = -0.005;
  boardGroup.add(inlay);

  const outerSpan = boardSpan + 0.56;
  const frameGeo = new THREE.BoxGeometry(outerSpan, 0.12, outerSpan);
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x1e1f26,
    roughness: 0.44,
    metalness: 0.35,
  });
  const frame = new THREE.Mesh(frameGeo, frameMat);
  frame.position.y = -0.025;
  frame.receiveShadow = true;
  boardGroup.add(frame);

  const plinthGeo = new THREE.BoxGeometry(outerSpan + 0.1, 0.06, outerSpan + 0.1);
  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0x111217,
    roughness: 0.5,
    metalness: 0.4,
  });
  const plinth = new THREE.Mesh(plinthGeo, plinthMat);
  plinth.position.y = -0.105;
  boardGroup.add(plinth);

  const trimGeo = new THREE.BoxGeometry(outerSpan + 0.12, 0.02, outerSpan + 0.12);
  const trimMat = new THREE.MeshBasicMaterial({ color: 0xd4ff00 });
  const trim = new THREE.Mesh(trimGeo, trimMat);
  trim.position.y = -0.135;
  boardGroup.add(trim);

  const fileTex = createCoordinateStripTexture(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'], maxAnisotropy);
  const rankTex = createCoordinateStripTexture(['1', '2', '3', '4', '5', '6', '7', '8'], maxAnisotropy);
  extraTextures.push(fileTex, rankTex);

  const coordGeo = new THREE.PlaneGeometry(boardSpan, 0.2);

  const fileMat = new THREE.MeshBasicMaterial({ map: fileTex, transparent: true });
  const frontFiles = new THREE.Mesh(coordGeo, fileMat);
  frontFiles.rotation.x = -Math.PI / 2;
  frontFiles.position.set(0, 0.038, boardSpan * 0.5 + 0.14);
  boardGroup.add(frontFiles);

  const rankMat = new THREE.MeshBasicMaterial({ map: rankTex, transparent: true });
  const leftRanks = new THREE.Mesh(coordGeo, rankMat);
  leftRanks.rotation.x = -Math.PI / 2;
  leftRanks.rotation.z = Math.PI / 2;
  leftRanks.position.set(-boardSpan * 0.5 - 0.14, 0.038, 0);
  boardGroup.add(leftRanks);

  return { boardGroup, extraTextures };
};

export const createSquareHighlight = () => {
  const geo = new THREE.PlaneGeometry(SQUARE_SIZE - 0.03, SQUARE_SIZE - 0.03);
  const mat = new THREE.MeshBasicMaterial({
    color: 0xd4ff00,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.053;
  return { mesh, mat };
};

/**
 * Shared studio HDR reflections and balanced lighting rig for both Landing Showcase & Live Match Showdowns.
 */
export const setupStudioEnvironment = (scene: THREE.Scene, renderer: THREE.WebGLRenderer) => {
  const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();

  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envScene = new RoomEnvironment();
  const envRT = pmremGenerator.fromScene(envScene, 0.04);
  envScene.dispose();
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.48;

  const hemiLight = new THREE.HemisphereLight(0xf1f5f9, 0x45495c, 0.72);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xffffff, 1.45);
  keyLight.position.set(-4.2, 6.8, 4.8);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.width = 2048;
  keyLight.shadow.mapSize.height = 2048;
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 20;
  const d = 3.5;
  keyLight.shadow.camera.left = -d;
  keyLight.shadow.camera.right = d;
  keyLight.shadow.camera.top = d;
  keyLight.shadow.camera.bottom = -d;
  keyLight.shadow.bias = -0.0003;
  keyLight.shadow.normalBias = 0.022;
  keyLight.shadow.radius = 2;
  scene.add(keyLight);

  const backRimLight = new THREE.DirectionalLight(0xe2e8f0, 1.15);
  backRimLight.position.set(2.0, 4.0, -5.8);
  scene.add(backRimLight);

  const blackCampSpot = new THREE.PointLight(0xffffff, 1.45, 11);
  blackCampSpot.position.set(0, 3.8, -2.2);
  scene.add(blackCampSpot);

  return {
    maxAnisotropy,
    dispose: () => {
      envRT.dispose();
      pmremGenerator.dispose();
    },
  };
};

/**
 * Shared smooth piece lift & glide helper
 */
export const animateNormalMove = (
  piece: THREE.Group | null,
  from: THREE.Vector3,
  to: THREE.Vector3,
  rawProgress: number,
  liftHeight = 0.22
) => {
  if (!piece) return;
  const p = THREE.MathUtils.clamp(rawProgress, 0, 1);
  const eased = p * p * (3 - 2 * p);
  piece.position.lerpVectors(from, to, eased);
  piece.position.y = 0.05 + Math.sin(p * Math.PI) * liftHeight;
};

/**
 * Builds decomposed target-piece shatter chunks, octahedral Acid-Lime sparks, and dual shockwave rings.
 */
export const createShatterSystem = (
  stageGroup: THREE.Group,
  targetPiece: THREE.Group | null,
  impactPos: THREE.Vector3,
  defenderMat: THREE.MeshStandardMaterial,
  shardCount = 52
) => {
  const shatterGroup = new THREE.Group();
  stageGroup.add(shatterGroup);
  const shatterChunks: ShatterChunk[] = [];

  if (targetPiece) {
    targetPiece.updateMatrixWorld(true);
    const worldPos = new THREE.Vector3();
    const worldQuat = new THREE.Quaternion();
    const worldScale = new THREE.Vector3();

    targetPiece.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.matrixWorld.decompose(worldPos, worldQuat, worldScale);
        const cloneMesh = new THREE.Mesh(child.geometry, defenderMat.clone());
        cloneMesh.position.copy(worldPos);
        cloneMesh.quaternion.copy(worldQuat);
        cloneMesh.scale.copy(worldScale);
        cloneMesh.castShadow = true;
        cloneMesh.visible = false;
        shatterGroup.add(cloneMesh);

        shatterChunks.push({
          mesh: cloneMesh,
          originPos: cloneMesh.position.clone(),
          originRot: cloneMesh.rotation.clone(),
          vel: new THREE.Vector3(),
          rotVel: new THREE.Vector3(),
          initialScale: cloneMesh.scale.clone(),
        });
      }
    });
  }

  const shardGeo = new THREE.OctahedronGeometry(0.05, 0);
  const limeShardMat = new THREE.MeshStandardMaterial({
    color: 0xd4ff00,
    emissive: 0xd4ff00,
    emissiveIntensity: 0.65,
    roughness: 0.2,
  });

  for (let i = 0; i < shardCount; i++) {
    const isLime = i % 3 === 0;
    const mat = (isLime ? limeShardMat : defenderMat).clone();
    const sMesh = new THREE.Mesh(shardGeo, mat);
    const startY = impactPos.y + 0.18 + Math.random() * 0.72;
    const angle = Math.random() * Math.PI * 2;
    const rad = Math.random() * 0.15;
    sMesh.position.set(
      impactPos.x + Math.cos(angle) * rad,
      startY,
      impactPos.z + Math.sin(angle) * rad
    );
    const sScale = 0.65 + Math.random() * 0.9;
    sMesh.scale.setScalar(sScale);
    sMesh.castShadow = true;
    sMesh.visible = false;
    shatterGroup.add(sMesh);

    shatterChunks.push({
      mesh: sMesh,
      originPos: sMesh.position.clone(),
      originRot: new THREE.Euler(Math.random() * 3, Math.random() * 3, Math.random() * 3),
      vel: new THREE.Vector3(),
      rotVel: new THREE.Vector3(),
      initialScale: new THREE.Vector3(sScale, sScale, sScale),
    });
  }

  const waveGeo1 = new THREE.RingGeometry(0.14, 0.24, 44);
  const waveMat1 = new THREE.MeshBasicMaterial({
    color: 0xd4ff00,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0,
  });
  const waveRing1 = new THREE.Mesh(waveGeo1, waveMat1);
  waveRing1.rotation.x = -Math.PI / 2;
  waveRing1.position.set(impactPos.x, 0.068, impactPos.z);
  stageGroup.add(waveRing1);

  const waveGeo2 = new THREE.RingGeometry(0.1, 0.15, 44);
  const waveMat2 = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0,
  });
  const waveRing2 = new THREE.Mesh(waveGeo2, waveMat2);
  waveRing2.rotation.x = -Math.PI / 2;
  waveRing2.position.set(impactPos.x, 0.072, impactPos.z);
  stageGroup.add(waveRing2);

  const reset = () => {
    shatterChunks.forEach((c) => {
      c.mesh.visible = false;
      c.mesh.position.copy(c.originPos);
      c.mesh.rotation.copy(c.originRot);
      c.mesh.scale.copy(c.initialScale);
      if (c.mesh.material instanceof THREE.MeshStandardMaterial) {
        c.mesh.material.transparent = false;
        c.mesh.material.opacity = 1;
      }
    });
    waveMat1.opacity = 0;
    waveRing1.scale.setScalar(1);
    waveMat2.opacity = 0;
    waveRing2.scale.setScalar(1);
  };

  const trigger = (biasX = -0.35, biasZ = -0.35) => {
    if (targetPiece) targetPiece.visible = false;

    shatterChunks.forEach((c, idx) => {
      c.mesh.visible = true;
      c.mesh.position.copy(c.originPos);
      c.mesh.rotation.copy(c.originRot);
      c.mesh.scale.copy(c.initialScale);

      if (c.mesh.material instanceof THREE.MeshStandardMaterial) {
        c.mesh.material.transparent = true;
        c.mesh.material.opacity = 1;
      }

      const isShard = c.mesh.geometry === shardGeo;
      const angle = (idx / shatterChunks.length) * Math.PI * 2 + (Math.random() - 0.5) * 0.6;
      const radialSpeed = isShard ? 2.3 + Math.random() * 2.8 : 1.6 + Math.random() * 1.4;
      const upVel = 1.8 + Math.random() * 3.0;

      c.vel.set(
        Math.cos(angle) * radialSpeed + biasX,
        upVel,
        Math.sin(angle) * radialSpeed + biasZ
      );
      c.rotVel.set(
        (Math.random() - 0.5) * 11,
        (Math.random() - 0.5) * 11,
        (Math.random() - 0.5) * 11
      );
    });
  };

  const step = (simDt: number, slowProgress: number) => {
    shatterChunks.forEach((c) => {
      if (!c.mesh.visible) return;
      c.mesh.position.addScaledVector(c.vel, simDt);
      c.vel.y -= 5.8 * simDt;
      if (c.mesh.position.y < 0.08) {
        c.mesh.position.y = 0.08;
        c.vel.y *= -0.35;
        c.vel.x *= 0.85;
        c.vel.z *= 0.85;
      }
      c.mesh.rotation.x += c.rotVel.x * simDt;
      c.mesh.rotation.y += c.rotVel.y * simDt;
      c.mesh.rotation.z += c.rotVel.z * simDt;

      if (slowProgress > 0.68 && c.mesh.material instanceof THREE.MeshStandardMaterial) {
        c.mesh.material.opacity = Math.max(0, 1 - (slowProgress - 0.68) / 0.32);
      }
    });

    waveRing1.scale.setScalar(1 + slowProgress * 6.0);
    waveMat1.opacity = Math.max(0, (1 - slowProgress * 1.15) * 0.9);

    waveRing2.scale.setScalar(1 + slowProgress * 8.2);
    waveMat2.opacity = Math.max(0, (1 - slowProgress * 1.4) * 0.75);
  };

  const hide = () => {
    shatterChunks.forEach((c) => {
      c.mesh.visible = false;
    });
    waveMat1.opacity = 0;
    waveMat2.opacity = 0;
  };

  return { reset, trigger, step, hide };
};

export const disposeSceneResources = (scene: THREE.Scene, renderer: THREE.WebGLRenderer) => {
  renderer.dispose();
  scene.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => m.dispose());
      } else {
        obj.material.dispose();
      }
    }
  });
};
