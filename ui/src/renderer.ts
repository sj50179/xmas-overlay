import type { MiniGameController } from "./games";
import type { ScenePalette } from "./palette";
import type { SnowVillageSimulation } from "./simulation";
import { drawSprite, type PixelSprite, type SpriteBank } from "./sprites";
import { getGroundY, renderTerrain } from "./terrain";
import type { Dog, Snowman, Villager } from "./types";

export class SnowVillageRenderer {
  private buffer: HTMLCanvasElement;
  private bctx: CanvasRenderingContext2D;

  constructor() {
    this.buffer = document.createElement("canvas");
    this.bctx = this.buffer.getContext("2d")!;
  }

  render(
    displayCanvas: HTMLCanvasElement,
    sim: SnowVillageSimulation,
    palette: ScenePalette,
    sprites: SpriteBank,
    overlayMode = false,
    game?: MiniGameController
  ): void {
    const { vw, vh, scale } = sim.metrics;
    if (this.buffer.width !== vw || this.buffer.height !== vh) {
      this.buffer.width = vw;
      this.buffer.height = vh;
    }

    const ctx = this.bctx;
    ctx.imageSmoothingEnabled = false;

    const hillEase = sim.getHillEase();
    const hillShiftX = sim.getHillShiftX();
    const villageShiftX = Math.round(hillEase * (vw + 36));

    if (overlayMode) {
      // Transparent background so Antigravity shows directly behind the village
      ctx.clearRect(0, 0, vw, vh);
    } else {
      // 1. Twilight winter sky
      this.renderSky(ctx, sim, palette);

      // 2. Back-layer snowflakes (behind horizon trees & characters)
      this.renderSnowLayer(ctx, sim, 0);

      // 3. Distant pixel pine silhouette horizon (fades out as runner forest slides in)
      if (hillEase < 0.98) {
        ctx.globalAlpha = 1 - hillEase;
        this.renderHorizonPines(ctx, sim, palette);
        ctx.globalAlpha = 1;
      }
    }

    // 4. Celestial sky objects (Moon + twinkling stars at Night; Sun + drifting clouds by Day)
    this.renderCelestial(ctx, sim, palette, sprites);

    // 4b. Runner parallax scrolling forest behind snow ridge
    if (game) {
      game.renderBackdrop(ctx, sim, palette, sprites, overlayMode);
    }

    // 5. Optional Lantern & Christmas Tree on the snow ridge (slide off during runner)
    if (sim.settings.showLantern) {
      this.renderLantern(ctx, sim, palette, sprites, villageShiftX);
    }
    if (sim.settings.showTree) {
      this.renderTree(ctx, sim, palette, sprites, villageShiftX);
    }

    // 5b. Snow-capped ridge + (if plugin mode) dark composer-bar silhouette + footprints
    renderTerrain(
      ctx,
      sim.metrics,
      palette,
      sim.footprints,
      overlayMode,
      hillShiftX,
      sim.runnerScroll
    );

    // 6-7. Snowmen & village sled (fade out during Target / Sled Runner)
    if (sim.villagePropsAlpha > 0.04) {
      for (const sm of sim.snowmen) {
        this.renderSnowman(ctx, sim, sm, sprites);
      }

      ctx.globalAlpha = Math.max(0, Math.min(1, sim.villagePropsAlpha));
      drawSprite(ctx, sprites.sled, sim.sled.x, sim.sled.y + 1, sim.sled.facing);
      ctx.globalAlpha = 1;
    }

    // 8. Chibi Villagers (still rendered while running offscreen or walking back in)
    for (const v of sim.villagers) {
      if (v.x >= -16 && v.x <= vw + 16) {
        this.renderVillager(ctx, sim, v, palette, sprites);
      }
    }

    // 9. Chibi Playful Dog(s)
    for (const d of sim.dogs) {
      if (d.x >= -16 && d.x <= vw + 16) {
        this.renderDog(ctx, d, sprites);
      }
    }

    // 9b. Active Mini-Game Entities
    if (game && game.kind !== "none") {
      game.render(ctx, sim, sprites);
    }

    // 10. Flying snowballs, particles, floating pixel bubbles
    this.renderSnowballs(ctx, sim, palette);
    this.renderParticles(ctx, sim);
    this.renderBubbles(ctx, sim, sprites);

    // 11. Mid & foreground snowflakes (and back-layer snow in overlay mode)
    if (overlayMode) {
      this.renderSnowLayer(ctx, sim, 0);
    }
    this.renderSnowLayer(ctx, sim, 1);
    this.renderSnowLayer(ctx, sim, 2);

    // 12. Blit crisp integer-scaled virtual buffer onto display canvas
    const dctx = displayCanvas.getContext("2d");
    if (!dctx) return;
    const dw = vw * scale;
    const dh = vh * scale;
    if (displayCanvas.width !== dw || displayCanvas.height !== dh) {
      displayCanvas.width = dw;
      displayCanvas.height = dh;
    }
    dctx.imageSmoothingEnabled = false;
    dctx.clearRect(0, 0, dw, dh);
    const sx = game?.shakeX ?? 0;
    const sy = game?.shakeY ?? 0;
    dctx.drawImage(this.buffer, 0, 0, vw, vh, sx, sy, dw, dh);
  }

  private renderSky(
    ctx: CanvasRenderingContext2D,
    sim: SnowVillageSimulation,
    palette: ScenePalette
  ): void {
    const { vw, vh } = sim.metrics;
    const band1 = Math.floor(vh * 0.42);
    const band2 = Math.floor(vh * 0.72);
    ctx.fillStyle = palette.skyTop;
    ctx.fillRect(0, 0, vw, band1);
    ctx.fillStyle = palette.skyMid;
    ctx.fillRect(0, band1, vw, band2 - band1);
    ctx.fillStyle = palette.skyBottom;
    ctx.fillRect(0, band2, vw, vh - band2);

    if (palette.timeOfDay === "night") {
      for (const st of sim.stars) {
        const sy = Math.round(st.yFrac * sim.metrics.groundBaseY);
        if (sy >= sim.metrics.groundBaseY - 14) continue;
        const pulse = Math.sin(sim.time * st.speed + st.phase);
        if (pulse < -0.55) continue;
        ctx.fillStyle = st.bright && pulse > 0.25 ? palette.star : palette.starDim;
        ctx.fillRect(Math.round(st.xFrac * vw), sy, 1, 1);
      }
    }
  }

  private drawSoftPixelGlow(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    radius: number,
    color: string,
    maxAlpha: number
  ): void {
    const r = Math.ceil(radius);
    ctx.fillStyle = color;
    for (let dy = -r; dy <= r; dy += 1) {
      for (let dx = -r; dx <= r; dx += 1) {
        const dist = Math.hypot(dx, dy);
        if (dist > radius) continue;
        const falloff = 1 - dist / radius;
        const alpha = falloff * falloff * maxAlpha;
        if (alpha < 0.015) continue;
        ctx.globalAlpha = alpha;
        ctx.fillRect(Math.round(cx + dx), Math.round(cy + dy), 1, 1);
      }
    }
    ctx.globalAlpha = 1;
  }

  private renderCelestial(
    ctx: CanvasRenderingContext2D,
    sim: SnowVillageSimulation,
    palette: ScenePalette,
    sprites: SpriteBank
  ): void {
    const { vw, vh } = sim.metrics;
    const cx = Math.round(vw * 0.34);
    const cy = Math.max(18, Math.min(30, Math.round(vh * 0.28)));

    if (palette.timeOfDay === "day") {
      // Drifting fluffy winter clouds
      for (const c of sim.clouds) {
        const cloudSprite = sprites.clouds[c.variant];
        const cloudY = Math.max(12, Math.min(sim.metrics.groundBaseY - 22, Math.round(c.yFrac * sim.metrics.groundBaseY)));
        drawSprite(ctx, cloudSprite, c.x, cloudY, 1);
      }

      // Warm circular pixel sun glow + sun sprite
      this.drawSoftPixelGlow(ctx, cx, cy - 8, 13, palette.sunGlow, 0.26);
      drawSprite(ctx, sprites.sun, cx, cy, 1);
      return;
    }

    // Night mode: soft circular crescent radiance (no box edges)
    this.drawSoftPixelGlow(ctx, cx - 2, cy - 8, 12, palette.moonGlow, 0.20);
    drawSprite(ctx, sprites.moon, cx, cy, 1);

    // Delicate twinkling stars near the crescent moon
    const starOffsets: Array<[number, number, number]> = [
      [-14, -12, 0.0],
      [11, -13, 1.8],
      [15, -3, 3.4],
      [-10, 1, 4.7],
    ];
    for (const [ox, oy, phase] of starOffsets) {
      const pulse = Math.sin(sim.time * 2.1 + phase);
      if (pulse < -0.3) continue;
      ctx.fillStyle = pulse > 0.35 ? palette.star : palette.moon;
      ctx.fillRect(cx + ox, cy + oy, 1, 1);
    }
  }

  private renderHorizonPines(
    ctx: CanvasRenderingContext2D,
    sim: SnowVillageSimulation,
    palette: ScenePalette
  ): void {
    const { vw } = sim.metrics;
    for (let x = 8; x < vw - 8; x += 21) {
      const h = 7 + ((x * 7) % 6);
      const gy = getGroundY(x, sim.metrics);
      ctx.fillStyle = (x / 21) % 2 === 0 ? palette.horizonPine : palette.horizonPineLit;
      for (let row = 0; row < h; row += 1) {
        const halfW = Math.floor(row / 2) + 1;
        ctx.fillRect(x - halfW, gy - h + row, halfW * 2 + 1, 1);
      }
    }
  }

  private renderLantern(
    ctx: CanvasRenderingContext2D,
    sim: SnowVillageSimulation,
    palette: ScenePalette,
    sprites: SpriteBank,
    shiftX = 0
  ): void {
    const lx = sim.metrics.lanternX - shiftX;
    if (lx < -28) return;
    const ly = sim.getGroundYAt(lx);

    if (palette.timeOfDay === "night") {
      const flicker = 0.24 + Math.sin(sim.time * 4.3) * 0.04;
      this.drawSoftPixelGlow(ctx, lx, ly - 18, 12, palette.lanternGlow, flicker);
      drawSprite(ctx, sprites.lantern, lx, ly + 1, 1);
    } else {
      drawSprite(ctx, sprites.lanternOff, lx, ly + 1, 1);
    }
  }

  private renderTree(
    ctx: CanvasRenderingContext2D,
    sim: SnowVillageSimulation,
    palette: ScenePalette,
    sprites: SpriteBank,
    shiftX = 0
  ): void {
    const tx = sim.metrics.treeX - shiftX;
    if (tx < -28) return;
    const ty = sim.getGroundYAt(tx);
    const boost = Math.min(1, sim.treeGlowTimer / 1.2);

    if (palette.timeOfDay === "night" || boost > 0) {
      const radius = 6 + boost * 9;
      const alpha = (palette.timeOfDay === "night" ? 0.22 : 0) + boost * 0.48;
      this.drawSoftPixelGlow(ctx, tx, ty - 29, radius, "#fef08a", alpha);
    }

    drawSprite(ctx, sprites.treeBase, tx, ty + 1, 1);

    if (boost > 0.1) {
      // Bright white-gold star burst glint on the tree topper
      ctx.globalAlpha = Math.min(1, boost * 1.15);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(tx - 1, ty - 30, 2, 2);
      ctx.fillRect(tx - 3, ty - 29, 6, 1);
      ctx.fillRect(tx, ty - 32, 1, 6);
      ctx.globalAlpha = 1;
    }

    const phase = Math.floor(sim.time * 2.5);
    const bulbs: Array<[number, number, string]> = [
      [0, -23, "#ef4444"],
      [-2, -20, "#38bdf8"],
      [2, -19, "#fde047"],
      [-4, -15, "#fb7185"],
      [1, -14, "#60a5fa"],
      [5, -13, "#fde047"],
      [-6, -10, "#ef4444"],
      [-1, -9, "#a855f7"],
      [6, -9, "#38bdf8"],
      [-3, -7, "#fde047"],
      [3, -7, "#fb7185"],
    ];

    for (let i = 0; i < bulbs.length; i += 1) {
      if (boost <= 0 && palette.timeOfDay === "night" && (i + phase) % 3 === 0) {
        continue;
      }
      const [ox, oy, color] = bulbs[i];
      ctx.fillStyle = color;
      ctx.fillRect(tx + ox, ty + oy, 1, 1);
      if (boost > 0.25) {
        ctx.globalAlpha = boost * 0.65;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(tx + ox, ty + oy, 1, 1);
        ctx.globalAlpha = 1;
      }
    }
  }

  private renderSnowman(
    ctx: CanvasRenderingContext2D,
    sim: SnowVillageSimulation,
    sm: Snowman,
    sprites: SpriteBank
  ): void {
    if (sm.stage <= 0) return;
    const gy = sim.getGroundYAt(sm.x);
    ctx.globalAlpha = Math.max(0, Math.min(1, sm.alpha * sim.villagePropsAlpha));

    const stageSprite =
      sm.stage === 1
        ? sprites.snowmanStages.stage1
        : sm.stage === 2
          ? sprites.snowmanStages.stage2
          : sprites.snowmanStages.stage3;

    drawSprite(ctx, stageSprite, sm.x, gy + 1, 1);

    if (sm.stage >= 3) {
      // Cozy scarf around neck
      ctx.fillStyle = sm.scarfColor;
      ctx.fillRect(sm.x - 4, gy - 14, 8, 2);
      ctx.fillRect(sm.x + 2, gy - 12, 2, 3);
    }

    if (sm.stage >= 4) {
      // Shaded orange carrot nose
      ctx.fillStyle = "#f97316";
      ctx.fillRect(sm.x, gy - 16, 4, 1);
      ctx.fillStyle = "#ea580c";
      ctx.fillRect(sm.x + 1, gy - 15, 2, 1);

      // Hat on top
      const hat = sprites.snowmanHats[sm.hatStyle];
      drawSprite(ctx, hat, sm.x, gy - 19, 1);
    }

    ctx.globalAlpha = 1;
  }

  private renderVillager(
    ctx: CanvasRenderingContext2D,
    sim: SnowVillageSimulation,
    v: Villager,
    palette: ScenePalette,
    sprites: SpriteBank
  ): void {
    const bank = sprites.villagers[v.paletteIndex % sprites.villagers.length];
    const f2 = Math.floor(v.animTime) % 2;
    const f4 = Math.floor(v.animTime) % 4;

    let sprite: PixelSprite;
    switch (v.state) {
      case "walk":
      case "fetchSled":
      case "exitOffscreen":
      case "enterFromEdge":
        sprite = bank.walk[f4];
        break;
      case "rollSnowball":
        sprite = bank.roll[f2];
        break;
      case "buildSnowman":
        sprite = bank.build[f2];
        break;
      case "snowballPrep":
        sprite = bank.throw[0];
        break;
      case "snowballThrow":
        sprite = bank.throw[1];
        break;
      case "snowballHit":
        sprite = bank.hit;
        break;
      case "cheer":
        sprite = bank.cheer[f2];
        break;
      case "pullSled":
        sprite = bank.pullSled[f2];
        break;
      case "sledRide":
        sprite = bank.sledSit[f2];
        break;
      default:
        sprite = bank.idle[Math.floor(v.animTime * 0.4) % 2];
        break;
    }

    if (v.state === "pullSled") {
      ctx.fillStyle = palette.wood;
      const sx = Math.round(sim.sled.x);
      const sy = Math.round(sim.sled.y - 3);
      const vx = Math.round(v.x);
      const vy = Math.round(v.y - 8);
      const steps = Math.max(2, Math.abs(vx - sx));
      for (let i = 0; i <= steps; i += 1) {
        const t = i / steps;
        ctx.fillRect(
          Math.round(sx + (vx - sx) * t),
          Math.round(sy + (vy - sy) * t),
          1,
          1
        );
      }
    }

    drawSprite(ctx, sprite, v.x, v.y + 2, v.facing);

    if (v.state === "rollSnowball") {
      const r = Math.max(2, Math.round(v.heldSnowballRadius));
      const bx = Math.round(v.x + v.facing * (6 + r));
      const by = Math.round(getGroundY(bx, sim.metrics) - r);
      ctx.fillStyle = palette.outline;
      ctx.fillRect(bx - r - 1, by - r - 1, r * 2 + 2, r * 2 + 2);
      ctx.fillStyle = palette.snowShadow;
      ctx.fillRect(bx - r, by - r, r * 2, r * 2);
      ctx.fillStyle = palette.snowHighlight;
      ctx.fillRect(bx - r, by - r, Math.max(1, r * 2 - 1), Math.max(1, r * 2 - 1));
    }
  }

  private renderDog(
    ctx: CanvasRenderingContext2D,
    d: Dog,
    sprites: SpriteBank
  ): void {
    const f2 = Math.floor(d.animTime) % 2;
    const f4 = Math.floor(d.animTime) % 4;
    let sprite: PixelSprite;

    if (d.state === "jump" || d.vy < -4) {
      sprite = sprites.dog.jump;
    } else if (d.state === "dig") {
      sprite = sprites.dog.dig[f2];
    } else if (
      d.state === "trot" ||
      d.state === "gallop" ||
      d.state === "chase" ||
      d.state === "exitOffscreen" ||
      d.state === "enterFromEdge"
    ) {
      sprite = sprites.dog.run[f4];
    } else {
      sprite = sprites.dog.wag[f2];
    }

    drawSprite(ctx, sprite, d.x, d.y + 2, d.facing);
  }

  private renderSnowballs(
    ctx: CanvasRenderingContext2D,
    sim: SnowVillageSimulation,
    palette: ScenePalette
  ): void {
    for (const sb of sim.snowballs) {
      const x = Math.round(sb.x);
      const y = Math.round(sb.y);
      ctx.fillStyle = palette.outline;
      ctx.fillRect(x - 2, y - 2, 4, 4);
      ctx.fillStyle = palette.snowShadow;
      ctx.fillRect(x - 1, y - 1, 3, 3);
      ctx.fillStyle = palette.snowHighlight;
      ctx.fillRect(x - 1, y - 1, 2, 2);
    }
  }

  private renderParticles(
    ctx: CanvasRenderingContext2D,
    sim: SnowVillageSimulation
  ): void {
    for (const p of sim.particles) {
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.maxLife));
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  private renderBubbles(
    ctx: CanvasRenderingContext2D,
    sim: SnowVillageSimulation,
    sprites: SpriteBank
  ): void {
    for (const b of sim.bubbles) {
      ctx.globalAlpha = Math.max(0, Math.min(1, b.life / b.maxLife));
      const icon = sprites.icons[b.icon];
      drawSprite(ctx, icon, b.x, b.y, 1);
    }
    ctx.globalAlpha = 1;
  }

  private renderSnowLayer(
    ctx: CanvasRenderingContext2D,
    sim: SnowVillageSimulation,
    layer: 0 | 1 | 2
  ): void {
    ctx.fillStyle =
      layer === 0 ? "#94a3b8" : layer === 1 ? "#dbeafe" : "#ffffff";
    for (const f of sim.snowflakes) {
      if (f.layer !== layer) continue;
      ctx.fillRect(Math.round(f.x), Math.round(f.y), f.size, f.size);
    }
  }
}
