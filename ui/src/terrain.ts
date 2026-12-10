import type { ScenePalette } from "./palette";
import type { Footprint, SceneMetrics } from "./types";

export function computeMetrics(
  widthPx: number,
  heightPx: number,
  overlayMode = false
): SceneMetrics {
  const targetScale =
    overlayMode || heightPx <= 220 || widthPx < 360 ? 2 : 3;
  const vw = Math.max(150, Math.floor(widthPx / targetScale));
  const vh = Math.max(54, Math.floor(heightPx / targetScale));

  const groundBaseY = overlayMode
    ? Math.max(34, vh - 5)
    : Math.max(46, vh - 16);
  const crestX = Math.min(28, Math.max(16, Math.round(vw * 0.05)));
  const hillRun = Math.min(120, Math.max(42, Math.round(vw * 0.22)));
  const slopeEndX = crestX + hillRun;
  const treeX = Math.round(vw * 0.88);
  const lanternX = Math.round(vw * 0.72);

  return {
    vw,
    vh,
    scale: targetScale,
    groundBaseY,
    crestX,
    slopeEndX,
    treeX,
    lanternX,
  };
}

/**
 * Unrounded floating-point terrain Y for smooth slope physics.
 */
export function getGroundYExact(
  x: number,
  m: SceneMetrics,
  hillShiftX = 0,
  scrollOffset = 0
): number {
  const hillHeight = Math.min(24, Math.max(15, Math.round(m.vh * 0.2)));
  const hx = x + hillShiftX;
  const ripple =
    Math.sin((x + scrollOffset) * 0.08) * 0.95 +
    Math.cos((x + scrollOffset) * 0.19) * 0.45;

  if (hx <= m.crestX) {
    const edgeDrop = hx < 6 ? (6 - hx) * 0.65 : 0;
    return m.groundBaseY - hillHeight + edgeDrop + ripple * 0.35;
  }

  if (hx < m.slopeEndX) {
    const t = (hx - m.crestX) / (m.slopeEndX - m.crestX);
    const ease = 0.5 * (1 + Math.cos(Math.PI * t));
    return m.groundBaseY - hillHeight * ease + ripple * 0.45;
  }

  return m.groundBaseY + ripple;
}

/**
 * Returns the rounded pixel Y coordinate of the snow surface at virtual X.
 */
export function getGroundY(
  x: number,
  m: SceneMetrics,
  hillShiftX = 0,
  scrollOffset = 0
): number {
  return Math.round(getGroundYExact(x, m, hillShiftX, scrollOffset));
}

/**
 * Returns signed slope dy/dx (positive means descending rightwards).
 */
export function getSlope(
  x: number,
  m: SceneMetrics,
  hillShiftX = 0,
  scrollOffset = 0
): number {
  const y1 = getGroundYExact(x - 1, m, hillShiftX, scrollOffset);
  const y2 = getGroundYExact(x + 1, m, hillShiftX, scrollOffset);
  return (y2 - y1) * 0.5;
}

export function renderTerrain(
  ctx: CanvasRenderingContext2D,
  m: SceneMetrics,
  palette: ScenePalette,
  footprints: Footprint[],
  overlayMode = false,
  hillShiftX = 0,
  scrollOffset = 0
): void {
  const { vw, vh } = m;
  const barTop = m.groundBaseY + 3;

  // In plugin/standalone mode, draw the dark composer-bar silhouette underneath
  // (recreating the user's screenshot aesthetic). In overlay mode, leave transparent
  // so the real Antigravity composer bar shows right below the snow crust.
  if (!overlayMode) {
    ctx.fillStyle = palette.panelBorder;
    ctx.fillRect(4, barTop, vw - 8, vh - barTop);
    ctx.fillStyle = palette.panelBg;
    ctx.fillRect(5, barTop + 1, vw - 10, vh - barTop - 1);

    const pillY = Math.min(vh - 6, barTop + 6);
    if (pillY < vh - 2) {
      ctx.fillStyle = palette.panelAccent;
      ctx.fillRect(12, pillY, 16, 2);
      ctx.fillRect(32, pillY, 22, 2);
      ctx.fillRect(58, pillY, 14, 2);
    }
  }

  // Organic multi-tone pixel snow ridge resting along the top
  const maxX = vw - 2;
  const scrollPx = Math.floor(scrollOffset);
  for (let x = 2; x < maxX; x += 1) {
    const gy = getGroundY(x, m, hillShiftX, scrollOffset);
    const ridgeDepth = overlayMode
      ? Math.max(4, Math.min(vh - gy, m.groundBaseY - gy + 4))
      : Math.max(4, barTop - gy + 3);

    // Deepest snow crust edge
    ctx.fillStyle = palette.snowDeep;
    ctx.fillRect(x, gy + ridgeDepth - 1, 1, 1);

    // Shaded snow body
    ctx.fillStyle = palette.snowShadow;
    ctx.fillRect(x, gy + 2, 1, Math.max(1, ridgeDepth - 3));

    // Mid ice-blue snow
    ctx.fillStyle = palette.snowMid;
    ctx.fillRect(x, gy + 1, 1, Math.max(1, Math.min(3, ridgeDepth - 2)));

    // Crisp bright white top snow crust
    ctx.fillStyle = palette.snowHighlight;
    ctx.fillRect(x, gy, 1, 1);

    if (scrollOffset > 0) {
      const worldX = x + scrollPx;
      if (worldX % 18 === 0) {
        ctx.fillStyle = palette.snowHighlight;
        ctx.fillRect(x, gy + 1, 1, 1);
      } else if (worldX % 27 === 9 && ridgeDepth > 3) {
        ctx.fillStyle = palette.snowDeep;
        ctx.fillRect(x, gy + 2, 1, 1);
      }
    }

    if (x === 2 || x === maxX - 1) {
      ctx.fillStyle = palette.snowShadow;
      ctx.fillRect(x, gy + 1, 1, 2);
    }
  }

  // Fading footprints & sled tracks in the snow
  for (const fp of footprints) {
    const alpha = Math.max(0, Math.min(1, fp.life / fp.maxLife)) * 0.65;
    if (alpha <= 0.05) continue;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = palette.footprint;
    ctx.fillRect(Math.round(fp.x), Math.round(fp.y), fp.width, 1);
  }
  ctx.globalAlpha = 1;
}
