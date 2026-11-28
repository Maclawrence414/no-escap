import { LevelConfig } from './types';

interface Segment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

interface RayHit {
  x: number;
  y: number;
  angle: number;
}

function collectShadowSegments(
  level: LevelConfig,
  tileSize: number,
  originX: number,
  originY: number,
  maxRadius: number
): Segment[] {
  const segs: Segment[] = [];
  const minGx = Math.max(0, Math.floor((originX - maxRadius) / tileSize) - 1);
  const maxGx = Math.min(level.width - 1, Math.ceil((originX + maxRadius) / tileSize) + 1);
  const minGz = Math.max(0, Math.floor((originY - maxRadius) / tileSize) - 1);
  const maxGz = Math.min(level.height - 1, Math.ceil((originY + maxRadius) / tileSize) + 1);

  const isOpaque = (gx: number, gz: number): boolean => {
    if (gx < 0 || gx >= level.width || gz < 0 || gz >= level.height) return true;
    const cell = level.grid[gz][gx];
    if (cell === 'wall') return true;
    if (cell === 'moving_wall') {
      const mw = level.movingWalls.find((m) => m.gx === gx && m.gz === gz);
      if (mw && mw.liftProgress < 0.45) return true;
    }
    const door = level.doors.find((d) => d.gx === gx && d.gz === gz);
    if (door && !door.broken && door.openProgress < 0.55) return true;
    return false;
  };

  for (let gz = minGz; gz <= maxGz; gz++) {
    for (let gx = minGx; gx <= maxGx; gx++) {
      if (!isOpaque(gx, gz)) continue;
      const x = gx * tileSize;
      const y = gz * tileSize;
      // Add only boundary edges facing open space for crisp fast raycasting
      if (!isOpaque(gx, gz - 1)) segs.push({ x1: x, y1: y, x2: x + tileSize, y2: y });
      if (!isOpaque(gx, gz + 1)) segs.push({ x1: x, y1: y + tileSize, x2: x + tileSize, y2: y + tileSize });
      if (!isOpaque(gx - 1, gz)) segs.push({ x1: x, y1: y, x2: x, y2: y + tileSize });
      if (!isOpaque(gx + 1, gz)) segs.push({ x1: x + tileSize, y1: y, x2: x + tileSize, y2: y + tileSize });
    }
  }

  // Outer bounding box around radius so polygon closes cleanly
  const bx1 = originX - maxRadius;
  const by1 = originY - maxRadius;
  const bx2 = originX + maxRadius;
  const by2 = originY + maxRadius;
  segs.push({ x1: bx1, y1: by1, x2: bx2, y2: by1 });
  segs.push({ x1: bx2, y1: by1, x2: bx2, y2: by2 });
  segs.push({ x1: bx2, y1: by2, x2: bx1, y2: by2 });
  segs.push({ x1: bx1, y1: by2, x2: bx1, y2: by1 });

  return segs;
}

function castRay(ox: number, oy: number, angle: number, maxDist: number, segs: Segment[]): RayHit {
  const rdx = Math.cos(angle);
  const rdy = Math.sin(angle);
  let closestT = maxDist;

  for (let i = 0; i < segs.length; i++) {
    const s = segs[i];
    const sdx = s.x2 - s.x1;
    const sdy = s.y2 - s.y1;
    const denom = rdx * sdy - rdy * sdx;
    if (Math.abs(denom) < 1e-7) continue;

    const t = ((s.x1 - ox) * sdy - (s.y1 - oy) * sdx) / denom;
    if (t < 0 || t > closestT) continue;
    const u = ((s.x1 - ox) * rdy - (s.y1 - oy) * rdx) / denom;
    if (u >= -0.0001 && u <= 1.0001) {
      closestT = t;
    }
  }

  return {
    x: ox + rdx * closestT,
    y: oy + rdy * closestT,
    angle,
  };
}

export function computeVisibilityPolygon2D(
  level: LevelConfig,
  tileSize: number,
  ox: number,
  oy: number,
  radius: number
): RayHit[] {
  const segs = collectShadowSegments(level, tileSize, ox, oy, radius);
  const angles: number[] = [];

  for (let i = 0; i < segs.length; i++) {
    const s = segs[i];
    const a1 = Math.atan2(s.y1 - oy, s.x1 - ox);
    const a2 = Math.atan2(s.y2 - oy, s.x2 - ox);
    angles.push(a1 - 0.0006, a1, a1 + 0.0006);
    angles.push(a2 - 0.0006, a2, a2 + 0.0006);
  }

  const hits: RayHit[] = [];
  for (let i = 0; i < angles.length; i++) {
    hits.push(castRay(ox, oy, angles[i], radius * 1.45, segs));
  }
  hits.sort((a, b) => a.angle - b.angle);
  return hits;
}

export function renderDarknessAndLighting2D(
  lightCanvas: HTMLCanvasElement,
  mainCtx: CanvasRenderingContext2D,
  level: LevelConfig,
  tileSize: number,
  camX: number,
  camY: number,
  viewW: number,
  viewH: number,
  playerX: number,
  playerY: number,
  aimAngle: number,
  flashlightOn: boolean,
  flashlightFlicker: number,
  baseDarknessAlpha: number,
  exitUnlocked: boolean,
  elapsed: number
): void {
  if (lightCanvas.width !== viewW || lightCanvas.height !== viewH) {
    lightCanvas.width = viewW;
    lightCanvas.height = viewH;
  }
  const lCtx = lightCanvas.getContext('2d')!;
  lCtx.clearRect(0, 0, viewW, viewH);

  // Fill atmospheric darkness layer
  lCtx.globalCompositeOperation = 'source-over';
  lCtx.fillStyle = `rgba(3, 4, 7, ${baseDarknessAlpha})`;
  lCtx.fillRect(0, 0, viewW, viewH);

  const radius = flashlightOn ? tileSize * 6.5 : tileSize * 2.9;
  const poly = computeVisibilityPolygon2D(level, tileSize, playerX, playerY, radius);

  const sx = playerX - camX;
  const sy = playerY - camY;

  lCtx.save();
  lCtx.beginPath();
  for (let i = 0; i < poly.length; i++) {
    const px = poly[i].x - camX;
    const py = poly[i].y - camY;
    if (i === 0) lCtx.moveTo(px, py);
    else lCtx.lineTo(px, py);
  }
  lCtx.closePath();
  lCtx.clip();

  // Carve out soft close-range ambient awareness bubble around player
  lCtx.globalCompositeOperation = 'destination-out';
  const auraR = tileSize * (flashlightOn ? 2.6 : 2.1);
  const auraGrad = lCtx.createRadialGradient(sx, sy, tileSize * 0.25, sx, sy, auraR);
  auraGrad.addColorStop(0, 'rgba(255,255,255,0.92)');
  auraGrad.addColorStop(0.65, 'rgba(255,255,255,0.45)');
  auraGrad.addColorStop(1, 'rgba(255,255,255,0)');
  lCtx.fillStyle = auraGrad;
  lCtx.beginPath();
  lCtx.arc(sx, sy, auraR, 0, Math.PI * 2);
  lCtx.fill();

  // Carve out directional 2D Flashlight Cone (shadow-clipped by walls!)
  if (flashlightOn) {
    const beamLen = tileSize * 6.2;
    const coneHalf = 0.44;
    const beamGrad = lCtx.createRadialGradient(sx, sy, 8, sx, sy, beamLen);
    const strength = 0.96 * flashlightFlicker;
    beamGrad.addColorStop(0, `rgba(255, 255, 255, ${strength})`);
    beamGrad.addColorStop(0.65, `rgba(255, 255, 255, ${strength * 0.65})`);
    beamGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');

    lCtx.fillStyle = beamGrad;
    lCtx.beginPath();
    lCtx.moveTo(sx, sy);
    lCtx.arc(sx, sy, beamLen, aimAngle - coneHalf, aimAngle + coneHalf);
    lCtx.closePath();
    lCtx.fill();
  }
  lCtx.restore();

  // Subtle ambient point glow punches for Exit, Keys, Breakers, Rifts
  lCtx.globalCompositeOperation = 'destination-out';
  const punchLight = (wx: number, wy: number, r: number, alpha: number) => {
    const lx = wx - camX;
    const ly = wy - camY;
    if (lx < -r || lx > viewW + r || ly < -r || ly > viewH + r) return;
    const g = lCtx.createRadialGradient(lx, ly, 2, lx, ly, r);
    g.addColorStop(0, `rgba(255,255,255,${alpha})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    lCtx.fillStyle = g;
    lCtx.beginPath();
    lCtx.arc(lx, ly, r, 0, Math.PI * 2);
    lCtx.fill();
  };

  punchLight((level.exitCoord.gx + 0.5) * tileSize, (level.exitCoord.gz + 0.5) * tileSize, tileSize * 1.9, 0.72);
  for (const k of level.keys) {
    if (!k.collected) punchLight((k.gx + 0.5) * tileSize, (k.gz + 0.5) * tileSize, tileSize * 1.15, 0.55);
  }
  for (const b of level.breakers) {
    punchLight((b.gx + 0.5) * tileSize, (b.gz + 0.5) * tileSize, tileSize * 1.1, 0.5);
  }
  for (const r of level.rifts) {
    punchLight((r.gx + 0.5) * tileSize, (r.gz + 0.5) * tileSize, tileSize * 1.3, 0.52);
  }

  // Composite darkness mask onto main 2D canvas
  mainCtx.drawImage(lightCanvas, 0, 0);

  // Additive warm flashlight tint & beacon glow on top of main canvas
  mainCtx.save();
  mainCtx.globalCompositeOperation = 'lighter';
  if (flashlightOn) {
    mainCtx.beginPath();
    for (let i = 0; i < poly.length; i++) {
      const px = poly[i].x - camX;
      const py = poly[i].y - camY;
      if (i === 0) mainCtx.moveTo(px, py);
      else mainCtx.lineTo(px, py);
    }
    mainCtx.closePath();
    mainCtx.clip();

    const beamLen = tileSize * 5.8;
    const warmGrad = mainCtx.createRadialGradient(sx, sy, 6, sx, sy, beamLen);
    warmGrad.addColorStop(0, `rgba(255, 232, 185, ${0.18 * flashlightFlicker})`);
    warmGrad.addColorStop(0.55, `rgba(255, 220, 160, ${0.07 * flashlightFlicker})`);
    warmGrad.addColorStop(1, 'rgba(0,0,0,0)');
    mainCtx.fillStyle = warmGrad;
    mainCtx.beginPath();
    mainCtx.moveTo(sx, sy);
    mainCtx.arc(sx, sy, beamLen, aimAngle - 0.43, aimAngle + 0.43);
    mainCtx.closePath();
    mainCtx.fill();
  }

  // Exit beacon glow pulse
  const ex = (level.exitCoord.gx + 0.5) * tileSize - camX;
  const ey = (level.exitCoord.gz + 0.5) * tileSize - camY;
  const pulse = 0.75 + Math.sin(elapsed * 4) * 0.25;
  const exGrad = mainCtx.createRadialGradient(ex, ey, 4, ex, ey, tileSize * 1.5);
  exGrad.addColorStop(
    0,
    exitUnlocked ? `rgba(16, 185, 129, ${0.32 * pulse})` : `rgba(239, 68, 68, ${0.28 * pulse})`
  );
  exGrad.addColorStop(1, 'rgba(0,0,0,0)');
  mainCtx.fillStyle = exGrad;
  mainCtx.beginPath();
  mainCtx.arc(ex, ey, tileSize * 1.5, 0, Math.PI * 2);
  mainCtx.fill();
  mainCtx.restore();
}
