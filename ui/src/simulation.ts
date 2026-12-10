import { getGroundY, getSlope } from "./terrain";
import type {
  Cloud,
  Dog,
  FloatingBubble,
  Footprint,
  HatStyle,
  Particle,
  SceneMetrics,
  Sled,
  SnowballProjectile,
  Snowflake,
  Snowman,
  Star,
  TriggerEvent,
  VillageSettings,
  Villager,
} from "./types";

const HAT_STYLES: HatStyle[] = ["tophat", "beanie", "bucket"];
const SCARF_COLORS = ["#ef4444", "#38bdf8", "#f59e0b", "#a855f7", "#10b981"];

export class SnowVillageSimulation {
  metrics: SceneMetrics;
  settings: VillageSettings;
  reducedMotion = false;

  villagers: Villager[] = [];
  snowmen: Snowman[] = [];
  snowballs: SnowballProjectile[] = [];
  sled: Sled;
  dogs: Dog[] = [];
  snowflakes: Snowflake[] = [];
  particles: Particle[] = [];
  footprints: Footprint[] = [];
  bubbles: FloatingBubble[] = [];
  stars: Star[] = [];
  clouds: Cloud[] = [];

  time = 0;
  treeGlowTimer = 0;
  hoverX: number | null = null;
  hoverY: number | null = null;
  gameModeActive = false;
  keepDogInGame = false;
  hideVillageProps = false;
  slideHillOut = false;
  hillExitProgress = 0;
  villagePropsAlpha = 1;
  runnerScroll = 0;
  runnerScrollSpeed = 0;
  private nextId = 1;
  private activityTimer = 2.0;

  constructor(metrics: SceneMetrics, settings: VillageSettings) {
    this.metrics = metrics;
    this.settings = { ...settings };
    this.sled = {
      x: Math.round(metrics.slopeEndX + 14),
      y: getGroundY(metrics.slopeEndX + 14, metrics),
      vx: 0,
      facing: 1,
      riderId: null,
      state: "parked",
      cooldown: 1.5,
    };

    this.initStars();
    this.initClouds();
    this.initPopulation();
    this.initSnowflakes();
    this.seedInitialScene();
  }

  private rand(min: number, max: number): number {
    return min + Math.random() * (max - min);
  }

  private randInt(min: number, max: number): number {
    return Math.floor(this.rand(min, max + 1));
  }

  private initStars(): void {
    this.stars = [];
    for (let i = 0; i < 24; i += 1) {
      this.stars.push({
        xFrac: Math.random(),
        yFrac: 0.06 + Math.random() * 0.56,
        phase: Math.random() * Math.PI * 2,
        speed: 0.8 + Math.random() * 1.6,
        bright: Math.random() > 0.65,
      });
    }
  }

  private initClouds(): void {
    const w = this.metrics.vw;
    this.clouds = [
      { x: Math.round(w * 0.18), yFrac: 0.24, speed: 2.2, variant: 0 },
      { x: Math.round(w * 0.58), yFrac: 0.16, speed: 1.5, variant: 1 },
      { x: Math.round(w * 0.84), yFrac: 0.29, speed: 1.9, variant: 0 },
    ];
  }

  private initPopulation(): void {
    const m = this.metrics;
    const flatStart = m.slopeEndX + 14;
    const flatEnd = Math.max(flatStart + 28, m.vw - 16);

    this.villagers = [];
    for (let i = 0; i < this.settings.villagerCount; i += 1) {
      const x = this.rand(flatStart, flatEnd);
      this.villagers.push({
        id: this.nextId++,
        x,
        y: getGroundY(x, m),
        vx: 0,
        vy: 0,
        facing: Math.random() > 0.5 ? 1 : -1,
        paletteIndex: i % 4,
        state: "idle",
        stateTimer: this.rand(0.4, 2.2),
        animTime: Math.random() * 4,
        targetX: x,
        targetId: null,
        heldSnowballRadius: 0,
        volleysLeft: 0,
        cooldown: this.rand(0.5, 2.5),
      });
    }

    this.syncDogs();
  }

  private syncDogs(): void {
    const m = this.metrics;
    while (this.dogs.length < this.settings.dogCount) {
      const x = this.rand(m.slopeEndX + 8, m.vw - 20);
      this.dogs.push({
        id: this.nextId++,
        x,
        y: getGroundY(x, m),
        vx: 0,
        vy: 0,
        facing: Math.random() > 0.5 ? 1 : -1,
        state: "trot",
        stateTimer: this.rand(1, 2.5),
        animTime: Math.random() * 3,
        targetX: this.rand(m.crestX + 12, m.vw - 20),
        zoomiesTimer: 0,
        cooldown: 1.0,
      });
    }
    if (this.dogs.length > this.settings.dogCount) {
      this.dogs.length = this.settings.dogCount;
    }
  }

  private seedInitialScene(): void {
    const m = this.metrics;
    const smX = Math.round(
      Math.min(m.vw - 32, Math.max(m.slopeEndX + 32, m.vw * 0.56))
    );
    this.snowmen.push({
      id: this.nextId++,
      x: smX,
      stage: 4,
      progress: 1,
      hatStyle: "tophat",
      scarfColor: SCARF_COLORS[0],
      age: 0,
      sparkleTimer: 0,
      melting: false,
      alpha: 1,
    });

    if (this.villagers.length >= 1) {
      const sledder = this.villagers[0];
      sledder.x = this.sled.x + 10;
      sledder.y = getGroundY(sledder.x, m);
      this.assignSledRun(sledder);
    }

    if (this.villagers.length >= 3) {
      this.startSnowballDuel(this.villagers[1], this.villagers[2]);
    }
  }

  private targetSnowflakeCount(): number {
    const areaFactor = Math.max(0.6, (this.metrics.vw * this.metrics.vh) / 26000);
    const base =
      this.settings.snowIntensity === "light"
        ? 28
        : this.settings.snowIntensity === "blizzard"
          ? 125
          : 64;
    return Math.round(base * areaFactor * (this.reducedMotion ? 0.65 : 1));
  }

  private initSnowflakes(): void {
    const count = this.targetSnowflakeCount();
    this.snowflakes = [];
    for (let i = 0; i < count; i += 1) {
      this.snowflakes.push(this.createSnowflake(true));
    }
  }

  private createSnowflake(randomY: boolean): Snowflake {
    const layer = (Math.random() < 0.45 ? 0 : Math.random() < 0.7 ? 1 : 2) as
      | 0
      | 1
      | 2;
    const speedBase = layer === 0 ? 9 : layer === 1 ? 15 : 22;
    const blizzardBoost = this.settings.snowIntensity === "blizzard" ? 1.7 : 1;
    return {
      x: Math.random() * this.metrics.vw,
      y: randomY ? Math.random() * this.metrics.vh : -2,
      vy: (speedBase + Math.random() * 6) * blizzardBoost,
      vx:
        (this.settings.snowIntensity === "blizzard" ? -14 : -3) +
        (Math.random() - 0.5) * 5,
      layer,
      phase: Math.random() * Math.PI * 2,
      size: layer === 2 && Math.random() > 0.55 ? 2 : 1,
    };
  }

  updateSettings(next: Partial<VillageSettings>): void {
    const prevIntensity = this.settings.snowIntensity;
    const prevDogs = this.settings.dogCount;
    const prevVillagers = this.settings.villagerCount;

    this.settings = { ...this.settings, ...next };

    if (prevIntensity !== this.settings.snowIntensity) {
      this.syncSnowflakeCount();
    }
    if (prevDogs !== this.settings.dogCount) {
      this.syncDogs();
    }
    if (prevVillagers !== this.settings.villagerCount) {
      while (this.villagers.length < this.settings.villagerCount) {
        const x = this.rand(this.metrics.slopeEndX + 14, this.metrics.vw - 16);
        this.villagers.push({
          id: this.nextId++,
          x,
          y: getGroundY(x, this.metrics),
          vx: 0,
          vy: 0,
          facing: 1,
          paletteIndex: this.villagers.length % 4,
          state: "idle",
          stateTimer: 1,
          animTime: 0,
          targetX: x,
          targetId: null,
          heldSnowballRadius: 0,
          volleysLeft: 0,
          cooldown: 1,
        });
      }
      if (this.villagers.length > this.settings.villagerCount) {
        this.villagers.length = this.settings.villagerCount;
      }
    }
  }

  private syncSnowflakeCount(): void {
    const desired = this.targetSnowflakeCount();
    while (this.snowflakes.length < desired) {
      this.snowflakes.push(this.createSnowflake(true));
    }
    if (this.snowflakes.length > desired) {
      this.snowflakes.length = desired;
    }
  }

  resize(nextMetrics: SceneMetrics): void {
    const prevW = this.metrics.vw || nextMetrics.vw;
    const ratio = nextMetrics.vw / prevW;
    this.metrics = nextMetrics;

    for (const v of this.villagers) {
      if (v.state === "exitOffscreen" || v.x < 0 || v.x > prevW) {
        v.x = v.x < prevW * 0.5 ? -22 : nextMetrics.vw + 22;
        v.targetX = v.state === "exitOffscreen" ? v.x : this.clampX(v.targetX * ratio);
        v.y = this.getGroundYAt(this.clampX(v.x, 2));
      } else {
        v.x = this.clampX(v.x * ratio);
        v.targetX = this.clampX(v.targetX * ratio);
        v.y = this.getGroundYAt(v.x);
      }
    }
    for (const sm of this.snowmen) {
      sm.x = this.clampX(sm.x * ratio, nextMetrics.slopeEndX + 14);
    }
    for (const d of this.dogs) {
      if (d.state === "exitOffscreen" || d.x < 0 || d.x > prevW) {
        d.x = d.x < prevW * 0.5 ? -22 : nextMetrics.vw + 22;
        d.targetX = d.state === "exitOffscreen" ? d.x : this.clampX(d.targetX * ratio);
        d.y = this.getGroundYAt(this.clampX(d.x, 2));
      } else {
        d.x = this.clampX(d.x * ratio);
        d.targetX = this.clampX(d.targetX * ratio);
        d.y = this.getGroundYAt(d.x);
      }
    }
    this.sled.x = this.clampX(this.sled.x * ratio);
    this.sled.y = this.getGroundYAt(this.sled.x);
    for (const c of this.clouds) {
      c.x *= ratio;
    }
    this.syncSnowflakeCount();
  }

  getHillEase(): number {
    const p = Math.max(0, Math.min(1, this.hillExitProgress));
    return p * p * (3 - 2 * p);
  }

  getHillShiftX(): number {
    return this.getHillEase() * (this.metrics.slopeEndX + 32);
  }

  getGroundYAt(x: number): number {
    const cx = Math.max(2, Math.min(this.metrics.vw - 2, x));
    return getGroundY(cx, this.metrics, this.getHillShiftX(), this.runnerScroll);
  }

  enterGameMode(kind: "target" | "runner" | "treasure"): void {
    const m = this.metrics;
    this.gameModeActive = true;
    this.keepDogInGame = kind === "treasure";
    this.hideVillageProps = kind === "runner" || kind === "target";
    this.slideHillOut = kind === "runner";
    if (!this.slideHillOut) {
      this.runnerScrollSpeed = 0;
    }
    this.snowballs = [];

    this.sled.riderId = null;
    this.sled.state = "parked";
    this.sled.vx = 0;
    this.sled.x = Math.round(m.slopeEndX + 14);
    this.sled.y = this.getGroundYAt(this.sled.x);

    for (const v of this.villagers) {
      v.state = "exitOffscreen";
      const goLeft = v.x < m.vw * 0.5;
      v.targetX = goLeft ? -22 : m.vw + 22;
      v.facing = goLeft ? -1 : 1;
      v.targetId = null;
      v.heldSnowballRadius = 0;
      v.volleysLeft = 0;
      v.vy = 0;
    }

    for (const d of this.dogs) {
      d.zoomiesTimer = 0;
      if (!this.keepDogInGame) {
        d.state = "exitOffscreen";
        const goLeft = d.x < m.vw * 0.5;
        d.targetX = goLeft ? -22 : m.vw + 22;
        d.facing = goLeft ? -1 : 1;
      } else if (d.state === "exitOffscreen" || d.x < 4 || d.x > m.vw - 4) {
        d.state = "enterFromEdge";
        d.targetX = this.clampX(m.slopeEndX + 36);
        d.facing = d.targetX >= d.x ? 1 : -1;
      }
    }
  }

  exitGameMode(): void {
    const m = this.metrics;
    this.gameModeActive = false;
    this.keepDogInGame = false;
    this.hideVillageProps = false;
    this.slideHillOut = false;
    this.runnerScrollSpeed = 0;
    this.activityTimer = 2.2;

    const minX = m.slopeEndX + 14;
    const maxX = Math.max(minX + 24, m.vw - 18);
    const count = Math.max(1, this.villagers.length);

    this.villagers.forEach((v, idx) => {
      const sideLeft = v.x < m.vw * 0.5;
      if (v.x >= -6 && v.x <= m.vw + 6 && v.state !== "exitOffscreen") {
        // Already inside; walk peacefully
      } else {
        v.x = sideLeft ? -12 - (idx % 3) * 7 : m.vw + 12 + (idx % 3) * 7;
      }
      const slot = minX + ((maxX - minX) * (idx + 0.5)) / count;
      v.targetX = this.clampX(slot + this.rand(-8, 8), minX);
      v.state = "enterFromEdge";
      v.facing = v.targetX >= v.x ? 1 : -1;
      v.targetId = null;
      v.heldSnowballRadius = 0;
      v.volleysLeft = 0;
      v.vy = 0;
    });

    this.dogs.forEach((d, idx) => {
      if (d.state === "exitOffscreen" || d.x < 0 || d.x > m.vw) {
        d.x = d.x < m.vw * 0.5 ? -14 - idx * 8 : m.vw + 14 + idx * 8;
        d.targetX = this.clampX(this.rand(m.slopeEndX + 20, m.vw - 24));
        d.state = "enterFromEdge";
        d.facing = d.targetX >= d.x ? 1 : -1;
      } else {
        d.state = "wag";
        d.stateTimer = 1.0;
      }
    });
  }

  private clampX(x: number, minX = 12): number {
    return Math.max(minX, Math.min(this.metrics.vw - 12, x));
  }

  setHover(vx: number | null, vy: number | null): void {
    this.hoverX = vx;
    this.hoverY = vy;
  }

  handleClick(vx: number, vy: number): string {
    // 1. Check dog click -> happy hop + zoomies!
    for (const d of this.dogs) {
      if (Math.hypot(vx - d.x, vy - (d.y - 6)) <= 15) {
        d.zoomiesTimer = 4.5;
        d.state = "jump";
        d.vy = -48;
        d.stateTimer = 0.45;
        this.spawnBubble(d.x, d.y - 16, "heart");
        this.spawnSnowBurst(d.x, d.y - 2, 10);
        return "dog";
      }
    }

    // 2. Check snowman click -> swap hat + sparkle!
    for (const sm of this.snowmen) {
      const sy = getGroundY(sm.x, this.metrics) - 10;
      if (Math.hypot(vx - sm.x, vy - sy) <= 15 && sm.stage >= 3) {
        const idx = HAT_STYLES.indexOf(sm.hatStyle);
        sm.hatStyle = HAT_STYLES[(idx + 1) % HAT_STYLES.length];
        this.spawnSparkles(sm.x, sy - 8, 10);
        this.spawnBubble(sm.x, sy - 16, "note");
        return "snowman";
      }
    }

    // 3. Check villager click -> cheer + hop!
    for (const v of this.villagers) {
      if (Math.hypot(vx - v.x, vy - (v.y - 9)) <= 14) {
        if (
          v.state !== "sledRide" &&
          v.state !== "pullSled" &&
          v.state !== "fetchSled"
        ) {
          v.state = "cheer";
          v.stateTimer = 1.1;
          v.vy = -30;
          this.spawnBubble(v.x, v.y - 22, "exclaim");
          this.spawnSnowBurst(v.x, v.y - 2, 8);
        }
        return "villager";
      }
    }

    // 4. Check Christmas tree click -> bright star & bulb glow burst!
    if (this.settings.showTree) {
      const treeBaseY = getGroundY(this.metrics.treeX, this.metrics);
      if (
        Math.abs(vx - this.metrics.treeX) <= 14 &&
        vy >= treeBaseY - 35 &&
        vy <= treeBaseY + 2
      ) {
        this.treeGlowTimer = 1.6;
        this.spawnSparkles(this.metrics.treeX, treeBaseY - 29, 14);
        this.spawnBubble(this.metrics.treeX, treeBaseY - 35, "note");
        return "tree";
      }
    }

    // 5. Click on sled slope -> launch sled!
    if (vx <= this.metrics.slopeEndX + 10) {
      this.triggerEvent("sled");
      return "sled";
    }

    // 6. Click anywhere else -> toss a playful snowball down onto the snow!
    const targetX = this.clampX(vx);
    const startY = Math.max(4, Math.min(vy, getGroundY(targetX, this.metrics) - 20));
    this.snowballs.push({
      id: this.nextId++,
      x: targetX,
      y: startY,
      vx: (Math.random() - 0.5) * 16,
      vy: 20,
      ownerId: -1,
      targetId: null,
      fromUser: true,
      trailTimer: 0,
    });

    if (this.dogs.length > 0) {
      const d = this.dogs[0];
      d.targetX = targetX;
      d.state = "gallop";
      d.stateTimer = 2.0;
    }

    return "snowball";
  }

  triggerEvent(event: TriggerEvent): void {
    switch (event) {
      case "snowman": {
        const builder = this.findAvailableVillager();
        if (builder) {
          this.assignSnowmanBuild(builder);
        }
        break;
      }
      case "snowball_fight": {
        const free = this.villagers.filter(
          (v) =>
            v.state === "idle" ||
            v.state === "walk" ||
            v.state === "cheer"
        );
        if (free.length >= 2) {
          this.startSnowballDuel(free[0], free[1]);
        } else if (this.villagers.length >= 2) {
          const a = this.villagers.find((v) => v.id !== this.sled.riderId);
          const b = this.villagers.find(
            (v) => v.id !== this.sled.riderId && v.id !== a?.id
          );
          if (a && b) this.startSnowballDuel(a, b);
        }
        break;
      }
      case "sled": {
        if (this.sled.state === "parked") {
          const alreadyFetching = this.villagers.some(
            (v) => v.state === "fetchSled" && v.id === this.sled.riderId
          );
          if (alreadyFetching) {
            const fetcher = this.villagers.find(
              (v) => v.id === this.sled.riderId
            );
            if (fetcher) {
              fetcher.x = this.sled.x + 6;
              fetcher.y = getGroundY(fetcher.x, this.metrics);
            }
          } else {
            const rider = this.findAvailableVillager(this.sled.x);
            if (rider) {
              this.assignSledRun(rider);
            }
          }
        } else if (this.sled.state === "pulled" && this.sled.riderId !== null) {
          const rider = this.villagers.find((v) => v.id === this.sled.riderId);
          if (rider) {
            rider.x = this.metrics.crestX + 4;
            rider.y = getGroundY(rider.x, this.metrics);
          }
        }
        break;
      }
      case "dog_zoomies": {
        for (const d of this.dogs) {
          d.zoomiesTimer = 5.5;
          d.state = "gallop";
          d.stateTimer = 2.5;
          d.targetX =
            d.x < this.metrics.vw * 0.5
              ? this.metrics.vw - 22
              : this.metrics.crestX + 10;
          this.spawnBubble(d.x, d.y - 16, "bark");
          this.spawnSnowBurst(d.x, d.y, 8);
        }
        break;
      }
    }
  }

  private findAvailableVillager(preferNearX?: number): Villager | undefined {
    const idle = this.villagers.filter(
      (v) => v.state === "idle" || v.state === "walk"
    );
    if (idle.length > 0) {
      if (preferNearX !== undefined) {
        return idle.reduce((best, curr) =>
          Math.abs(curr.x - preferNearX) < Math.abs(best.x - preferNearX)
            ? curr
            : best
        );
      }
      return idle[this.randInt(0, idle.length - 1)];
    }
    return this.villagers.find(
      (v) =>
        v.state !== "sledRide" &&
        v.state !== "pullSled" &&
        v.state !== "fetchSled"
    );
  }

  private findOpenSnowmanX(): number {
    const m = this.metrics;
    const minX = m.slopeEndX + 18;
    const maxX = Math.max(minX + 20, m.vw - 30);

    for (let attempt = 0; attempt < 12; attempt += 1) {
      const candidate = Math.round(this.rand(minX, maxX));
      const tooCloseToSnowman = this.snowmen.some(
        (s) => Math.abs(s.x - candidate) < 28
      );
      const tooCloseToTree =
        this.settings.showTree && Math.abs(candidate - m.treeX) < 24;
      if (!tooCloseToSnowman && !tooCloseToTree) {
        return candidate;
      }
    }
    return Math.round(this.rand(minX, maxX));
  }

  private assignSnowmanBuild(v: Villager): void {
    const activeSnowmen = this.snowmen.filter((s) => !s.melting);
    if (activeSnowmen.length >= 3) {
      activeSnowmen[0].melting = true;
    }

    const spotX = this.findOpenSnowmanX();
    v.state = "rollSnowball";
    v.targetX = spotX;
    v.heldSnowballRadius = 1.5;
    v.stateTimer = 8;
    v.targetId = null;
  }

  private startSnowballDuel(a: Villager, b: Villager): void {
    const m = this.metrics;
    const mid = Math.max(
      m.slopeEndX + 34,
      Math.min(m.vw - 38, (a.x + b.x) * 0.5)
    );
    const sep = this.rand(32, 52);
    a.targetX = this.clampX(mid - sep * 0.5, m.slopeEndX + 14);
    b.targetX = this.clampX(mid + sep * 0.5, m.slopeEndX + 24);

    a.state = "snowballPrep";
    a.targetId = b.id;
    a.volleysLeft = this.randInt(2, 4);
    a.stateTimer = 0.65;

    b.state = "snowballPrep";
    b.targetId = a.id;
    b.volleysLeft = this.randInt(2, 4);
    b.stateTimer = 1.05;
  }

  private assignSledRun(v: Villager): void {
    this.sled.riderId = v.id;
    if (Math.abs(v.x - this.sled.x) > 10) {
      this.sled.state = "parked";
      v.state = "fetchSled";
      v.targetX = this.sled.x;
      v.stateTimer = 10;
    } else {
      this.sled.state = "pulled";
      v.state = "pullSled";
      v.targetX = this.metrics.crestX + 4;
      v.stateTimer = 10;
    }
  }

  step(rawDt: number): void {
    if (this.settings.paused) return;

    const dt =
      Math.min(0.05, Math.max(0.001, rawDt)) * (this.reducedMotion ? 0.55 : 1);
    this.time += dt;
    if (this.treeGlowTimer > 0) {
      this.treeGlowTimer = Math.max(0, this.treeGlowTimer - dt);
    }

    const hillTarget = this.slideHillOut ? 1 : 0;
    if (this.hillExitProgress < hillTarget) {
      this.hillExitProgress = Math.min(1, this.hillExitProgress + dt * 1.35);
    } else if (this.hillExitProgress > hillTarget) {
      this.hillExitProgress = Math.max(0, this.hillExitProgress - dt * 1.35);
    }

    const propsTarget = this.hideVillageProps ? 0 : 1;
    if (this.villagePropsAlpha < propsTarget) {
      this.villagePropsAlpha = Math.min(1, this.villagePropsAlpha + dt * 2.8);
    } else if (this.villagePropsAlpha > propsTarget) {
      this.villagePropsAlpha = Math.max(0, this.villagePropsAlpha - dt * 2.8);
    }

    if (!this.slideHillOut && this.runnerScrollSpeed > 0) {
      this.runnerScrollSpeed = Math.max(0, this.runnerScrollSpeed - dt * 160);
    }
    if (this.runnerScrollSpeed > 0) {
      this.runnerScroll += this.runnerScrollSpeed * dt;
    }

    this.stepSnowflakes(dt);
    this.stepClouds(dt);
    this.stepSnowmen(dt);
    this.stepSled(dt);
    this.stepVillagers(dt);
    this.stepSnowballs(dt);
    this.stepDogs(dt);
    this.stepParticles(dt);
    this.stepFootprints(dt);
    this.stepBubbles(dt);
    this.stepActivityDirector(dt);
  }

  private stepActivityDirector(dt: number): void {
    if (
      this.gameModeActive ||
      this.villagers.some(
        (v) => v.state === "exitOffscreen" || v.state === "enterFromEdge"
      )
    ) {
      return;
    }
    this.activityTimer -= dt;
    if (this.activityTimer > 0) return;
    this.activityTimer = this.rand(2.4, 4.2);

    const isSomeoneBuilding = this.villagers.some(
      (v) => v.state === "rollSnowball" || v.state === "buildSnowman"
    );
    const isSnowballFight = this.villagers.some(
      (v) => v.state === "snowballPrep" || v.state === "snowballThrow"
    );

    const isSledBusy =
      this.sled.state !== "parked" ||
      this.villagers.some((v) => v.state === "fetchSled");

    if (!isSledBusy && this.sled.cooldown <= 0) {
      const rider = this.findAvailableVillager(this.sled.x);
      if (rider) {
        this.assignSledRun(rider);
        return;
      }
    }

    if (!isSomeoneBuilding && this.snowmen.filter((s) => !s.melting).length < 3) {
      const builder = this.findAvailableVillager();
      if (builder) {
        this.assignSnowmanBuild(builder);
        return;
      }
    }

    if (!isSnowballFight) {
      const free = this.villagers.filter(
        (v) => v.state === "idle" || v.state === "walk"
      );
      if (free.length >= 2) {
        this.startSnowballDuel(free[0], free[1]);
      }
    }
  }

  private stepSnowflakes(dt: number): void {
    const m = this.metrics;
    const windJitter = Math.sin(this.time * 0.9) * 3.0;
    for (let i = 0; i < this.snowflakes.length; i += 1) {
      const f = this.snowflakes[i];
      const runnerWind =
        -this.runnerScrollSpeed *
        (f.layer === 0 ? 0.25 : f.layer === 1 ? 0.5 : 0.8);
      f.y += f.vy * dt;
      f.x +=
        (f.vx + runnerWind + windJitter + Math.sin(this.time * 2 + f.phase) * 3.5) *
        dt;

      if (f.x < -2) f.x += m.vw + 4;
      if (f.x > m.vw + 2) f.x -= m.vw + 4;

      const ground = this.getGroundYAt(f.x);
      if (f.y >= ground) {
        this.snowflakes[i] = this.createSnowflake(false);
      }
    }
  }

  private stepClouds(dt: number): void {
    const wrapLimit = this.metrics.vw + 28;
    for (const c of this.clouds) {
      c.x += c.speed * dt;
      if (c.x > wrapLimit) {
        c.x = -28;
      }
    }
  }

  private stepSnowmen(dt: number): void {
    for (let i = this.snowmen.length - 1; i >= 0; i -= 1) {
      const sm = this.snowmen[i];
      sm.age += dt;
      if (sm.sparkleTimer > 0) {
        sm.sparkleTimer -= dt;
      }
      if (sm.melting) {
        sm.alpha -= dt * 0.55;
        if (Math.random() < dt * 4) {
          this.spawnSparkles(sm.x, getGroundY(sm.x, this.metrics) - 8, 1);
        }
        if (sm.alpha <= 0) {
          this.snowmen.splice(i, 1);
        }
      }
    }
  }

  private stepSled(dt: number): void {
    const m = this.metrics;
    if (this.sled.cooldown > 0) {
      this.sled.cooldown -= dt;
    }

    if (this.sled.state === "riding") {
      const onHill = this.sled.x < m.slopeEndX;
      const slope = getSlope(this.sled.x, m);
      const accel = onHill ? Math.max(26, slope * 185 + 32) : -18;
      this.sled.vx = Math.max(
        onHill ? 24 : 8,
        Math.min(95, this.sled.vx + accel * dt)
      );
      this.sled.x += this.sled.vx * dt;
      this.sled.y = getGroundY(this.sled.x, m);
      this.sled.facing = 1;

      if (Math.random() < dt * 28) {
        this.particles.push({
          x: this.sled.x - 6,
          y: this.sled.y - 1,
          vx: -this.sled.vx * 0.25 + this.rand(-10, 4),
          vy: this.rand(-20, -6),
          life: 0.45,
          maxLife: 0.45,
          color: "#ffffff",
          size: 1,
          gravity: 60,
          kind: "spray",
        });
      }

      if (Math.random() < dt * 18) {
        this.footprints.push({
          x: this.sled.x - 4,
          y: this.sled.y,
          life: 4.5,
          maxLife: 4.5,
          width: 5,
        });
      }

      const rider = this.villagers.find((v) => v.id === this.sled.riderId);
      if (rider) {
        rider.x = this.sled.x;
        rider.y = this.sled.y - 4;
        rider.facing = 1;
        rider.animTime += dt * 8;
      }

      const stopX = Math.min(m.vw - 24, m.slopeEndX + Math.min(190, m.vw * 0.36));
      if (
        !onHill &&
        this.sled.x > m.slopeEndX + 14 &&
        (this.sled.x >= stopX || this.sled.vx <= 10)
      ) {
        if (rider) {
          rider.state = "cheer";
          rider.stateTimer = 1.2;
          rider.vy = -26;
          rider.y = getGroundY(rider.x, m);
          this.spawnBubble(rider.x, rider.y - 22, "note");
        }
        this.sled.state = "parked";
        this.sled.riderId = null;
        this.sled.vx = 0;
        this.sled.cooldown = 3.2;
      }
    } else if (this.sled.state === "parked") {
      this.sled.y = getGroundY(this.sled.x, m);
    }
  }

  private stepVillagers(dt: number): void {
    const m = this.metrics;
    for (const v of this.villagers) {
      const strideRate =
        v.state === "exitOffscreen" || v.state === "enterFromEdge" ? 10 : 6;
      v.animTime += dt * strideRate;
      if (v.cooldown > 0) v.cooldown -= dt;

      const groundY =
        v.state === "sledRide"
          ? this.getGroundYAt(v.x) - 4
          : this.getGroundYAt(v.x);
      if (v.y < groundY || v.vy < 0) {
        v.vy += 130 * dt;
        v.y += v.vy * dt;
        if (v.y >= groundY) {
          v.y = groundY;
          v.vy = 0;
        }
      } else {
        v.y = groundY;
      }

      switch (v.state) {
        case "idle": {
          v.stateTimer -= dt;
          if (v.stateTimer <= 0) {
            v.state = "walk";
            v.targetX = this.rand(m.slopeEndX + 10, m.vw - 14);
            v.stateTimer = this.rand(2.0, 4.5);
          }
          break;
        }

        case "walk": {
          const dx = v.targetX - v.x;
          if (Math.abs(dx) < 2.5) {
            v.state = "idle";
            v.stateTimer = this.rand(0.8, 2.2);
          } else {
            v.facing = dx > 0 ? 1 : -1;
            v.x = this.clampX(v.x + v.facing * 22 * dt);
            if (Math.random() < dt * 5) {
              this.footprints.push({
                x: v.x,
                y: getGroundY(v.x, m),
                life: 3.5,
                maxLife: 3.5,
                width: 2,
              });
            }
          }
          break;
        }

        case "rollSnowball": {
          const dx = v.targetX - v.x;
          v.heldSnowballRadius = Math.min(4.2, v.heldSnowballRadius + dt * 0.9);
          if (Math.abs(dx) < 3.5) {
            const sm: Snowman = {
              id: this.nextId++,
              x: Math.round(v.targetX),
              stage: 1,
              progress: 0,
              hatStyle: HAT_STYLES[this.randInt(0, HAT_STYLES.length - 1)],
              scarfColor: SCARF_COLORS[this.randInt(0, SCARF_COLORS.length - 1)],
              age: 0,
              sparkleTimer: 0,
              melting: false,
              alpha: 1,
            };
            this.snowmen.push(sm);
            v.targetId = sm.id;
            v.state = "buildSnowman";
            v.stateTimer = 4.5;
            v.heldSnowballRadius = 0;
            this.spawnSnowBurst(sm.x, getGroundY(sm.x, m) - 3, 8);
          } else {
            v.facing = dx > 0 ? 1 : -1;
            v.x = this.clampX(v.x + v.facing * 18 * dt, m.slopeEndX + 10);
            if (Math.random() < dt * 7) {
              this.footprints.push({
                x: v.x + v.facing * 5,
                y: getGroundY(v.x, m),
                life: 4.0,
                maxLife: 4.0,
                width: 3,
              });
            }
          }
          break;
        }

        case "buildSnowman": {
          const sm = this.snowmen.find((s) => s.id === v.targetId);
          if (!sm || sm.melting) {
            v.state = "idle";
            v.stateTimer = 1;
            break;
          }
          v.facing = sm.x >= v.x ? 1 : -1;
          sm.progress += dt * 0.95;
          if (sm.progress >= 1 && sm.stage < 4) {
            sm.progress = 0;
            sm.stage = (sm.stage + 1) as 1 | 2 | 3 | 4;
            this.spawnSnowBurst(sm.x, getGroundY(sm.x, m) - sm.stage * 4, 8);
            if (sm.stage === 4) {
              sm.sparkleTimer = 2.0;
              this.spawnSparkles(sm.x, getGroundY(sm.x, m) - 14, 12);
              v.state = "cheer";
              v.stateTimer = 1.4;
              v.vy = -26;
              this.spawnBubble(v.x, v.y - 22, "heart");
            }
          }
          break;
        }

        case "snowballPrep": {
          const target = this.villagers.find((o) => o.id === v.targetId);
          if (!target) {
            v.state = "idle";
            v.stateTimer = 1;
            break;
          }
          const dxPos = v.targetX - v.x;
          if (Math.abs(dxPos) > 4.5) {
            v.facing = dxPos > 0 ? 1 : -1;
            v.x = this.clampX(v.x + v.facing * 24 * dt, m.slopeEndX + 8);
          } else {
            v.facing = target.x >= v.x ? 1 : -1;
            v.stateTimer -= dt;
            if (v.stateTimer <= 0) {
              v.state = "snowballThrow";
              v.stateTimer = 0.35;
              this.launchVillagerSnowball(v, target);
            }
          }
          break;
        }

        case "snowballThrow": {
          v.stateTimer -= dt;
          if (v.stateTimer <= 0) {
            v.volleysLeft -= 1;
            if (v.volleysLeft > 0) {
              v.state = "snowballPrep";
              v.stateTimer = this.rand(0.9, 1.6);
            } else {
              v.state = "cheer";
              v.stateTimer = 0.9;
              v.targetId = null;
            }
          }
          break;
        }

        case "snowballHit": {
          v.stateTimer -= dt;
          if (v.stateTimer <= 0) {
            if (v.volleysLeft > 0 && v.targetId !== null) {
              v.state = "snowballPrep";
              v.stateTimer = this.rand(0.55, 1.1);
            } else {
              v.state = "idle";
              v.stateTimer = 1.0;
            }
          }
          break;
        }

        case "cheer": {
          v.stateTimer -= dt;
          if (v.stateTimer <= 0) {
            v.state = "idle";
            v.stateTimer = this.rand(0.8, 2.0);
          }
          break;
        }

        case "fetchSled": {
          if (this.sled.riderId !== v.id || this.sled.state !== "parked") {
            v.state = "idle";
            v.stateTimer = 1;
            break;
          }
          const dx = this.sled.x - v.x;
          if (Math.abs(dx) <= 8) {
            v.state = "pullSled";
            v.targetX = m.crestX + 4;
            this.sled.state = "pulled";
          } else {
            v.facing = dx > 0 ? 1 : -1;
            v.x = this.clampX(v.x + v.facing * 26 * dt, 8);
          }
          break;
        }

        case "pullSled": {
          if (this.sled.riderId !== v.id) {
            v.state = "idle";
            v.stateTimer = 1;
            break;
          }
          const dx = v.targetX - v.x;
          if (Math.abs(dx) <= 3) {
            v.state = "sledRide";
            v.facing = 1;
            this.sled.state = "riding";
            this.sled.x = m.crestX + 6;
            this.sled.y = getGroundY(this.sled.x, m);
            this.sled.vx = 28;
            v.x = this.sled.x;
            v.y = this.sled.y - 4;
            this.spawnBubble(v.x, v.y - 22, "exclaim");
          } else {
            v.facing = dx > 0 ? 1 : -1;
            v.x = this.clampX(v.x + v.facing * 26 * dt, 8);
            this.sled.x = v.x - v.facing * 12;
            this.sled.y = getGroundY(this.sled.x, m);
            this.sled.facing = v.facing;
          }
          break;
        }

        case "sledRide": {
          break;
        }

        case "exitOffscreen": {
          const dx = v.targetX - v.x;
          const exitSpeed = Math.max(92, m.vw * 0.58);
          if (Math.abs(dx) <= 2.5) {
            v.x = v.targetX;
          } else {
            v.facing = dx > 0 ? 1 : -1;
            v.x += v.facing * exitSpeed * dt;
          }
          break;
        }

        case "enterFromEdge": {
          const dx = v.targetX - v.x;
          const enterSpeed = Math.max(68, m.vw * 0.36);
          if (Math.abs(dx) <= 3) {
            v.x = this.clampX(v.targetX);
            v.state = "idle";
            v.stateTimer = this.rand(0.6, 1.8);
          } else {
            v.facing = dx > 0 ? 1 : -1;
            v.x += v.facing * enterSpeed * dt;
          }
          break;
        }
      }
    }
  }

  private launchVillagerSnowball(thrower: Villager, target: Villager): void {
    const dx = target.x - thrower.x;
    const dist = Math.max(14, Math.abs(dx));
    const flightTime = Math.min(0.85, Math.max(0.35, dist / 74));
    const gravity = 95;
    const startX = thrower.x + thrower.facing * 5;
    const startY = thrower.y - 11;
    const targetY = target.y - 9;

    const vx = (target.x - startX) / flightTime;
    const vy =
      (targetY - startY - 0.5 * gravity * flightTime * flightTime) / flightTime;

    this.snowballs.push({
      id: this.nextId++,
      x: startX,
      y: startY,
      vx,
      vy,
      ownerId: thrower.id,
      targetId: target.id,
      fromUser: false,
      trailTimer: 0,
    });
  }

  private stepSnowballs(dt: number): void {
    const m = this.metrics;
    const gravity = 95;

    for (let i = this.snowballs.length - 1; i >= 0; i -= 1) {
      const sb = this.snowballs[i];
      sb.vy += gravity * dt;
      sb.x += sb.vx * dt;
      sb.y += sb.vy * dt;

      sb.trailTimer -= dt;
      if (sb.trailTimer <= 0) {
        sb.trailTimer = 0.04;
        this.particles.push({
          x: sb.x,
          y: sb.y,
          vx: 0,
          vy: 2,
          life: 0.22,
          maxLife: 0.22,
          color: "#e2eeff",
          size: 1,
          gravity: 0,
          kind: "snow",
        });
      }

      let hit = false;
      for (const v of this.villagers) {
        if (v.id === sb.ownerId) continue;
        if (v.state === "sledRide") continue;
        if (Math.abs(sb.x - v.x) <= 7 && sb.y >= v.y - 18 && sb.y <= v.y) {
          hit = true;
          this.spawnSnowBurst(sb.x, sb.y, 12);
          if (
            v.state !== "pullSled" &&
            v.state !== "fetchSled" &&
            v.state !== "rollSnowball" &&
            v.state !== "buildSnowman"
          ) {
            v.state = "snowballHit";
            v.stateTimer = 0.65;
            v.vy = -25;
            this.spawnBubble(v.x, v.y - 22, "exclaim");
          }
          break;
        }
      }

      if (hit) {
        this.snowballs.splice(i, 1);
        continue;
      }

      if (sb.x < 0 || sb.x > m.vw) {
        this.snowballs.splice(i, 1);
        continue;
      }

      const gy = getGroundY(sb.x, m);
      if (sb.y >= gy) {
        this.spawnSnowBurst(sb.x, gy - 1, sb.fromUser ? 14 : 8);
        this.snowballs.splice(i, 1);
      }
    }
  }

  private stepDogs(dt: number): void {
    const m = this.metrics;
    for (const d of this.dogs) {
      d.animTime += dt * (d.state === "gallop" || d.state === "chase" ? 11 : 6);
      if (d.zoomiesTimer > 0) d.zoomiesTimer -= dt;
      if (d.cooldown > 0) d.cooldown -= dt;

      const groundY = this.getGroundYAt(d.x);
      if (d.y < groundY || d.vy < 0) {
        d.vy += 150 * dt;
        d.y += d.vy * dt;
        if (d.y >= groundY) {
          d.y = groundY;
          d.vy = 0;
        }
      } else {
        d.y = groundY;
      }

      const transitioning =
        d.state === "exitOffscreen" ||
        d.state === "enterFromEdge" ||
        (this.gameModeActive && !this.keepDogInGame);

      if (!transitioning) {
        if (this.sled.state === "riding" && d.zoomiesTimer <= 0) {
          d.state = "chase";
          d.targetX = this.sled.x - 14;
          d.stateTimer = 0.5;
        } else if (
          this.hoverX !== null &&
          this.hoverY !== null &&
          this.hoverY >= groundY - 40 &&
          Math.abs(this.hoverX - d.x) > 10 &&
          d.zoomiesTimer <= 0 &&
          d.state !== "dig"
        ) {
          d.targetX = this.clampX(this.hoverX);
          d.state = Math.abs(d.targetX - d.x) > 40 ? "gallop" : "trot";
          d.stateTimer = 0.8;
        }
      }

      switch (d.state) {
        case "wag": {
          d.stateTimer -= dt;
          if (d.stateTimer <= 0) {
            if (Math.random() < 0.28) {
              d.state = "dig";
              d.stateTimer = 1.1;
            } else {
              d.state = d.zoomiesTimer > 0 ? "gallop" : "trot";
              d.targetX = this.rand(m.crestX + 8, m.vw - 16);
              d.stateTimer = this.rand(1.5, 3.2);
            }
          }
          break;
        }

        case "dig": {
          d.stateTimer -= dt;
          if (Math.random() < dt * 12) {
            this.particles.push({
              x: d.x - d.facing * 4,
              y: d.y - 1,
              vx: -d.facing * this.rand(12, 26),
              vy: this.rand(-26, -12),
              life: 0.4,
              maxLife: 0.4,
              color: "#ffffff",
              size: 1,
              gravity: 80,
              kind: "spray",
            });
          }
          if (d.stateTimer <= 0) {
            d.state = "wag";
            d.stateTimer = 0.8;
            this.spawnBubble(d.x, d.y - 15, "bark");
          }
          break;
        }

        case "jump": {
          d.stateTimer -= dt;
          if (d.y >= groundY && d.stateTimer <= 0) {
            d.state = d.zoomiesTimer > 0 ? "gallop" : "wag";
            d.stateTimer = 1.2;
          }
          break;
        }

        case "trot":
        case "gallop":
        case "chase": {
          const speed =
            d.state === "chase"
              ? 60
              : d.state === "gallop" || d.zoomiesTimer > 0
                ? 50
                : 28;
          const dx = d.targetX - d.x;
          if (Math.abs(dx) < 3.5) {
            if (d.zoomiesTimer > 0) {
              d.targetX =
                d.x < m.vw * 0.5 ? m.vw - 20 : m.crestX + 10;
              d.vy = -30;
              this.spawnBubble(d.x, d.y - 15, "bark");
            } else {
              d.state = "wag";
              d.stateTimer = this.rand(0.9, 2.0);
            }
          } else {
            d.facing = dx > 0 ? 1 : -1;
            d.x = this.clampX(d.x + d.facing * speed * dt, 10);
            if (Math.random() < dt * 8) {
              this.footprints.push({
                x: d.x,
                y: getGroundY(d.x, m),
                life: 2.8,
                maxLife: 2.8,
                width: 2,
              });
            }
          }
          break;
        }

        case "exitOffscreen": {
          const dx = d.targetX - d.x;
          const exitSpeed = Math.max(96, m.vw * 0.62);
          if (Math.abs(dx) <= 2.5) {
            d.x = d.targetX;
          } else {
            d.facing = dx > 0 ? 1 : -1;
            d.x += d.facing * exitSpeed * dt;
          }
          break;
        }

        case "enterFromEdge": {
          const dx = d.targetX - d.x;
          const enterSpeed = Math.max(72, m.vw * 0.4);
          if (Math.abs(dx) <= 3.5) {
            d.x = this.clampX(d.targetX, 10);
            d.state = "wag";
            d.stateTimer = 0.8;
          } else {
            d.facing = dx > 0 ? 1 : -1;
            d.x += d.facing * enterSpeed * dt;
          }
          break;
        }
      }
    }
  }

  private stepParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  private stepFootprints(dt: number): void {
    for (let i = this.footprints.length - 1; i >= 0; i -= 1) {
      this.footprints[i].life -= dt;
      if (this.footprints[i].life <= 0) {
        this.footprints.splice(i, 1);
      }
    }
  }

  private stepBubbles(dt: number): void {
    for (let i = this.bubbles.length - 1; i >= 0; i -= 1) {
      const b = this.bubbles[i];
      b.life -= dt;
      b.y += b.vy * dt;
      if (b.life <= 0) {
        this.bubbles.splice(i, 1);
      }
    }
  }

  spawnSnowBurst(x: number, y: number, count: number): void {
    for (let i = 0; i < count; i += 1) {
      this.particles.push({
        x: x + this.rand(-3, 3),
        y: y + this.rand(-3, 1),
        vx: this.rand(-32, 32),
        vy: this.rand(-42, -12),
        life: this.rand(0.3, 0.65),
        maxLife: 0.65,
        color: Math.random() > 0.3 ? "#ffffff" : "#dbeafe",
        size: 1,
        gravity: 95,
        kind: "snow",
      });
    }
  }

  spawnSparkles(x: number, y: number, count: number): void {
    const colors = ["#fde047", "#ffffff", "#fda4af", "#7dd3fc"];
    for (let i = 0; i < count; i += 1) {
      this.particles.push({
        x: x + this.rand(-8, 8),
        y: y + this.rand(-8, 4),
        vx: this.rand(-14, 14),
        vy: this.rand(-22, -4),
        life: this.rand(0.45, 0.9),
        maxLife: 0.9,
        color: colors[i % colors.length],
        size: 1,
        gravity: 10,
        kind: "sparkle",
      });
    }
  }

  spawnBubble(x: number, y: number, icon: FloatingBubble["icon"]): void {
    this.bubbles.push({
      x,
      y,
      vy: -9,
      life: 1.0,
      maxLife: 1.0,
      icon,
    });
  }
}
