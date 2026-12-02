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
  SQUARE_SIZE,
  getTargetDpr,
  squareToWorld,
  createStudioBackdropTexture,
  createFull8x8Board,
  createSquareHighlight,
  setupStudioEnvironment,
  createShatterSystem,
  chooseUnobstructedCameraDir,
  chooseOpenToppleDirection,
  computeCheckmateFraming,
  createCheckmateBeam,
  createDangerFrameMarker,
  createGlowRing,
  createShockwaveRing,
  disposeSceneResources,
} from '@/lib/three/chessArena3D';
import { analyzeCheckmatePosition } from '@/lib/chess/checkmateAnalysis';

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

export interface CheckmateShowcaseEvent {
  from?: string;
  to?: string;
  attackerPiece?: string;
  fenAfter: string;
  capture?: CaptureEvent | null;
}

interface CaptureShowdownProps {
  capture: CaptureEvent | null;
  checkmate?: CheckmateShowcaseEvent | null;
  playerPerspective?: 'w' | 'b';
  onComplete: () => void;
  onCheckmateComplete?: () => void;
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

const populateBoardPieces = (
  fen: string | undefined,
  excludedSquares: Set<string>,
  pieceMaterials: SpiralPieceMaterials,
  parentGroup: THREE.Group
) => {
  const placed: Array<{ sq: string; pos: THREE.Vector3; type: PieceType3D; color: PieceColor3D }> = [];
  if (!fen) return placed;

  try {
    const chess = new Chess(fen);
    const files = 'abcdefgh';
    const board = chess.board();
    for (let r = 0; r < 8; r++) {
      for (let f = 0; f < 8; f++) {
        const sq = `${files[f]}${8 - r}`;
        if (excludedSquares.has(sq)) continue;
        const cell = board[r][f];
        if (!cell) continue;
        const mesh = createSpiralPiece3D(cell.type, cell.color, pieceMaterials);
        const pos = squareToWorld(sq);
        mesh.position.copy(pos);
        parentGroup.add(mesh);
        placed.push({ sq, pos, type: cell.type, color: cell.color });
      }
    }
  } catch {
    // Fallback cleanly if FEN is missing or invalid
  }
  return placed;
};

export function CaptureShowdown({
  capture,
  checkmate = null,
  playerPerspective = 'w',
  onComplete,
  onCheckmateComplete,
}: CaptureShowdownProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const runtimeRef = useRef<StudioRuntime | null>(null);
  const activeCleanupRef = useRef<(() => void) | null>(null);
  const onCompleteRef = useRef(onComplete);
  const onCheckmateCompleteRef = useRef(onCheckmateComplete);
  const activeModeRef = useRef<'capture' | 'checkmate' | null>(null);

  const [isVisible, setIsVisible] = useState(false);
  const [isFadingOut, setIsFadingOut] = useState(false);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    onCheckmateCompleteRef.current = onCheckmateComplete;
  }, [onCheckmateComplete]);

  const stopActiveShowcase = useCallback((notifyParent: boolean) => {
    const mode = activeModeRef.current;
    activeModeRef.current = null;
    if (activeCleanupRef.current) {
      activeCleanupRef.current();
      activeCleanupRef.current = null;
    }
    setIsVisible(false);
    setIsFadingOut(false);
    if (notifyParent) {
      if (mode === 'checkmate') {
        onCheckmateCompleteRef.current?.();
      } else {
        onCompleteRef.current();
      }
    }
  }, []);

  useEffect(() => {
    if (!capture && !checkmate) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') stopActiveShowcase(true);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [capture, checkmate, stopActiveShowcase]);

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

    // Pre-compile GLSL shaders & cubemap once so frame 1 has 0ms stall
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

  // 2. Unified seamless 2D->3D director for Capture Showdowns and Checkmate Breakdowns
  useEffect(() => {
    const runtime = runtimeRef.current;
    const container = mountRef.current;
    if ((!capture && !checkmate) || !runtime || !container) {
      if (activeCleanupRef.current) {
        activeCleanupRef.current();
        activeCleanupRef.current = null;
      }
      activeModeRef.current = null;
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

    const w = container.clientWidth || 500;
    const h = container.clientHeight || 500;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(getTargetDpr());
    renderer.setSize(w, h);

    const dynamicGroup = new THREE.Group();
    stageGroup.add(dynamicGroup);

    const sideSign = playerPerspective === 'b' ? -1 : 1;
    const overviewCamPos = new THREE.Vector3(0, 6.75, sideSign * 0.44);
    const overviewLookAt = new THREE.Vector3(0, 0.05, 0);
    const orbitUpAxis = new THREE.Vector3(0, 1, 0);

    // =========================================================================
    // BRANCH A: CINEMATIC 3D CHECKMATE BREAKDOWN (Attack Rays + King Topple)
    // =========================================================================
    if (checkmate) {
      const breakdown = analyzeCheckmatePosition(checkmate.fenAfter);
      if (!breakdown) {
        stageGroup.remove(dynamicGroup);
        onCheckmateCompleteRef.current?.();
        return;
      }

      activeModeRef.current = 'checkmate';

      const kingPos = squareToWorld(breakdown.kingSquare);
      const mateCapture = checkmate.capture || null;
      const moveFromSq = checkmate.from || mateCapture?.from;
      const moveToSq = checkmate.to || mateCapture?.to;
      const hasAnimatedMover = Boolean(moveFromSq && moveToSq && moveFromSq !== breakdown.kingSquare);

      const fromPos = moveFromSq ? squareToWorld(moveFromSq) : kingPos.clone();
      const toPos = moveToSq ? squareToWorld(moveToSq) : kingPos.clone();

      const excluded = new Set<string>([breakdown.kingSquare]);
      if (moveFromSq) excluded.add(moveFromSq);
      if (moveToSq) excluded.add(moveToSq);

      const staticPieces = populateBoardPieces(
        checkmate.fenAfter,
        excluded,
        pieceMaterials,
        dynamicGroup
      );

      // Build defeated King separately so it can tremble & topple smoothly
      const kingPiece = createSpiralPiece3D('k', breakdown.loserColor, pieceMaterials);
      kingPiece.position.copy(kingPos);
      dynamicGroup.add(kingPiece);

      // Build final moving/mating piece separately so it slides cleanly into place
      let moverPiece: THREE.Group | null = null;
      let moverType: PieceType3D = 'q';
      if (hasAnimatedMover && moveToSq) {
        moverType = toPieceType3D(checkmate.attackerPiece || mateCapture?.attackerPiece || 'q');
        moverPiece = createSpiralPiece3D(moverType, breakdown.winnerColor, pieceMaterials);
        moverPiece.position.copy(fromPos);
        dynamicGroup.add(moverPiece);
        originHighlight.mesh.position.set(fromPos.x, 0.053, fromPos.z);
        targetHighlight.mesh.position.set(toPos.x, 0.053, toPos.z);
        originHighlight.mat.opacity = 0.25;
        targetHighlight.mat.opacity = 0.35;
      } else {
        originHighlight.mat.opacity = 0;
        targetHighlight.mat.opacity = 0;
      }

      // Optional shatter if the checkmating move was also a capture (e.g. Qxf7#)
      let shatter: ReturnType<typeof createShatterSystem> | null = null;
      let defenderPiece: THREE.Group | null = null;
      if (mateCapture) {
        const defenderType = toPieceType3D(mateCapture.piece);
        const defenderColor: PieceColor3D = mateCapture.color === 'b' ? 'b' : 'w';
        defenderPiece = createSpiralPiece3D(defenderType, defenderColor, pieceMaterials);
        defenderPiece.position.copy(toPos);
        dynamicGroup.add(defenderPiece);
        const defenderMat = defenderColor === 'b' ? pieceMaterials.black : pieceMaterials.white;
        shatter = createShatterSystem(dynamicGroup, defenderPiece, toPos, defenderMat, 48);
      }

      // Highlight mated King tile & controlled escape squares
      const kingTileGeo = new THREE.PlaneGeometry(SQUARE_SIZE - 0.03, SQUARE_SIZE - 0.03);
      const kingTileMat = new THREE.MeshBasicMaterial({
        color: 0xe11d48,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
      });
      const kingTileMesh = new THREE.Mesh(kingTileGeo, kingTileMat);
      kingTileMesh.rotation.x = -Math.PI / 2;
      kingTileMesh.position.set(kingPos.x, 0.054, kingPos.z);
      dynamicGroup.add(kingTileMesh);

      const kingHalo = createGlowRing(0xf43f5e, 0.22, 0.29);
      kingHalo.mesh.position.set(kingPos.x, 0.057, kingPos.z);
      dynamicGroup.add(kingHalo.mesh);

      const escapeMarkers = breakdown.blockedEscapeSquares.map((sq) => {
        const sqPos = squareToWorld(sq);
        const frame = createDangerFrameMarker(0xf43f5e);
        frame.mesh.position.set(sqPos.x, 0.055, sqPos.z);
        dynamicGroup.add(frame.mesh);
        return frame;
      });

      const strikeShockwave = createShockwaveRing(0xf43f5e, 2.55);
      strikeShockwave.mesh.position.set(kingPos.x, 0.058, kingPos.z);
      dynamicGroup.add(strikeShockwave.mesh);

      // Build glowing primary check beams + Acid-Lime support/cutoff rays + piece spotlight rings
      const attackerRings: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; isPrimary: boolean }> = [];
      const beams: Array<{ update: (drawT: number, vis: number, phase: number) => void; isPrimary: boolean }> = [];
      const involvedPositions: THREE.Vector3[] = [kingPos.clone()];

      breakdown.checkingPieces.forEach((checker) => {
        const cPos = squareToWorld(checker.square);
        involvedPositions.push(cPos);
        const ring = createGlowRing(0xf43f5e, 0.2, 0.27);
        ring.mesh.position.set(cPos.x, 0.056, cPos.z);
        dynamicGroup.add(ring.mesh);
        attackerRings.push({ mesh: ring.mesh, mat: ring.mat, isPrimary: true });

        const beam = createCheckmateBeam(dynamicGroup, cPos, kingPos, true);
        beams.push({ update: beam.update, isPrimary: true });
      });

      breakdown.supportRays.forEach((ray) => {
        const sFrom = squareToWorld(ray.from);
        const sTo = squareToWorld(ray.to);
        involvedPositions.push(sFrom, sTo);
        const ring = createGlowRing(0xd4ff00, 0.19, 0.26);
        ring.mesh.position.set(sFrom.x, 0.056, sFrom.z);
        dynamicGroup.add(ring.mesh);
        attackerRings.push({ mesh: ring.mesh, mat: ring.mat, isPrimary: false });

        const beam = createCheckmateBeam(dynamicGroup, sFrom, sTo, false);
        beams.push({ update: beam.update, isPrimary: false });
      });

      // Resolve opposite-to-attack open topple direction BEFORE framing so the fallen King stays 100% in frame
      const primaryCheckerPos = breakdown.checkingPieces[0]
        ? squareToWorld(breakdown.checkingPieces[0].square)
        : toPos;
      const mateDir = kingPos.clone().sub(primaryCheckerPos);
      const checkVec = mateDir.clone();
      checkVec.y = 0;
      if (checkVec.lengthSq() < 0.001) checkVec.set(0, 0, -sideSign);
      else checkVec.normalize();

      const obstacles = [
        ...staticPieces.map((p) => ({ pos: p.pos })),
        ...(moverPiece ? [{ pos: toPos }] : []),
      ];
      const toppleDir = chooseOpenToppleDirection(kingPos, checkVec, obstacles);
      // Right-hand axis: axis x (0,1,0) = toppleDir => axis = (toppleDir.z, 0, -toppleDir.x)
      const toppleAxis = new THREE.Vector3(toppleDir.z, 0, -toppleDir.x).normalize();

      const slamPos = kingPos.clone().addScaledVector(toppleDir, 0.72);
      const slamShockwave = createShockwaveRing(0xf43f5e, 1.9);
      slamShockwave.mesh.position.set(slamPos.x, 0.058, slamPos.z);
      dynamicGroup.add(slamShockwave.mesh);

      // Reserve headroom for the full length of the fallen King & all attacking pieces
      involvedPositions.push(kingPos.clone().addScaledVector(toppleDir, 0.95));

      const bestDir = chooseUnobstructedCameraDir(
        kingPos,
        mateDir,
        playerPerspective,
        staticPieces
      );
      const framing = computeCheckmateFraming(involvedPositions, bestDir);
      const showcaseLookAt = framing.center;
      const showcaseCamPos = framing.camPos;
      const camOffset = showcaseCamPos.clone().sub(showcaseLookAt);

      const hasCapture = Boolean(shatter);
      // Initial strike focus near moving piece before zooming out cleanly to show ALL mate pieces
      const strikeCamOffset = bestDir.clone().multiplyScalar(2.4);
      const strikeCamPos = new THREE.Vector3(
        toPos.x + strikeCamOffset.x,
        2.05,
        toPos.z + strikeCamOffset.z
      );
      const strikeLookAt = new THREE.Vector3(toPos.x, 0.4, toPos.z);

      const MOVE_END = 0.48;
      const SHATTER_END = hasCapture ? 1.04 : 0.48;
      const SUPPORT_START = hasCapture ? 0.64 : 0.34;
      const CHECK_START = hasCapture ? 0.8 : 0.46;
      const BEAM_DRAW_DUR = 0.34;
      const TOPPLE_START = CHECK_START + BEAM_DRAW_DUR - 0.02;
      const TOPPLE_END = TOPPLE_START + 0.96;
      const SLAM_TIME = TOPPLE_START + (TOPPLE_END - TOPPLE_START) * 0.69;
      const HOLD_END = hasCapture ? 3.35 : 2.95;
      const EXIT_FADE_TIME = HOLD_END + 0.25;
      const TOTAL_END = HOLD_END + 0.48;

      const orbitAngleSpan = 0.3 * sideSign;
      const endOrbitOffset = camOffset
        .clone()
        .applyAxisAngle(orbitUpAxis, orbitAngleSpan)
        .multiplyScalar(0.97);
      const orbitEndCamPos = new THREE.Vector3(
        showcaseLookAt.x + endOrbitOffset.x,
        showcaseCamPos.y - 0.12,
        showcaseLookAt.z + endOrbitOffset.z
      );

      impactFlashLight.color.setHex(hasCapture ? 0xd4ff00 : 0xf43f5e);
      impactFlashLight.position.set(kingPos.x, 1.0, kingPos.z);
      impactFlashLight.intensity = 0;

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
      const moverTiltAxis = new THREE.Vector3(
        toPos.z - fromPos.z,
        0,
        -(toPos.x - fromPos.x)
      );
      if (moverTiltAxis.lengthSq() > 0.001) moverTiltAxis.normalize();
      else moverTiltAxis.set(1, 0, 0);
      const toppleQuat = new THREE.Quaternion();
      const yawTwistQuat = new THREE.Quaternion();
      const twistDir = toppleDir.x >= 0 ? 1 : -1;

      const cleanupCheckmate = () => {
        cancelAnimationFrame(rafId);
        stageGroup.remove(dynamicGroup);
        disposeTransientGroup(dynamicGroup, pieceMaterials);
        originHighlight.mat.opacity = 0;
        targetHighlight.mat.opacity = 0;
        impactFlashLight.intensity = 0;
        impactFlashLight.color.setHex(0xd4ff00);
      };
      activeCleanupRef.current = cleanupCheckmate;

      const animateCheckmate = (now: number) => {
        if (clock === 0) {
          setIsFadingOut(false);
          setIsVisible(true);
        }

        const rawDt = Math.min((now - lastTime) / 1000, 0.05);
        lastTime = now;
        clock += rawDt;

        // 1. Final move with dynamic lunge + hero pull-out framing EVERY involved mate piece
        if (clock < MOVE_END) {
          const p = clock / MOVE_END;
          const moveEase = p * p * (3 - 2 * p);
          const camEase = 0.5 - 0.5 * Math.cos(Math.PI * p);

          if (moverPiece) {
            const lift = moverType === 'n' ? 0.54 : 0.28;
            moverPiece.position.lerpVectors(fromPos, toPos, moveEase);
            moverPiece.position.y = 0.05 + Math.sin(p * Math.PI) * lift;
            moverPiece.quaternion.setFromAxisAngle(
              moverTiltAxis,
              Math.sin(p * Math.PI) * 0.14
            );
          }

          desiredCamPos.lerpVectors(
            overviewCamPos,
            hasCapture ? strikeCamPos : showcaseCamPos,
            camEase
          );
          camera.position.copy(desiredCamPos);
          currentLookTarget.lerpVectors(
            overviewLookAt,
            hasCapture ? strikeLookAt : showcaseLookAt,
            camEase
          );
        } else {
          if (moverPiece) {
            moverPiece.position.copy(toPos);
            moverPiece.quaternion.identity();
          }

          if (shatter && clock < SHATTER_END + 0.35) {
            if (!shatterSpawned) {
              shatterSpawned = true;
              impactFlashLight.color.setHex(0xd4ff00);
              impactFlashLight.position.set(toPos.x, 0.95, toPos.z);
              shatter.trigger(checkVec.x * 0.42, checkVec.z * 0.42);
            }
            const slowProg = Math.min(
              1,
              (clock - MOVE_END) / Math.max(0.1, SHATTER_END - MOVE_END + 0.25)
            );
            impactFlashLight.intensity = Math.max(0, 15 * (1 - slowProg * 2.4));
            shatter.step(rawDt * 0.28, slowProg);
          } else if (shatter) {
            shatter.hide();
          }

          if (clock <= HOLD_END) {
            const zoomOutT = hasCapture
              ? THREE.MathUtils.clamp((clock - MOVE_END) / (TOPPLE_START - MOVE_END + 0.12), 0, 1)
              : 1;
            const zoomOutEase = 0.5 - 0.5 * Math.cos(Math.PI * zoomOutT);

            const orbitSpan = Math.max(0.1, HOLD_END - TOPPLE_START);
            const orbitP = THREE.MathUtils.clamp((clock - TOPPLE_START) / orbitSpan, 0, 1);

            const rotOffset = camOffset
              .clone()
              .applyAxisAngle(orbitUpAxis, orbitP * orbitAngleSpan)
              .multiplyScalar(1 - orbitP * 0.03);

            const framedCam = new THREE.Vector3(
              showcaseLookAt.x + rotOffset.x,
              showcaseCamPos.y - orbitP * 0.12,
              showcaseLookAt.z + rotOffset.z
            );

            if (hasCapture && zoomOutEase < 1) {
              desiredCamPos.lerpVectors(strikeCamPos, framedCam, zoomOutEase);
              camera.position.lerp(desiredCamPos, 0.2);
              currentLookTarget.lerpVectors(strikeLookAt, showcaseLookAt, zoomOutEase);
            } else {
              camera.position.lerp(framedCam, 0.14);
              currentLookTarget.lerp(showcaseLookAt, 0.14);
            }

            // Subtle crisp camera tremor right as the defeated King slams onto the board
            if (clock >= SLAM_TIME && clock < SLAM_TIME + 0.24) {
              const slamFade = 1 - (clock - SLAM_TIME) / 0.24;
              const jolt = Math.sin((clock - SLAM_TIME) * 65) * 0.022 * slamFade * slamFade;
              camera.position.y += jolt;
              camera.position.x += jolt * 0.55;
            }
          } else {
            const retT = Math.min(1, (clock - HOLD_END) / (TOTAL_END - HOLD_END));
            const retEase = retT * retT * (3 - 2 * retT);
            camera.position.lerpVectors(orbitEndCamPos, overviewCamPos, retEase);
            currentLookTarget.lerpVectors(showcaseLookAt, overviewLookAt, retEase);
          }
        }

        // 2. Sequential Energy Beams (Acid-Lime Support lock-on -> Crimson Check strike) + Trapped X Tiles
        const fadeOutFactor =
          clock > HOLD_END
            ? Math.max(0, 1 - (clock - HOLD_END) / (TOTAL_END - HOLD_END))
            : 1;

        const supportDrawT = THREE.MathUtils.clamp(
          (clock - SUPPORT_START) / BEAM_DRAW_DUR,
          0,
          1
        );
        const checkDrawT = THREE.MathUtils.clamp((clock - CHECK_START) / BEAM_DRAW_DUR, 0, 1);
        const escapeReveal = THREE.MathUtils.clamp(
          (clock - (CHECK_START + 0.08)) / 0.28,
          0,
          1
        );
        const activeFade = escapeReveal * fadeOutFactor;

        kingTileMat.opacity = activeFade * 0.54;
        kingHalo.mat.opacity =
          activeFade * (0.82 + Math.sin(clock * 9) * 0.14);
        kingHalo.mesh.scale.setScalar(1 + Math.sin(clock * 6.5) * 0.05);

        escapeMarkers.forEach((marker) => {
          marker.setOpacity(activeFade * 0.86);
        });
        attackerRings.forEach(({ mesh, mat, isPrimary }) => {
          const rDraw = isPrimary ? checkDrawT : supportDrawT;
          const rVis = (rDraw > 0 ? Math.min(1, rDraw * 2.2) : 0) * fadeOutFactor;
          mat.opacity = rVis * (isPrimary ? 0.94 : 0.88);
          mesh.scale.setScalar(0.85 + Math.min(1, rDraw * 1.4) * 0.18);
        });
        beams.forEach(({ update, isPrimary }, idx) => {
          const drawT = isPrimary ? checkDrawT : supportDrawT;
          const bVis = (drawT > 0 ? 1 : 0) * fadeOutFactor;
          update(drawT, bVis, (clock * (isPrimary ? 1.55 : 1.2) + idx * 0.22) % 1);
        });

        originHighlight.mat.opacity = 0.24 * fadeOutFactor;
        targetHighlight.mat.opacity = 0.34 * fadeOutFactor;

        // Expanding shockwaves on Check Strike and King Ground Slam
        if (clock >= TOPPLE_START && clock < TOPPLE_START + 0.58) {
          const strikeProg = (clock - TOPPLE_START) / 0.58;
          strikeShockwave.update(strikeProg);
          impactFlashLight.color.setHex(0xf43f5e);
          impactFlashLight.position.set(kingPos.x, 1.05, kingPos.z);
          impactFlashLight.intensity = Math.max(0, 10 * (1 - strikeProg * 1.6));
        } else {
          strikeShockwave.update(0);
        }

        if (clock >= SLAM_TIME && clock < SLAM_TIME + 0.5) {
          slamShockwave.update((clock - SLAM_TIME) / 0.5);
        } else {
          slamShockwave.update(0);
        }

        // 3. Defeated King Recoil -> Opposite-Direction Gravity Topple -> Ground Slam & Dual Bounce
        if (clock >= TOPPLE_START) {
          const tP = THREE.MathUtils.clamp(
            (clock - TOPPLE_START) / (TOPPLE_END - TOPPLE_START),
            0,
            1
          );
          const rimRadius = 0.205;
          const restAngle = 1.62; // ~92.8 deg so base plinth & crown rest cleanly flush on board
          let tiltRad = 0;
          let yawTwist = 0;

          if (tP < 0.14) {
            // Sudden strike recoil stagger before losing footing
            const recoilP = tP / 0.14;
            tiltRad = Math.sin(recoilP * Math.PI) * -0.09 + Math.sin(recoilP * 28) * 0.04;
          } else if (tP < 0.69) {
            // Heavy gravity acceleration toppling OPPOSITE to the check strike
            const fallT = (tP - 0.14) / 0.55;
            const curve = Math.pow(fallT, 2.15);
            tiltRad = curve * restAngle;
            yawTwist = curve * 0.24 * twistDir;
          } else {
            // Dual damped crown clatter bounce on impact before resting dead flat
            const bounceT = (tP - 0.69) / 0.31;
            let rebound = 0;
            if (bounceT < 0.62) {
              const b1 = bounceT / 0.62;
              rebound = Math.sin(b1 * Math.PI) * 0.095;
            } else {
              const b2 = (bounceT - 0.62) / 0.38;
              rebound = Math.sin(b2 * Math.PI) * 0.032;
            }
            tiltRad = restAngle - rebound;
            yawTwist = 0.24 * twistDir;
          }

          toppleQuat.setFromAxisAngle(toppleAxis, tiltRad);
          yawTwistQuat.setFromAxisAngle(orbitUpAxis, yawTwist);
          kingPiece.quaternion.multiplyQuaternions(toppleQuat, yawTwistQuat);

          const absTilt = Math.abs(tiltRad);
          const signDir = tiltRad >= 0 ? 1 : -1;
          kingPiece.position.set(
            kingPos.x + toppleDir.x * signDir * (rimRadius * (1 - Math.cos(absTilt))),
            0.05 + rimRadius * Math.sin(absTilt),
            kingPos.z + toppleDir.z * signDir * (rimRadius * (1 - Math.cos(absTilt)))
          );
        }

        if (clock >= EXIT_FADE_TIME && !fadeTriggered) {
          fadeTriggered = true;
          setIsFadingOut(true);
        }

        camera.lookAt(currentLookTarget);
        renderer.render(scene, camera);

        if (clock >= TOTAL_END && !completed) {
          completed = true;
          stopActiveShowcase(true);
          return;
        }

        rafId = requestAnimationFrame(animateCheckmate);
      };

      rafId = requestAnimationFrame(animateCheckmate);

      return () => {
        if (activeCleanupRef.current === cleanupCheckmate) {
          cleanupCheckmate();
          activeCleanupRef.current = null;
        }
        activeModeRef.current = null;
        setIsVisible(false);
        setIsFadingOut(false);
      };
    }

    // =========================================================================
    // BRANCH B: SEAMLESS 3D CAPTURE SHOWDOWN (Existing Shatter Choreography)
    // =========================================================================
    if (!capture) return;
    activeModeRef.current = 'capture';

    const fromPos = squareToWorld(capture.from);
    const toPos = squareToWorld(capture.to);

    originHighlight.mesh.position.set(fromPos.x, 0.053, fromPos.z);
    targetHighlight.mesh.position.set(toPos.x, 0.053, toPos.z);
    originHighlight.mat.opacity = 0.35;
    targetHighlight.mat.opacity = 0.45;
    impactFlashLight.color.setHex(0xd4ff00);
    impactFlashLight.position.set(toPos.x, 0.95, toPos.z);
    impactFlashLight.intensity = 0;

    const staticPieces = populateBoardPieces(
      capture.fenAfter,
      new Set([capture.to, capture.from]),
      pieceMaterials,
      dynamicGroup
    );

    const attackDir = toPos.clone().sub(fromPos);
    attackDir.y = 0;
    if (attackDir.lengthSq() < 0.001) {
      attackDir.set(0, 0, capture.capturedBy === 'w' ? -1 : 1);
    } else {
      attackDir.normalize();
    }

    const bestDir = chooseUnobstructedCameraDir(
      toPos,
      attackDir,
      playerPerspective,
      staticPieces
    );
    const camOffset = bestDir.clone().multiplyScalar(2.26);
    const impactCamPos = new THREE.Vector3(
      toPos.x + camOffset.x,
      2.12,
      toPos.z + camOffset.z
    );
    const impactLookAt = new THREE.Vector3(toPos.x, 0.4, toPos.z);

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

    const IMPACT_TIME = 0.56;
    const HITSTOP_END = 0.64;
    const SLOWMO_END = 2.18;
    const EXIT_FADE_TIME = 2.46;
    const TOTAL_END = 2.68;

    const contactPos = toPos.clone().addScaledVector(attackDir, -0.28);
    const pitchAxis = new THREE.Vector3(attackDir.z, 0, -attackDir.x).normalize();
    const attackerLift = attackerType === 'n' ? 0.58 : 0.36;
    const orbitVec = camOffset.clone();

    const finalRotatedOffset = orbitVec
      .clone()
      .applyAxisAngle(orbitUpAxis, 0.34 * sideSign)
      .multiplyScalar(0.9);
    const orbitEndCamPos = new THREE.Vector3(
      toPos.x + finalRotatedOffset.x,
      impactCamPos.y - 0.16,
      toPos.z + finalRotatedOffset.z
    );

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
        stopActiveShowcase(true);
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
      activeModeRef.current = null;
      setIsVisible(false);
      setIsFadingOut(false);
    };
  }, [capture, checkmate, playerPerspective, stopActiveShowcase]);

  return (
    <div
      onClick={() => isVisible && stopActiveShowcase(true)}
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
