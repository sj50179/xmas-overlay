import type { ScenePalette } from "./palette";
import type { SnowVillageSimulation } from "./simulation";
import {
  playCountdownBeep,
  playDogBark,
  playDudDig,
  playGameCollect,
  playGameHit,
  playGameJump,
  playGameOuch,
  playGameWin,
  playRadarPing,
  playSnowDrop,
} from "./sound";
import { drawSprite, type PixelSprite, type SpriteBank } from "./sprites";

export type GameKind = "none" | "target" | "runner" | "treasure";

export interface GameHudSnapshot {
  kind: GameKind;
  title: string;
  active: boolean;
  finished: boolean;
  won: boolean;
  score: number;
  bestScore: number;
  timeLeft: number;
  lives: number;
  foundCount: number;
  totalCount: number;
  combo: number;
  statusTag: string;
  summary: string;
}

interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface TargetEntity {
  id: number;
  x: number;
  baseY: number;
  y: number;
  vx: number;
  kind: "gift" | "bell" | "snowman" | "coal";
  motion: "peek" | "swoop" | "zigzag" | "drift";
  points: number;
  life: number;
  maxLife: number;
  age: number;
  phase: number;
  doomed: boolean;
}

interface ThrownSnowball {
  startX: number;
  startY: number;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  targetId: number | null;
  progress: number;
  duration: number;
  points: number;
  kind: TargetEntity["kind"] | null;
}

interface RunnerEntity {
  x: number;
  yOffset: number;
  kind: "stump" | "snowPile" | "doubleSnow" | "star" | "gift";
  hit: boolean;
}

interface TreasureSpot {
  x: number;
  kind: "gift" | "ornament" | "star";
  points: number;
  found: boolean;
  revealTimer: number;
  glintTimer: number;
}

interface FlyingTreasure {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  x: number;
  y: number;
  progress: number;
  kind: TreasureSpot["kind"];
}

interface TreeOrnament {
  ox: number;
  oy: number;
  kind: TreasureSpot["kind"];
}

const STORAGE_PREFIX = "agy-xmas-best-";

const PIXEL_GLYPHS: Record<string, string[]> = {
  "0": ["111", "101", "101", "101", "111"],
  "1": ["010", "110", "010", "010", "111"],
  "2": ["111", "001", "111", "100", "111"],
  "3": ["111", "001", "111", "001", "111"],
  "4": ["101", "101", "111", "001", "001"],
  "5": ["111", "100", "111", "001", "111"],
  "6": ["111", "100", "111", "101", "111"],
  "7": ["111", "001", "001", "010", "010"],
  "8": ["111", "101", "111", "101", "111"],
  "9": ["111", "101", "111", "001", "111"],
  A: ["010", "101", "111", "101", "101"],
  E: ["111", "100", "110", "100", "111"],
  F: ["111", "100", "110", "100", "100"],
  G: ["111", "100", "101", "101", "111"],
  O: ["111", "101", "101", "101", "111"],
  R: ["110", "101", "110", "101", "101"],
  S: ["111", "100", "111", "001", "111"],
  V: ["101", "101", "101", "101", "010"],
  W: ["101", "101", "111", "111", "101"],
  X: ["101", "101", "010", "101", "101"],
  "+": ["000", "010", "111", "010", "000"],
  "-": ["000", "000", "111", "000", "000"],
  "!": ["010", "010", "010", "000", "010"],
  " ": ["00", "00", "00", "00", "00"],
};

function drawPixelText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  color: string,
  pixelSize = 1,
  outline = "#090d16"
): void {
  const upper = text.toUpperCase();
  const glyphs = Array.from(upper).map(
    (ch) => PIXEL_GLYPHS[ch] ?? PIXEL_GLYPHS[" "]
  );
  const totalCols =
    glyphs.reduce((acc, g) => acc + g[0].length, 0) +
    Math.max(0, glyphs.length - 1);
  const startX = Math.round(cx - (totalCols * pixelSize) / 2);
  const startY = Math.round(cy - (5 * pixelSize) / 2);

  const drawPass = (ox: number, oy: number, fill: string) => {
    ctx.fillStyle = fill;
    let colOffset = 0;
    for (const g of glyphs) {
      const gw = g[0].length;
      for (let r = 0; r < 5; r += 1) {
        const row = g[r];
        for (let c = 0; c < gw; c += 1) {
          if (row[c] === "1") {
            ctx.fillRect(
              startX + (colOffset + c) * pixelSize + ox,
              startY + r * pixelSize + oy,
              pixelSize,
              pixelSize
            );
          }
        }
      }
      colOffset += gw + 1;
    }
  };

  drawPass(-1, 0, outline);
  drawPass(1, 0, outline);
  drawPass(0, -1, outline);
  drawPass(0, 1, outline);
  drawPass(0, 0, color);
}

function loadBest(kind: GameKind): number {
  if (kind === "none" || typeof window === "undefined") return 0;
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${kind}`);
    const n = raw ? Number(raw) : 0;
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  } catch {
    return 0;
  }
}

function saveBest(kind: GameKind, score: number): void {
  if (kind === "none" || typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      `${STORAGE_PREFIX}${kind}`,
      String(Math.floor(score))
    );
  } catch {
    // Ignore storage errors
  }
}

export class MiniGameController {
  kind: GameKind = "none";
  finished = false;
  won = false;
  score = 0;
  bestScore = 0;
  timeLeft = 0;
  lives = 3;
  combo = 0;
  elapsed = 0;
  statusTag = "";

  hoverX: number | null = null;
  hoverY: number | null = null;

  shakeTimer = 0;
  shakeAmp = 0;
  floatingTexts: FloatingText[] = [];

  private nextId = 1;
  private spawnTimer = 0;

  // Target game
  targets: TargetEntity[] = [];
  targetShots: ThrownSnowball[] = [];
  targetWave: 1 | 2 | 3 = 1;

  // Runner game
  runnerPhase: "intro" | "playing" | "finished" = "intro";
  runnerCountdownStep = 0;
  runnerGoTimer = 0;
  runnerY = 0;
  runnerVy = 0;
  runnerJumps = 0;
  runnerInvuln = 0;
  runnerScoreTick = 0;
  runnerEntities: RunnerEntity[] = [];

  // Treasure hunt
  treasures: TreasureSpot[] = [];
  flyingTreasures: FlyingTreasure[] = [];
  treeOrnaments: TreeOrnament[] = [];
  treasureDogHintCooldown = 2.0;
  treasureRadarCooldown = 0;
  treasureRadarTier = "❄️ 탐색 중";

  get shakeX(): number {
    if (this.shakeTimer <= 0) return 0;
    return Math.round((Math.random() * 2 - 1) * this.shakeAmp);
  }

  get shakeY(): number {
    if (this.shakeTimer <= 0) return 0;
    return Math.round((Math.random() * 2 - 1) * this.shakeAmp);
  }

  setHover(vx: number | null, vy: number | null): void {
    this.hoverX = vx;
    this.hoverY = vy;
  }

  start(kind: GameKind, sim: SnowVillageSimulation): void {
    this.kind = kind;
    this.finished = false;
    this.won = false;
    this.score = 0;
    this.combo = 0;
    this.elapsed = 0;
    this.spawnTimer = 0.25;
    this.bestScore = loadBest(kind);
    this.statusTag = "";
    this.shakeTimer = 0;
    this.shakeAmp = 0;
    this.floatingTexts = [];

    this.targets = [];
    this.targetShots = [];
    this.targetWave = 1;

    this.runnerEntities = [];
    this.runnerPhase = "intro";
    this.runnerCountdownStep = 0;
    this.runnerGoTimer = 0;

    this.treasures = [];
    this.flyingTreasures = [];
    this.treeOrnaments = [];
    this.treasureDogHintCooldown = 1.6;
    this.treasureRadarCooldown = 0;
    this.treasureRadarTier = "❄️ 탐색 중";

    if (kind === "target") {
      this.timeLeft = 30;
      this.statusTag = "Lv.1";
      this.spawnTarget(sim);
      this.spawnTarget(sim);
    } else if (kind === "runner") {
      this.timeLeft = 0;
      this.lives = 3;
      this.runnerY = 0;
      this.runnerVy = 0;
      this.runnerJumps = 0;
      this.runnerInvuln = 0;
      this.runnerScoreTick = 0;
      this.spawnTimer = 0.55;
      this.statusTag = "준비 중";
    } else if (kind === "treasure") {
      this.timeLeft = 40;
      this.initTreasures(sim);
    }
  }

  stop(): void {
    this.kind = "none";
    this.finished = false;
    this.targets = [];
    this.targetShots = [];
    this.runnerEntities = [];
    this.treasures = [];
    this.flyingTreasures = [];
    this.treeOrnaments = [];
    this.floatingTexts = [];
    this.shakeTimer = 0;
  }

  private spawnFloatingText(
    x: number,
    y: number,
    text: string,
    color: string
  ): void {
    this.floatingTexts.push({
      x,
      y,
      vy: -16,
      text,
      color,
      life: 0.85,
      maxLife: 0.85,
    });
  }

  private triggerShake(amp: number, duration = 0.14): void {
    this.shakeAmp = amp;
    this.shakeTimer = duration;
  }

  private addScore(delta: number, gameKind: GameKind): void {
    this.score = Math.max(0, this.score + delta);
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      saveBest(gameKind, this.bestScore);
    }
  }

  private initTreasures(sim: SnowVillageSimulation): void {
    const m = sim.metrics;
    const minX = Math.max(24, m.slopeEndX + 12);
    const maxX = Math.max(minX + 54, Math.min(m.vw - 26, m.treeX - 18));
    const count = 6;
    const step = (maxX - minX) / count;
    const baseKinds: TreasureSpot["kind"][] = [
      "gift",
      "ornament",
      "gift",
      "star",
      "ornament",
      "gift",
    ];
    // Shuffle kinds so the golden star jackpot moves each round
    for (let i = baseKinds.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = baseKinds[i];
      baseKinds[i] = baseKinds[j];
      baseKinds[j] = tmp;
    }

    this.treasures = [];
    for (let i = 0; i < count; i += 1) {
      const jitter = (Math.random() - 0.5) * step * 0.45;
      const x = Math.round(minX + step * (i + 0.5) + jitter);
      const kind = baseKinds[i];
      const points = kind === "star" ? 200 : kind === "ornament" ? 120 : 100;
      this.treasures.push({
        x: Math.max(minX, Math.min(maxX, x)),
        kind,
        points,
        found: false,
        revealTimer: 0,
        glintTimer: Math.random() * 1.4,
      });
    }
  }

  private getTargetWave(): 1 | 2 | 3 {
    if (this.timeLeft <= 10) return 3;
    if (this.timeLeft <= 20) return 2;
    return 1;
  }

  private spawnTarget(sim: SnowVillageSimulation): void {
    const m = sim.metrics;
    const wave = this.getTargetWave();
    const speedScale = wave === 3 ? 1.78 : wave === 2 ? 1.38 : 1.0;

    const minX = Math.max(20, m.slopeEndX + 8);
    const maxX = Math.max(minX + 36, m.vw - 20);

    // Choose target type based on wave
    const roll = Math.random();
    let kind: TargetEntity["kind"];
    if (wave >= 2 && roll < (wave === 3 ? 0.24 : 0.2)) {
      kind = "coal";
    } else if (roll < (wave === 3 ? 0.48 : 0.36)) {
      kind = "bell";
    } else if (roll < 0.72) {
      kind = "gift";
    } else {
      kind = "snowman";
    }

    const fromLeft = Math.random() > 0.5;
    let x = Math.round(minX + Math.random() * (maxX - minX));
    let baseY = sim.getGroundYAt(x);
    let vx = 0;
    let motion: TargetEntity["motion"] = "peek";
    let points = 15;
    let maxLife = 2.4 / Math.sqrt(speedScale);

    if (kind === "gift") {
      motion = "swoop";
      x = fromLeft ? minX : maxX;
      vx = (fromLeft ? 1 : -1) * (34 + Math.random() * 20) * speedScale;
      baseY = Math.max(18, baseY - 20 - Math.random() * Math.min(26, m.vh * 0.26));
      points = 25;
      maxLife = (maxX - minX) / Math.max(24, Math.abs(vx));
    } else if (kind === "bell") {
      motion = "zigzag";
      x = fromLeft ? minX : maxX;
      vx = (fromLeft ? 1 : -1) * (46 + Math.random() * 22) * speedScale;
      baseY = Math.max(16, baseY - 16 - Math.random() * Math.min(24, m.vh * 0.24));
      points = 40;
      maxLife = Math.min(2.6, (maxX - minX) / Math.max(30, Math.abs(vx)));
    } else if (kind === "coal") {
      motion = "drift";
      vx = (fromLeft ? 1 : -1) * (20 + Math.random() * 14) * speedScale;
      baseY = Math.max(18, baseY - 14 - Math.random() * Math.min(24, m.vh * 0.24));
      points = -15;
      maxLife = 2.6;
    } else {
      // snowman peeking up from behind the snow ridge
      motion = "peek";
      vx = (fromLeft ? 1 : -1) * (12 + Math.random() * 10) * speedScale;
      baseY = sim.getGroundYAt(x);
      points = 15;
      maxLife = wave === 3 ? 1.55 : wave === 2 ? 1.9 : 2.35;
    }

    const startY = motion === "peek" ? baseY + 12 : baseY;
    this.targets.push({
      id: this.nextId++,
      x,
      baseY,
      y: startY,
      vx,
      kind,
      motion,
      points,
      life: maxLife,
      maxLife,
      age: 0,
      phase: Math.random() * Math.PI * 2,
      doomed: false,
    });
  }

  handleKeyDown(key: string): boolean {
    if (this.kind !== "runner" || this.finished) return false;
    if (key === " " || key === "ArrowUp" || key === "w" || key === "W") {
      if (this.runnerPhase === "playing") {
        this.jumpRunner();
      }
      return true;
    }
    return false;
  }

  private jumpRunner(): void {
    if (this.runnerPhase !== "playing" || this.runnerJumps >= 2) return;
    this.runnerVy = this.runnerJumps === 0 ? -108 : -94;
    this.runnerJumps += 1;
    playGameJump();
  }

  private resolveTargetShot(
    shot: ThrownSnowball,
    sim: SnowVillageSimulation
  ): void {
    sim.spawnSnowBurst(shot.x, shot.y, 10);

    if (shot.targetId === null) {
      this.combo = 0;
      playSnowDrop();
      return;
    }

    const idx = this.targets.findIndex((t) => t.id === shot.targetId);
    if (idx !== -1) {
      this.targets.splice(idx, 1);
    }

    if (shot.kind === "coal") {
      this.combo = 0;
      this.addScore(-15, "target");
      this.triggerShake(2.2, 0.16);
      this.spawnFloatingText(shot.x, shot.y - 6, "-15", "#f87171");
      playGameOuch();
      return;
    }

    this.combo += 1;
    const comboMult = Math.min(3, 1 + Math.floor((this.combo - 1) / 3));
    const feverMult = this.targetWave === 3 ? 2 : 1;
    const gained = shot.points * comboMult * feverMult;
    this.addScore(gained, "target");
    this.triggerShake(1.4, 0.1);

    sim.spawnSparkles(shot.x, shot.y - 4, 12);
    sim.spawnBubble(
      shot.x,
      shot.y - 14,
      shot.kind === "bell" ? "note" : "heart"
    );
    const label =
      comboMult * feverMult > 1
        ? `+${gained} x${comboMult * feverMult}!`
        : `+${gained}`;
    this.spawnFloatingText(
      shot.x,
      shot.y - 8,
      label,
      shot.kind === "bell" ? "#fde047" : "#bae6fd"
    );
    playGameHit(this.combo);
  }

  handleClick(vx: number, vy: number, sim: SnowVillageSimulation): boolean {
    if (this.kind === "none" || this.finished) return false;

    if (this.kind === "runner") {
      if (this.runnerPhase === "playing") {
        this.jumpRunner();
      }
      return true;
    }

    if (this.kind === "target") {
      const wave = this.getTargetWave();
      let hitTarget: TargetEntity | null = null;
      let bestDist = Infinity;

      for (const t of this.targets) {
        if (t.doomed) continue;
        const hitRadius =
          t.kind === "bell"
            ? 11
            : t.kind === "coal"
              ? 12
              : wave === 3
                ? 12
                : 14;
        const d = Math.hypot(vx - t.x, vy - (t.y - 6));
        if (d <= hitRadius && d < bestDist) {
          bestDist = d;
          hitTarget = t;
        }
      }

      if (hitTarget) {
        hitTarget.doomed = true;
      }

      const startX = sim.metrics.vw * 0.5;
      const startY = sim.metrics.groundBaseY;
      this.targetShots.push({
        startX,
        startY,
        x: startX,
        y: startY,
        targetX: hitTarget ? hitTarget.x : vx,
        targetY: hitTarget ? hitTarget.y - 5 : vy,
        targetId: hitTarget ? hitTarget.id : null,
        progress: 0,
        duration: 0.11,
        points: hitTarget ? hitTarget.points : 0,
        kind: hitTarget ? hitTarget.kind : null,
      });
      return true;
    }

    if (this.kind === "treasure") {
      const m = sim.metrics;
      const cx = Math.max(8, Math.min(m.vw - 8, vx));
      const gy = sim.getGroundYAt(cx);
      sim.spawnSnowBurst(vx, Math.min(vy, gy - 1), 8);

      // Direct puppy to dash where user clicked
      const dog = sim.dogs[0];
      if (dog) {
        dog.targetX = Math.max(12, Math.min(m.vw - 12, vx));
        dog.state = "gallop";
        dog.stateTimer = 1.2;
      }

      const hitSpot = this.treasures.find(
        (t) => !t.found && Math.abs(vx - t.x) <= 15 && vy >= gy - 34
      );

      if (hitSpot) {
        hitSpot.found = true;
        hitSpot.revealTimer = 1.2;
        this.combo += 1;
        const mult = this.combo >= 4 ? 2 : this.combo >= 2 ? 1.5 : 1;
        const gained = Math.round(hitSpot.points * mult);
        this.addScore(gained, "treasure");

        let popup = `+${gained}`;
        if (hitSpot.kind === "star") {
          this.timeLeft = Math.min(60, this.timeLeft + 5);
          popup = `+${gained} +5s!`;
        } else if (mult > 1) {
          popup = `+${gained} x${mult}!`;
        }

        if (dog) {
          dog.x = hitSpot.x;
          dog.state = "dig";
          dog.stateTimer = 0.8;
          sim.spawnBubble(dog.x, dog.y - 16, "heart");
        }

        const spotY = sim.getGroundYAt(hitSpot.x);
        sim.spawnSnowBurst(hitSpot.x, spotY - 2, 14);
        sim.spawnSparkles(hitSpot.x, spotY - 12, 14);
        this.spawnFloatingText(
          hitSpot.x,
          spotY - 14,
          popup,
          hitSpot.kind === "star" ? "#fde047" : "#86efac"
        );
        playGameCollect();

        // Launch found treasure toward the Christmas tree!
        const treeY = sim.getGroundYAt(m.treeX);
        const foundIdx = this.treasures.filter((t) => t.found).length - 1;
        const treeOffsets: Array<[number, number]> = [
          [-3, -10],
          [3, -11],
          [-2, -16],
          [2, -18],
          [0, -24],
          [0, -30],
        ];
        const [ox, oy] = treeOffsets[foundIdx % treeOffsets.length];
        this.flyingTreasures.push({
          startX: hitSpot.x,
          startY: spotY - 6,
          endX: m.treeX + ox,
          endY: treeY + oy,
          x: hitSpot.x,
          y: spotY - 6,
          progress: 0,
          kind: hitSpot.kind,
        });

        if (this.treasures.every((t) => t.found)) {
          const timeBonus = Math.round(this.timeLeft * 12);
          this.addScore(timeBonus, "treasure");
          this.won = true;
          this.finished = true;
          sim.treeGlowTimer = 3.2;
          this.statusTag = "✨ 클리어!";
          playGameWin();
        }
      } else {
        // Dud dig: lose combo & 2 seconds
        this.combo = 0;
        this.timeLeft = Math.max(0, this.timeLeft - 2);
        this.spawnFloatingText(cx, gy - 12, "-2s", "#f87171");
        this.triggerShake(1.3, 0.1);
        playDudDig();

        if (this.timeLeft <= 0) {
          this.finished = true;
          this.won = false;
          playGameOuch();
        }
      }
      return true;
    }

    return false;
  }

  step(dt: number, sim: SnowVillageSimulation): void {
    if (this.kind === "none") return;

    // Step shared juice even briefly on finish
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    }
    for (let i = this.floatingTexts.length - 1; i >= 0; i -= 1) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      ft.y += ft.vy * dt;
      if (ft.life <= 0) {
        this.floatingTexts.splice(i, 1);
      }
    }
    for (let i = this.flyingTreasures.length - 1; i >= 0; i -= 1) {
      const fl = this.flyingTreasures[i];
      fl.progress = Math.min(1, fl.progress + dt * 1.75);
      const t = fl.progress;
      fl.x = fl.startX + (fl.endX - fl.startX) * t;
      fl.y =
        fl.startY + (fl.endY - fl.startY) * t - Math.sin(t * Math.PI) * 18;
      if (Math.random() < dt * 24) {
        sim.spawnSparkles(fl.x, fl.y, 1);
      }
      if (fl.progress >= 1) {
        const m = sim.metrics;
        const treeY = sim.getGroundYAt(m.treeX);
        this.treeOrnaments.push({
          ox: fl.endX - m.treeX,
          oy: fl.endY - treeY,
          kind: fl.kind,
        });
        sim.treeGlowTimer = Math.max(sim.treeGlowTimer, 1.5);
        sim.spawnSparkles(fl.endX, fl.endY, 10);
        this.flyingTreasures.splice(i, 1);
      }
    }

    if (this.finished) return;
    this.elapsed += dt;

    if (this.kind === "target") {
      this.stepTargetGame(dt, sim);
      return;
    }

    if (this.kind === "runner") {
      this.stepRunnerGame(dt, sim);
      return;
    }

    if (this.kind === "treasure") {
      this.stepTreasureGame(dt, sim);
    }
  }

  private stepTargetGame(dt: number, sim: SnowVillageSimulation): void {
    const m = sim.metrics;
    this.timeLeft = Math.max(0, this.timeLeft - dt);

    const wave = this.getTargetWave();
    if (wave !== this.targetWave) {
      this.targetWave = wave;
      if (wave === 2) {
        this.spawnFloatingText(m.vw * 0.5, m.groundBaseY * 0.45, "WAVE 2!", "#fde047");
      } else if (wave === 3) {
        this.spawnFloatingText(m.vw * 0.5, m.groundBaseY * 0.45, "FEVER X2!", "#fb7185");
      }
    }
    this.statusTag = wave === 3 ? "🔥 FEVER" : wave === 2 ? "Lv.2" : "Lv.1";

    // Update thrown snowballs
    for (let i = this.targetShots.length - 1; i >= 0; i -= 1) {
      const s = this.targetShots[i];
      s.progress = Math.min(1, s.progress + dt / s.duration);
      if (s.targetId !== null) {
        const locked = this.targets.find((t) => t.id === s.targetId);
        if (locked) {
          s.targetX = locked.x;
          s.targetY = locked.y - 5;
        }
      }
      const p = s.progress;
      s.x = s.startX + (s.targetX - s.startX) * p;
      s.y =
        s.startY + (s.targetY - s.startY) * p - Math.sin(p * Math.PI) * 10;

      if (s.progress >= 1) {
        this.resolveTargetShot(s, sim);
        this.targetShots.splice(i, 1);
      }
    }

    if (this.timeLeft <= 0) {
      // Resolve any mid-flight hits before ending
      while (this.targetShots.length > 0) {
        const s = this.targetShots.shift()!;
        s.x = s.targetX;
        s.y = s.targetY;
        this.resolveTargetShot(s, sim);
      }
      this.finished = true;
      this.won = this.score > 0;
      if (this.score > this.bestScore) {
        this.bestScore = this.score;
        saveBest("target", this.bestScore);
      }
      playGameWin();
      return;
    }

    const maxTargets = wave === 3 ? 5 : wave === 2 ? 4 : 3;
    const spawnCooldown =
      wave === 3
        ? 0.38 + Math.random() * 0.25
        : wave === 2
          ? 0.52 + Math.random() * 0.35
          : 0.72 + Math.random() * 0.45;

    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && this.targets.length < maxTargets) {
      this.spawnTarget(sim);
      this.spawnTimer = spawnCooldown;
    }

    const minX = Math.max(16, m.slopeEndX + 6);
    const maxX = Math.max(minX + 30, m.vw - 16);

    for (let i = this.targets.length - 1; i >= 0; i -= 1) {
      const t = this.targets[i];
      t.age += dt;
      if (!t.doomed) {
        t.life -= dt;
      }

      if (t.motion === "peek") {
        t.x += t.vx * dt;
        if (t.x < minX || t.x > maxX) t.vx *= -1;
        t.x = Math.max(minX, Math.min(maxX, t.x));
        const gy = sim.getGroundYAt(t.x);
        const riseT = Math.min(1, t.age / 0.25);
        const sinkT = t.doomed ? 1 : Math.min(1, Math.max(0, t.life) / 0.25);
        const pop = Math.min(riseT, sinkT);
        t.y = gy + 12 * (1 - pop) + Math.sin(t.age * 5 + t.phase) * 1.5;
      } else if (t.motion === "swoop") {
        t.x += t.vx * dt;
        t.y = t.baseY + Math.sin(t.age * 4.2 + t.phase) * 5;
      } else if (t.motion === "zigzag") {
        t.x += t.vx * dt;
        t.y =
          t.baseY +
          Math.sin(t.age * 8.2 + t.phase) * 7 +
          Math.cos(t.age * 3.1) * 3;
        if (Math.random() < dt * 10) {
          sim.spawnSparkles(t.x, t.y - 5, 1);
        }
      } else {
        // coal decoy drift
        t.x += t.vx * dt;
        if (t.x < minX || t.x > maxX) t.vx *= -1;
        t.y = t.baseY + Math.sin(t.age * 3.6 + t.phase) * 4;
      }

      if (!t.doomed && (t.life <= 0 || t.x < minX - 18 || t.x > maxX + 18)) {
        this.targets.splice(i, 1);
      }
    }
  }

  private stepRunnerGame(dt: number, sim: SnowVillageSimulation): void {
    const m = sim.metrics;
    const playerX = Math.max(34, Math.round(m.vw * 0.22));

    if (this.runnerPhase === "intro") {
      // Ensure hill slides out & sled glides in cleanly during 3-2-1 countdown
      sim.slideHillOut = true;
      sim.runnerScrollSpeed = 22 * sim.getHillEase();

      if (this.elapsed >= 0.3 && this.runnerCountdownStep < 1) {
        this.runnerCountdownStep = 1; // "3"
        this.statusTag = "준비 3";
        playCountdownBeep(false);
      }
      if (this.elapsed >= 1.05 && this.runnerCountdownStep < 2) {
        this.runnerCountdownStep = 2; // "2"
        this.statusTag = "준비 2";
        playCountdownBeep(false);
      }
      if (this.elapsed >= 1.8 && this.runnerCountdownStep < 3) {
        this.runnerCountdownStep = 3; // "1"
        this.statusTag = "준비 1";
        playCountdownBeep(false);
      }
      if (this.elapsed >= 2.55) {
        this.runnerPhase = "playing";
        this.runnerCountdownStep = 4; // "GO!"
        this.runnerGoTimer = 0.7;
        this.statusTag = "출발!";
        sim.spawnSnowBurst(playerX - 4, sim.getGroundYAt(playerX) - 1, 12);
        playCountdownBeep(true);
      }
      return;
    }

    if (this.runnerGoTimer > 0) {
      this.runnerGoTimer = Math.max(0, this.runnerGoTimer - dt);
    }

    const playElapsed = Math.max(0, this.elapsed - 2.55);
    const speed = Math.min(158, 84 + playElapsed * 1.9);
    sim.runnerScrollSpeed = speed;
    this.statusTag = speed > 130 ? "💨 초고속" : speed > 105 ? "⚡ 가속" : "🛷 질주";

    const playerGroundY = sim.getGroundYAt(playerX);

    if (this.runnerInvuln > 0) {
      this.runnerInvuln = Math.max(0, this.runnerInvuln - dt);
    }

    // Jump physics
    if (this.runnerY < 0 || this.runnerVy < 0) {
      this.runnerVy += 275 * dt;
      this.runnerY += this.runnerVy * dt;
      if (this.runnerY >= 0) {
        this.runnerY = 0;
        this.runnerVy = 0;
        this.runnerJumps = 0;
        sim.spawnSnowBurst(playerX, playerGroundY - 1, 6);
      }
    } else if (Math.random() < dt * 26) {
      // Continuous snow spray behind moving sled
      sim.particles.push({
        x: playerX - 8,
        y: playerGroundY - 1,
        vx: -speed * 0.35 - Math.random() * 14,
        vy: -(8 + Math.random() * 14),
        life: 0.32,
        maxLife: 0.32,
        color: "#ffffff",
        size: 1,
        gravity: 68,
        kind: "spray",
      });
    }

    // Survival points
    this.runnerScoreTick += dt;
    if (this.runnerScoreTick >= 0.3) {
      this.runnerScoreTick -= 0.3;
      this.addScore(1, "runner");
    }

    // Spawn escalating obstacles & collectible arcs
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      const roll = Math.random();
      if (roll < 0.5) {
        const useDouble = playElapsed > 14 && Math.random() < 0.28;
        this.runnerEntities.push({
          x: m.vw + 14,
          yOffset: 0,
          kind: useDouble
            ? "doubleSnow"
            : Math.random() > 0.5
              ? "stump"
              : "snowPile",
          hit: false,
        });
        const gapMin = Math.max(0.7, 1.05 - playElapsed * 0.01);
        this.spawnTimer = gapMin + Math.random() * 0.65;
      } else if (roll < 0.82) {
        // Collectible star arc!
        const arcCount = playElapsed > 8 ? 3 : 2;
        for (let a = 0; a < arcCount; a += 1) {
          this.runnerEntities.push({
            x: m.vw + 14 + a * 13,
            yOffset: -(14 + Math.sin((a / Math.max(1, arcCount - 1)) * Math.PI) * 10),
            kind: "star",
            hit: false,
          });
        }
        this.spawnTimer = 0.85 + Math.random() * 0.5;
      } else {
        this.runnerEntities.push({
          x: m.vw + 14,
          yOffset: -(18 + Math.random() * 14),
          kind: "gift",
          hit: false,
        });
        this.spawnTimer = 0.72 + Math.random() * 0.5;
      }
    }

    const playerTop = playerGroundY + this.runnerY - 12;
    const playerBottom = playerGroundY + this.runnerY;

    for (let i = this.runnerEntities.length - 1; i >= 0; i -= 1) {
      const ent = this.runnerEntities[i];
      ent.x -= speed * dt;
      if (ent.x < -22) {
        this.runnerEntities.splice(i, 1);
        continue;
      }
      if (ent.hit) continue;

      const entGroundY = sim.getGroundYAt(ent.x);
      const entY = entGroundY + ent.yOffset;

      if (ent.kind === "star" || ent.kind === "gift") {
        if (
          Math.abs(ent.x - playerX) <= 10 &&
          entY >= playerTop - 6 &&
          entY <= playerBottom + 4
        ) {
          ent.hit = true;
          const pts = ent.kind === "gift" ? 30 : 10;
          this.addScore(pts, "runner");
          sim.spawnSparkles(ent.x, entY - 4, 8);
          this.spawnFloatingText(
            ent.x,
            entY - 8,
            `+${pts}`,
            ent.kind === "gift" ? "#fda4af" : "#fde047"
          );
          playGameCollect();
          this.runnerEntities.splice(i, 1);
        }
      } else {
        const hitHalfW = ent.kind === "doubleSnow" ? 11 : 8;
        const hitTopOffset = ent.kind === "doubleSnow" ? 8 : 6;
        if (
          this.runnerInvuln <= 0 &&
          Math.abs(ent.x - playerX) <= hitHalfW &&
          playerBottom >= entGroundY - hitTopOffset
        ) {
          ent.hit = true;
          this.lives -= 1;
          this.runnerInvuln = 1.2;
          this.triggerShake(2.4, 0.18);
          sim.spawnSnowBurst(playerX, playerBottom - 2, 12);
          if (this.lives <= 0) {
            this.finished = true;
            this.runnerPhase = "finished";
            this.won = false;
            sim.runnerScrollSpeed = 0;
            playGameOuch();
            return;
          }
          playGameOuch();
        }
      }
    }
  }

  private stepTreasureGame(dt: number, sim: SnowVillageSimulation): void {
    this.timeLeft = Math.max(0, this.timeLeft - dt);
    if (this.timeLeft <= 0) {
      this.finished = true;
      this.won = this.treasures.every((t) => t.found);
      if (this.score > this.bestScore) {
        this.bestScore = this.score;
        saveBest("treasure", this.bestScore);
      }
      if (this.won) {
        playGameWin();
      } else {
        playGameOuch();
      }
      return;
    }

    const remaining = this.treasures.filter((t) => !t.found);

    // Hot & Cold radar based on hover position
    if (this.treasureRadarCooldown > 0) {
      this.treasureRadarCooldown = Math.max(0, this.treasureRadarCooldown - dt);
    }
    if (this.hoverX !== null && remaining.length > 0) {
      const dist = remaining.reduce(
        (minD, t) => Math.min(minD, Math.abs(t.x - this.hoverX!)),
        Infinity
      );
      if (dist <= 12) {
        this.treasureRadarTier = "✨ 바로 여기!";
        if (this.treasureRadarCooldown <= 0) {
          playRadarPing(1.0);
          this.treasureRadarCooldown = 0.42;
        }
      } else if (dist <= 28) {
        this.treasureRadarTier = "🔥 뜨거워요!";
        if (this.treasureRadarCooldown <= 0) {
          playRadarPing(0.65);
          this.treasureRadarCooldown = 0.72;
        }
      } else if (dist <= 54) {
        this.treasureRadarTier = "🌡️ 따뜻해요";
      } else {
        this.treasureRadarTier = "❄️ 차가워요";
      }
    } else {
      this.treasureRadarTier = "❄️ 눈 위를 탐색";
    }
    this.statusTag = this.treasureRadarTier;

    // Periodic playful puppy scent hint (fuzzy ±10px clue)
    const dog = sim.dogs[0];
    this.treasureDogHintCooldown -= dt;
    if (dog && remaining.length > 0 && this.treasureDogHintCooldown <= 0) {
      this.treasureDogHintCooldown = 4.6;
      const nearest = remaining.reduce((best, curr) =>
        Math.abs(curr.x - dog.x) < Math.abs(best.x - dog.x) ? curr : best
      );
      const hintX = Math.max(
        16,
        Math.min(sim.metrics.vw - 16, nearest.x + (Math.random() - 0.5) * 18)
      );
      dog.targetX = hintX;
      dog.state = "gallop";
      dog.stateTimer = 1.4;
      sim.spawnBubble(dog.x, dog.y - 16, "exclaim");
      playDogBark();
    }

    for (const t of this.treasures) {
      if (t.found) {
        if (t.revealTimer > 0) t.revealTimer = Math.max(0, t.revealTimer - dt);
      } else {
        t.glintTimer -= dt;
        if (t.glintTimer <= 0) {
          t.glintTimer = 1.3 + Math.random() * 1.4;
          const gy = sim.getGroundYAt(t.x);
          sim.spawnSparkles(t.x, gy - 3, 2);
        }
      }
    }
  }

  /** Renders parallax forest backdrop behind the snow ridge during Sled Runner. */
  renderBackdrop(
    ctx: CanvasRenderingContext2D,
    sim: SnowVillageSimulation,
    palette: ScenePalette,
    sprites: SpriteBank,
    overlayMode: boolean
  ): void {
    const ease = sim.getHillEase();
    if (ease <= 0.02 || (this.kind !== "runner" && !sim.slideHillOut)) return;

    const m = sim.metrics;
    const prevAlpha = ctx.globalAlpha;

    // Far parallax pines (0.22x speed)
    const farShift = (sim.runnerScroll * 0.22) % 28;
    ctx.globalAlpha = ease * (overlayMode ? 0.42 : 0.85);
    for (let bx = -28; bx < m.vw + 28; bx += 28) {
      const x = Math.round(bx - farShift);
      const idx = Math.floor((bx + sim.runnerScroll * 0.22) / 28);
      const h = 8 + Math.abs((idx * 7) % 6);
      const gy = m.groundBaseY;
      ctx.fillStyle =
        Math.abs(idx) % 2 === 0 ? palette.horizonPine : palette.horizonPineLit;
      for (let row = 0; row < h; row += 1) {
        const halfW = Math.floor(row / 2) + 1;
        ctx.fillRect(x - halfW, gy - h + row, halfW * 2 + 1, 1);
      }
    }

    // Mid parallax winter props (0.55x speed)
    const spacing = 58;
    const scrollMid = sim.runnerScroll * 0.55;
    const firstSlot = Math.floor((scrollMid - 24) / spacing);
    const lastSlot = Math.ceil((scrollMid + m.vw + 24) / spacing);
    ctx.globalAlpha = ease * (overlayMode ? 0.86 : 1);

    for (let slot = firstSlot; slot <= lastSlot; slot += 1) {
      const sx = Math.round(slot * spacing - scrollMid);
      if (sx < -24 || sx > m.vw + 24) continue;
      const gy = sim.getGroundYAt(sx);
      const mod = ((slot % 3) + 3) % 3;
      const sp =
        mod === 0
          ? sprites.game.miniPine
          : mod === 1
            ? sprites.game.signpost
            : palette.timeOfDay === "night"
              ? sprites.lantern
              : sprites.lanternOff;
      drawSprite(ctx, sp, sx, gy + 1, 1);
    }

    ctx.globalAlpha = prevAlpha;
  }

  render(
    ctx: CanvasRenderingContext2D,
    sim: SnowVillageSimulation,
    sprites: SpriteBank
  ): void {
    if (this.kind === "none") return;
    const m = sim.metrics;

    if (this.kind === "target") {
      for (const t of this.targets) {
        const sprite =
          t.kind === "gift"
            ? sprites.game.giftBox
            : t.kind === "bell"
              ? sprites.game.goldenBell
              : t.kind === "coal"
                ? sprites.game.coalDecoy
                : sprites.snowmanStages.stage2;
        drawSprite(ctx, sprite, t.x, t.y, 1);
      }

      // Thrown player snowballs
      for (const s of this.targetShots) {
        const sx = Math.round(s.x);
        const sy = Math.round(s.y);
        ctx.fillStyle = "#090d16";
        ctx.fillRect(sx - 2, sy - 2, 4, 4);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(sx - 1, sy - 1, 2, 2);
      }

      // Crisp pixel crosshair reticle at hover location
      if (!this.finished && this.hoverX !== null && this.hoverY !== null) {
        const rx = Math.round(this.hoverX);
        const ry = Math.round(this.hoverY);
        ctx.fillStyle = this.targetWave === 3 ? "#fda4af" : "#fde047";
        ctx.fillRect(rx - 4, ry, 2, 1);
        ctx.fillRect(rx + 3, ry, 2, 1);
        ctx.fillRect(rx, ry - 4, 1, 2);
        ctx.fillRect(rx, ry + 3, 1, 2);
      }
    } else if (this.kind === "runner") {
      // Speed lines when moving fast
      if (sim.runnerScrollSpeed > 110) {
        const lineAlpha = Math.min(0.45, (sim.runnerScrollSpeed - 110) / 110);
        ctx.globalAlpha = lineAlpha;
        ctx.fillStyle = "#e0f2fe";
        for (let i = 0; i < 4; i += 1) {
          const lx = Math.round(
            ((m.vw + 20) - ((sim.runnerScroll * 1.4 + i * 73) % (m.vw + 30)))
          );
          const ly = 12 + ((i * 19) % Math.max(18, m.groundBaseY - 18));
          ctx.fillRect(lx, ly, 7 + (i % 3) * 3, 1);
        }
        ctx.globalAlpha = 1;
      }

      for (const ent of this.runnerEntities) {
        const gy = sim.getGroundYAt(ent.x);
        if (ent.kind === "doubleSnow") {
          drawSprite(ctx, sprites.game.snowPile, ent.x - 4, gy + 1, 1);
          drawSprite(ctx, sprites.game.snowPile, ent.x + 4, gy - 2, 1);
        } else {
          const sp =
            ent.kind === "stump"
              ? sprites.game.stump
              : ent.kind === "snowPile"
                ? sprites.game.snowPile
                : ent.kind === "star"
                  ? sprites.game.starItem
                  : sprites.game.giftBox;
          drawSprite(ctx, sp, ent.x, gy + ent.yOffset + 1, 1);
        }
      }

      // Draw player sled + villager (glides in smoothly during intro, blinks when invulnerable)
      const targetPlayerX = Math.max(34, Math.round(m.vw * 0.22));
      const introGlide =
        this.runnerPhase === "intro"
          ? Math.min(1, this.elapsed / 0.65)
          : 1;
      const easedGlide = introGlide * (2 - introGlide);
      const playerX =
        this.runnerPhase === "intro"
          ? -14 + (targetPlayerX + 14) * easedGlide
          : targetPlayerX;

      if (
        this.runnerInvuln <= 0 ||
        Math.floor(this.runnerInvuln * 14) % 2 === 0
      ) {
        const py = sim.getGroundYAt(playerX) + this.runnerY;
        drawSprite(ctx, sprites.sled, playerX, py + 1, 1);
        const f2 = Math.floor(this.elapsed * 8) % 2;
        drawSprite(ctx, sprites.villagers[0].sledSit[f2], playerX, py - 2, 1);
      }

      // Crisp 3-2-1-GO! pixel countdown
      const cy = Math.max(18, Math.round(m.groundBaseY * 0.42));
      if (this.runnerPhase === "intro" && this.runnerCountdownStep >= 1) {
        const num = String(4 - this.runnerCountdownStep);
        const col =
          this.runnerCountdownStep === 3
            ? "#fda4af"
            : this.runnerCountdownStep === 2
              ? "#fde047"
              : "#bae6fd";
        drawPixelText(ctx, num, m.vw * 0.5, cy, col, 3);
      } else if (this.runnerGoTimer > 0) {
        drawPixelText(ctx, "GO!", m.vw * 0.5, cy, "#86efac", 3);
      }
    } else if (this.kind === "treasure") {
      // Hover radar ring on snow surface
      if (!this.finished && this.hoverX !== null && this.hoverY !== null) {
        const hx = Math.round(Math.max(8, Math.min(m.vw - 8, this.hoverX)));
        const hy = sim.getGroundYAt(hx);
        const pulse = (Math.sin(this.elapsed * 10) + 1) * 0.5;
        const ringColor = this.treasureRadarTier.startsWith("✨")
          ? "#fde047"
          : this.treasureRadarTier.startsWith("🔥")
            ? "#fb923c"
            : this.treasureRadarTier.startsWith("🌡️")
              ? "#7dd3fc"
              : "#94a3b8";
        ctx.globalAlpha = 0.55 + pulse * 0.35;
        ctx.fillStyle = ringColor;
        const r = this.treasureRadarTier.startsWith("✨") ? 5 : 4;
        ctx.fillRect(hx - r, hy - 1, r * 2 + 1, 1);
        ctx.fillRect(hx - r + 1, hy - 2, 1, 1);
        ctx.fillRect(hx + r - 1, hy - 2, 1, 1);
        ctx.globalAlpha = 1;
      }

      for (const t of this.treasures) {
        const gy = sim.getGroundYAt(t.x);
        if (t.found && t.revealTimer > 0) {
          const lift = Math.min(10, (1.2 - t.revealTimer) * 14);
          const sp =
            t.kind === "gift"
              ? sprites.game.giftBox
              : t.kind === "ornament"
                ? sprites.game.ornament
                : sprites.game.starItem;
          drawSprite(ctx, sp, t.x, gy - lift, 1);
        } else if (!t.found) {
          // Subtle snow-mound bump marker
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(t.x - 2, gy - 1, 4, 1);
        }
      }

      // Flying found treasures arcing toward the Christmas tree
      for (const fl of this.flyingTreasures) {
        const sp =
          fl.kind === "gift"
            ? sprites.game.giftBox
            : fl.kind === "ornament"
              ? sprites.game.ornament
              : sprites.game.starItem;
        drawSprite(ctx, sp, fl.x, fl.y, 1);
      }

      // Ornaments that have landed on the Christmas tree
      if (sim.settings.showTree) {
        const treeY = sim.getGroundYAt(m.treeX);
        for (const orn of this.treeOrnaments) {
          const ox = m.treeX + orn.ox;
          const oy = treeY + orn.oy;
          ctx.fillStyle =
            orn.kind === "star"
              ? "#fde047"
              : orn.kind === "ornament"
                ? "#fb7185"
                : "#38bdf8";
          ctx.fillRect(Math.round(ox) - 1, Math.round(oy) - 1, 2, 2);
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(Math.round(ox) - 1, Math.round(oy) - 1, 1, 1);
        }
      }
    }

    // Shared floating score/status popups
    for (const ft of this.floatingTexts) {
      ctx.globalAlpha = Math.max(0, Math.min(1, ft.life / ft.maxLife));
      drawPixelText(ctx, ft.text, ft.x, ft.y, ft.color, 1);
    }
    ctx.globalAlpha = 1;
  }

  getHudSnapshot(): GameHudSnapshot {
    const titles: Record<GameKind, string> = {
      none: "",
      target: "🎯 눈싸움 타깃",
      runner: "🛷 썰매 점프",
      treasure: "🐾 보물찾기",
    };

    const totalCount = this.treasures.length || 6;
    const foundCount = this.treasures.filter((t) => t.found).length;
    let summary = "";
    if (this.finished) {
      if (this.kind === "treasure") {
        summary = this.won
          ? `보물 ${foundCount}/${totalCount} 모두 찾음! (${this.score}점)`
          : `시간 종료! 보물 ${foundCount}/${totalCount} 찾음 (${this.score}점)`;
      } else {
        summary = `최종 점수: ${this.score}점 (최고 ${this.bestScore}점)`;
      }
    }

    return {
      kind: this.kind,
      title: titles[this.kind],
      active: this.kind !== "none",
      finished: this.finished,
      won: this.won,
      score: this.score,
      bestScore: this.bestScore,
      timeLeft: Math.ceil(this.timeLeft),
      lives: this.lives,
      foundCount,
      totalCount,
      combo: this.combo,
      statusTag: this.statusTag,
      summary,
    };
  }
}
