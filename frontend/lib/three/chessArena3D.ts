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

const PIECE_HEIGHT_WEIGHT: Record<string, number> = {
  k: 1.5,
  q: 1.4,
  b: 1.2,
  r: 1.1,
  n: 1.1,
  p: 0.75,
};

/**
 * Picks an unobstructed 3/4 flank direction around a focal square so taller
 * neighboring pieces don't block the camera during captures or checkmates.
 */
export const chooseUnobstructedCameraDir = (
  focusPos: THREE.Vector3,
  attackDir: THREE.Vector3,
  playerPerspective: 'w' | 'b',
  staticPieces: Array<{ pos: THREE.Vector3; type: string }>
): THREE.Vector3 => {
  const sideSign = playerPerspective === 'b' ? -1 : 1;
  const normalizedDir = attackDir.clone();
  normalizedDir.y = 0;
  if (normalizedDir.lengthSq() < 0.001) {
    normalizedDir.set(0, 0, -sideSign);
  } else {
    normalizedDir.normalize();
  }

  const perpA = new THREE.Vector3(-normalizedDir.z, 0, normalizedDir.x);
  const perpB = perpA.clone().negate();
  const candidateDirs = [
    new THREE.Vector3(-0.82, 0, sideSign * 0.95).normalize(),
    new THREE.Vector3(0.82, 0, sideSign * 0.95).normalize(),
    perpA.clone().multiplyScalar(1.35).addScaledVector(normalizedDir, -0.6).normalize(),
    perpB.clone().multiplyScalar(1.35).addScaledVector(normalizedDir, -0.6).normalize(),
  ];

  let bestDir = candidateDirs[0];
  let bestScore = Infinity;

  candidateDirs.forEach((cand) => {
    let score = cand.z * sideSign > 0 ? -0.45 : 0.25;
    staticPieces.forEach((piece) => {
      const relX = piece.pos.x - focusPos.x;
      const relZ = piece.pos.z - focusPos.z;
      const forwardProj = relX * cand.x + relZ * cand.z;
      if (forwardProj > 0.14 && forwardProj < 2.35) {
        const lateralDist = Math.abs(relX * cand.z - relZ * cand.x);
        if (lateralDist < 0.68) {
          const weight = PIECE_HEIGHT_WEIGHT[piece.type] || 1;
          score += (0.68 - lateralDist) * weight * 4.0;
        }
      }
    });
    if (score < bestScore) {
      bestScore = score;
      bestDir = cand;
    }
  });

  return bestDir;
};

/**
 * Picks an unobstructed horizontal direction around the defeated King so it topples
 * opposite to the check strike (away from attackers) without clipping neighboring pieces.
 */
export const chooseOpenToppleDirection = (
  kingPos: THREE.Vector3,
  attackDir: THREE.Vector3,
  obstacles: Array<{ pos: THREE.Vector3 }>
): THREE.Vector3 => {
  const away = attackDir.clone();
  away.y = 0;
  if (away.lengthSq() < 0.001) away.set(0, 0, -1);
  else away.normalize();

  const frameHalf = 4 * SQUARE_SIZE + 0.22;
  let bestDir = away.clone();
  let bestScore = Infinity;

  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const cand = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
    // Strong natural instinct: knock the King backward/opposite to the check force
    const alignment = cand.dot(away);
    let score = -2.4 * alignment;

    // Sample points along the 1.25-unit King body length so it never clips nearby pieces
    const samples = [0.38, 0.74, 1.12];
    samples.forEach((d) => {
      const sx = kingPos.x + cand.x * d;
      const sz = kingPos.z + cand.z * d;
      if (Math.abs(sx) > frameHalf || Math.abs(sz) > frameHalf) {
        score += 0.18; // gentle preference to stay near board frame when interior is clear
      }
      obstacles.forEach((obs) => {
        const dx = obs.pos.x - sx;
        const dz = obs.pos.z - sz;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.48) {
          score += (0.48 - dist) * 28;
        }
      });
    });

    if (score < bestScore) {
      bestScore = score;
      bestDir = cand;
    }
  }

  return bestDir;
};

/**
 * Computes a dramatic 3D hero camera angle & distance so every piece involved
 * in the checkmate (defeated King + topple tip + checking & supporting pieces) stays framed.
 */
export const computeCheckmateFraming = (
  focalPositions: THREE.Vector3[],
  preferredDir: THREE.Vector3
) => {
  const box = new THREE.Box3();
  focalPositions.forEach((p) => {
    box.expandByPoint(new THREE.Vector3(p.x - 0.42, 0, p.z - 0.42));
    box.expandByPoint(new THREE.Vector3(p.x + 0.42, 0, p.z + 0.42));
  });

  const center = box.getCenter(new THREE.Vector3());
  center.y = 0.26;
  const size = box.getSize(new THREE.Vector3());
  const span = Math.max(size.x, size.z, 1.65);

  // Lower three-quarter elevation makes the 3D King topple & arcing energy beams pop cleanly
  const dist = THREE.MathUtils.clamp((span * 0.62) / 0.374, 3.35, 6.25);
  const camPos = new THREE.Vector3(
    center.x + preferredDir.x * dist * 0.76,
    dist * 0.66,
    center.z + preferredDir.z * dist * 0.76
  );

  return { center, camPos, dist };
};

/**
 * Progressive glowing 3D energy conduit connecting an attacking/supporting piece
 * to the trapped King or defended piece, drawing smoothly from origin to target.
 */
export const createCheckmateBeam = (
  stageGroup: THREE.Group,
  fromPos: THREE.Vector3,
  toPos: THREE.Vector3,
  isPrimary: boolean
) => {
  const beamGroup = new THREE.Group();
  stageGroup.add(beamGroup);

  const dist = fromPos.distanceTo(toPos);
  const startY = fromPos.y + 0.48;
  const endY = toPos.y + (isPrimary ? 0.62 : 0.4);
  const mid = new THREE.Vector3().lerpVectors(fromPos, toPos, 0.5);
  mid.y = Math.max(startY, endY) + Math.min(0.56, Math.max(0.18, dist * (isPrimary ? 0.22 : 0.28)));

  const curve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(fromPos.x, startY, fromPos.z),
    mid,
    new THREE.Vector3(toPos.x, endY, toPos.z)
  );

  const colorHex = isPrimary ? 0xf43f5e : 0xd4ff00;
  const coreRadius = isPrimary ? 0.028 : 0.02;

  const coreGeo = new THREE.TubeGeometry(curve, 36, coreRadius, 12, false);
  const totalCoreIndices = coreGeo.index ? coreGeo.index.count : 0;
  if (totalCoreIndices > 0) coreGeo.setDrawRange(0, 0);

  const coreMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0,
  });
  const coreMesh = new THREE.Mesh(coreGeo, coreMat);
  beamGroup.add(coreMesh);

  const haloGeo = new THREE.TubeGeometry(curve, 36, coreRadius * 2.25, 12, false);
  const totalHaloIndices = haloGeo.index ? haloGeo.index.count : 0;
  if (totalHaloIndices > 0) haloGeo.setDrawRange(0, 0);

  const haloMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const haloMesh = new THREE.Mesh(haloGeo, haloMat);
  beamGroup.add(haloMesh);

  const orbGeo = new THREE.SphereGeometry(isPrimary ? 0.062 : 0.044, 16, 16);
  const orbMat = new THREE.MeshBasicMaterial({
    color: isPrimary ? 0xffffff : 0xf7fee7,
    transparent: true,
    opacity: 0,
  });
  const pulseOrb = new THREE.Mesh(orbGeo, orbMat);
  pulseOrb.visible = false;
  beamGroup.add(pulseOrb);

  const curvePt = new THREE.Vector3();

  const update = (drawProgress: number, visibility: number, travelPhase: number) => {
    const draw = THREE.MathUtils.clamp(drawProgress, 0, 1);
    const v = THREE.MathUtils.clamp(visibility, 0, 1);

    if (totalCoreIndices > 0) {
      const count = Math.floor((draw * totalCoreIndices) / 3) * 3;
      coreGeo.setDrawRange(0, count);
    }
    if (totalHaloIndices > 0) {
      const count = Math.floor((draw * totalHaloIndices) / 3) * 3;
      haloGeo.setDrawRange(0, count);
    }

    coreMat.opacity = v * (isPrimary ? 0.96 : 0.9);
    haloMat.opacity = v * (isPrimary ? 0.3 : 0.24);

    if (draw > 0.03 && v > 0.05) {
      pulseOrb.visible = true;
      orbMat.opacity = v;
      // Tip spearheads beam draw-in, then pulses smoothly along the locked trajectory
      const t = draw < 0.99 ? draw : travelPhase % 1;
      curve.getPoint(t, curvePt);
      pulseOrb.position.copy(curvePt);
      const pulseScale = draw < 0.99 ? 1.25 : 0.85 + Math.sin(travelPhase * Math.PI * 2) * 0.25;
      pulseOrb.scale.setScalar(pulseScale);
    } else {
      pulseOrb.visible = false;
    }
  };

  return { beamGroup, update };
};

export const createDangerFrameMarker = (colorHex = 0xf43f5e) => {
  const group = new THREE.Group();
  const half = (SQUARE_SIZE - 0.07) * 0.5;
  const borderWidth = 0.038;
  const outer = new THREE.Shape();
  outer.moveTo(-half, -half);
  outer.lineTo(half, -half);
  outer.lineTo(half, half);
  outer.lineTo(-half, half);
  outer.closePath();

  const inner = new THREE.Path();
  const ih = half - borderWidth;
  inner.moveTo(-ih, -ih);
  inner.lineTo(ih, -ih);
  inner.lineTo(ih, ih);
  inner.lineTo(-ih, ih);
  inner.closePath();
  outer.holes.push(inner);

  const frameGeo = new THREE.ShapeGeometry(outer);
  const frameMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0,
  });
  const frameMesh = new THREE.Mesh(frameGeo, frameMat);
  frameMesh.rotation.x = -Math.PI / 2;
  group.add(frameMesh);

  // Crisp inner diagonal "X" bars signaling locked/blocked escape square
  const barLen = (SQUARE_SIZE - 0.24) * Math.SQRT2;
  const barGeo = new THREE.PlaneGeometry(barLen, 0.022);
  const crossMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0,
  });
  const diagA = new THREE.Mesh(barGeo, crossMat);
  diagA.rotation.x = -Math.PI / 2;
  diagA.rotation.z = Math.PI / 4;
  group.add(diagA);

  const diagB = new THREE.Mesh(barGeo, crossMat);
  diagB.rotation.x = -Math.PI / 2;
  diagB.rotation.z = -Math.PI / 4;
  group.add(diagB);

  group.position.y = 0.055;

  const setOpacity = (opacity: number) => {
    frameMat.opacity = opacity;
    crossMat.opacity = opacity * 0.62;
  };

  return { mesh: group, setOpacity };
};

/**
 * Expanding floor shockwave ripple ring for impact bursts (Check strike & King ground slam).
 */
export const createShockwaveRing = (colorHex: number, maxScale = 2.4) => {
  const geo = new THREE.RingGeometry(0.16, 0.22, 44);
  const mat = new THREE.MeshBasicMaterial({
    color: colorHex,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.058;
  mesh.visible = false;

  const update = (progress: number) => {
    if (progress <= 0 || progress >= 1) {
      mesh.visible = false;
      mat.opacity = 0;
      return;
    }
    mesh.visible = true;
    const eased = 1 - Math.pow(1 - progress, 2.2);
    mesh.scale.setScalar(0.55 + eased * maxScale);
    mat.opacity = (1 - progress) * 0.85;
  };

  return { mesh, update };
};

export const createGlowRing = (colorHex: number, innerR = 0.21, outerR = 0.27) => {
  const geo = new THREE.RingGeometry(innerR, outerR, 40);
  const mat = new THREE.MeshBasicMaterial({
    color: colorHex,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.056;
  return { mesh, mat };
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
