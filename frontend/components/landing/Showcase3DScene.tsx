'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { RotateCw, Swords, Volume2, VolumeX, Zap } from 'lucide-react';
import { useSoundEffects } from '@/hooks/useSoundEffects';
import {
  createSpiralPieceMaterials,
  createSpiralPiece3D,
  PieceType3D,
  PieceColor3D,
} from '@/lib/three/spiralPieces3D';
import {
  getTargetDpr,
  squareToWorld,
  createStudioBackdropTexture,
  createFull8x8Board,
  createSquareHighlight,
  setupStudioEnvironment,
  animateNormalMove,
  createShatterSystem,
  disposeSceneResources,
} from '@/lib/three/chessArena3D';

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

    const studioEnv = setupStudioEnvironment(scene, renderer);
    const maxAnisotropy = studioEnv.maxAnisotropy;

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

    // 6. Build Shatter Fragments & Dual Shockwaves centered at f6Pos
    const shatter = createShatterSystem(stageGroup, targetKnight, f6Pos, pieceMaterials.black, 52);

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

      shatter.reset();
      impactFlashLight.intensity = 0;
      shatterSpawned = false;
      sfxStage = 0;
    };

    const triggerShatter = () => {
      shatterSpawned = true;
      shatter.trigger(-0.35, -0.35);
      impactFlashLight.intensity = 18;
      if (sfxStage < 5) {
        sfxStage = 5;
        soundRef.current.playShatter();
      }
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

        shatter.step(simDt, slowProgress);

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
        shatter.hide();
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
      studioEnv.dispose();
      extraTextures.forEach((t) => t.dispose());
      disposeSceneResources(scene, renderer);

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
