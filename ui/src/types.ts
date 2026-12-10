export type SnowIntensity = "light" | "normal" | "blizzard";

export type TimeOfDay = "day" | "night";

export type TriggerEvent =
  | "snowman"
  | "snowball_fight"
  | "sled"
  | "dog_zoomies";

export interface VillageSettings {
  snowIntensity: SnowIntensity;
  timeOfDay: TimeOfDay;
  showTree: boolean;
  showLantern: boolean;
  paused: boolean;
  dogCount: 1 | 2;
  villagerCount: number;
}

export type Facing = 1 | -1;

export type VillagerState =
  | "idle"
  | "walk"
  | "rollSnowball"
  | "buildSnowman"
  | "snowballPrep"
  | "snowballThrow"
  | "snowballHit"
  | "cheer"
  | "fetchSled"
  | "pullSled"
  | "sledRide"
  | "exitOffscreen"
  | "enterFromEdge";

export interface Villager {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: Facing;
  paletteIndex: number;
  state: VillagerState;
  stateTimer: number;
  animTime: number;
  targetX: number;
  targetId: number | null;
  heldSnowballRadius: number;
  volleysLeft: number;
  cooldown: number;
}

export type HatStyle = "tophat" | "beanie" | "bucket";

export interface Snowman {
  id: number;
  x: number;
  /** 0 = rolling ball, 1 = base, 2 = torso, 3 = head, 4 = finished */
  stage: 0 | 1 | 2 | 3 | 4;
  progress: number;
  hatStyle: HatStyle;
  scarfColor: string;
  age: number;
  sparkleTimer: number;
  melting: boolean;
  alpha: number;
}

export interface SnowballProjectile {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  ownerId: number;
  targetId: number | null;
  fromUser: boolean;
  trailTimer: number;
}

export interface Sled {
  x: number;
  y: number;
  vx: number;
  facing: Facing;
  riderId: number | null;
  state: "parked" | "pulled" | "riding" | "coasting";
  cooldown: number;
}

export type DogState =
  | "wag"
  | "trot"
  | "gallop"
  | "jump"
  | "dig"
  | "chase"
  | "exitOffscreen"
  | "enterFromEdge";

export interface Dog {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: Facing;
  state: DogState;
  stateTimer: number;
  animTime: number;
  targetX: number;
  zoomiesTimer: number;
  cooldown: number;
}

export interface Snowflake {
  x: number;
  y: number;
  vy: number;
  vx: number;
  layer: 0 | 1 | 2;
  phase: number;
  size: 1 | 2;
}

export type ParticleKind = "snow" | "sparkle" | "ember" | "spray";

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: 1 | 2;
  gravity: number;
  kind: ParticleKind;
}

export interface Footprint {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  width: number;
}

export type BubbleIcon = "heart" | "bark" | "note" | "exclaim";

export interface FloatingBubble {
  x: number;
  y: number;
  vy: number;
  life: number;
  maxLife: number;
  icon: BubbleIcon;
}

export interface Star {
  xFrac: number;
  yFrac: number;
  phase: number;
  speed: number;
  bright: boolean;
}

export interface Cloud {
  x: number;
  yFrac: number;
  speed: number;
  variant: 0 | 1;
}

export interface SceneMetrics {
  vw: number;
  vh: number;
  scale: number;
  groundBaseY: number;
  crestX: number;
  slopeEndX: number;
  treeX: number;
  lanternX: number;
}
