'use client';

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Chess } from 'chess.js';
import { X, Zap } from 'lucide-react';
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
  createShatterSystem,
  disposeSceneResources,
} from '@/lib/three/chessArena3D';

export interface CaptureEvent {
  piece: string;
  color: 'w' | 'b';
  capturedBy: 'w' | 'b';
  from: string;
  to: string;
  attackerPiece?: string;
  san?: string;
  fenAfter?: string;
}

interface CaptureShowdownProps {
  capture: CaptureEvent | null;
  onComplete: () => void;
}

type ShowdownPhase = 'ATTACK' | 'SLOWMO' | 'SETTLED';

const PIECE_NAMES: Record<string, string> = {
  p: 'Pawn',
  n: 'Knight',
  b: 'Bishop',
  r: 'Rook',
  q: 'Queen',
  k: 'King',
};

const VALID_PIECE_TYPES: PieceType3D[] = ['p', 'n', 'b', 'r', 'q', 'k'];

const toPieceType3D = (raw?: string): PieceType3D => {
  const lower = (raw || 'q').toLowerCase() as PieceType3D;
  return VALID_PIECE_TYPES.includes(lower) ? lower : 'q';
};

export function CaptureShowdown({ capture, onComplete }: CaptureShowdownProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const onCompleteRef = useRef(onComplete);
  const [phase, setPhase] = useState<ShowdownPhase>('ATTACK');

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    if (!capture) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCompleteRef.current();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [capture]);

  useEffect(() => {
    const container = mountRef.current;
    if (!capture || !container) return;

    setPhase('ATTACK');

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 380;

    // 1. Studio Slate Backdrop & Perspective Camera
    const scene = new THREE.Scene();
    const backdropTex = createStudioBackdropTexture();
    scene.background = backdropTex;

    const fromPos = squareToWorld(capture.from);
    const toPos = squareToWorld(capture.to);

    // Attack direction normalized on XZ plane
    const attackDir = toPos.clone().sub(fromPos);
    attackDir.y = 0;
    if (attackDir.lengthSq() < 0.001) {
      attackDir.set(0, 0, capture.capturedBy === 'w' ? -1 : 1);
    } else {
      attackDir.normalize();
    }

    // Choose unobstructed outer flank perpendicular to attack path so tall neighboring pieces don't occlude impact
    const sideA = new THREE.Vector3(-attackDir.z, 0, attackDir.x);
    const sideB = sideA.clone().negate();
    const outwardBias = new THREE.Vector3(
      toPos.x >= 0 ? 1 : -1,
      0,
      capture.capturedBy === 'w' ? 1.15 : -1.15
    ).normalize();
    const chosenSide = sideA.dot(outwardBias) >= sideB.dot(outwardBias) ? sideA : sideB;

    const flankOffset = chosenSide.clone().multiplyScalar(1.52).addScaledVector(attackDir, -0.82);
    flankOffset.normalize().multiplyScalar(2.15);

    const impactCamPos = new THREE.Vector3(
      toPos.x + flankOffset.x,
      1.78,
      toPos.z + flankOffset.z
    );
    const overviewCamPos = new THREE.Vector3(
      toPos.x * 0.25 + flankOffset.x * 1.45,
      3.55,
      toPos.z * 0.25 + flankOffset.z * 1.45
    );
    const lookTarget = new THREE.Vector3(toPos.x, 0.44, toPos.z);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 50);
    camera.position.copy(overviewCamPos);
    camera.lookAt(toPos.x * 0.5, 0.3, toPos.z * 0.5);

    // 2. Renderer + Shared Studio HDR Environment & 3-Point Lighting
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(getTargetDpr());
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.96;
    container.appendChild(renderer.domElement);

    const studioEnv = setupStudioEnvironment(scene, renderer);

    const impactFlashLight = new THREE.PointLight(0xd4ff00, 0, 8.5);
    impactFlashLight.position.set(toPos.x, 0.9, toPos.z);
    scene.add(impactFlashLight);

    // 3. Full 8x8 Studio Board + Square Highlights
    const stageGroup = new THREE.Group();
    scene.add(stageGroup);

    const { boardGroup, extraTextures } = createFull8x8Board(studioEnv.maxAnisotropy);
    stageGroup.add(boardGroup);

    const pieceMaterials = createSpiralPieceMaterials();

    const originHighlight = createSquareHighlight();
    const targetHighlight = createSquareHighlight();
    originHighlight.mesh.position.set(fromPos.x, 0.053, fromPos.z);
    targetHighlight.mesh.position.set(toPos.x, 0.053, toPos.z);
    originHighlight.mat.opacity = 0.35;
    targetHighlight.mat.opacity = 0.45;
    stageGroup.add(originHighlight.mesh);
    stageGroup.add(targetHighlight.mesh);

    // 4. Populate Remaining Live Pieces from FEN + Defender + Lunging Attacker
    if (capture.fenAfter) {
      try {
        const chess = new Chess(capture.fenAfter);
        const files = 'abcdefgh';
        const board = chess.board();
        for (let r = 0; r < 8; r++) {
          for (let f = 0; f < 8; f++) {
            const sq = `${files[f]}${8 - r}`;
            if (sq === capture.to || sq === capture.from) continue;
            const cell = board[r][f];
            if (!cell) continue;
            const staticPiece = createSpiralPiece3D(cell.type, cell.color, pieceMaterials);
            staticPiece.position.copy(squareToWorld(sq));
            stageGroup.add(staticPiece);
          }
        }
      } catch {
        // Fallback cleanly to empty board with combatant pair if malformed FEN
      }
    }

    const defenderType = toPieceType3D(capture.piece);
    const defenderColor: PieceColor3D = capture.color === 'b' ? 'b' : 'w';
    const defenderPiece = createSpiralPiece3D(defenderType, defenderColor, pieceMaterials);
    defenderPiece.position.copy(toPos);
    stageGroup.add(defenderPiece);

    const attackerType = toPieceType3D(capture.attackerPiece);
    const attackerColor: PieceColor3D = capture.capturedBy === 'b' ? 'b' : 'w';
    const attackerPiece = createSpiralPiece3D(attackerType, attackerColor, pieceMaterials);
    attackerPiece.position.copy(fromPos);
    stageGroup.add(attackerPiece);

    const defenderMat = defenderColor === 'b' ? pieceMaterials.black : pieceMaterials.white;
    const shatter = createShatterSystem(stageGroup, defenderPiece, toPos, defenderMat, 56);

    // 5. Instant-Action Capture Choreography (~3.05s)
    const IMPACT_TIME = 0.54;
    const HITSTOP_END = 0.63;
    const SLOWMO_END = 2.52;
    const TOTAL_END = 3.05;

    const contactPos = toPos.clone().addScaledVector(attackDir, -0.28);
    // Perpendicular horizontal pitch axis so forward lunge tilts toward impact in any direction
    const pitchAxis = new THREE.Vector3(attackDir.z, 0, -attackDir.x).normalize();
    const attackerLift = attackerType === 'n' ? 0.56 : 0.34;
    const orbitVec = flankOffset.clone();

    let clock = 0;
    let lastTime = performance.now();
    let shatterSpawned = false;
    let currentPhase: ShowdownPhase = 'ATTACK';
    let completed = false;
    const currentLookTarget = new THREE.Vector3(toPos.x * 0.5, 0.3, toPos.z * 0.5);
    const desiredCamPos = new THREE.Vector3();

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
      const rawDt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      clock += rawDt;

      if (clock < IMPACT_TIME) {
        const p = clock / IMPACT_TIME;
        const eased = p * p * (3 - 2 * p);
        attackerPiece.position.lerpVectors(fromPos, contactPos, eased);
        attackerPiece.position.y = 0.05 + Math.sin(p * Math.PI) * attackerLift;
        attackerPiece.quaternion.setFromAxisAngle(pitchAxis, Math.sin(p * Math.PI) * 0.22);

        camera.position.lerpVectors(overviewCamPos, impactCamPos, eased);
        currentLookTarget.lerp(lookTarget, 0.14);
      } else if (clock < HITSTOP_END) {
        if (currentPhase !== 'SLOWMO') {
          currentPhase = 'SLOWMO';
          setPhase('SLOWMO');
        }
        if (!shatterSpawned) {
          shatterSpawned = true;
          shatter.trigger(attackDir.x * 0.42, attackDir.z * 0.42);
        }
        impactFlashLight.intensity = 20;
        camera.position.set(
          impactCamPos.x + (Math.random() - 0.5) * 0.09,
          impactCamPos.y + (Math.random() - 0.5) * 0.09,
          impactCamPos.z + (Math.random() - 0.5) * 0.09
        );
        currentLookTarget.copy(lookTarget);
      } else if (clock < SLOWMO_END) {
        if (currentPhase !== 'SLOWMO') {
          currentPhase = 'SLOWMO';
          setPhase('SLOWMO');
        }
        const slowProgress = (clock - HITSTOP_END) / (SLOWMO_END - HITSTOP_END);
        impactFlashLight.intensity = Math.max(0, 20 * (1 - slowProgress * 3.5));

        const settleT = Math.min(1, slowProgress / 0.22);
        attackerPiece.position.lerpVectors(contactPos, toPos, settleT);
        attackerPiece.quaternion.setFromAxisAngle(pitchAxis, THREE.MathUtils.lerp(0.16, 0, settleT));

        shatter.step(rawDt * 0.16, slowProgress);

        const rotatedOffset = orbitVec
          .clone()
          .applyAxisAngle(new THREE.Vector3(0, 1, 0), slowProgress * 0.34)
          .multiplyScalar(1 - slowProgress * 0.12);
        desiredCamPos.set(
          toPos.x + rotatedOffset.x,
          impactCamPos.y - slowProgress * 0.18,
          toPos.z + rotatedOffset.z
        );
        camera.position.lerp(desiredCamPos, 0.12);
        currentLookTarget.lerp(lookTarget, 0.12);
      } else {
        if (currentPhase !== 'SETTLED') {
          currentPhase = 'SETTLED';
          setPhase('SETTLED');
        }
        shatter.hide();
        impactFlashLight.intensity = 0;
        targetHighlight.mat.opacity = 0.35;
        attackerPiece.position.copy(toPos);
        attackerPiece.quaternion.identity();
      }

      camera.lookAt(currentLookTarget);
      renderer.render(scene, camera);

      if (clock >= TOTAL_END && !completed) {
        completed = true;
        onCompleteRef.current();
        return;
      }

      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      extraTextures.forEach((t) => t.dispose());
      backdropTex.dispose();
      studioEnv.dispose();
      disposeSceneResources(scene, renderer);
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [capture]);

  if (!capture) return null;

  const defenderName = PIECE_NAMES[capture.piece.toLowerCase()] || 'Piece';
  const attackerName = PIECE_NAMES[(capture.attackerPiece || 'q').toLowerCase()] || 'Attacker';
  const attackerColor = capture.capturedBy === 'w' ? 'White' : 'Black';

  return (
    <div
      onClick={onComplete}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/75 backdrop-blur-md animate-in fade-in duration-200"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-[680px] h-[clamp(280px,54dvh,430px)] rounded-2xl sm:rounded-3xl border border-zinc-800 bg-[#181a22] shadow-2xl overflow-hidden"
      >
        {/* Top Cinema HUD */}
        <div className="absolute top-3 left-3 right-3 sm:top-4 sm:left-4 sm:right-4 z-20 flex items-center justify-between gap-2 pointer-events-none">
          <div
            className={`flex items-center gap-2 px-3 py-1 rounded-full border backdrop-blur-md text-[10px] sm:text-xs font-extrabold tracking-wide transition-colors ${
              phase === 'SLOWMO'
                ? 'bg-[#d4ff00] border-zinc-950 text-zinc-950 shadow-lg shadow-[#d4ff00]/30'
                : 'bg-zinc-950/90 border-zinc-800 text-white'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full animate-pulse shrink-0 ${
                phase === 'SLOWMO' ? 'bg-zinc-950' : 'bg-[#d4ff00]'
              }`}
            />
            {phase === 'SLOWMO' ? (
              <span className="flex items-center gap-1">
                <Zap className="w-3 h-3 fill-current" />
                SLOW-MO 0.16x • 3D SHATTER
              </span>
            ) : phase === 'SETTLED' ? (
              <span>
                {capture.san ? `${capture.san} • ` : ''}
                {defenderName} Captured!
              </span>
            ) : (
              <span>TACTICAL CAPTURE • {capture.san || `${capture.from.toUpperCase()}→${capture.to.toUpperCase()}`}</span>
            )}
          </div>

          <button
            type="button"
            onClick={onComplete}
            aria-label="Skip 3D capture animation"
            className="pointer-events-auto flex items-center gap-1 px-2.5 sm:px-3 py-1 rounded-full bg-zinc-950/90 hover:bg-zinc-900 border border-zinc-700 text-[10px] sm:text-xs font-bold text-zinc-200 transition-transform hover:scale-105 active:scale-95 cursor-pointer"
          >
            <span>Skip</span>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Three.js Canvas Mount */}
        <div ref={mountRef} className="w-full h-full cursor-pointer" onClick={onComplete} />

        {/* Bottom Caption Strip */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/80 via-black/35 to-transparent flex items-end justify-between px-3.5 sm:px-5 pb-3">
          <p className="text-[11px] sm:text-xs font-bold text-zinc-200 tracking-wide">
            <span className="text-[#d4ff00]">{attackerColor} {attackerName}</span> takes{' '}
            <span>{defenderName}</span> on{' '}
            <span className="font-mono uppercase text-[#d4ff00]">{capture.to}</span>
          </p>
          <span className="text-[10px] text-zinc-400 font-medium hidden sm:inline">
            Click anywhere or Esc to resume
          </span>
        </div>
      </div>
    </div>
  );
}
