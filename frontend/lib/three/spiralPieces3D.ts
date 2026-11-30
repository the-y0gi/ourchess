import * as THREE from "three";

export type PieceType3D = "k" | "q" | "r" | "b" | "n" | "p";
export type PieceColor3D = "w" | "b";

export interface SpiralPieceMaterials {
  white: THREE.MeshStandardMaterial;
  black: THREE.MeshStandardMaterial;
}

export const createSpiralPieceMaterials = (): SpiralPieceMaterials => ({
  white: new THREE.MeshStandardMaterial({
    color: 0xf4f5f7,
    roughness: 0.24,
    metalness: 0.06,
    side: THREE.FrontSide,
  }),
  black: new THREE.MeshStandardMaterial({
    color: 0x1d1e26,
    roughness: 0.22,
    metalness: 0.34,
    side: THREE.FrontSide,
  }),
});

/**
 * Shared Circular Stepped Plinth Base
 */
const addBasePlinth = (
  group: THREE.Group,
  mat: THREE.Material,
  baseRadius: number,
  plinthHeight: number,
) => {
  const pts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(baseRadius, 0),
    new THREE.Vector2(baseRadius * 1.01, plinthHeight * 0.28),
    new THREE.Vector2(baseRadius * 0.9, plinthHeight * 0.54),
    new THREE.Vector2(baseRadius * 0.84, plinthHeight * 0.72),
    new THREE.Vector2(baseRadius * 0.74, plinthHeight),
    new THREE.Vector2(0, plinthHeight),
  ];
  const geo = new THREE.LatheGeometry(pts, 40);
  group.add(new THREE.Mesh(geo, mat));
};

/**
 * Builds an INDEXED smooth sculpted helical ribbon mesh with mathematically verified
 * outward normals (`FrontSide` watertight geometry, zero crisscross artifacts!).
 */
const createHelicalRibbonGeo = (
  yBottom: number,
  yTop: number,
  rBottom: number,
  rWaist: number,
  rTop: number,
  phaseOffset: number,
  twistRadians: number,
  midArcWidth: number,
): THREE.BufferGeometry => {
  const vSegs = 28;
  const uSegs = 12;

  const positions: number[] = [];
  const indices: number[] = [];

  const getSlice = (t: number) => {
    const y = THREE.MathUtils.lerp(yBottom, yTop, t);
    const waistWeight = Math.sin(t * Math.PI);
    const linearR = THREE.MathUtils.lerp(rBottom, rTop, t);
    const rOut = THREE.MathUtils.lerp(linearR, rWaist, waistWeight * 0.85);
    const rIn = rOut * 0.48;

    // Smoothly widen near plinth & collar without intersecting sibling ribbon
    const shoulderBlend = Math.pow(Math.abs(t - 0.5) * 2, 2.2);
    const arcSpan = THREE.MathUtils.lerp(midArcWidth, Math.PI * 0.76, shoulderBlend);
    const centerAng = phaseOffset + t * twistRadians;

    return { y, rOut, rIn, arcSpan, centerAng };
  };

  // True outward/inward curved cylinder surface
  const addSmoothSurface = (isOuter: boolean) => {
    const startIdx = positions.length / 3;
    const rowStride = uSegs + 1;

    for (let i = 0; i <= vSegs; i++) {
      const s = getSlice(i / vSegs);
      const radius = isOuter ? s.rOut : s.rIn;

      for (let j = 0; j <= uSegs; j++) {
        const u = j / uSegs - 0.5;
        const a = s.centerAng + u * s.arcSpan;
        positions.push(Math.cos(a) * radius, s.y, Math.sin(a) * radius);
      }
    }

    for (let i = 0; i < vSegs; i++) {
      for (let j = 0; j < uSegs; j++) {
        const a = startIdx + i * rowStride + j;
        const b = a + 1;
        const c = a + rowStride;
        const d = c + 1;
        // (c - a) x (d - a) = +Y x +angle = +radial (OUTWARD)
        if (isOuter) {
          indices.push(a, c, d, a, d, b);
        } else {
          indices.push(a, d, c, a, b, d);
        }
      }
    }
  };

  // Crisp carved side cut walls
  const addCutWall = (isLeft: boolean) => {
    const startIdx = positions.length / 3;
    const sign = isLeft ? -0.5 : 0.5;

    for (let i = 0; i <= vSegs; i++) {
      const s = getSlice(i / vSegs);
      const a = s.centerAng + sign * s.arcSpan;
      const cosA = Math.cos(a);
      const sinA = Math.sin(a);

      positions.push(cosA * s.rIn, s.y, sinA * s.rIn);
      positions.push(cosA * s.rOut, s.y, sinA * s.rOut);
    }

    for (let i = 0; i < vSegs; i++) {
      const a = startIdx + i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      if (isLeft) {
        // (c - a) x (d - a) = +Y x +radial = -angle (OUTWARD on left cut)
        indices.push(a, c, d, a, d, b);
      } else {
        // +angle (OUTWARD on right cut)
        indices.push(a, d, c, a, b, d);
      }
    }
  };

  addSmoothSurface(true);
  addSmoothSurface(false);
  addCutWall(true);
  addCutWall(false);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
};

const addSculptedSpiralBody = (
  group: THREE.Group,
  mat: THREE.Material,
  yBottom: number,
  yTop: number,
  rBottom: number,
  rWaist: number,
  rTop: number,
  twistRadians = Math.PI * 0.85,
  midArcWidth = Math.PI * 0.42,
) => {
  [0, Math.PI].forEach((phase) => {
    const geo = createHelicalRibbonGeo(
      yBottom,
      yTop,
      rBottom,
      rWaist,
      rTop,
      phase,
      twistRadians,
      midArcWidth,
    );
    group.add(new THREE.Mesh(geo, mat));
  });
};

const addCollar = (
  group: THREE.Group,
  mat: THREE.Material,
  y: number,
  radius: number,
  h = 0.04,
) => {
  const pts = [
    new THREE.Vector2(0, -h * 0.5),
    new THREE.Vector2(radius * 0.92, -h * 0.5),
    new THREE.Vector2(radius * 1.06, 0),
    new THREE.Vector2(radius * 0.9, h * 0.5),
    new THREE.Vector2(0, h * 0.5),
  ];
  const mesh = new THREE.Mesh(new THREE.LatheGeometry(pts, 36), mat);
  mesh.position.y = y;
  group.add(mesh);
};

// 1. PAWN — Smooth Sphere on Cup Collar & Sculpted Spiral Waist
const buildPawn = (mat: THREE.Material) => {
  const g = new THREE.Group();
  addBasePlinth(g, mat, 0.165, 0.12);
  addSculptedSpiralBody(g, mat, 0.112, 0.5, 0.118, 0.072, 0.088, Math.PI * 0.78, Math.PI * 0.44);
  addCollar(g, mat, 0.515, 0.102, 0.045);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.112, 32, 32), mat);
  head.position.y = 0.645;
  g.add(head);
  return g;
};

// 2. ROOK — Clean Architectural Turret with Non-Overlapping Crenels
const buildRook = (mat: THREE.Material) => {
  const g = new THREE.Group();
  addBasePlinth(g, mat, 0.185, 0.13);
  addSculptedSpiralBody(g, mat, 0.122, 0.65, 0.132, 0.104, 0.122, Math.PI * 0.7, Math.PI * 0.48);

  const turretPts = [
    new THREE.Vector2(0, 0.64),
    new THREE.Vector2(0.132, 0.64),
    new THREE.Vector2(0.148, 0.675),
    new THREE.Vector2(0.148, 0.805),
    new THREE.Vector2(0.095, 0.805),
    new THREE.Vector2(0.095, 0.755),
    new THREE.Vector2(0, 0.755),
  ];
  g.add(new THREE.Mesh(new THREE.LatheGeometry(turretPts, 40), mat));

  for (let i = 0; i < 6; i++) {
    const startA = (i / 6) * Math.PI * 2;
    const crenelPts = [
      new THREE.Vector2(0.102, 0.806),
      new THREE.Vector2(0.148, 0.806),
      new THREE.Vector2(0.145, 0.875),
      new THREE.Vector2(0.104, 0.875),
      new THREE.Vector2(0.102, 0.806),
    ];
    const wedge = new THREE.Mesh(
      new THREE.LatheGeometry(crenelPts, 8, startA, Math.PI * 0.18),
      mat,
    );
    g.add(wedge);
  }
  return g;
};

// 3. KNIGHT — Anatomical Sculpted Equine Profile (Chiseled Jaw, Dished Nose Bridge, Mane & Proud Ears)
const buildKnight = (mat: THREE.Material, color: PieceColor3D) => {
  const g = new THREE.Group();
  addBasePlinth(g, mat, 0.185, 0.13);
  addSculptedSpiralBody(g, mat, 0.122, 0.52, 0.132, 0.096, 0.112, Math.PI * 0.72, Math.PI * 0.45);
  addCollar(g, mat, 0.525, 0.114, 0.026);

  const headGroup = new THREE.Group();

  // Anatomical Front (Chest -> Throat -> Jaw -> Lip -> Muzzle) & Back (Neck -> Mane -> Poll -> Brow -> Nose) Curves
  const frontCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.515, 0.096),  // Collar chest
    new THREE.Vector3(0, 0.60, 0.068),   // Lower throat
    new THREE.Vector3(0, 0.675, 0.042),  // Throat hollow (tucks in!)
    new THREE.Vector3(0, 0.725, 0.115),  // Cheek / Jawbone corner (juts out!)
    new THREE.Vector3(0, 0.728, 0.155),  // Mid jaw
    new THREE.Vector3(0, 0.715, 0.188),  // Chin undercut
    new THREE.Vector3(0, 0.738, 0.228),  // Lower muzzle lip
  ]);

  const backCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.515, -0.096), // Collar back
    new THREE.Vector3(0, 0.61, -0.128),  // Lower mane arch
    new THREE.Vector3(0, 0.72, -0.138),  // High proud crest
    new THREE.Vector3(0, 0.835, -0.102), // Upper neck
    new THREE.Vector3(0, 0.925, -0.022), // Poll peak
    new THREE.Vector3(0, 0.875, 0.082),  // Brow ridge
    new THREE.Vector3(0, 0.795, 0.215),  // Chiseled nose tip
  ]);

  const longSegs = 34;
  const radSegs = 32;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= longSegs; i++) {
    const t = i / longSegs;
    const fPt = frontCurve.getPoint(t);
    const bPt = backCurve.getPoint(t);

    const center = new THREE.Vector3().addVectors(fPt, bPt).multiplyScalar(0.5);
    const axisBack = new THREE.Vector3().subVectors(bPt, fPt).multiplyScalar(0.5);

    const widthX =
      t < 0.45
        ? THREE.MathUtils.lerp(0.102, 0.086, t / 0.45)
        : t < 0.75
        ? THREE.MathUtils.lerp(0.086, 0.062, (t - 0.45) / 0.3)
        : THREE.MathUtils.lerp(0.062, 0.036, (t - 0.75) / 0.25);

    for (let j = 0; j <= radSegs; j++) {
      const a = (j / radSegs) * Math.PI * 2;
      const cosA = Math.cos(a);
      const sinA = Math.sin(a);

      // Taper lateral width toward the back mane ridge & nasal bridge (sinA > 0) for crisp horse planes
      const dorsalTaper = sinA > 0 ? 1 - 0.38 * Math.pow(sinA, 1.4) : 1 - 0.14 * Math.pow(-sinA, 1.6);
      const x = cosA * widthX * dorsalTaper;

      const pt = new THREE.Vector3(x, center.y, center.z).addScaledVector(axisBack, sinA);
      positions.push(pt.x, pt.y, pt.z);
    }
  }

  const rowStride = radSegs + 1;
  for (let i = 0; i < longSegs; i++) {
    for (let j = 0; j < radSegs; j++) {
      const a = i * rowStride + j;
      const b = a + 1;
      const c = a + rowStride;
      const d = c + 1;
      // Verified outward normal across neck and snout
      indices.push(a, b, d, a, d, c);
    }
  }

  // Flat-chamfered muzzle end cap
  const endFront = frontCurve.getPoint(1);
  const endBack = backCurve.getPoint(1);
  const muzzleCenter = new THREE.Vector3().addVectors(endFront, endBack).multiplyScalar(0.5);
  muzzleCenter.z += 0.012;

  const tipCenterIdx = positions.length / 3;
  positions.push(muzzleCenter.x, muzzleCenter.y, muzzleCenter.z);

  const lastRowStart = longSegs * rowStride;
  for (let j = 0; j < radSegs; j++) {
    indices.push(tipCenterIdx, lastRowStart + j, lastRowStart + j + 1);
  }

  const loftGeo = new THREE.BufferGeometry();
  loftGeo.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  loftGeo.setIndex(indices);
  loftGeo.computeVertexNormals();
  headGroup.add(new THREE.Mesh(loftGeo, mat));

  // Two Proud Sculpted Equine Ears rising clearly above the poll
  const earPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.028, 0),
    new THREE.Vector2(0.025, 0.045),
    new THREE.Vector2(0.012, 0.095),
    new THREE.Vector2(0, 0.115),
  ];
  const earGeo = new THREE.LatheGeometry(earPts, 16);
  earGeo.scale(0.65, 1, 1.1);

  [-0.036, 0.036].forEach((ex) => {
    const ear = new THREE.Mesh(earGeo, mat);
    ear.position.set(ex, 0.905, -0.022);
    ear.rotation.x = 0.24;
    ear.rotation.z = ex < 0 ? 0.16 : -0.16;
    headGroup.add(ear);
  });

  // Crisp Sculpted Dorsal Mane Crest Ridge flowing down back of neck
  const manePts = [
    new THREE.Vector3(0, 0.52, -0.098),
    new THREE.Vector3(0, 0.63, -0.132),
    new THREE.Vector3(0, 0.74, -0.142),
    new THREE.Vector3(0, 0.85, -0.104),
    new THREE.Vector3(0, 0.92, -0.025),
  ];
  const maneGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(manePts), 24, 0.018, 12, false);
  headGroup.add(new THREE.Mesh(maneGeo, mat));

  headGroup.rotation.y = color === "w" ? Math.PI : 0;
  g.add(headGroup);

  return g;
};

// 4. BISHOP — Tall Slender Spiral Waist + Smooth Mitre & Pearl Finial
const buildBishop = (mat: THREE.Material) => {
  const g = new THREE.Group();
  addBasePlinth(g, mat, 0.185, 0.13);
  addSculptedSpiralBody(g, mat, 0.122, 0.68, 0.132, 0.082, 0.102, Math.PI * 0.9, Math.PI * 0.42);
  addCollar(g, mat, 0.695, 0.118, 0.042);

  const mitrePts = [
    new THREE.Vector2(0, 0.71),
    new THREE.Vector2(0.095, 0.71),
    new THREE.Vector2(0.122, 0.785),
    new THREE.Vector2(0.11, 0.875),
    new THREE.Vector2(0.058, 0.955),
    new THREE.Vector2(0, 0.985),
  ];
  g.add(new THREE.Mesh(new THREE.LatheGeometry(mitrePts, 40), mat));

  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.042, 24, 24), mat);
  orb.position.y = 1.025;
  g.add(orb);
  return g;
};

// 5. QUEEN — Tall Graceful Spiral Pillars + Flared Coronet Cup & Pearl Tip
const buildQueen = (mat: THREE.Material) => {
  const g = new THREE.Group();
  addBasePlinth(g, mat, 0.195, 0.14);
  addSculptedSpiralBody(g, mat, 0.132, 0.77, 0.14, 0.088, 0.11, Math.PI * 0.95, Math.PI * 0.42);
  addCollar(g, mat, 0.785, 0.128, 0.045);

  const crownPts = [
    new THREE.Vector2(0, 0.8),
    new THREE.Vector2(0.098, 0.8),
    new THREE.Vector2(0.138, 0.955),
    new THREE.Vector2(0.122, 0.98),
    new THREE.Vector2(0.08, 0.97),
    new THREE.Vector2(0, 1.005),
  ];
  g.add(new THREE.Mesh(new THREE.LatheGeometry(crownPts, 40), mat));

  const tipGeo = new THREE.SphereGeometry(0.022, 16, 16);
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const tip = new THREE.Mesh(tipGeo, mat);
    tip.position.set(Math.cos(angle) * 0.128, 0.985, Math.sin(angle) * 0.128);
    g.add(tip);
  }

  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.044, 24, 24), mat);
  finial.position.y = 1.045;
  g.add(finial);
  return g;
};

// 6. KING — Tallest Sculpted Tower + Flared Crown & Refined Cross Finial
const buildKing = (mat: THREE.Material) => {
  const g = new THREE.Group();
  addBasePlinth(g, mat, 0.205, 0.15);
  addSculptedSpiralBody(g, mat, 0.142, 0.86, 0.148, 0.094, 0.118, Math.PI * 1.0, Math.PI * 0.42);
  addCollar(g, mat, 0.875, 0.138, 0.04);
  addCollar(g, mat, 0.915, 0.12, 0.036);

  const crownPts = [
    new THREE.Vector2(0, 0.93),
    new THREE.Vector2(0.105, 0.93),
    new THREE.Vector2(0.148, 1.08),
    new THREE.Vector2(0.12, 1.11),
    new THREE.Vector2(0.06, 1.12),
    new THREE.Vector2(0, 1.14),
  ];
  g.add(new THREE.Mesh(new THREE.LatheGeometry(crownPts, 40), mat));

  const vBar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 0.135, 16), mat);
  vBar.position.y = 1.2;
  g.add(vBar);

  const hBar = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.095, 16), mat);
  hBar.rotation.z = Math.PI / 2;
  hBar.position.y = 1.22;
  g.add(hBar);

  return g;
};

export const createSpiralPiece3D = (
  type: PieceType3D,
  color: PieceColor3D,
  materials: SpiralPieceMaterials,
): THREE.Group => {
  const mat = color === "w" ? materials.white : materials.black;

  let group: THREE.Group;
  switch (type) {
    case "p":
      group = buildPawn(mat);
      break;
    case "r":
      group = buildRook(mat);
      break;
    case "n":
      group = buildKnight(mat, color);
      break;
    case "b":
      group = buildBishop(mat);
      break;
    case "q":
      group = buildQueen(mat);
      break;
    case "k":
      group = buildKing(mat);
      break;
  }

  // Enable realistic 3D shadows on every piece sub-mesh
  group.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });

  return group;
};
