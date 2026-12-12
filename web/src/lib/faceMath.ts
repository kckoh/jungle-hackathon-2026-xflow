import type { NormalizedLandmark } from '@mediapipe/tasks-vision';
import type { FacialMetrics, RatioDetails, Tier } from '../types/analysis';

const PHI = 1.618;

const SYMMETRY_PAIRS: [number, number][] = [
  [33, 263],   // outer eyes
  [133, 362],  // inner eyes
  [159, 386],  // upper eyelids
  [145, 374],  // lower eyelids
  [70, 300],   // outer brows
  [105, 334],  // mid brows
  [129, 358],  // nose alars
  [61, 291],   // mouth corners
  [234, 454],  // cheek edges
  [172, 397],  // jaw angles
  [132, 361],  // lower cheeks
  [58, 288],   // lower jaw
];

const FACE_OVAL_INDICES = [
  10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379,
  378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127,
  162, 21, 54, 103, 67, 109, 10,
];

interface Point2D {
  x: number;
  y: number;
}

function dist(a: Point2D, b: Point2D): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function clampScore(value: number, min = 42, max = 98.5): number {
  return Number(Math.max(min, Math.min(max, value)).toFixed(1));
}

function ratioCloseness(actual: number, ideal: number, tolerance: number): number {
  const err = Math.abs(actual - ideal) / ideal;
  // Smooth Gaussian-like falloff calibrated for real webcam MediaPipe landmarks
  const score = 97 * Math.exp(-((err / tolerance) ** 2) * 0.55);
  return clampScore(score, 52, 98.5);
}

export function determineTier(score: number): Tier {
  if (score >= 86) return 'S';
  if (score >= 76) return 'A';
  if (score >= 66) return 'B';
  return 'C';
}

export function computeFacialMetrics(
  landmarks: NormalizedLandmark[],
  imageWidth: number,
  imageHeight: number,
): { metrics: FacialMetrics; totalScore: number; details: RatioDetails } {
  // Convert normalized coordinates to pixel space so aspect ratio doesn't distort ratios
  const pts: Point2D[] = landmarks.map((lm) => ({
    x: lm.x * imageWidth,
    y: lm.y * imageHeight,
  }));

  const leftEyeOuter = pts[33];
  const rightEyeOuter = pts[263];
  const eyeCenter: Point2D = {
    x: (leftEyeOuter.x + rightEyeOuter.x) / 2,
    y: (leftEyeOuter.y + rightEyeOuter.y) / 2,
  };

  // De-rotate face by eye-line roll angle
  const rollRad = Math.atan2(
    rightEyeOuter.y - leftEyeOuter.y,
    rightEyeOuter.x - leftEyeOuter.x,
  );
  const cos = Math.cos(-rollRad);
  const sin = Math.sin(-rollRad);

  const aligned: Point2D[] = pts.map((p) => {
    const dx = p.x - eyeCenter.x;
    const dy = p.y - eyeCenter.y;
    return {
      x: dx * cos - dy * sin,
      y: dx * sin + dy * cos,
    };
  });

  // Midline X based on nose bridge & chin & glabella
  const midX = (aligned[10].x + aligned[9].x + aligned[1].x + aligned[152].x) / 4;
  const faceWidth = Math.max(1, Math.abs(aligned[454].x - aligned[234].x));
  const rawFaceHeight = Math.max(1, aligned[152].y - aligned[10].y);
  // MediaPipe landmark 10 sits well below the anatomical hairline (~22% below hairline)
  const anatomicalFaceHeight = rawFaceHeight * 1.24;

  // 1. Bilateral Symmetry (12 landmark pairs)
  let totalSymError = 0;
  for (const [lIdx, rIdx] of SYMMETRY_PAIRS) {
    const l = aligned[lIdx];
    const r = aligned[rIdx];
    const leftDistX = Math.abs(l.x - midX);
    const rightDistX = Math.abs(r.x - midX);
    const xDiff = Math.abs(leftDistX - rightDistX) / faceWidth;
    const yDiff = Math.abs(l.y - r.y) / rawFaceHeight;
    totalSymError += xDiff * 0.7 + yDiff * 0.3;
  }
  const avgSymError = totalSymError / SYMMETRY_PAIRS.length;
  const symmetry = clampScore(98.5 * Math.exp(-((avgSymError / 0.062) ** 1.45)), 54, 98.5);

  // 2. Facial Thirds (Upper: hairline-brow, Middle: brow-nose base, Lower: nose base-chin)
  // Landmark 10 -> 9 captures roughly half the true forehead height, so compensate by 2.05x
  const upperEstimated = Math.max(1, aligned[9].y - aligned[10].y) * 2.05;
  const middle = Math.max(1, aligned[2].y - aligned[9].y);
  const lower = Math.max(1, aligned[152].y - aligned[2].y);
  const thirdsSum = upperEstimated + middle + lower;
  const uRatio = upperEstimated / thirdsSum;
  const mRatio = middle / thirdsSum;
  const lRatio = lower / thirdsSum;
  const thirdsDev =
    (Math.abs(uRatio - 1 / 3) + Math.abs(mRatio - 1 / 3) + Math.abs(lRatio - 1 / 3)) / 3;
  const thirds = clampScore(97.5 * Math.exp(-((thirdsDev / 0.115) ** 1.5)), 52, 98.5);

  // 3. Golden Ratio (Phi = 1.618) composite calibrated to MediaPipe landmark geometry
  const faceAspectRatio = anatomicalFaceHeight / faceWidth;
  const phiFace = ratioCloseness(faceAspectRatio, PHI, 0.28);

  const mouthY = (aligned[13].y + aligned[14].y) / 2;
  const estimatedHairlineY = aligned[10].y - rawFaceHeight * 0.24;
  const topToMouth = Math.max(1, mouthY - estimatedHairlineY);
  const mouthToChin = Math.max(1, aligned[152].y - mouthY);
  const phiVertical = ratioCloseness(topToMouth / mouthToChin, 2.15, 0.3);

  // Landmarks 129-358 measure outer alar crease (wider than nostril), so natural ideal is ~1.35
  const mouthWidth = Math.max(1, dist(aligned[61], aligned[291]));
  const noseWidth = Math.max(1, dist(aligned[129], aligned[358]));
  const mouthNoseRatio = mouthWidth / noseWidth;
  const phiMouthNose = ratioCloseness(mouthNoseRatio, 1.38, 0.34);

  const goldenRatio = clampScore(phiFace * 0.45 + phiVertical * 0.25 + phiMouthNose * 0.3, 52, 98.5);

  // 4. Eye Spacing Harmony (MediaPipe inner-canthal vs eye width averages ~1.22 on frontal cams)
  const leftEyeW = Math.max(1, dist(aligned[33], aligned[133]));
  const rightEyeW = Math.max(1, dist(aligned[362], aligned[263]));
  const avgEyeW = (leftEyeW + rightEyeW) / 2;
  const interCanthal = Math.max(1, dist(aligned[133], aligned[362]));
  const eyeGapRatio = interCanthal / avgEyeW;
  const eyeSpacing = ratioCloseness(eyeGapRatio, 1.22, 0.38);

  // 5. Lower Face & Lip Balance (subnasale-lip vs lip-chin ideal ~0.52, plus mouth/nose harmony)
  const noseToLip = Math.max(1, mouthY - aligned[2].y);
  const lipToChin = Math.max(1, aligned[152].y - mouthY);
  const lowerSubRatio = noseToLip / lipToChin;
  const lowerSubScore = ratioCloseness(lowerSubRatio, 0.52, 0.32);
  const lowerFace = clampScore(lowerSubScore * 0.6 + phiMouthNose * 0.4, 52, 98.5);

  const metrics: FacialMetrics = {
    symmetry,
    thirds,
    goldenRatio,
    eyeSpacing,
    lowerFace,
  };

  const totalScore = Number(
    (
      metrics.symmetry * 0.25 +
      metrics.thirds * 0.2 +
      metrics.goldenRatio * 0.22 +
      metrics.eyeSpacing * 0.16 +
      metrics.lowerFace * 0.17
    ).toFixed(1),
  );

  const minPart = Math.min(uRatio, mRatio, lRatio) || 0.01;
  const thirdsRatioText = `${(uRatio / minPart).toFixed(2)} : ${(mRatio / minPart).toFixed(2)} : ${(lRatio / minPart).toFixed(2)}`;

  const details: RatioDetails = {
    faceAspectRatio: Number(faceAspectRatio.toFixed(2)),
    eyeGapRatio: Number(eyeGapRatio.toFixed(2)),
    mouthNoseRatio: Number(mouthNoseRatio.toFixed(2)),
    thirdsRatioText,
    rollAngleDeg: Number(((rollRad * 180) / Math.PI).toFixed(1)),
    landmarkCount: landmarks.length,
  };

  return { metrics, totalScore, details };
}

export function drawBiometricOverlay(
  ctx: CanvasRenderingContext2D,
  landmarks: NormalizedLandmark[],
  width: number,
  height: number,
  mirrored = false,
) {
  ctx.save();
  if (mirrored) {
    ctx.translate(width, 0);
    ctx.scale(-1, 1);
  }

  const p = (idx: number) => ({
    x: landmarks[idx].x * width,
    y: landmarks[idx].y * height,
  });

  // Compute bounding box
  let minX = width;
  let maxX = 0;
  let minY = height;
  let maxY = 0;
  for (const lm of landmarks) {
    const x = lm.x * width;
    const y = lm.y * height;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }

  const padX = (maxX - minX) * 0.1;
  const padY = (maxY - minY) * 0.1;
  const bx1 = minX - padX;
  const by1 = minY - padY;
  const bx2 = maxX + padX;
  const by2 = maxY + padY;
  const cornerLen = Math.max(14, (bx2 - bx1) * 0.12);

  // 1. HUD Corner Brackets
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.9)';
  ctx.lineWidth = 2.5;
  ctx.shadowColor = 'rgba(34, 211, 238, 0.7)';
  ctx.shadowBlur = 10;
  ctx.beginPath();
  // top-left
  ctx.moveTo(bx1, by1 + cornerLen);
  ctx.lineTo(bx1, by1);
  ctx.lineTo(bx1 + cornerLen, by1);
  // top-right
  ctx.moveTo(bx2 - cornerLen, by1);
  ctx.lineTo(bx2, by1);
  ctx.lineTo(bx2, by1 + cornerLen);
  // bottom-left
  ctx.moveTo(bx1, by2 - cornerLen);
  ctx.lineTo(bx1, by2);
  ctx.lineTo(bx1 + cornerLen, by2);
  // bottom-right
  ctx.moveTo(bx2 - cornerLen, by2);
  ctx.lineTo(bx2, by2);
  ctx.lineTo(bx2, by2 - cornerLen);
  ctx.stroke();
  ctx.shadowBlur = 0;

  // 2. Subtle Face Oval Contour
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  FACE_OVAL_INDICES.forEach((idx, i) => {
    const pt = p(idx);
    if (i === 0) ctx.moveTo(pt.x, pt.y);
    else ctx.lineTo(pt.x, pt.y);
  });
  ctx.stroke();

  // 3. Symmetry Axis (Vertical Dashed Cyan Line)
  const top = p(10);
  const chin = p(152);
  ctx.save();
  ctx.setLineDash([6, 5]);
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.85)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(top.x, by1);
  ctx.lineTo(chin.x, by2);
  ctx.stroke();

  // 4. Facial Thirds Horizontal Guides
  const thirdsY = [p(10).y, p(9).y, p(2).y, p(152).y];
  ctx.strokeStyle = 'rgba(167, 139, 250, 0.65)';
  ctx.lineWidth = 1.2;
  for (const y of thirdsY) {
    ctx.beginPath();
    ctx.moveTo(bx1 + 6, y);
    ctx.lineTo(bx2 - 6, y);
    ctx.stroke();
  }
  ctx.restore();

  // 5. Eye Spacing & Mouth Width Caliper Lines
  const leOut = p(33);
  const leIn = p(133);
  const reIn = p(362);
  const reOut = p(263);
  ctx.strokeStyle = 'rgba(52, 211, 153, 0.9)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(leOut.x, leOut.y);
  ctx.lineTo(leIn.x, leIn.y);
  ctx.moveTo(reIn.x, reIn.y);
  ctx.lineTo(reOut.x, reOut.y);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
  ctx.beginPath();
  ctx.moveTo(leIn.x, leIn.y);
  ctx.lineTo(reIn.x, reIn.y);
  ctx.stroke();

  // Mouth & Nose golden lines
  const mL = p(61);
  const mR = p(291);
  const nL = p(129);
  const nR = p(358);
  ctx.strokeStyle = 'rgba(244, 114, 182, 0.85)';
  ctx.beginPath();
  ctx.moveTo(mL.x, mL.y);
  ctx.lineTo(mR.x, mR.y);
  ctx.moveTo(nL.x, nL.y);
  ctx.lineTo(nR.x, nR.y);
  ctx.stroke();

  // 6. Key Landmark Anchor Nodes
  const keyNodes = [10, 9, 1, 2, 152, 33, 133, 362, 263, 61, 291, 129, 358, 234, 454];
  ctx.fillStyle = '#22d3ee';
  for (const idx of keyNodes) {
    const pt = p(idx);
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}
