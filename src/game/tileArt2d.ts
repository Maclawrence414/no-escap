import { ChapterTheme, LevelConfig } from './types';

function hexStr(n: number): string {
  return '#' + n.toString(16).padStart(6, '0');
}

function shadeHex(n: number, delta: number): string {
  const r = Math.max(0, Math.min(255, ((n >> 16) & 255) + delta));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + delta));
  const b = Math.max(0, Math.min(255, (n & 255) + delta));
  return `rgb(${r},${g},${b})`;
}

export function buildMazeBackdropCanvas(
  level: LevelConfig,
  theme: ChapterTheme,
  tileSize: number
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = level.width * tileSize;
  canvas.height = level.height * tileSize;
  const ctx = canvas.getContext('2d')!;

  // Deterministic pseudo-random helper for surface details
  const hash = (x: number, y: number) => {
    const h = Math.sin(x * 127.1 + y * 311.7 + level.levelNumber * 19.3) * 43758.5453;
    return h - Math.floor(h);
  };

  // Pass 1: Floor tiles & Vents
  for (let gz = 0; gz < level.height; gz++) {
    for (let gx = 0; gx < level.width; gx++) {
      const cell = level.grid[gz][gx];
      const px = gx * tileSize;
      const py = gz * tileSize;

      if (cell === 'wall') continue;

      const n = hash(gx, gz);
      const baseFloor = shadeHex(theme.floorColor, Math.round((n - 0.5) * 10));
      ctx.fillStyle = baseFloor;
      ctx.fillRect(px, py, tileSize, tileSize);

      // Chapter-specific floor styling
      if (theme.wallStyle === 'hospital') {
        ctx.strokeStyle = 'rgba(0,0,0,0.28)';
        ctx.lineWidth = 1;
        for (let i = 1; i < 4; i++) {
          const step = (tileSize / 4) * i;
          ctx.beginPath();
          ctx.moveTo(px + step, py);
          ctx.lineTo(px + step, py + tileSize);
          ctx.moveTo(px, py + step);
          ctx.lineTo(px + tileSize, py + step);
          ctx.stroke();
        }
        if (n > 0.88) {
          ctx.fillStyle = 'rgba(110, 18, 24, 0.28)';
          ctx.beginPath();
          ctx.arc(px + tileSize * 0.55, py + tileSize * 0.45, tileSize * 0.16, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (theme.wallStyle === 'prison' || theme.wallStyle === 'lab') {
        ctx.strokeStyle = 'rgba(0,0,0,0.45)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(px + 1, py + 1, tileSize - 2, tileSize - 2);
        if (theme.wallStyle === 'lab' && n > 0.72) {
          ctx.fillStyle = 'rgba(132, 204, 22, 0.08)';
          ctx.fillRect(px + 6, py + 6, tileSize - 12, tileSize - 12);
        }
      } else if (theme.wallStyle === 'tunnel' || theme.wallStyle === 'city') {
        ctx.strokeStyle = 'rgba(0,0,0,0.34)';
        ctx.lineWidth = 1;
        ctx.strokeRect(px + 2, py + 2, tileSize * 0.45, tileSize * 0.45);
        ctx.strokeRect(px + tileSize * 0.5, py + tileSize * 0.48, tileSize * 0.45, tileSize * 0.45);
      } else {
        ctx.strokeStyle = 'rgba(0,0,0,0.32)';
        ctx.lineWidth = 1;
        ctx.strokeRect(px, py, tileSize, tileSize);
      }

      // Grime / cracks
      if (n > 0.62) {
        ctx.strokeStyle = 'rgba(0,0,0,0.3)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(px + tileSize * 0.2, py + tileSize * 0.3);
        ctx.lineTo(px + tileSize * 0.52, py + tileSize * 0.58);
        ctx.lineTo(px + tileSize * 0.72, py + tileSize * 0.48);
        ctx.stroke();
      }

      // Vent grate crawlway
      if (cell === 'vent') {
        ctx.fillStyle = '#0d1519';
        ctx.fillRect(px + 2, py + 2, tileSize - 4, tileSize - 4);
        ctx.strokeStyle = '#155e75';
        ctx.lineWidth = 2;
        ctx.strokeRect(px + 3, py + 3, tileSize - 6, tileSize - 6);
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 3;
        for (let s = 10; s < tileSize - 8; s += 9) {
          ctx.beginPath();
          ctx.moveTo(px + 6, py + s);
          ctx.lineTo(px + tileSize - 6, py + s);
          ctx.stroke();
        }
      }
    }
  }

  // Pass 2: Wall drop shadows onto adjacent floor
  ctx.fillStyle = 'rgba(0, 0, 0, 0.44)';
  for (let gz = 0; gz < level.height; gz++) {
    for (let gx = 0; gx < level.width; gx++) {
      if (level.grid[gz][gx] !== 'wall') continue;
      const px = gx * tileSize;
      const py = gz * tileSize;
      if (gz + 1 < level.height && level.grid[gz + 1][gx] !== 'wall') {
        ctx.fillRect(px, py + tileSize, tileSize, 9);
      }
      if (gx + 1 < level.width && level.grid[gz][gx + 1] !== 'wall') {
        ctx.fillRect(px + tileSize, py, 7, tileSize);
      }
    }
  }

  // Pass 3: Detailed Top-Down Beveled Walls
  for (let gz = 0; gz < level.height; gz++) {
    for (let gx = 0; gx < level.width; gx++) {
      if (level.grid[gz][gx] !== 'wall') continue;
      const px = gx * tileSize;
      const py = gz * tileSize;
      const n = hash(gx, gz);

      // Wall cap fill
      ctx.fillStyle = shadeHex(theme.wallAccent, Math.round((n - 0.5) * 8));
      ctx.fillRect(px, py, tileSize, tileSize);

      // Inner raised top bevel
      const inset = 4;
      ctx.fillStyle = shadeHex(theme.wallColor, Math.round((n - 0.5) * 10));
      ctx.fillRect(px + inset, py + inset, tileSize - inset * 2, tileSize - inset * 2);

      // Top-left rim highlight, bottom-right deep shadow
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(px + inset, py + tileSize - inset);
      ctx.lineTo(px + inset, py + inset);
      ctx.lineTo(px + tileSize - inset, py + inset);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(0,0,0,0.55)';
      ctx.beginPath();
      ctx.moveTo(px + tileSize - inset, py + inset);
      ctx.lineTo(px + tileSize - inset, py + tileSize - inset);
      ctx.lineTo(px + inset, py + tileSize - inset);
      ctx.stroke();

      // Chapter architectural top cap motif
      if (theme.wallStyle === 'rust' || theme.wallStyle === 'prison') {
        ctx.fillStyle = 'rgba(0,0,0,0.38)';
        ctx.fillRect(px + tileSize * 0.46, py + 4, 4, tileSize - 8);
      } else if (theme.wallStyle === 'nightmare' || theme.wallStyle === 'sanctum') {
        if (n > 0.74) {
          ctx.strokeStyle = 'rgba(220, 38, 38, 0.35)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(px + 10, py + 10);
          ctx.lineTo(px + tileSize - 10, py + tileSize - 10);
          ctx.stroke();
        }
      } else if (theme.wallStyle === 'obsidian') {
        ctx.strokeStyle = hexStr(theme.wallColor);
        ctx.strokeRect(px + 9, py + 9, tileSize - 18, tileSize - 18);
      }
    }
  }

  return canvas;
}
