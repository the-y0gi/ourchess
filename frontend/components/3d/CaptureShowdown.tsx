'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Chess } from 'chess.js';
import {
  createSpiralPieceMaterials,
  createSpiralPiece3D,
  PieceType3D,
  PieceColor3D,
  SpiralPieceMaterials,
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
  playerPerspective?: 'w' | 'b';
  onComplete: () => void;
}

interface StudioRuntime {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  stageGroup: THREE.Group;
  pieceMaterials: SpiralPieceMaterials;
  impactFlashLight: THREE.PointLight;
  originHighlight: ReturnType<typeof createSquareHighlight>;
  targetHighlight: ReturnType<typeof createSquareHighlight>;
}

const PIECE_HEIGHT_WEIGHT: Record<string, number> = {
  k: 1.5,
  q: 1.4,
  b: 1.2,
  r: 1.1,
  n: 1.1,
  p: 0.75,
};

const VALID_PIECE_TYPES: PieceType3D[] = ['p', 'n', 'b', 'r', 'q', 'k'];

const toPieceType3D = (raw?: string): PieceType3D => {
  const lower = (raw || 'q').toLowerCase() as PieceType3D;
  return VALID_PIECE_TYPES.includes(lower) ? lower : 'q';
};

const disposeTransientGroup = (
  group: THREE.Group,
  sharedMaterials: SpiralPieceMaterials
) => {
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((m) => {
        if (m !== sharedMaterials.white && m !== sharedMaterials.black) {
          m.dispose();
        }
      });
    }
  });
};

export function CaptureShowdown({
  capture,
  playerPerspective = 'w',
  onComplete,
}: CaptureShowdownProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const runtimeRef = useRef<StudioRuntime | null>(null);
  const activeCleanupRef = useRef<(() => void) | null>(null);
  const onCompleteRef = useRef(onComplete);

  const [isVisible, setIsVisible] = useState(false);
  const [isFadingOut, setIsFadingOut] = useState(false);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  const stopActiveCapture = useCallback((notifyParent: boolean) => {
    if (activeCleanupRef.current) {
      activeCleanupRef.current();
      activeCleanupRef.current = null;
    }
    setIsVisible(false);
    setIsFadingOut(false);
    if (notifyParent) {
      onCompleteRef.current();
    }
  }, []);

  useEffect(() => {
    if (!capture) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') stopActiveCapture(true);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [capture, stopActiveCapture]);

  // 1. Pre-warm WebGLRenderer, HDR Environment, Shaders, and 8x8 Studio Board ONCE on mount
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 500;
    const height = container.clientHeight || 500;

    const scene = new THREE.Scene();
    const backdropTex = createStudioBackdropTexture();
    scene.background = backdropTex;

    const camera = new THREE.PerspectiveCamera(41, width / height, 0.1, 50);
    camera.position.set(0, 6.75, 0.44);
    camera.lookAt(0, 0.05, 0);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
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
    impactFlashLight.position.set(0, 0.95, 0);
    scene.add(impactFlashLight);

    const stageGroup = new THREE.Group();
    scene.add(stageGroup);

    const { boardGroup, extraTextures } = createFull8x8Board(studioEnv.maxAnisotropy);
    stageGroup.add(boardGroup);

    const pieceMaterials = createSpiralPieceMaterials();

    const originHighlight = createSquareHighlight();
    const targetHighlight = createSquareHighlight();
    stageGroup.add(originHighlight.mesh);
    stageGroup.add(targetHighlight.mesh);

    // Pre-compile GLSL shaders & cubemap once in background so frame 1 on capture has 0ms stall
    const warmupPawn = createSpiralPiece3D('p', 'w', pieceMaterials);
    warmupPawn.position.set(0, 0.05, 0);
    stageGroup.add(warmupPawn);
    renderer.compile(scene, camera);
    renderer.render(scene, camera);
    stageGroup.remove(warmupPawn);
    disposeTransientGroup(warmupPawn, pieceMaterials);

    runtimeRef.current = {
      scene,
      camera,
      renderer,
      stageGroup,
      pieceMaterials,
      impactFlashLight,
      originHighlight,
      targetHighlight,
    };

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

    return () => {
      if (activeCleanupRef.current) {
        activeCleanupRef.current();
        activeCleanupRef.current = null;
      }
      runtimeRef.current = null;
      resizeObserver.disconnect();
      extraTextures.forEach((t) => t.dispose());
      backdropTex.dispose();
      studioEnv.dispose();
      pieceMaterials.white.dispose();
      pieceMaterials.black.dispose();
      disposeSceneResources(scene, renderer);
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // 2. Trigger instant piece-tracking 2D->3D capture flow whenever capture changes
  useEffect(() => {
    const runtime = runtimeRef.current;
    const container = mountRef.current;
    if (!capture || !runtime || !container) {
      if (activeCleanupRef.current) {
        activeCleanupRef.current();
        activeCleanupRef.current = null;
      }
      return;
    }

    if (activeCleanupRef.current) {
      activeCleanupRef.current();
      activeCleanupRef.current = null;
    }

    const {
      scene,
      camera,
      renderer,
      stageGroup,
      pieceMaterials,
      impactFlashLight,
      originHighlight,
      targetHighlight,
    } = runtime;

    // Ensure renderer matches exact current container size before frame 1
    const w = container.clientWidth || 500;
    const h = container.clientHeight || 500;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(getTargetDpr());
    renderer.setSize(w, h);

    const dynamicGroup = new THREE.Group();
    stageGroup.add(dynamicGroup);

    const fromPos = squareToWorld(capture.from);
    const toPos = squareToWorld(capture.to);

    originHighlight.mesh.position.set(fromPos.x, 0.053, fromPos.z);
    targetHighlight.mesh.position.set(toPos.x, 0.053, toPos.z);
    originHighlight.mat.opacity = 0.35;
    targetHighlight.mat.opacity = 0.45;
    impactFlashLight.position.set(toPos.x, 0.95, toPos.z);
    impactFlashLight.intensity = 0;

    // Collect live static board pieces
    const staticPieces: Array<{ pos: THREE.Vector3; type: PieceType3D; color: PieceColor3D }> = [];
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
            const mesh = createSpiralPiece3D(cell.type, cell.color, pieceMaterials);
            const pos = squareToWorld(sq);
            mesh.position.copy(pos);
            dynamicGroup.add(mesh);
            staticPieces.push({ pos, type: cell.type, color: cell.color });
          }
        }
      } catch {
        // Fallback cleanly with combatants only if FEN unavailable
      }
    }

    // Smart unobstructed 3/4 flank pose aligned with active player perspective
    const sideSign = playerPerspective === 'b' ? -1 : 1;
    const attackDir = toPos.clone().sub(fromPos);
    attackDir.y = 0;
    if (attackDir.lengthSq() < 0.001) {
      attackDir.set(0, 0, capture.capturedBy === 'w' ? -1 : 1);
    } else {
      attackDir.normalize();
    }

    const perpA = new THREE.Vector3(-attackDir.z, 0, attackDir.x);
    const perpB = perpA.clone().negate();
    const candidateDirs = [
      new THREE.Vector3(-0.82, 0, sideSign * 0.95).normalize(),
      new THREE.Vector3(0.82, 0, sideSign * 0.95).normalize(),
      perpA.clone().multiplyScalar(1.35).addScaledVector(attackDir, -0.6).normalize(),
      perpB.clone().multiplyScalar(1.35).addScaledVector(attackDir, -0.6).normalize(),
    ];

    let bestDir = candidateDirs[0];
    let bestScore = Infinity;

    candidateDirs.forEach((cand) => {
      let score = cand.z * sideSign > 0 ? -0.45 : 0.25;
      staticPieces.forEach((piece) => {
        const relX = piece.pos.x - toPos.x;
        const relZ = piece.pos.z - toPos.z;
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

    const camOffset = bestDir.clone().multiplyScalar(2.26);
    const impactCamPos = new THREE.Vector3(
      toPos.x + camOffset.x,
      2.12,
      toPos.z + camOffset.z
    );
    // Start overhead top-down aligned with player perspective for invisible 2D->3D morph
    const overviewCamPos = new THREE.Vector3(0, 6.75, sideSign * 0.44);
    const overviewLookAt = new THREE.Vector3(0, 0.05, 0);
    const impactLookAt = new THREE.Vector3(toPos.x, 0.4, toPos.z);

    // Build victim + attacker + shatter system inside transient dynamicGroup
    const defenderType = toPieceType3D(capture.piece);
    const defenderColor: PieceColor3D = capture.color === 'b' ? 'b' : 'w';
    const defenderPiece = createSpiralPiece3D(defenderType, defenderColor, pieceMaterials);
    defenderPiece.position.copy(toPos);
    dynamicGroup.add(defenderPiece);

    const attackerType = toPieceType3D(capture.attackerPiece);
    const attackerColor: PieceColor3D = capture.capturedBy === 'b' ? 'b' : 'w';
    const attackerPiece = createSpiralPiece3D(attackerType, attackerColor, pieceMaterials);
    attackerPiece.position.copy(fromPos);
    dynamicGroup.add(attackerPiece);

    const defenderMat = defenderColor === 'b' ? pieceMaterials.black : pieceMaterials.white;
    const shatter = createShatterSystem(dynamicGroup, defenderPiece, toPos, defenderMat, 56);

    // Choreography Timeline (~2.68s continuous single take)
    const IMPACT_TIME = 0.56;
    const HITSTOP_END = 0.64;
    const SLOWMO_END = 2.18;
    const EXIT_FADE_TIME = 2.46;
    const TOTAL_END = 2.68;

    const contactPos = toPos.clone().addScaledVector(attackDir, -0.28);
    const pitchAxis = new THREE.Vector3(attackDir.z, 0, -attackDir.x).normalize();
    const attackerLift = attackerType === 'n' ? 0.58 : 0.36;
    const orbitVec = camOffset.clone();
    const orbitUpAxis = new THREE.Vector3(0, 1, 0);

    // Precompute exact end-of-orbit camera position so pull-back starts seamlessly from there
    const finalRotatedOffset = orbitVec
      .clone()
      .applyAxisAngle(orbitUpAxis, 0.34 * sideSign)
      .multiplyScalar(0.9);
    const orbitEndCamPos = new THREE.Vector3(
      toPos.x + finalRotatedOffset.x,
      impactCamPos.y - 0.16,
      toPos.z + finalRotatedOffset.z
    );

    // Render frame 1 synchronously BEFORE revealing layer -> guarantees 0ms black flash
    camera.position.copy(overviewCamPos);
    camera.lookAt(overviewLookAt);
    renderer.render(scene, camera);

    let clock = 0;
    let lastTime = performance.now();
    let shatterSpawned = false;
    let fadeTriggered = false;
    let completed = false;
    let rafId = 0;

    const currentLookTarget = overviewLookAt.clone();
    const desiredCamPos = new THREE.Vector3();

    const cleanupThisCapture = () => {
      cancelAnimationFrame(rafId);
      stageGroup.remove(dynamicGroup);
      disposeTransientGroup(dynamicGroup, pieceMaterials);
      originHighlight.mat.opacity = 0;
      targetHighlight.mat.opacity = 0;
      impactFlashLight.intensity = 0;
    };
    activeCleanupRef.current = cleanupThisCapture;

    const animate = (now: number) => {
      if (clock === 0) {
        setIsFadingOut(false);
        setIsVisible(true);
      }

      const rawDt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      clock += rawDt;

      if (clock < IMPACT_TIME) {
        const p = clock / IMPACT_TIME;
        const moveEase = p * p * (3 - 2 * p);
        const camEase = 0.5 - 0.5 * Math.cos(Math.PI * p);
        const trackWeight = Math.sin(p * Math.PI);

        attackerPiece.position.lerpVectors(fromPos, contactPos, moveEase);
        attackerPiece.position.y = 0.05 + trackWeight * attackerLift;
        attackerPiece.quaternion.setFromAxisAngle(pitchAxis, trackWeight * 0.24);

        // Camera smoothly dives from overhead 2D while riding along with the attacking piece
        desiredCamPos.lerpVectors(overviewCamPos, impactCamPos, camEase);
        desiredCamPos.x += (attackerPiece.position.x - toPos.x) * 0.18 * trackWeight;
        desiredCamPos.z += (attackerPiece.position.z - toPos.z) * 0.18 * trackWeight;
        camera.position.copy(desiredCamPos);

        currentLookTarget.lerpVectors(overviewLookAt, impactLookAt, camEase);
        currentLookTarget.lerp(
          new THREE.Vector3(
            attackerPiece.position.x,
            attackerPiece.position.y * 0.55 + 0.18,
            attackerPiece.position.z
          ),
          trackWeight * 0.36
        );
      } else if (clock < HITSTOP_END) {
        if (!shatterSpawned) {
          shatterSpawned = true;
          shatter.trigger(attackDir.x * 0.42, attackDir.z * 0.42);
        }
        impactFlashLight.intensity = 20;
        camera.position.set(
          impactCamPos.x + (Math.random() - 0.5) * 0.055,
          impactCamPos.y + (Math.random() - 0.5) * 0.055,
          impactCamPos.z + (Math.random() - 0.5) * 0.055
        );
        currentLookTarget.copy(impactLookAt);
      } else if (clock < SLOWMO_END) {
        const slowProgress = (clock - HITSTOP_END) / (SLOWMO_END - HITSTOP_END);
        impactFlashLight.intensity = Math.max(0, 20 * (1 - slowProgress * 3.5));

        const settleT = Math.min(1, slowProgress / 0.24);
        attackerPiece.position.lerpVectors(contactPos, toPos, settleT);
        attackerPiece.quaternion.setFromAxisAngle(pitchAxis, THREE.MathUtils.lerp(0.16, 0, settleT));

        shatter.step(rawDt * 0.16, slowProgress);

        const rotatedOffset = orbitVec
          .clone()
          .applyAxisAngle(orbitUpAxis, slowProgress * 0.34 * sideSign)
          .multiplyScalar(1 - slowProgress * 0.1);
        desiredCamPos.set(
          toPos.x + rotatedOffset.x,
          impactCamPos.y - slowProgress * 0.16,
          toPos.z + rotatedOffset.z
        );
        camera.position.lerp(desiredCamPos, 0.14);
        currentLookTarget.lerp(impactLookAt, 0.14);
      } else {
        const returnT = Math.min(1, (clock - SLOWMO_END) / (TOTAL_END - SLOWMO_END));
        const returnEase = returnT * returnT * (3 - 2 * returnT);

        shatter.hide();
        impactFlashLight.intensity = 0;
        targetHighlight.mat.opacity = 0.35 * (1 - returnEase);
        originHighlight.mat.opacity = 0.35 * (1 - returnEase);
        attackerPiece.position.copy(toPos);
        attackerPiece.quaternion.identity();

        // Smooth lift-back to exact overhead 2D orientation before seamless dissolve
        camera.position.lerpVectors(orbitEndCamPos, overviewCamPos, returnEase);
        currentLookTarget.lerpVectors(impactLookAt, overviewLookAt, returnEase);

        if (clock >= EXIT_FADE_TIME && !fadeTriggered) {
          fadeTriggered = true;
          setIsFadingOut(true);
        }
      }

      camera.lookAt(currentLookTarget);
      renderer.render(scene, camera);

      if (clock >= TOTAL_END && !completed) {
        completed = true;
        stopActiveCapture(true);
        return;
      }

      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      if (activeCleanupRef.current === cleanupThisCapture) {
        cleanupThisCapture();
        activeCleanupRef.current = null;
      }
      setIsVisible(false);
      setIsFadingOut(false);
    };
  }, [capture, playerPerspective, stopActiveCapture]);

  return (
    <div
      onClick={() => isVisible && stopActiveCapture(true)}
      className={`absolute inset-0 z-20 overflow-hidden bg-transparent transition-opacity duration-200 ${
        isVisible && !isFadingOut
          ? 'opacity-100 pointer-events-auto cursor-pointer'
          : 'opacity-0 pointer-events-none'
      }`}
    >
      {/* Persistent Pre-Warmed Three.js Canvas Mount (clean text-free 3D cinema stage) */}
      <div ref={mountRef} className="w-full h-full" />
    </div>
  );
}
