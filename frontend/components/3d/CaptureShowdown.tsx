'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { motion, AnimatePresence } from 'framer-motion';
import { Swords } from 'lucide-react';

export interface CaptureEvent {
  piece: string; // 'p', 'n', 'b', 'r', 'q', 'k'
  color: 'w' | 'b'; // color of captured piece
  capturedBy: 'w' | 'b';
  from: string;
  to: string;
}

interface CaptureShowdownProps {
  capture: CaptureEvent | null;
  onAnimationComplete: () => void;
}

const PIECE_NAMES: Record<string, string> = {
  p: 'Pawn',
  n: 'Knight',
  b: 'Bishop',
  r: 'Rook',
  q: 'Queen',
  k: 'King',
};

export const CaptureShowdown = ({ capture, onAnimationComplete }: CaptureShowdownProps) => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!capture || !mountRef.current) return;

    const width = 280;
    const height = 240;

    // 1. Scene, Camera, Renderer
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(0, 1.5, 4);

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    mountRef.current.appendChild(renderer.domElement);

    // 2. Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.8);
    scene.add(ambientLight);

    const pointLight = new THREE.PointLight(0xffffff, 2, 10);
    pointLight.position.set(2, 3, 3);
    scene.add(pointLight);

    const rimLight = new THREE.PointLight(capture.capturedBy === 'w' ? 0x60a5fa : 0xf87171, 3, 10);
    rimLight.position.set(-2, -1, -2);
    scene.add(rimLight);

    // 3. 3D Piece Representations (Stylized geometry with reflective materials)
    const isAttackerWhite = capture.capturedBy === 'w';
    const attackerColorHex = isAttackerWhite ? 0xf8fafc : 0x1e293b;
    const defenderColorHex = isAttackerWhite ? 0x1e293b : 0xf8fafc;

    // Attacker Piece 3D Mesh
    const attackerGeo = new THREE.CylinderGeometry(0.2, 0.45, 1.2, 32);
    const attackerMat = new THREE.MeshStandardMaterial({
      color: attackerColorHex,
      metalness: 0.6,
      roughness: 0.2,
    });
    const attackerMesh = new THREE.Mesh(attackerGeo, attackerMat);
    attackerMesh.position.set(-1.2, 0, 0);
    attackerMesh.rotation.z = -0.15;
    scene.add(attackerMesh);

    // Defender (Captured) Piece 3D Mesh
    const defenderGeo = new THREE.CylinderGeometry(0.2, 0.4, 1.0, 32);
    const defenderMat = new THREE.MeshStandardMaterial({
      color: defenderColorHex,
      metalness: 0.4,
      roughness: 0.3,
    });
    const defenderMesh = new THREE.Mesh(defenderGeo, defenderMat);
    defenderMesh.position.set(0.6, 0, 0);
    scene.add(defenderMesh);

    // Spark Particles on Impact
    const particleCount = 40;
    const particleGeo = new THREE.BufferGeometry();
    const positions = new Float32Array(particleCount * 3);
    const velocities: THREE.Vector3[] = [];

    for (let i = 0; i < particleCount; i++) {
      positions[i * 3] = 0.6;
      positions[i * 3 + 1] = 0.2;
      positions[i * 3 + 2] = 0;
      velocities.push(
        new THREE.Vector3(
          (Math.random() - 0.2) * 0.08,
          (Math.random() + 0.2) * 0.08,
          (Math.random() - 0.5) * 0.08
        )
      );
    }
    particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const particleMat = new THREE.PointsMaterial({
      color: 0xf59e0b,
      size: 0.08,
      transparent: true,
      opacity: 0.9,
    });
    const particles = new THREE.Points(particleGeo, particleMat);
    scene.add(particles);

    // 4. Animation Loop
    let frameId: number;
    let clock = new THREE.Clock();

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();

      // Attacker strikes forward
      if (elapsed < 0.4) {
        attackerMesh.position.x = THREE.MathUtils.lerp(attackerMesh.position.x, 0.2, 0.15);
      } else {
        // Defender knocked backwards and falls down
        defenderMesh.position.x += 0.04;
        defenderMesh.position.y -= 0.02;
        defenderMesh.rotation.z -= 0.08;
        defenderMesh.rotation.x += 0.04;

        // Animate particles
        const pos = particleGeo.attributes.position.array as Float32Array;
        for (let i = 0; i < particleCount; i++) {
          pos[i * 3] += velocities[i].x;
          pos[i * 3 + 1] += velocities[i].y;
          pos[i * 3 + 2] += velocities[i].z;
          velocities[i].y -= 0.002; // gravity
        }
        particleGeo.attributes.position.needsUpdate = true;
      }

      renderer.render(scene, camera);
    };

    animate();

    // Auto-dismiss after 1.8 seconds
    const timer = setTimeout(() => {
      onAnimationComplete();
    }, 1800);

    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(frameId);
      renderer.dispose();
      attackerGeo.dispose();
      attackerMat.dispose();
      defenderGeo.dispose();
      defenderMat.dispose();
      particleGeo.dispose();
      particleMat.dispose();
      if (mountRef.current && renderer.domElement) {
        mountRef.current.removeChild(renderer.domElement);
      }
    };
  }, [capture, onAnimationComplete]);

  return (
    <AnimatePresence>
      {capture && (
        <motion.div
          initial={{ opacity: 0, scale: 0.8, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.8, y: -20 }}
          transition={{ duration: 0.25 }}
          className="fixed bottom-6 right-6 z-50 bg-slate-900/95 backdrop-blur-md border border-amber-500/40 rounded-2xl p-3 shadow-2xl shadow-amber-500/10 flex flex-col items-center pointer-events-none"
        >
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-400 mb-1">
            <Swords className="w-4 h-4 animate-pulse" />
            <span>3D Piece Captured!</span>
          </div>

          <div ref={mountRef} className="w-[280px] h-[220px]" />

          <div className="text-center mt-1">
            <span className="text-sm font-bold text-slate-100">
              {capture.capturedBy === 'w' ? 'White' : 'Black'} captured{' '}
              <span className="text-amber-400 capitalize">{PIECE_NAMES[capture.piece] || capture.piece}</span>!
            </span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
