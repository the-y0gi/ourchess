'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { RotateCw, Sparkles } from 'lucide-react';
import {
  createSpiralPieceMaterials,
  createSpiralPiece3D,
  PieceType3D,
  PieceColor3D,
} from '@/lib/three/spiralPieces3D';

const SQUARE_SIZE = 0.56;

const squareToWorld = (sq: string): THREE.Vector3 => {
  const file = 'abcdefgh'.indexOf(sq[0]);
  const rank = Number(sq[1]) - 1;
  const x = (file - 3.5) * SQUARE_SIZE;
  const z = (3.5 - rank) * SQUARE_SIZE;
  return new THREE.Vector3(x, 0.05, z);
};

// Real mid-game tactical position inspired by Image 3 (Rxe4 capture!)
const BOARD_SETUP: Array<{ sq: string; type: PieceType3D; color: PieceColor3D; id?: string }> = [
  // White pieces
  { sq: 'a1', type: 'r', color: 'w' },
  { sq: 'b1', type: 'n', color: 'w' },
  { sq: 'd1', type: 'q', color: 'w' },
  { sq: 'e1', type: 'r', color: 'w', id: 'attacker' },
  { sq: 'g1', type: 'k', color: 'w' },
  { sq: 'a2', type: 'p', color: 'w' },
  { sq: 'b2', type: 'p', color: 'w' },
  { sq: 'c2', type: 'p', color: 'w' },
  { sq: 'f2', type: 'p', color: 'w' },
  { sq: 'g3', type: 'p', color: 'w' },
  { sq: 'h2', type: 'p', color: 'w' },
  { sq: 'f3', type: 'n', color: 'w' },
  { sq: 'b5', type: 'b', color: 'w' },
  { sq: 'g5', type: 'b', color: 'w' },

  // Black pieces
  { sq: 'a8', type: 'r', color: 'b' },
  { sq: 'b8', type: 'n', color: 'b' },
  { sq: 'e8', type: 'k', color: 'b' },
  { sq: 'g8', type: 'n', color: 'b' },
  { sq: 'h8', type: 'r', color: 'b' },
  { sq: 'a7', type: 'p', color: 'b' },
  { sq: 'b7', type: 'p', color: 'b' },
  { sq: 'c7', type: 'p', color: 'b' },
  { sq: 'f7', type: 'p', color: 'b' },
  { sq: 'g7', type: 'p', color: 'b' },
  { sq: 'h7', type: 'p', color: 'b' },
  { sq: 'c5', type: 'b', color: 'b' },
  { sq: 'e5', type: 'p', color: 'b' },
  { sq: 'd4', type: 'p', color: 'b' },
  { sq: 'g4', type: 'b', color: 'b' },
  { sq: 'e4', type: 'q', color: 'b', id: 'target' },
];

interface ShatterChunk {
  mesh: THREE.Mesh;
  originPos: THREE.Vector3;
  originRot: THREE.Euler;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  initialScale: number;
}

const createStudioBackdropTexture = (): THREE.CanvasTexture => {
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

/**
 * Generates crisp algebraic coordinate strips (a-h / 1-8) for the luxury board rim
 */
const createCoordinateStripTexture = (labels: string[]): THREE.CanvasTexture => {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 1024, 96);
    ctx.fillStyle = '#a1a1aa';
    ctx.font = '800 40px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const step = 1024 / labels.length;
    labels.forEach((lbl, idx) => {
      ctx.fillText(lbl, step * idx + step * 0.5, 48);
    });
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
};

const createFull8x8Board = () => {
  const boardGroup = new THREE.Group();
  const extraTextures: THREE.Texture[] = [];

  // Tactile Slate & Stone Tiles with subtle gap revealing dark recessed grid
  const darkTileMat = new THREE.MeshStandardMaterial({
    color: 0x6b6d78,
    roughness: 0.42,
    metalness: 0.14,
  });
  const lightTileMat = new THREE.MeshStandardMaterial({
    color: 0xe6e6ea,
    roughness: 0.34,
    metalness: 0.05,
  });

  const tileGeo = new THREE.BoxGeometry(SQUARE_SIZE - 0.016, 0.1, SQUARE_SIZE - 0.016);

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

  // Inner Acid-Lime Inlay Border around the 8x8 playing grid
  const inlayGeo = new THREE.BoxGeometry(boardSpan + 0.06, 0.095, boardSpan + 0.06);
  const inlayMat = new THREE.MeshBasicMaterial({ color: 0xd4ff00 });
  const inlay = new THREE.Mesh(inlayGeo, inlayMat);
  inlay.position.y = -0.005;
  boardGroup.add(inlay);

  // Broad Luxury Matte-Obsidian Outer Tournament Rim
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

  // Lower Stepped Base Plinth with subtle Acid-Lime underglow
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

  // Algebraic Coordinates (a-h along Front, 1-8 along Left from Rank 1 to Rank 8)
  const fileTex = createCoordinateStripTexture(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']);
  const rankTex = createCoordinateStripTexture(['1', '2', '3', '4', '5', '6', '7', '8']);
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

const createSquareHighlight = (sq: string) => {
  const pos = squareToWorld(sq);
  const geo = new THREE.PlaneGeometry(SQUARE_SIZE - 0.03, SQUARE_SIZE - 0.03);
  const mat = new THREE.MeshBasicMaterial({
    color: 0xd4ff00,
    transparent: true,
    opacity: 0.3,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(pos.x, 0.053, pos.z);
  return { mesh, mat };
};

export const Showcase3DScene = () => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const triggerStrikeRef = useRef<(() => void) | null>(null);
  const [phaseLabel, setPhaseLabel] = useState<'OVERVIEW' | 'ATTACK' | 'SLOWMO' | 'SETTLED'>('OVERVIEW');

  const handleReplayStrike = useCallback(() => {
    triggerStrikeRef.current?.();
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 680;
    const height = container.clientHeight || 390;

    // 1. Scene & Studio Slate Backdrop
    const scene = new THREE.Scene();
    const backdropTex = createStudioBackdropTexture();
    scene.background = backdropTex;

    const overviewCamPos = new THREE.Vector3(0.32, 4.15, 5.1);
    const overviewLookAt = new THREE.Vector3(0, 0.25, 0.15);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 50);
    camera.position.copy(overviewCamPos);
    camera.lookAt(overviewLookAt);

    // 2. Renderer with Soft PCF Shadows
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.24;
    container.appendChild(renderer.domElement);

    // 3. Studio Lighting + Shadow-Casting Key Light + Impact Flash Light
    const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0x4b4e60, 1.3);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.25);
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
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const backRimLight = new THREE.DirectionalLight(0xe2e8f0, 2.1);
    backRimLight.position.set(2.0, 4.0, -5.8);
    scene.add(backRimLight);

    const blackCampSpot = new THREE.PointLight(0xffffff, 3.2, 11);
    blackCampSpot.position.set(0, 3.8, -2.2);
    scene.add(blackCampSpot);

    const e4Pos = squareToWorld('e4');
    const impactFlashLight = new THREE.PointLight(0xd4ff00, 0, 8);
    impactFlashLight.position.set(e4Pos.x, 0.85, e4Pos.z);
    scene.add(impactFlashLight);

    // 4. Main Stage & Luxury 8x8 Board
    const stageGroup = new THREE.Group();
    scene.add(stageGroup);

    const { boardGroup, extraTextures } = createFull8x8Board();
    stageGroup.add(boardGroup);

    const pieceMaterials = createSpiralPieceMaterials();

    const originHighlight = createSquareHighlight('e1');
    const targetHighlight = createSquareHighlight('e4');
    stageGroup.add(originHighlight.mesh);
    stageGroup.add(targetHighlight.mesh);

    // 5. Place All 30 Real Pieces on the 8x8 Board
    let attackerRook: THREE.Group | null = null;
    let targetQueen: THREE.Group | null = null;

    const e1Pos = squareToWorld('e1');
    const contactPos = e4Pos.clone().add(new THREE.Vector3(0, 0, 0.34));

    for (const item of BOARD_SETUP) {
      const meshGroup = createSpiralPiece3D(item.type, item.color, pieceMaterials);
      const pos = squareToWorld(item.sq);
      meshGroup.position.copy(pos);
      stageGroup.add(meshGroup);

      if (item.id === 'attacker') attackerRook = meshGroup;
      if (item.id === 'target') targetQueen = meshGroup;
    }

    // 6. Build 360-degree Radial Shatter Fragments (Queen's real sculpted parts + 52 shards)
    const shatterGroup = new THREE.Group();
    stageGroup.add(shatterGroup);
    const shatterChunks: ShatterChunk[] = [];

    if (targetQueen) {
      targetQueen.updateMatrixWorld(true);
      targetQueen.children.forEach((child) => {
        if (child instanceof THREE.Mesh) {
          const cloneMesh = new THREE.Mesh(child.geometry, pieceMaterials.black.clone());
          cloneMesh.position.copy(child.position).add(e4Pos);
          cloneMesh.rotation.copy(child.rotation);
          cloneMesh.castShadow = true;
          cloneMesh.visible = false;
          shatterGroup.add(cloneMesh);

          shatterChunks.push({
            mesh: cloneMesh,
            originPos: cloneMesh.position.clone(),
            originRot: cloneMesh.rotation.clone(),
            vel: new THREE.Vector3(),
            rotVel: new THREE.Vector3(),
            initialScale: 1,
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

    for (let i = 0; i < 52; i++) {
      const isLime = i % 3 === 0;
      const mat = (isLime ? limeShardMat : pieceMaterials.black).clone();
      const sMesh = new THREE.Mesh(shardGeo, mat);
      const startY = e4Pos.y + 0.2 + Math.random() * 0.8;
      const angle = Math.random() * Math.PI * 2;
      const rad = Math.random() * 0.15;
      sMesh.position.set(e4Pos.x + Math.cos(angle) * rad, startY, e4Pos.z + Math.sin(angle) * rad);
      sMesh.castShadow = true;
      sMesh.visible = false;
      shatterGroup.add(sMesh);

      shatterChunks.push({
        mesh: sMesh,
        originPos: sMesh.position.clone(),
        originRot: new THREE.Euler(Math.random() * 3, Math.random() * 3, Math.random() * 3),
        vel: new THREE.Vector3(),
        rotVel: new THREE.Vector3(),
        initialScale: 0.65 + Math.random() * 0.9,
      });
    }

    // Dual Impact Shockwave Rings (Acid-Lime + Crisp White Outer Wave)
    const waveGeo1 = new THREE.RingGeometry(0.14, 0.24, 44);
    const waveMat1 = new THREE.MeshBasicMaterial({
      color: 0xd4ff00,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
    });
    const waveRing1 = new THREE.Mesh(waveGeo1, waveMat1);
    waveRing1.rotation.x = -Math.PI / 2;
    waveRing1.position.set(e4Pos.x, 0.068, e4Pos.z);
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
    waveRing2.position.set(e4Pos.x, 0.072, e4Pos.z);
    stageGroup.add(waveRing2);

    // Subtle Pointer Parallax
    const pointer = { x: 0, y: 0 };
    const handlePointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
    };
    const handlePointerLeave = () => {
      pointer.x = 0;
      pointer.y = 0;
    };
    container.addEventListener('pointermove', handlePointerMove);
    container.addEventListener('pointerleave', handlePointerLeave);

    // 7. Impactful Bullet-Time Timeline (8.0s cycle with Hit-Stop!)
    const CYCLE_DURATION = 8.0;
    const ATTACK_START = 1.4;
    const IMPACT_TIME = 2.15;
    const HITSTOP_END = 2.24; // Crisp 0.09s freeze-frame impact punch!
    const SLOWMO_END = 5.15;
    const RECOVERY_END = 6.45;

    let cycleClock = 0;
    let lastTime = performance.now();
    let shatterSpawned = false;
    let isVisible = true;
    let currentPhase: 'OVERVIEW' | 'ATTACK' | 'SLOWMO' | 'SETTLED' = 'OVERVIEW';

    const currentLookTarget = overviewLookAt.clone();
    const desiredCamPos = new THREE.Vector3();
    const desiredLookAt = new THREE.Vector3();

    const resetAnimation = () => {
      if (attackerRook) {
        attackerRook.position.copy(e1Pos);
        attackerRook.rotation.set(0, 0, 0);
      }
      if (targetQueen) {
        targetQueen.visible = true;
        targetQueen.position.copy(e4Pos);
        targetQueen.scale.setScalar(1);
      }
      shatterChunks.forEach((c) => {
        c.mesh.visible = false;
        c.mesh.position.copy(c.originPos);
        c.mesh.rotation.copy(c.originRot);
        c.mesh.scale.setScalar(c.initialScale);
        if (c.mesh.material instanceof THREE.MeshStandardMaterial) {
          c.mesh.material.transparent = false;
          c.mesh.material.opacity = 1;
        }
      });
      waveMat1.opacity = 0;
      waveRing1.scale.setScalar(1);
      waveMat2.opacity = 0;
      waveRing2.scale.setScalar(1);
      impactFlashLight.intensity = 0;
      shatterSpawned = false;
    };

    const triggerShatter = () => {
      shatterSpawned = true;
      if (targetQueen) targetQueen.visible = false;
      impactFlashLight.intensity = 18;

      shatterChunks.forEach((c, idx) => {
        c.mesh.visible = true;
        c.mesh.position.copy(c.originPos);
        c.mesh.rotation.copy(c.originRot);
        c.mesh.scale.setScalar(c.initialScale);

        if (c.mesh.material instanceof THREE.MeshStandardMaterial) {
          c.mesh.material.transparent = true;
          c.mesh.material.opacity = 1;
        }

        // 360-degree radial explosion so shards fly dramatically across ALL sides of the close-up frame!
        const angle = (idx / shatterChunks.length) * Math.PI * 2 + (Math.random() - 0.5) * 0.6;
        const radialSpeed = idx < 15 ? 1.6 + Math.random() * 1.4 : 2.3 + Math.random() * 2.8;
        const upVel = 1.8 + Math.random() * 3.0;

        c.vel.set(
          Math.cos(angle) * radialSpeed,
          upVel,
          Math.sin(angle) * radialSpeed - 0.35
        );
        c.rotVel.set(
          (Math.random() - 0.5) * 11,
          (Math.random() - 0.5) * 11,
          (Math.random() - 0.5) * 11
        );
      });
    };

    triggerStrikeRef.current = () => {
      resetAnimation();
      cycleClock = ATTACK_START;
    };

    const ioObserver = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
        if (isVisible) lastTime = performance.now();
      },
      { threshold: 0.1 }
    );
    ioObserver.observe(container);

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = entry.contentRect.width;
      const h = entry.contentRect.height;
      if (w === 0 || h === 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    let rafId = 0;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      if (!isVisible) return;

      const rawDt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      cycleClock += rawDt;
      if (cycleClock >= CYCLE_DURATION) {
        cycleClock = 0;
        resetAnimation();
      }

      const tSec = now * 0.001;

      if (cycleClock < ATTACK_START) {
        if (currentPhase !== 'OVERVIEW') {
          currentPhase = 'OVERVIEW';
          setPhaseLabel('OVERVIEW');
        }

        const pulse = 0.24 + Math.sin(tSec * 4.5) * 0.12;
        originHighlight.mat.opacity = pulse;
        targetHighlight.mat.opacity = pulse;

        desiredCamPos.set(
          overviewCamPos.x + pointer.x * 0.45,
          overviewCamPos.y + pointer.y * 0.25,
          overviewCamPos.z
        );
        desiredLookAt.copy(overviewLookAt);
        camera.position.lerp(desiredCamPos, 0.08);
        currentLookTarget.lerp(desiredLookAt, 0.08);
      } else if (cycleClock < IMPACT_TIME) {
        // STAGE 2: Rook Power Leap & Camera Swoop
        if (currentPhase !== 'ATTACK') {
          currentPhase = 'ATTACK';
          setPhaseLabel('ATTACK');
        }

        const p = (cycleClock - ATTACK_START) / (IMPACT_TIME - ATTACK_START);
        const eased = p * p * (3 - 2 * p);

        if (attackerRook) {
          attackerRook.position.lerpVectors(e1Pos, contactPos, eased);
          attackerRook.position.y = 0.05 + Math.sin(p * Math.PI) * 0.42;
          attackerRook.rotation.x = -Math.sin(p * Math.PI) * 0.26; // Dynamic forward lean!
        }

        originHighlight.mat.opacity = 0.35;
        targetHighlight.mat.opacity = 0.6;

        desiredCamPos.set(-1.25, 1.48, 1.52);
        desiredLookAt.set(e4Pos.x, 0.5, e4Pos.z);
        camera.position.lerp(desiredCamPos, 0.11);
        currentLookTarget.lerp(desiredLookAt, 0.12);
      } else if (cycleClock < HITSTOP_END) {
        // HIT-STOP FREEZE FRAME + FLASH + CAMERA PUNCH!
        if (currentPhase !== 'SLOWMO') {
          currentPhase = 'SLOWMO';
          setPhaseLabel('SLOWMO');
        }
        if (!shatterSpawned) {
          triggerShatter();
        }
        impactFlashLight.intensity = 18;
        camera.position.set(
          -1.25 + (Math.random() - 0.5) * 0.09,
          1.48 + (Math.random() - 0.5) * 0.09,
          1.52 + (Math.random() - 0.5) * 0.09
        );
      } else if (cycleClock < SLOWMO_END) {
        // STAGE 3: BULLET-TIME SLOW-MOTION (0.16x) 360-DEGREE SHATTER!
        if (currentPhase !== 'SLOWMO') {
          currentPhase = 'SLOWMO';
          setPhaseLabel('SLOWMO');
        }

        const slowProgress = (cycleClock - HITSTOP_END) / (SLOWMO_END - HITSTOP_END);

        // Decay dramatic impact flash smoothly
        impactFlashLight.intensity = Math.max(0, 18 * (1 - slowProgress * 3.5));

        // Rook smoothly lands onto e4 center with settle curve
        if (attackerRook) {
          const settleT = Math.min(1, slowProgress / 0.22);
          attackerRook.position.lerpVectors(contactPos, e4Pos, settleT);
          attackerRook.rotation.x = THREE.MathUtils.lerp(-0.18, 0, settleT);
        }

        const timeScale = 0.16; // Ultra-cinematic 0.16x slow motion!
        const simDt = rawDt * timeScale;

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

        // Dual Shockwaves
        waveRing1.scale.setScalar(1 + slowProgress * 6.0);
        waveMat1.opacity = Math.max(0, (1 - slowProgress * 1.15) * 0.9);

        waveRing2.scale.setScalar(1 + slowProgress * 8.2);
        waveMat2.opacity = Math.max(0, (1 - slowProgress * 1.4) * 0.75);

        // Smooth bullet-time orbital pan across open front-left corridor
        desiredCamPos.set(
          -1.25 + slowProgress * 1.05,
          1.38 + slowProgress * 0.22,
          1.52 + Math.sin(slowProgress * Math.PI) * 0.35
        );
        desiredLookAt.set(e4Pos.x, 0.52, e4Pos.z);
        camera.position.lerp(desiredCamPos, 0.09);
        currentLookTarget.lerp(desiredLookAt, 0.1);
      } else if (cycleClock < RECOVERY_END) {
        if (currentPhase !== 'SETTLED') {
          currentPhase = 'SETTLED';
          setPhaseLabel('SETTLED');
        }

        shatterChunks.forEach((c) => {
          c.mesh.visible = false;
        });
        waveMat1.opacity = 0;
        waveMat2.opacity = 0;
        impactFlashLight.intensity = 0;

        desiredCamPos.set(
          overviewCamPos.x + pointer.x * 0.45,
          overviewCamPos.y + pointer.y * 0.25,
          overviewCamPos.z
        );
        desiredLookAt.copy(overviewLookAt);
        camera.position.lerp(desiredCamPos, 0.08);
        currentLookTarget.lerp(desiredLookAt, 0.08);
      } else {
        desiredCamPos.set(
          overviewCamPos.x + pointer.x * 0.45,
          overviewCamPos.y + pointer.y * 0.25,
          overviewCamPos.z
        );
        camera.position.lerp(desiredCamPos, 0.06);
        currentLookTarget.lerp(overviewLookAt, 0.06);
      }

      camera.lookAt(currentLookTarget);
      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      ioObserver.disconnect();
      resizeObserver.disconnect();
      container.removeEventListener('pointermove', handlePointerMove);
      container.removeEventListener('pointerleave', handlePointerLeave);
      triggerStrikeRef.current = null;

      backdropTex.dispose();
      extraTextures.forEach((t) => t.dispose());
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

      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="relative w-full max-w-[740px] mx-auto my-7 sm:my-9 rounded-[2rem] border-[3px] border-zinc-950 bg-[#181a22] shadow-2xl overflow-hidden">
      {/* Top Status Overlay */}
      <div className="absolute top-3.5 left-4 right-4 z-20 flex items-center justify-between pointer-events-none">
        <div
          className={`flex items-center gap-2 px-3 py-1 rounded-full backdrop-blur-md border text-[11px] font-extrabold tracking-wide transition-colors ${
            phaseLabel === 'SLOWMO'
              ? 'bg-[#d4ff00] border-zinc-950 text-zinc-950 shadow-lg shadow-[#d4ff00]/30'
              : 'bg-zinc-950/85 border-zinc-800 text-white'
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full animate-pulse ${
              phaseLabel === 'SLOWMO' ? 'bg-zinc-950' : 'bg-[#d4ff00]'
            }`}
          />
          <span>
            {phaseLabel === 'OVERVIEW'
              ? '8x8 Arena • Ready'
              : phaseLabel === 'ATTACK'
              ? 'Rxe4! Attack Launch'
              : phaseLabel === 'SLOWMO'
              ? 'SLOW-MO 0.16x • 3D SHATTER'
              : 'Square Captured'}
          </span>
        </div>

        <button
          type="button"
          onClick={handleReplayStrike}
          className="pointer-events-auto flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#d4ff00] hover:bg-[#c2ea00] text-zinc-950 text-[11px] font-black shadow-lg transition-transform hover:scale-105 active:scale-95"
        >
          <RotateCw className="w-3 h-3 stroke-[2.5]" />
          <span>Replay Slow-Mo Capture</span>
        </button>
      </div>

      {/* Three.js WebGL Canvas */}
      <div
        ref={mountRef}
        onClick={handleReplayStrike}
        title="Click anywhere to trigger Slow-Mo 3D Capture"
        className="w-full h-[300px] sm:h-[390px] cursor-pointer"
      />

      {/* Bottom Interactive Caption Strip */}
      <div className="flex items-center justify-between px-4 py-2.5 bg-zinc-950/95 border-t border-zinc-800 text-[11px] font-bold text-zinc-300">
        <span className="flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-[#d4ff00]" />
          <span className="text-white font-extrabold">PLAY BOLD. TALK LIVE.</span>
        </span>
        <span className="text-zinc-400 hidden sm:inline">
          Actual 8x8 board • Slow-motion shatter on every capture
        </span>
      </div>
    </div>
  );
};
