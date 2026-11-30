'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RotateCw, Swords, Volume2, VolumeX, Zap } from 'lucide-react';
import { useSoundEffects } from '@/hooks/useSoundEffects';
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

// Classic Giuoco Pianissimo position (1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. d3 Nf6 5. O-O O-O 6. Nc3 d6)
// Next 5 genuine moves: 1. Bg5 Be6 2. Nd5 Na5? 3. Bxf6! (Pins & shatters f6 Knight!)
const BOARD_SETUP: Array<{ sq: string; type: PieceType3D; color: PieceColor3D; id?: string }> = [
  // White pieces (16)
  { sq: 'a1', type: 'r', color: 'w' },
  { sq: 'c1', type: 'b', color: 'w', id: 'wBishop' },
  { sq: 'd1', type: 'q', color: 'w' },
  { sq: 'f1', type: 'r', color: 'w' },
  { sq: 'g1', type: 'k', color: 'w' },
  { sq: 'c3', type: 'n', color: 'w', id: 'wKnight' },
  { sq: 'c4', type: 'b', color: 'w' },
  { sq: 'f3', type: 'n', color: 'w' },
  { sq: 'a2', type: 'p', color: 'w' },
  { sq: 'b2', type: 'p', color: 'w' },
  { sq: 'c2', type: 'p', color: 'w' },
  { sq: 'd3', type: 'p', color: 'w' },
  { sq: 'e4', type: 'p', color: 'w' },
  { sq: 'f2', type: 'p', color: 'w' },
  { sq: 'g2', type: 'p', color: 'w' },
  { sq: 'h2', type: 'p', color: 'w' },

  // Black pieces (16)
  { sq: 'a8', type: 'r', color: 'b' },
  { sq: 'c8', type: 'b', color: 'b', id: 'bBishop' },
  { sq: 'd8', type: 'q', color: 'b' },
  { sq: 'f8', type: 'r', color: 'b' },
  { sq: 'g8', type: 'k', color: 'b' },
  { sq: 'c5', type: 'b', color: 'b' },
  { sq: 'c6', type: 'n', color: 'b', id: 'bKnight' },
  { sq: 'f6', type: 'n', color: 'b', id: 'targetKnight' },
  { sq: 'a7', type: 'p', color: 'b' },
  { sq: 'b7', type: 'p', color: 'b' },
  { sq: 'c7', type: 'p', color: 'b' },
  { sq: 'd6', type: 'p', color: 'b' },
  { sq: 'e5', type: 'p', color: 'b' },
  { sq: 'f7', type: 'p', color: 'b' },
  { sq: 'g7', type: 'p', color: 'b' },
  { sq: 'h7', type: 'p', color: 'b' },
];

export type ShowcasePhaseState =
  | 'INTRO'
  | 'MOVE_1'
  | 'MOVE_2'
  | 'MOVE_3'
  | 'MOVE_4'
  | 'ATTACK'
  | 'SLOWMO'
  | 'SETTLED';

export type ShowcaseJumpStage = 'MOVE_1' | 'MOVE_2' | 'MOVE_3' | 'MOVE_4' | 'ATTACK';

const PHASE_LABELS: Record<ShowcasePhaseState, string> = {
  INTRO: 'Italian Game • Pin Setup',
  MOVE_1: '1. White: Bg5 (Pin f6 Knight)',
  MOVE_2: '1... Black: Be6 (Challenge Bc4)',
  MOVE_3: '2. White: Nd5! (Double Pin Pressure)',
  MOVE_4: '2... Black: Na5? (Attack Bishop)',
  ATTACK: '3. White: Bxf6! Tactical Strike',
  SLOWMO: 'SLOW-MO 0.16x • 3D SHATTER',
  SETTLED: '3. Bxf6! — Knight Captured',
};

interface ShatterChunk {
  mesh: THREE.Mesh;
  originPos: THREE.Vector3;
  originRot: THREE.Euler;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  initialScale: THREE.Vector3;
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

const createFull8x8Board = (maxAnisotropy: number) => {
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

const createSquareHighlight = () => {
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
 * Shared smooth piece lift & glide helper for normal turns
 */
const animateNormalMove = (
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

interface Showcase3DSceneProps {
  onPhaseChange?: (phase: ShowcasePhaseState) => void;
  stageRequest?: { stage: ShowcaseJumpStage; nonce: number } | null;
}

export const Showcase3DScene = ({ onPhaseChange, stageRequest }: Showcase3DSceneProps) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const replayFullRef = useRef<(() => void) | null>(null);
  const jumpStageRef = useRef<((stage: ShowcaseJumpStage) => void) | null>(null);
  const [phaseLabel, setPhaseLabel] = useState<ShowcasePhaseState>('INTRO');

  const onPhaseChangeRef = useRef(onPhaseChange);
  useEffect(() => {
    onPhaseChangeRef.current = onPhaseChange;
  }, [onPhaseChange]);

  const { isMuted, audioUnlocked, toggleMute, unlockAudio, playMove, playShatter } =
    useSoundEffects();
  const soundRef = useRef({ playMove, playShatter });

  useEffect(() => {
    soundRef.current = { playMove, playShatter };
  }, [playMove, playShatter]);

  useEffect(() => {
    if (!stageRequest) return;
    unlockAudio();
    jumpStageRef.current?.(stageRequest.stage);
  }, [stageRequest, unlockAudio]);

  const handleSoundButtonClick = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      if (!isMuted && !audioUnlocked) {
        unlockAudio();
        soundRef.current.playMove(true);
        return;
      }
      toggleMute();
    },
    [isMuted, audioUnlocked, unlockAudio, toggleMute]
  );

  const handleReplayFull = useCallback(() => {
    unlockAudio();
    replayFullRef.current?.();
  }, [unlockAudio]);

  const handleJumpCapture = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      unlockAudio();
      jumpStageRef.current?.('ATTACK');
    },
    [unlockAudio]
  );

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 680;
    const height = container.clientHeight || 390;

    // 1. Scene & Studio Slate Backdrop
    const scene = new THREE.Scene();
    const backdropTex = createStudioBackdropTexture();
    scene.background = backdropTex;

    const overviewCamPos = new THREE.Vector3(0.26, 3.85, 4.78);
    const overviewLookAt = new THREE.Vector3(0, 0.28, 0.08);

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 50);
    camera.position.copy(overviewCamPos);
    camera.lookAt(overviewLookAt);

    // 2. Renderer with Minimum 2x Supersampling (SSAA) & Soft PCF Shadows
    const getTargetDpr = () => Math.min(Math.max(window.devicePixelRatio || 1, 2), 3);
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(getTargetDpr());
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.94;
    container.appendChild(renderer.domElement);

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();

    // Subtle Studio HDR Environment Reflections for Crisp Distant Bevel & Spiral Highlights
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envScene = new RoomEnvironment();
    const envRT = pmremGenerator.fromScene(envScene, 0.04);
    envScene.dispose();
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.48;

    // 3. Studio Lighting + Shadow-Casting Key Light + Impact Flash Light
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

    // Precompute key square positions for the 5-move Italian Game Pin-and-Win sequence
    const c1Pos = squareToWorld('c1');
    const g5Pos = squareToWorld('g5');
    const c8Pos = squareToWorld('c8');
    const e6Pos = squareToWorld('e6');
    const c3Pos = squareToWorld('c3');
    const d5Pos = squareToWorld('d5');
    const c6Pos = squareToWorld('c6');
    const a5Pos = squareToWorld('a5');
    const f6Pos = squareToWorld('f6');
    const contactPos = f6Pos.clone().add(new THREE.Vector3(0.23, 0, 0.23));

    const impactFlashLight = new THREE.PointLight(0xd4ff00, 0, 8);
    impactFlashLight.position.set(f6Pos.x, 0.85, f6Pos.z);
    scene.add(impactFlashLight);

    // 4. Main Stage & Luxury 8x8 Board
    const stageGroup = new THREE.Group();
    scene.add(stageGroup);

    const { boardGroup, extraTextures } = createFull8x8Board(maxAnisotropy);
    stageGroup.add(boardGroup);

    const pieceMaterials = createSpiralPieceMaterials();

    const originHighlight = createSquareHighlight();
    const targetHighlight = createSquareHighlight();
    stageGroup.add(originHighlight.mesh);
    stageGroup.add(targetHighlight.mesh);

    const setHighlightPair = (from: THREE.Vector3, to: THREE.Vector3, opacity: number) => {
      originHighlight.mesh.position.set(from.x, 0.053, from.z);
      targetHighlight.mesh.position.set(to.x, 0.053, to.z);
      originHighlight.mat.opacity = opacity;
      targetHighlight.mat.opacity = opacity;
    };

    // 5. Place All 32 Real Pieces on the 8x8 Board
    let wBishop: THREE.Group | null = null;
    let bBishop: THREE.Group | null = null;
    let wKnight: THREE.Group | null = null;
    let bKnight: THREE.Group | null = null;
    let targetKnight: THREE.Group | null = null;

    for (const item of BOARD_SETUP) {
      const meshGroup = createSpiralPiece3D(item.type, item.color, pieceMaterials);
      const pos = squareToWorld(item.sq);
      meshGroup.position.copy(pos);
      stageGroup.add(meshGroup);

      if (item.id === 'wBishop') wBishop = meshGroup;
      if (item.id === 'bBishop') bBishop = meshGroup;
      if (item.id === 'wKnight') wKnight = meshGroup;
      if (item.id === 'bKnight') bKnight = meshGroup;
      if (item.id === 'targetKnight') targetKnight = meshGroup;
    }

    // 6. Build Shatter Fragments centered at f6Pos (where Black Knight is captured by 3. Bxf6!)
    const shatterGroup = new THREE.Group();
    stageGroup.add(shatterGroup);
    const shatterChunks: ShatterChunk[] = [];

    if (targetKnight) {
      targetKnight.updateMatrixWorld(true);
      const worldPos = new THREE.Vector3();
      const worldQuat = new THREE.Quaternion();
      const worldScale = new THREE.Vector3();

      targetKnight.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.matrixWorld.decompose(worldPos, worldQuat, worldScale);
          const cloneMesh = new THREE.Mesh(child.geometry, pieceMaterials.black.clone());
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

    for (let i = 0; i < 52; i++) {
      const isLime = i % 3 === 0;
      const mat = (isLime ? limeShardMat : pieceMaterials.black).clone();
      const sMesh = new THREE.Mesh(shardGeo, mat);
      const startY = f6Pos.y + 0.18 + Math.random() * 0.72;
      const angle = Math.random() * Math.PI * 2;
      const rad = Math.random() * 0.15;
      sMesh.position.set(f6Pos.x + Math.cos(angle) * rad, startY, f6Pos.z + Math.sin(angle) * rad);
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

    // Dual Shockwave Rings on f6
    const waveGeo1 = new THREE.RingGeometry(0.14, 0.24, 44);
    const waveMat1 = new THREE.MeshBasicMaterial({
      color: 0xd4ff00,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
    });
    const waveRing1 = new THREE.Mesh(waveGeo1, waveMat1);
    waveRing1.rotation.x = -Math.PI / 2;
    waveRing1.position.set(f6Pos.x, 0.068, f6Pos.z);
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
    waveRing2.position.set(f6Pos.x, 0.072, f6Pos.z);
    stageGroup.add(waveRing2);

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

    // 7. 5-Move Choreography Timeline (2 White + 2 Black -> 3rd White Move Slow-Mo Capture!)
    const M1_START = 0.7;
    const M1_END = 1.55;
    const M2_START = 1.85;
    const M2_END = 2.7;
    const M3_START = 3.0;
    const M3_END = 3.9;
    const M4_START = 4.2;
    const M4_END = 5.1;
    const ATTACK_START = 5.55;
    const IMPACT_TIME = 6.35;
    const HITSTOP_END = 6.44;
    const SLOWMO_END = 9.35;
    const RECOVERY_END = 10.55;
    const CYCLE_DURATION = 11.4;

    let cycleClock = 0;
    let lastTime = performance.now();
    let shatterSpawned = false;
    let sfxStage = 0;
    let isVisible = true;
    let currentPhase: ShowcasePhaseState = 'INTRO';

    const setPhase = (next: ShowcasePhaseState) => {
      if (currentPhase !== next) {
        currentPhase = next;
        setPhaseLabel(next);
        onPhaseChangeRef.current?.(next);
      }
    };

    const currentLookTarget = overviewLookAt.clone();
    const desiredCamPos = new THREE.Vector3();
    const desiredLookAt = new THREE.Vector3();

    const resetAnimation = () => {
      if (wBishop) {
        wBishop.position.copy(c1Pos);
        wBishop.rotation.set(0, 0, 0);
      }
      if (bBishop) {
        bBishop.position.copy(c8Pos);
        bBishop.rotation.set(0, 0, 0);
      }
      if (wKnight) {
        wKnight.position.copy(c3Pos);
        wKnight.rotation.set(0, 0, 0);
      }
      if (bKnight) {
        bKnight.position.copy(c6Pos);
        bKnight.rotation.set(0, 0, 0);
      }
      if (targetKnight) {
        targetKnight.visible = true;
        targetKnight.position.copy(f6Pos);
        targetKnight.scale.setScalar(1);
      }

      originHighlight.mat.opacity = 0;
      targetHighlight.mat.opacity = 0;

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
      impactFlashLight.intensity = 0;
      shatterSpawned = false;
      sfxStage = 0;
    };

    const triggerShatter = () => {
      shatterSpawned = true;
      if (targetKnight) targetKnight.visible = false;
      impactFlashLight.intensity = 18;
      if (sfxStage < 5) {
        sfxStage = 5;
        soundRef.current.playShatter();
      }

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
          Math.cos(angle) * radialSpeed - 0.35,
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

    replayFullRef.current = () => {
      resetAnimation();
      cycleClock = 0.25;
    };

    jumpStageRef.current = (stage: ShowcaseJumpStage) => {
      resetAnimation();
      const stageConfig: Record<ShowcaseJumpStage, { clock: number; order: number }> = {
        MOVE_1: { clock: M1_START, order: 0 },
        MOVE_2: { clock: M2_START, order: 1 },
        MOVE_3: { clock: M3_START, order: 2 },
        MOVE_4: { clock: M4_START, order: 3 },
        ATTACK: { clock: ATTACK_START, order: 4 },
      };
      const cfg = stageConfig[stage];
      if (cfg.order >= 1 && wBishop) wBishop.position.copy(g5Pos);
      if (cfg.order >= 2 && bBishop) bBishop.position.copy(e6Pos);
      if (cfg.order >= 3 && wKnight) wKnight.position.copy(d5Pos);
      if (cfg.order >= 4 && bKnight) bKnight.position.copy(a5Pos);
      sfxStage = cfg.order;
      cycleClock = cfg.clock;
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
      renderer.setPixelRatio(getTargetDpr());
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

      const updateOverviewCamera = () => {
        desiredCamPos.set(
          overviewCamPos.x + pointer.x * 0.45,
          overviewCamPos.y + pointer.y * 0.25,
          overviewCamPos.z
        );
        desiredLookAt.copy(overviewLookAt);
        camera.position.lerp(desiredCamPos, 0.08);
        currentLookTarget.lerp(desiredLookAt, 0.08);
      };

      if (cycleClock < M1_START) {
        setPhase('INTRO');
        originHighlight.mat.opacity = 0;
        targetHighlight.mat.opacity = 0;
        updateOverviewCamera();
      } else if (cycleClock < M2_START) {
        // MOVE 1 (White): 1. Bg5 (Pins Black's f6 Knight against d8 Queen)
        setPhase('MOVE_1');
        setHighlightPair(c1Pos, g5Pos, 0.3);
        animateNormalMove(wBishop, c1Pos, g5Pos, (cycleClock - M1_START) / (M1_END - M1_START), 0.24);
        if (cycleClock >= M1_END && sfxStage < 1) {
          sfxStage = 1;
          soundRef.current.playMove();
        }
        updateOverviewCamera();
      } else if (cycleClock < M3_START) {
        // MOVE 2 (Black): 1... Be6 (Challenges White's strong c4 Italian Bishop)
        setPhase('MOVE_2');
        if (wBishop) wBishop.position.copy(g5Pos);
        setHighlightPair(c8Pos, e6Pos, 0.3);
        animateNormalMove(bBishop, c8Pos, e6Pos, (cycleClock - M2_START) / (M2_END - M2_START), 0.24);
        if (cycleClock >= M2_END && sfxStage < 2) {
          sfxStage = 2;
          soundRef.current.playMove();
        }
        updateOverviewCamera();
      } else if (cycleClock < M4_START) {
        // MOVE 3 (White): 2. Nd5! (Parabolic Knight jump piling onto pinned f6 Knight)
        setPhase('MOVE_3');
        if (bBishop) bBishop.position.copy(e6Pos);
        setHighlightPair(c3Pos, d5Pos, 0.3);
        animateNormalMove(wKnight, c3Pos, d5Pos, (cycleClock - M3_START) / (M3_END - M3_START), 0.54);
        if (cycleClock >= M3_END && sfxStage < 3) {
          sfxStage = 3;
          soundRef.current.playMove();
        }
        updateOverviewCamera();
      } else if (cycleClock < ATTACK_START) {
        // MOVE 4 (Black): 2... Na5? (Counter-attacks c4 Bishop, leaving f6 exposed)
        setPhase('MOVE_4');
        if (wKnight) wKnight.position.copy(d5Pos);
        const m4P = (cycleClock - M4_START) / (M4_END - M4_START);
        animateNormalMove(bKnight, c6Pos, a5Pos, m4P, 0.54);

        if (cycleClock >= M4_END && sfxStage < 4) {
          sfxStage = 4;
          soundRef.current.playMove();
        }

        if (cycleClock > M4_END) {
          // Anticipation pulse on g5 & f6 right before 3. Bxf6!
          const pulse = 0.25 + Math.sin(now * 0.012) * 0.15;
          setHighlightPair(g5Pos, f6Pos, pulse);
        } else {
          setHighlightPair(c6Pos, a5Pos, 0.3);
        }
        updateOverviewCamera();
      } else if (cycleClock < IMPACT_TIME) {
        // MOVE 5 (White's 3rd Move — CAPTURE!): 3. Bxf6! Power Leap & Right-Flank Camera Swoop
        setPhase('ATTACK');
        if (bKnight) bKnight.position.copy(a5Pos);
        setHighlightPair(g5Pos, f6Pos, 0.45);

        const p = (cycleClock - ATTACK_START) / (IMPACT_TIME - ATTACK_START);
        const eased = p * p * (3 - 2 * p);

        if (wBishop) {
          wBishop.position.lerpVectors(g5Pos, contactPos, eased);
          wBishop.position.y = 0.05 + Math.sin(p * Math.PI) * 0.34;
          wBishop.rotation.x = -Math.sin(p * Math.PI) * 0.18;
          wBishop.rotation.z = Math.sin(p * Math.PI) * 0.18;
        }

        desiredCamPos.set(2.48, 1.88, -0.18);
        desiredLookAt.set(f6Pos.x, 0.48, f6Pos.z);
        camera.position.lerp(desiredCamPos, 0.11);
        currentLookTarget.lerp(desiredLookAt, 0.12);
      } else if (cycleClock < HITSTOP_END) {
        // HIT-STOP FREEZE FRAME + FLASH + CAMERA PUNCH
        setPhase('SLOWMO');
        if (!shatterSpawned) {
          triggerShatter();
        }
        impactFlashLight.intensity = 18;
        camera.position.set(
          2.48 + (Math.random() - 0.5) * 0.09,
          1.88 + (Math.random() - 0.5) * 0.09,
          -0.18 + (Math.random() - 0.5) * 0.09
        );
      } else if (cycleClock < SLOWMO_END) {
        // 0.16x BULLET-TIME SLOW-MOTION 360-DEGREE SHATTER!
        setPhase('SLOWMO');
        const slowProgress = (cycleClock - HITSTOP_END) / (SLOWMO_END - HITSTOP_END);

        impactFlashLight.intensity = Math.max(0, 18 * (1 - slowProgress * 3.5));

        if (wBishop) {
          const settleT = Math.min(1, slowProgress / 0.22);
          wBishop.position.lerpVectors(contactPos, f6Pos, settleT);
          wBishop.rotation.x = THREE.MathUtils.lerp(-0.14, 0, settleT);
          wBishop.rotation.z = THREE.MathUtils.lerp(0.14, 0, settleT);
        }

        const timeScale = 0.16;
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

        waveRing1.scale.setScalar(1 + slowProgress * 6.0);
        waveMat1.opacity = Math.max(0, (1 - slowProgress * 1.15) * 0.9);

        waveRing2.scale.setScalar(1 + slowProgress * 8.2);
        waveMat2.opacity = Math.max(0, (1 - slowProgress * 1.4) * 0.75);

        desiredCamPos.set(
          2.48 - slowProgress * 0.3,
          1.88 - slowProgress * 0.16,
          -0.18 - slowProgress * 1.14
        );
        desiredLookAt.set(f6Pos.x, 0.5, f6Pos.z);
        camera.position.lerp(desiredCamPos, 0.09);
        currentLookTarget.lerp(desiredLookAt, 0.1);
      } else if (cycleClock < RECOVERY_END) {
        setPhase('SETTLED');
        shatterChunks.forEach((c) => {
          c.mesh.visible = false;
        });
        waveMat1.opacity = 0;
        waveMat2.opacity = 0;
        impactFlashLight.intensity = 0;
        setHighlightPair(g5Pos, f6Pos, 0.28);
        updateOverviewCamera();
      } else {
        updateOverviewCamera();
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
      replayFullRef.current = null;
      jumpStageRef.current = null;

      backdropTex.dispose();
      envRT.dispose();
      pmremGenerator.dispose();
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
    <div className="relative w-full h-full flex flex-col rounded-2xl sm:rounded-[1.5rem] border border-zinc-800/90 bg-[#181a22] shadow-2xl overflow-hidden">
      {/* Top Status & Quick Action HUD */}
      <div className="absolute top-2.5 left-2.5 right-2.5 sm:top-3.5 sm:left-4 sm:right-4 z-20 flex items-center justify-between gap-2 pointer-events-none">
        <div
          className={`flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1 rounded-full backdrop-blur-md border text-[10px] sm:text-[11px] font-extrabold tracking-wide transition-colors min-w-0 max-w-[60%] sm:max-w-none ${
            phaseLabel === 'SLOWMO'
              ? 'bg-[#d4ff00] border-zinc-950 text-zinc-950 shadow-lg shadow-[#d4ff00]/30'
              : 'bg-zinc-950/85 border-zinc-800 text-white'
          }`}
        >
          <span
            className={`w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full animate-pulse shrink-0 ${
              phaseLabel === 'SLOWMO' ? 'bg-zinc-950' : 'bg-[#d4ff00]'
            }`}
          />
          <span className="truncate">{PHASE_LABELS[phaseLabel]}</span>
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 pointer-events-auto shrink-0">
          <button
            type="button"
            onClick={handleSoundButtonClick}
            title={isMuted ? 'Unmute Move & Capture Sound' : 'Mute Move & Capture Sound'}
            aria-label={isMuted ? 'Unmute sound' : 'Mute sound'}
            className={`flex items-center gap-1.5 px-2 sm:px-3 py-1 rounded-full border text-[10px] sm:text-[11px] font-bold shadow transition-transform hover:scale-105 active:scale-95 cursor-pointer ${
              isMuted
                ? 'bg-zinc-950/85 hover:bg-zinc-900 border-zinc-700 text-zinc-400'
                : 'bg-zinc-950/90 hover:bg-zinc-900 border-[#d4ff00]/50 text-white'
            }`}
          >
            {isMuted ? (
              <>
                <VolumeX className="w-3.5 h-3.5 text-zinc-400" />
                <span className="hidden sm:inline">Muted</span>
              </>
            ) : (
              <>
                <Volume2 className="w-3.5 h-3.5 text-[#d4ff00]" />
                <span className="hidden sm:inline">
                  {audioUnlocked ? 'Sound On' : 'Tap for Sound'}
                </span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleJumpCapture}
            className="hidden sm:flex items-center gap-1 px-3 py-1 rounded-full bg-zinc-950/85 hover:bg-zinc-900 border border-zinc-700 text-white text-[11px] font-bold shadow transition-transform hover:scale-105 active:scale-95 cursor-pointer"
          >
            <Zap className="w-3 h-3 text-[#d4ff00]" />
            <span>Skip to 3D Capture</span>
          </button>

          <button
            type="button"
            onClick={handleReplayFull}
            className="flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1 rounded-full bg-[#d4ff00] hover:bg-[#c2ea00] text-zinc-950 text-[10px] sm:text-[11px] font-black shadow-lg transition-transform hover:scale-105 active:scale-95 cursor-pointer"
          >
            <RotateCw className="w-3 h-3 stroke-[2.5]" />
            <span className="sm:hidden">Replay</span>
            <span className="hidden sm:inline">Replay Match</span>
          </button>
        </div>
      </div>

      {/* Three.js WebGL Canvas */}
      <div
        ref={mountRef}
        onClick={handleReplayFull}
        title="Click to replay 5-move match & slow-mo capture"
        className="w-full flex-1 h-[265px] sm:h-[420px] lg:h-[465px] cursor-pointer"
      />

      {/* Bottom Interactive Caption Strip */}
      <div className="flex items-center justify-between gap-2 px-3 sm:px-4 py-2 sm:py-2.5 bg-zinc-950/95 border-t border-zinc-800 text-[10px] sm:text-[11px] font-bold text-zinc-300">
        <span className="flex items-center gap-1.5">
          <Swords className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#d4ff00]" />
          <span className="text-white font-extrabold">PLAY BOLD. TALK LIVE.</span>
        </span>
        <span className="text-zinc-400">
          <span className="sm:hidden">3. Bxf6! 0.16x Shatter</span>
          <span className="hidden sm:inline">
            2 White + 2 Black Italian Game moves → 3. Bxf6! Slow-Mo Shatter
          </span>
        </span>
      </div>
    </div>
  );
};
