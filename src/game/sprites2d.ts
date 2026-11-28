import { ITEM_INFO } from './chapters';
import {
  BreakerData,
  CodeNoteData,
  DoorData,
  ItemPickupData,
  KeyColor,
  KeyPickupData,
  LockerData,
  MovingWallData,
  RelicPickupData,
  RiftNodeData,
  SecurityCameraData,
} from './types';
import { SmokeCloud, WardenInstance } from './wardenAI';

export interface SoundRipple {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  color: string;
}

const KEY_HEX: Record<KeyColor, string> = {
  brass: '#f59e0b',
  crimson: '#ef4444',
  cobalt: '#3b82f6',
  keycard: '#22d3ee',
};

export function drawDoor2D(ctx: CanvasRenderingContext2D, door: DoorData, tileSize: number): void {
  const cx = (door.gx + 0.5) * tileSize;
  const cy = (door.gz + 0.5) * tileSize;
  ctx.save();
  ctx.translate(cx, cy);
  if (door.orientation === 'ew') ctx.rotate(Math.PI / 2);

  // Frame posts
  ctx.fillStyle = '#18181b';
  ctx.fillRect(-tileSize / 2, -6, 8, 12);
  ctx.fillRect(tileSize / 2 - 8, -6, 8, 12);

  if (door.broken) {
    // Broken splinters
    ctx.fillStyle = '#44403c';
    ctx.fillRect(-tileSize / 2 + 8, -3, 10, 6);
    ctx.fillRect(tileSize / 2 - 18, -3, 10, 6);
    ctx.restore();
    return;
  }

  // Swinging door leaf pivoted from left frame post
  ctx.save();
  ctx.translate(-tileSize / 2 + 8, 0);
  ctx.rotate(-door.openProgress * (Math.PI * 0.48));
  ctx.fillStyle = door.jammedTimer > 0 ? '#713f12' : '#574c44';
  ctx.strokeStyle = '#1c1917';
  ctx.lineWidth = 1.5;
  ctx.fillRect(0, -5, tileSize - 16, 10);
  ctx.strokeRect(0, -5, tileSize - 16, 10);

  // Handle
  ctx.fillStyle = '#eab308';
  ctx.fillRect(tileSize - 25, -6, 5, 12);

  if (door.jammedTimer > 0) {
    ctx.fillStyle = '#facc15';
    ctx.fillRect(6, -7, tileSize - 28, 3);
  }
  ctx.restore();
  ctx.restore();
}

export function drawLocker2D(
  ctx: CanvasRenderingContext2D,
  locker: LockerData,
  tileSize: number,
  isPlayerInside: boolean
): void {
  const cx = (locker.gx + 0.5) * tileSize;
  const cy = (locker.gz + 0.5) * tileSize;
  ctx.save();
  ctx.translate(cx, cy);

  const w = tileSize * 0.58;
  const h = tileSize * 0.52;
  ctx.fillStyle = isPlayerInside ? '#1e3a5f' : '#272c35';
  ctx.strokeStyle = isPlayerInside ? '#38bdf8' : '#52525b';
  ctx.lineWidth = 2;
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.strokeRect(-w / 2, -h / 2, w, h);

  // Vent slits
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = 2;
  for (let y = -h * 0.25; y <= h * 0.25; y += 6) {
    ctx.beginPath();
    ctx.moveTo(-w * 0.3, y);
    ctx.lineTo(w * 0.3, y);
    ctx.stroke();
  }

  // Cyan hide indicator pip
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(-5, -h / 2 - 2, 10, 3);
  ctx.restore();
}

export function drawKey2D(
  ctx: CanvasRenderingContext2D,
  key: KeyPickupData,
  tileSize: number,
  elapsed: number
): void {
  if (key.collected) return;
  const cx = (key.gx + 0.5) * tileSize;
  const cy = (key.gz + 0.5) * tileSize + Math.sin(elapsed * 3.2) * 3;
  const col = KEY_HEX[key.color];

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(Math.sin(elapsed * 1.8) * 0.18);

  // Halo
  ctx.fillStyle = col;
  ctx.globalAlpha = 0.2;
  ctx.beginPath();
  ctx.arc(0, 0, tileSize * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  if (key.color === 'keycard') {
    ctx.fillStyle = col;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.fillRect(-11, -8, 22, 16);
    ctx.strokeRect(-11, -8, 22, 16);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-11, -4, 22, 4);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(-8, 2, 5, 4);
  } else {
    ctx.strokeStyle = col;
    ctx.fillStyle = col;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(-6, 0, 5.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillRect(-1, -1.5, 14, 3);
    ctx.fillRect(7, 1.5, 2.5, 4.5);
    ctx.fillRect(11, 1.5, 2.5, 5.5);
  }
  ctx.restore();
}

export function drawItem2D(
  ctx: CanvasRenderingContext2D,
  item: ItemPickupData,
  tileSize: number,
  elapsed: number
): void {
  if (item.collected) return;
  const info = ITEM_INFO[item.item];
  const cx = (item.gx + 0.5) * tileSize;
  const cy = (item.gz + 0.5) * tileSize + Math.sin(elapsed * 2.8 + item.gx) * 2.5;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#18181b';
  ctx.strokeStyle = info.color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-11, -11, 22, 22, 4);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = info.color;
  ctx.font = '700 8px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(info.short, 0, 0.5);
  ctx.restore();
}

export function drawRelic2D(
  ctx: CanvasRenderingContext2D,
  relic: RelicPickupData,
  tileSize: number,
  elapsed: number
): void {
  if (relic.collected) return;
  const cx = (relic.gx + 0.5) * tileSize;
  const cy = (relic.gz + 0.5) * tileSize;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(elapsed * 1.4);
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 10, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#fef3c7';
  ctx.beginPath();
  ctx.moveTo(0, -7);
  ctx.lineTo(6, 0);
  ctx.lineTo(0, 7);
  ctx.lineTo(-6, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawBreaker2D(ctx: CanvasRenderingContext2D, b: BreakerData, tileSize: number): void {
  const cx = (b.gx + 0.5) * tileSize;
  const cy = (b.gz + 0.5) * tileSize;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#334155';
  ctx.strokeStyle = b.activated ? '#10b981' : '#ef4444';
  ctx.lineWidth = 2;
  ctx.fillRect(-12, -10, 24, 20);
  ctx.strokeRect(-12, -10, 24, 20);

  ctx.fillStyle = b.activated ? '#10b981' : '#ef4444';
  ctx.beginPath();
  ctx.arc(0, -3, 3.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(b.activated ? 3 : -7, 2, 4, 6);
  ctx.restore();
}

export function drawCodeNote2D(ctx: CanvasRenderingContext2D, note: CodeNoteData, tileSize: number): void {
  if (note.discovered) return;
  const cx = (note.gx + 0.5) * tileSize;
  const cy = (note.gz + 0.5) * tileSize;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.18);
  ctx.fillStyle = '#fef08a';
  ctx.strokeStyle = '#a16207';
  ctx.lineWidth = 1.5;
  ctx.fillRect(-9, -11, 18, 22);
  ctx.strokeRect(-9, -11, 18, 22);
  ctx.fillStyle = '#713f12';
  ctx.fillRect(-5, -5, 10, 2);
  ctx.fillRect(-5, 0, 8, 2);
  ctx.fillRect(-5, 5, 10, 2);
  ctx.restore();
}

export function drawMovingWall2D(ctx: CanvasRenderingContext2D, mw: MovingWallData, tileSize: number): void {
  const px = mw.gx * tileSize;
  const py = mw.gz * tileSize;
  ctx.save();
  if (mw.liftProgress >= 0.45) {
    // Open (retracted floor track)
    ctx.strokeStyle = 'rgba(100, 116, 139, 0.5)';
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 4, py + 4, tileSize - 8, tileSize - 8);
  } else {
    // Closed bulkhead block
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2;
    ctx.fillRect(px + 2, py + 2, tileSize - 4, tileSize - 4);
    ctx.strokeRect(px + 2, py + 2, tileSize - 4, tileSize - 4);
  }
  ctx.restore();
}

export function drawChemicalPool2D(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gz: number,
  tileSize: number,
  elapsed: number
): void {
  const cx = (gx + 0.5) * tileSize;
  const cy = (gz + 0.5) * tileSize;
  ctx.save();
  ctx.translate(cx, cy);
  const pulse = 0.88 + Math.sin(elapsed * 3 + gx) * 0.08;
  ctx.fillStyle = 'rgba(101, 163, 13, 0.48)';
  ctx.beginPath();
  ctx.ellipse(0, 0, tileSize * 0.42 * pulse, tileSize * 0.36 * pulse, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(190, 242, 100, 0.55)';
  ctx.beginPath();
  ctx.arc(Math.sin(elapsed * 2 + gz) * 6, Math.cos(elapsed * 2.5 + gx) * 5, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawRift2D(
  ctx: CanvasRenderingContext2D,
  rift: RiftNodeData,
  tileSize: number,
  elapsed: number
): void {
  const cx = (rift.gx + 0.5) * tileSize;
  const cy = (rift.gz + 0.5) * tileSize;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(elapsed * 2.1);
  ctx.strokeStyle = '#a855f7';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, tileSize * 0.32, 0, Math.PI * 1.45);
  ctx.stroke();
  ctx.strokeStyle = '#e9d5ff';
  ctx.beginPath();
  ctx.arc(0, 0, tileSize * 0.18, Math.PI, Math.PI * 2.4);
  ctx.stroke();
  ctx.restore();
}

export function drawExitPortal2D(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gz: number,
  tileSize: number,
  isFake: boolean,
  unlocked: boolean,
  elapsed: number
): void {
  const px = gx * tileSize;
  const py = gz * tileSize;
  const cx = px + tileSize / 2;
  const cy = py + tileSize / 2;
  const pulse = 0.7 + Math.sin(elapsed * 4.5) * 0.3;

  ctx.save();
  ctx.fillStyle = isFake ? '#2e1616' : unlocked ? '#064e3b' : '#3f1215';
  ctx.strokeStyle = isFake ? '#f59e0b' : unlocked ? '#10b981' : '#ef4444';
  ctx.lineWidth = 3;
  ctx.fillRect(px + 5, py + 5, tileSize - 10, tileSize - 10);
  ctx.strokeRect(px + 5, py + 5, tileSize - 10, tileSize - 10);

  ctx.fillStyle = isFake ? '#f59e0b' : unlocked ? '#34d399' : '#f87171';
  ctx.globalAlpha = pulse;
  ctx.font = '700 9px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(isFake ? 'EXIT?' : unlocked ? 'OPEN' : 'LOCKED', cx, cy);
  ctx.restore();
}

export function drawCamera2D(
  ctx: CanvasRenderingContext2D,
  cam: SecurityCameraData,
  tileSize: number
): void {
  const cx = (cam.gx + 0.5) * tileSize;
  const cy = (cam.gz + 0.5) * tileSize;
  ctx.save();
  ctx.translate(cx, cy);

  if (cam.disabledTimer <= 0) {
    ctx.fillStyle = cam.alerting ? 'rgba(239, 68, 68, 0.28)' : 'rgba(239, 68, 68, 0.12)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, tileSize * 2.5, cam.currentYaw - 0.48, cam.currentYaw + 0.48);
    ctx.closePath();
    ctx.fill();
  }

  ctx.rotate(cam.currentYaw);
  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1.5;
  ctx.fillRect(-7, -5, 14, 10);
  ctx.strokeRect(-7, -5, 14, 10);
  ctx.fillStyle = cam.disabledTimer > 0 ? '#52525b' : '#ef4444';
  ctx.beginPath();
  ctx.arc(6, 0, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawPlayer2D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  aimAngle: number,
  crouching: boolean,
  sprinting: boolean,
  cloaked: boolean,
  stridePhase: number,
  flashlightOn: boolean
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(aimAngle);
  if (cloaked) ctx.globalAlpha = 0.38;

  const scale = crouching ? 0.82 : 1.0;
  ctx.scale(scale, scale);

  // Contact shadow
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath();
  ctx.ellipse(0, 3, 14, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  const armSwing = Math.sin(stridePhase) * (sprinting ? 4.5 : 2.2);

  // Left arm
  ctx.fillStyle = '#334155';
  ctx.beginPath();
  ctx.roundRect(-2 + armSwing, -13, 11, 5, 2.5);
  ctx.fill();

  // Right arm holding flashlight
  ctx.fillStyle = '#475569';
  ctx.beginPath();
  ctx.roundRect(2 - armSwing * 0.4, 7, 13, 5, 2.5);
  ctx.fill();

  // Flashlight barrel
  ctx.fillStyle = flashlightOn ? '#fde68a' : '#71717a';
  ctx.fillRect(13, 8, 5, 3);

  // Shoulders / jacket torso
  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, 9, 12.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Head
  ctx.fillStyle = '#d6d3d1';
  ctx.beginPath();
  ctx.arc(2, 0, 6.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#27272a';
  ctx.beginPath();
  ctx.arc(0, 0, 6.2, Math.PI * 0.55, Math.PI * 1.45);
  ctx.fill();

  ctx.restore();
}

export function drawWarden2D(
  ctx: CanvasRenderingContext2D,
  w: WardenInstance,
  elapsed: number
): void {
  ctx.save();
  ctx.translate(w.position.x, w.position.y);
  ctx.rotate(w.angle + w.headSweep * 0.35);

  const isChase = w.state === 'chase';
  const swing = Math.sin(w.stridePhase) * (isChase ? 6 : 3);

  // Menacing ground aura
  const auraColor =
    w.type === 'phantom'
      ? 'rgba(168, 85, 247, 0.25)'
      : w.type === 'listener'
        ? 'rgba(56, 189, 248, 0.2)'
        : 'rgba(220, 38, 38, 0.24)';
  ctx.fillStyle = auraColor;
  ctx.beginPath();
  ctx.arc(0, 0, isChase ? 24 : 18, 0, Math.PI * 2);
  ctx.fill();

  if (w.type === 'phantom') {
    ctx.globalAlpha = 0.78 + Math.sin(elapsed * 5) * 0.14;
  }

  // Arms reaching forward on chase
  const reach = isChase ? 9 : 3;
  const bodyColor =
    w.type === 'brute'
      ? '#3f2e2b'
      : w.type === 'listener'
        ? '#78716c'
        : w.type === 'watcher'
          ? '#1e293b'
          : w.type === 'phantom'
            ? '#311b47'
            : w.type === 'executioner'
              ? '#1c1114'
              : '#18181b';

  const eyeColor =
    w.type === 'stalker'
      ? '#f59e0b'
      : w.type === 'listener'
        ? '#38bdf8'
        : w.type === 'phantom'
          ? '#c084fc'
          : '#ef4444';

  const sizeMult = w.type === 'brute' ? 1.24 : w.type === 'executioner' ? 1.32 : 1.05;
  ctx.scale(sizeMult, sizeMult);

  // Arms
  ctx.fillStyle = bodyColor;
  ctx.beginPath();
  ctx.roundRect(reach - swing * 0.5, -15, 13, 5, 2.5);
  ctx.roundRect(reach + swing * 0.5, 10, 13, 5, 2.5);
  ctx.fill();

  // Executioner giant cleaver
  if (w.type === 'executioner') {
    ctx.fillStyle = '#64748b';
    ctx.fillRect(reach + 8, 10, 16, 5);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(reach + 8, 14, 16, 1.5);
  }

  // Torso / Shoulders
  ctx.fillStyle = bodyColor;
  ctx.strokeStyle = isChase ? eyeColor : '#3f3f46';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(0, 0, 10, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Pauldrons for Brute / Executioner
  if (w.type === 'brute' || w.type === 'executioner') {
    ctx.fillStyle = '#52525b';
    ctx.fillRect(-5, -16, 10, 6);
    ctx.fillRect(-5, 10, 10, 6);
  }

  // Head
  ctx.fillStyle = w.type === 'listener' ? '#d6d3d1' : '#27272a';
  ctx.beginPath();
  ctx.arc(2, 0, 7.5, 0, Math.PI * 2);
  ctx.fill();

  if (w.type === 'listener') {
    // Acoustic ear horns + blindfold
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(-2, -11, 4, 4);
    ctx.fillRect(-2, 7, 4, 4);
    ctx.fillStyle = '#18181b';
    ctx.fillRect(3, -6, 3, 12);
  } else {
    // Glowing Predator Eyes
    ctx.fillStyle = eyeColor;
    ctx.beginPath();
    ctx.arc(6.5, -2.8, 2.1, 0, Math.PI * 2);
    ctx.arc(6.5, 2.8, 2.1, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  // State alert indicator above Warden when chasing or investigating
  if (w.state === 'chase' || w.state === 'suspicious' || w.state === 'investigate') {
    ctx.save();
    ctx.fillStyle = w.state === 'chase' ? '#ef4444' : '#f59e0b';
    ctx.font = '700 12px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(w.state === 'chase' ? '!' : '?', w.position.x, w.position.y - 22);
    ctx.restore();
  }
}

export function drawSmokeClouds2D(ctx: CanvasRenderingContext2D, clouds: SmokeCloud[]): void {
  for (const c of clouds) {
    const fade = Math.min(1, c.remaining / 2.5);
    const g = ctx.createRadialGradient(c.x, c.y, 4, c.x, c.y, c.radius);
    g.addColorStop(0, `rgba(148, 163, 184, ${0.72 * fade})`);
    g.addColorStop(0.7, `rgba(100, 116, 139, ${0.42 * fade})`);
    g.addColorStop(1, 'rgba(71, 85, 105, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(c.x, c.y, c.radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawSoundRipples2D(ctx: CanvasRenderingContext2D, ripples: SoundRipple[]): void {
  for (const r of ripples) {
    ctx.save();
    ctx.strokeStyle = r.color;
    ctx.globalAlpha = r.alpha;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}
