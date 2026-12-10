import type { ScenePalette, VillagerPalette } from "./palette";
import type { HatStyle } from "./types";

export interface PixelSprite {
  w: number;
  h: number;
  canvas: HTMLCanvasElement;
  flipped: HTMLCanvasElement;
}

type ColorMap = Record<string, string>;

function compileMatrix(name: string, rows: string[], colors: ColorMap): PixelSprite {
  const h = rows.length;
  const w = rows[0]?.length ?? 0;
  for (let y = 0; y < h; y += 1) {
    if (rows[y].length !== w) {
      throw new Error(
        `Sprite "${name}" row ${y} has length ${rows[y].length}, expected ${w}`
      );
    }
  }

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;

  const flipped = document.createElement("canvas");
  flipped.width = w;
  flipped.height = h;
  const fctx = flipped.getContext("2d")!;

  for (let y = 0; y < h; y += 1) {
    const row = rows[y];
    for (let x = 0; x < w; x += 1) {
      const ch = row[x];
      if (ch === "." || ch === " ") continue;
      const color = colors[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
      fctx.fillStyle = color;
      fctx.fillRect(w - 1 - x, y, 1, 1);
    }
  }

  return { w, h, canvas, flipped };
}

function villagerColors(v: VillagerPalette, outline: string): ColorMap {
  return {
    O: outline,
    H: v.hat,
    h: v.hatShadow,
    T: v.hatTrim,
    A: v.hair,
    C: v.coat,
    D: v.coatShadow,
    S: v.scarf,
    s: v.scarfShadow,
    M: v.mitten,
    F: v.skin,
    K: v.cheek,
    E: "#0f172a",
    P: v.pants,
    B: v.boots,
    W: "#ffffff",
  };
}

export interface VillagerSprites {
  idle: [PixelSprite, PixelSprite];
  walk: [PixelSprite, PixelSprite, PixelSprite, PixelSprite];
  roll: [PixelSprite, PixelSprite];
  build: [PixelSprite, PixelSprite];
  throw: [PixelSprite, PixelSprite];
  hit: PixelSprite;
  cheer: [PixelSprite, PixelSprite];
  sledSit: [PixelSprite, PixelSprite];
  pullSled: [PixelSprite, PixelSprite];
}

export interface DogSprites {
  wag: [PixelSprite, PixelSprite];
  run: [PixelSprite, PixelSprite, PixelSprite, PixelSprite];
  jump: PixelSprite;
  dig: [PixelSprite, PixelSprite];
}

export interface SpriteBank {
  villagers: VillagerSprites[];
  dog: DogSprites;
  sled: PixelSprite;
  moon: PixelSprite;
  sun: PixelSprite;
  clouds: [PixelSprite, PixelSprite];
  treeBase: PixelSprite;
  lantern: PixelSprite;
  lanternOff: PixelSprite;
  snowmanStages: {
    stage1: PixelSprite;
    stage2: PixelSprite;
    stage3: PixelSprite;
  };
  snowmanHats: Record<HatStyle, PixelSprite>;
  icons: {
    heart: PixelSprite;
    bark: PixelSprite;
    note: PixelSprite;
    exclaim: PixelSprite;
  };
  game: {
    giftBox: PixelSprite;
    goldenBell: PixelSprite;
    starItem: PixelSprite;
    stump: PixelSprite;
    snowPile: PixelSprite;
    ornament: PixelSprite;
    coalDecoy: PixelSprite;
    miniPine: PixelSprite;
    signpost: PixelSprite;
  };
}

// ============================================================================
// Chibi Winter Villager (16 x 20 px, facing right)
// Soft 1px dark outline (O), knit pom-pom hat (T/H/h), hair bangs (A),
// rosy cheeks (K), expressive eyes (E), cozy scarf (S/s), mittens (M), boots (B)
// ============================================================================
const V_IDLE_0 = [
  "......OOOO......",
  ".....OTTTTO.....",
  "....OOHHHHOO....",
  "...OHHHHHHhHO...",
  "..OOTTTTTTTTOO..",
  "..OAAFFFFFFAAO..",
  "..OAFFEFKFEFFO..",
  "..OOFFKFFFFKOO..",
  "...OSSSSSSSSO...",
  "..OsSDCCCCCCO...",
  "..OsODCCCCCMO...",
  "..O.ODCCCCCCMO..",
  "....ODCCCCCCOO..",
  "....ODDDDDDDO...",
  "....OPPPOPPPO...",
  "....OPPPOPPPO...",
  "....OBBBOBBBO...",
  "....OOOOOOOOO...",
  "................",
  "................",
];

const V_IDLE_1 = [
  "................",
  "......OOOO......",
  ".....OTTTTO.....",
  "....OOHHHHOO....",
  "...OHHHHHHhHO...",
  "..OOTTTTTTTTOO..",
  "..OAAFFFFFFAAO..",
  "..OAFFEFKFEFFO..",
  "..OOFFKFFFFKOO..",
  "...OSSSSSSSSO...",
  "..OsSDCCCCCCO...",
  "..OsODCCCCCCMO..",
  "....ODCCCCCCOO..",
  "....ODDDDDDDO...",
  "....OPPPOPPPO...",
  "....OPPPOPPPO...",
  "....OBBBOBBBO...",
  "....OOOOOOOOO...",
  "................",
  "................",
];

const V_WALK_0 = [
  "......OOOO......",
  ".....OTTTTO.....",
  "....OOHHHHOO....",
  "...OHHHHHHhHO...",
  "..OOTTTTTTTTOO..",
  "..OAAFFFFFFAAO..",
  "..OAFFEFKFEFFO..",
  "..OOFFKFFFFKOO..",
  ".OOSSSSSSSSSO...",
  "OsSODCCCCCCMO...",
  ".OO.ODCCCCCCMO..",
  "....ODCCCCCCOO..",
  "....ODDDDDDDO...",
  "....OPPP.PPPO...",
  "...OPPO...OPPO..",
  "...OBBO...OBBO..",
  "...OOOO...OOOO..",
  "................",
  "................",
  "................",
];

const V_WALK_1 = [
  "................",
  "......OOOO......",
  ".....OTTTTO.....",
  "....OOHHHHOO....",
  "...OHHHHHHhHO...",
  "..OOTTTTTTTTOO..",
  "..OAAFFFFFFAAO..",
  "..OAFFEFKFEFFO..",
  "..OOFFKFFFFKOO..",
  ".OOSSSSSSSSSO...",
  ".OsODCCCCCCCO...",
  "....ODCCCCCMO...",
  "....ODDDDDDDO...",
  "....OPPPPPPO....",
  ".....OPPOOPPO...",
  ".....OBBOOBBO...",
  ".....OOOOOOOO...",
  "................",
  "................",
  "................",
];

const V_WALK_2 = [
  "......OOOO......",
  ".....OTTTTO.....",
  "....OOHHHHOO....",
  "...OHHHHHHhHO...",
  "..OOTTTTTTTTOO..",
  "..OAAFFFFFFAAO..",
  "..OAFFEFKFEFFO..",
  "..OOFFKFFFFKOO..",
  "..OSSSSSSSSSO...",
  ".OsSDCCCCCCO....",
  ".OO.ODCCCCCMO...",
  "....ODCCCCCCMO..",
  "....ODDDDDDDO...",
  "....OPPP.PPPO...",
  "....OPPO.OPPO...",
  "....OBBO.OBBO...",
  "....OOOO.OOOO...",
  "................",
  "................",
  "................",
];

const V_WALK_3 = [
  "................",
  "......OOOO......",
  ".....OTTTTO.....",
  "....OOHHHHOO....",
  "...OHHHHHHhHO...",
  "..OOTTTTTTTTOO..",
  "..OAAFFFFFFAAO..",
  "..OAFFEFKFEFFO..",
  "..OOFFKFFFFKOO..",
  "..OSSSSSSSSSO...",
  ".OsODCCCCCCCO...",
  ".OO.ODCCCCCMO...",
  "....ODDDDDDDO...",
  "....OPPPPPPO....",
  "....OPPO.OPPO...",
  "....OBBO.OBBO...",
  "....OOOOOOOO....",
  "................",
  "................",
  "................",
];

const V_ROLL_0 = [
  "................",
  ".......OOOO.....",
  "......OTTTTO....",
  ".....OOHHHHOO...",
  "....OHHHHHHhHO..",
  "...OOTTTTTTTTOO.",
  "...OAAFFFFFFAAO.",
  "...OAFFEFKFEFFO.",
  "...OOFFKFFFFKOO.",
  "....OSSSSSSSSO..",
  "...OsODCCCCCCMO.",
  "...OOODCCCCCCMMO",
  "....ODDDDDDDDDO.",
  "....OPPP..PPPO..",
  "...OPPO....OBBO.",
  "...OBBO....OOOO.",
  "...OOOO.........",
  "................",
  "................",
  "................",
];

const V_ROLL_1 = [
  "................",
  "................",
  ".......OOOO.....",
  "......OTTTTO....",
  ".....OOHHHHOO...",
  "....OHHHHHHhHO..",
  "...OOTTTTTTTTOO.",
  "...OAAFFFFFFAAO.",
  "...OAFFEFKFEFFO.",
  "....OSSSSSSSSO..",
  "...OsODCCCCCCMO.",
  "....OODCCCCCCMMO",
  "....ODDDDDDDDDO.",
  "....OPPP..PPPO..",
  "....OPPO..OBBO..",
  "....OBBO..OOOO..",
  "....OOOO........",
  "................",
  "................",
  "................",
];

const V_BUILD_0 = [
  "..........OOO...",
  "......OOOOOWO...",
  ".....OTTTTOWO...",
  "....OOHHHHOOO...",
  "...OHHHHHHhHO...",
  "..OOTTTTTTTTOO..",
  "..OAAFFFFFFAAO..",
  "..OAFFEFKFEFFO..",
  "..OOFFKFFFFKOO..",
  "...OSSSSSSSSO...",
  "..OsODCCCCCCMO..",
  "..OOODCCCCCCMMO.",
  "....ODDDDDDDO...",
  "....OPPPOPPPO...",
  "....OPPPOPPPO...",
  "....OBBBOBBBO...",
  "....OOOOOOOOO...",
  "................",
  "................",
  "................",
];

const V_BUILD_1 = [
  "......OOOO......",
  ".....OTTTTO.....",
  "....OOHHHHOO....",
  "...OHHHHHHhHO...",
  "..OOTTTTTTTTOO..",
  "..OAAFFFFFFAAO..",
  "..OAFFEFKFEFFO..",
  "..OOFFKFFFFKOO..",
  "...OSSSSSSSSO...",
  "..OsODCCCCCCMMO.",
  "..OOODCCCCCCWWO.",
  "....ODCCCCCCOO..",
  "....ODDDDDDDO...",
  "....OPPPOPPPO...",
  "....OPPPOPPPO...",
  "....OBBBOBBBO...",
  "....OOOOOOOOO...",
  "................",
  "................",
  "................",
];

const V_THROW_0 = [
  ".OOO............",
  "OWWWO.OOOO......",
  "OWWWOOTTTTO.....",
  ".OMOOOHHHHOO....",
  "..OCOHHHHHHhHO..",
  "..OOTTTTTTTTOO..",
  "..OAAFFFFFFAAO..",
  "..OAFFEFKFEFFO..",
  "..OOFFKFFFFKOO..",
  "...OSSSSSSSSO...",
  "..OsODCCCCCCCO..",
  "....ODDDDDDDO...",
  "....OPPP..PPPO..",
  "...OPPO....OBBO.",
  "...OBBO....OOOO.",
  "...OOOO.........",
  "................",
  "................",
  "................",
  "................",
];

const V_THROW_1 = [
  "......OOOO......",
  ".....OTTTTO.....",
  "....OOHHHHOO....",
  "...OHHHHHHhHO...",
  "..OOTTTTTTTTOO..",
  "..OAAFFFFFFAAO..",
  "..OAFFEFKFEFFO..",
  "..OOFFKFFFFKOO..",
  ".OOSSSSSSSSSO...",
  "OsSODCCCCCCCMMO.",
  ".OO.ODCCCCCCWWO.",
  "....ODDDDDDDDO..",
  "....OPPP...PPPO.",
  "...OPPO.....OBBO",
  "...OBBO.....OOOO",
  "...OOOO.........",
  "................",
  "................",
  "................",
  "................",
];

const V_HIT = [
  "......OOOO......",
  ".....OTTTTO.....",
  "...WOOHHHHOOW...",
  "..OOHHHHHHhHOO..",
  "..OOTTTTTTTTOO..",
  "..OAAFFFFFFAAO..",
  "..OAFEFKFFEFKO..",
  "OO.OFFFFFFFFO.OO",
  "OMOSSSSSSSSSSOMO",
  "OCOOCCCCCCCCOOCO",
  ".OO.ODDDDDDDO.OO",
  "....OPPP.PPPO...",
  "...OPPO...OPPO..",
  "...OBBO...OBBO..",
  "...OOOO...OOOO..",
  "................",
  "................",
  "................",
  "................",
  "................",
];

const V_CHEER_0 = [
  ".OO...OOOO...OO.",
  "OMO..OTTTTO..OMO",
  "OCOOOHHHHHHOOCOO",
  ".OCOHHHHHHhHOCO.",
  "..OOTTTTTTTTOO..",
  "..OAAFFFFFFAAO..",
  "..OAFFEFKFEFFO..",
  "..OOFFKFFFFKOO..",
  "...OSSSSSSSSO...",
  "..OsOCCCCCCCO...",
  "..OOODDDDDDDO...",
  "....OPPPOPPPO...",
  "....OPPPOPPPO...",
  "....OBBBOBBBO...",
  "....OOOOOOOOO...",
  "................",
  "................",
  "................",
  "................",
  "................",
];

const V_CHEER_1 = [
  "................",
  ".OO...OOOO...OO.",
  "OMO..OTTTTO..OMO",
  "OCOOOHHHHHHOOCOO",
  ".OCOHHHHHHhHOCO.",
  "..OOTTTTTTTTOO..",
  "..OAAFFFFFFAAO..",
  "..OAFFEFKFEFFO..",
  "..OOFFKFFFFKOO..",
  "...OSSSSSSSSO...",
  "..OsOCCCCCCCO...",
  "..OOODDDDDDDO...",
  "....OPPP.PPPO...",
  "...OPPO...OPPO..",
  "...OBBO...OBBO..",
  "...OOOO...OOOO..",
  "................",
  "................",
  "................",
  "................",
];

const V_SLED_SIT_0 = [
  "................",
  "......OOOO......",
  ".....OTTTTO.....",
  "....OOHHHHOO....",
  "...OHHHHHHhHO...",
  "..OOTTTTTTTTOO..",
  "..OAAFFFFFFAAO..",
  "..OAFFEFKFEFFO..",
  "OOOOFFKFFFFKOO..",
  "OsssSSSSSSSSO...",
  "OOOOODCCCCCCMO..",
  "....ODCCCCCCMMO.",
  "....ODDDDDDDDO..",
  "....OPPPPPPPPO..",
  "....OOOOOOOOOO..",
  "................",
  "................",
  "................",
  "................",
  "................",
];

const V_SLED_SIT_1 = [
  "................",
  "......OOOO......",
  ".....OTTTTO.....",
  "....OOHHHHOO....",
  "...OHHHHHHhHO...",
  "..OOTTTTTTTTOO..",
  "..OAAFFFFFFAAO..",
  "..OAFFEFKFEFFO..",
  "..OOFFKFFFFKOO..",
  ".OOSSSSSSSSSO...",
  "OsSODCCCCCCCMO..",
  ".OO.ODCCCCCCMMO.",
  "....ODDDDDDDDO..",
  "....OPPPPPPPPO..",
  "....OOOOOOOOOO..",
  "................",
  "................",
  "................",
  "................",
  "................",
];

const V_PULL_0 = [
  "......OOOO......",
  ".....OTTTTO.....",
  "....OOHHHHOO....",
  "...OHHHHHHhHO...",
  "..OOTTTTTTTTOO..",
  "..OAAFFFFFFAAO..",
  "..OAFFEFKFEFFO..",
  "..OOFFKFFFFKOO..",
  "...OSSSSSSSSO...",
  "..OMODCCCCCCO...",
  ".OMOODCCCCCCMO..",
  ".OO.ODDDDDDDO...",
  "....OPPP.PPPO...",
  "...OPPO...OPPO..",
  "...OBBO...OBBO..",
  "...OOOO...OOOO..",
  "................",
  "................",
  "................",
  "................",
];

const V_PULL_1 = [
  "................",
  "......OOOO......",
  ".....OTTTTO.....",
  "....OOHHHHOO....",
  "...OHHHHHHhHO...",
  "..OOTTTTTTTTOO..",
  "..OAAFFFFFFAAO..",
  "..OAFFEFKFEFFO..",
  "..OOFFKFFFFKOO..",
  "...OSSSSSSSSO...",
  "..OMODCCCCCCO...",
  ".OMOODCCCCCCMO..",
  ".OO.ODDDDDDDO...",
  "....OPPPPPPO....",
  "....OPPO.OPPO...",
  "....OBBO.OBBO...",
  "....OOOOOOOO....",
  "................",
  "................",
  "................",
];

// ============================================================================
// Chibi Shiba / Corgi Puppy (18 x 14 px, facing right)
// O: outline, G: honey-gold fur, S: fur shade, L: cream chest/muzzle/paws,
// P: pink inner ear / blush / tongue, R: red knit scarf, E: shiny eye, N: nose
// ============================================================================
const DOG_WAG_0 = [
  "..........OO..OO..",
  ".........OGPOOGPO.",
  ".OOO.....OGGGGGGO.",
  "OGLLO....OGEGGGENO",
  ".OGGO....OGPKLLLLN",
  "..OGGOOOOOGRRRLLOO",
  "..OGGGGGGGGRRRRO..",
  "..OGGGGGGGGGGGGO..",
  "..OSGGGGLLLLLGGO..",
  "...OSGGOOOOOOGGO..",
  "...OGGO....OGGO...",
  "...OLLO....OLLO...",
  "...OOOO....OOOO...",
  "..................",
];

const DOG_WAG_1 = [
  "..........OO..OO..",
  "..OOO....OGPOOGPO.",
  ".OGLLO...OGGGGGGO.",
  "..OGGO...OGEGGGENO",
  "..OGGO...OGPKLLLLN",
  "...OGOOOOOGRRRLLOO",
  "..OGGGGGGGGRRRRO..",
  "..OGGGGGGGGGGGGO..",
  "..OSGGGGLLLLLGGO..",
  "...OSGGOOOOOOGGO..",
  "...OGGO....OGGO...",
  "...OLLO....OLLO...",
  "...OOOO....OOOO...",
  "..................",
];

const DOG_RUN_0 = [
  "..........OO..OO..",
  ".OOO.....OGPOOGPO.",
  "OGLLO....OGGGGGGO.",
  ".OGGOOOOOGGEGGGENO",
  "..OGGGGGGGPKLLLLN.",
  "..OGGGGGGGGRRRRO..",
  "..OSGGGGLLLLLGGO..",
  ".OGGOOOOOOOOGGGO..",
  "OGGO........OGGO..",
  "OLLO........OLLO..",
  "OOOO........OOOO..",
  "..................",
  "..................",
  "..................",
];

const DOG_RUN_1 = [
  "..................",
  "..........OO..OO..",
  ".OOO.....OGPOOGPO.",
  "OGLLO....OGGGGGGO.",
  ".OGGOOOOOGGEGGGENO",
  "..OGGGGGGGPKLLLLN.",
  "..OSGGGGGGGRRRRO..",
  "...OSGGGGLLLLGGO..",
  "....OGGOOOOOOGGO..",
  "....OGGO...OGGO...",
  "....OLLO...OLLO...",
  "....OOOO...OOOO...",
  "..................",
  "..................",
];

const DOG_RUN_2 = [
  "..........OO..OO..",
  "..OOO....OGPOOGPO.",
  ".OGLLO...OGGGGGGO.",
  "..OGOOOOOGGEGGGENO",
  "..OGGGGGGGPKLLLLN.",
  "..OGGGGGGGGRRRRO..",
  "..OSGGGGLLLLLGGO..",
  "..OGGOOOOOOOGGGO..",
  "..OGGO......OGGO..",
  ".OLLO........OLLO.",
  ".OOOO........OOOO.",
  "..................",
  "..................",
  "..................",
];

const DOG_RUN_3 = [
  "..................",
  "..........OO..OO..",
  "..OOO....OGPOOGPO.",
  ".OGLLO...OGGGGGGO.",
  "..OGOOOOOGGEGGGENO",
  "..OGGGGGGGPKLLLLN.",
  "..OSGGGGGGGRRRRO..",
  "...OSGGGGLLLLGGO..",
  "...OGGOOOOOOOGGO..",
  "...OGGO.....OGGO..",
  "...OLLO.....OLLO..",
  "...OOOO.....OOOO..",
  "..................",
  "..................",
];

const DOG_JUMP = [
  "..........OO..OO..",
  ".........OGPOOGPO.",
  "OOO......OGGGGGGO.",
  "OLLO.....OGEGGGENO",
  ".OGGOOOOOGGPKLLLLN",
  "..OGGGGGGGGRRRRO..",
  "..OSGGGGLLLLLGGO..",
  ".OGGOOOOOOOOGGGO..",
  "OLLO........OLLO..",
  "OOOO........OOOO..",
  "..................",
  "..................",
  "..................",
  "..................",
];

const DOG_DIG_0 = [
  "..................",
  "..OOO.............",
  ".OGLLO............",
  "..OGGOOOOO........",
  "..OGGGGGGGGO......",
  "..OSGGGGGRRROO....",
  "...OSGGGGGGRRRO...",
  "...OGGOOOOOOGGPO..",
  "...OGGO....OGGGEN.",
  "..OLLO......OGKLLN",
  "..OOOO......OOOOOO",
  "..................",
  "..................",
  "..................",
];

const DOG_DIG_1 = [
  "...OOO............",
  "..OGLLO...........",
  "..OGGOOOOO........",
  "..OGGGGGGGGO......",
  "..OSGGGGGRRROO....",
  "...OSGGGGGGRRRO...",
  "...OGGOOOOOOGGPO..",
  "..OGGO.....OGGGEN.",
  ".OLLO.......OGKLLN",
  ".OOOO.......OOOOOO",
  "..................",
  "..................",
  "..................",
  "..................",
];

// ============================================================================
// Classic Wooden & Red Sled (20 x 9 px, facing right)
// ============================================================================
const SLED_SPRITE = [
  "..OOOOOOOOOOOOOOO...",
  ".OHHHHHHHHHHHHHHHO..",
  "OORRRRRRRRRRRRRRROO.",
  "ODDDDDDDDDDDDDDDDDO.",
  "..OOOW........OOOWO.",
  ".OWWWWWWWWWWWWWWWWO.",
  ".OOOOOOOOOOOOOOOOO..",
  "....................",
  "....................",
];

// ============================================================================
// Shaded Snowman (18 x 22 px)
// O: soft outline, W: bright snow, M: mid snow, B: crescent shadow,
// K: coal eye/button, P: rosy cheek, T: twig arm
// ============================================================================
const SM_STAGE_1 = [
  "..................",
  "..................",
  "..................",
  "..................",
  "..................",
  "..................",
  "..................",
  "..................",
  "..................",
  "..................",
  "..................",
  "..................",
  "......OOOOOO......",
  "....OOWWWWWWO.....",
  "...OWWWWWWWWMO....",
  "..OWWWWWWWWMMBO...",
  "..OWWWWWWWMMBBO...",
  "..OMWWWWWMMBBBO...",
  "...OMMMMMBBBBO....",
  "....OOBBBBBBOO....",
  "......OOOOOO......",
  "..................",
];

const SM_STAGE_2 = [
  "..................",
  "..................",
  "..................",
  "..................",
  "..................",
  "..................",
  "..................",
  ".......OOOO.......",
  ".....OOWWWWO......",
  "....OWWWKWWMO.....",
  "....OWWWWWWBO.....",
  "....OMWWKWMBO.....",
  ".....OMMBBBO......",
  "....OOWWWWWWO.....",
  "...OWWWWWWWWMO....",
  "..OWWWWWWWWMMBO...",
  "..OWWWWWWWMMBBO...",
  "..OMWWWWWMMBBBO...",
  "...OMMMMMBBBBO....",
  "....OOBBBBBBOO....",
  "......OOOOOO......",
  "..................",
];

const SM_STAGE_3 = [
  "..................",
  "......OOOOOO......",
  "....OOWWWWWWO.....",
  "...OWWWWWWWWMO....",
  "...OWWKWWWKWMBO...",
  "...OWPWWWWWPBBO...",
  "....OMWWWWWBBO....",
  "..T..OOWWWWO..T...",
  ".TT.OWWWKWWWMO.TT.",
  "T..OWWWWWWWWBBO..T",
  "....OMWWKWWMBBO...",
  ".....OMMBBBBBO....",
  "....OOWWWWWWO.....",
  "...OWWWWWWWWMO....",
  "..OWWWWWWWWMMBO...",
  "..OWWWWWWWMMBBO...",
  "..OMWWWWWMMBBBO...",
  "...OMMMMMBBBBO....",
  "....OOBBBBBBOO....",
  "......OOOOOO......",
  "..................",
  "..................",
];

const HAT_TOPHAT = [
  ".....OOOOOOOO.....",
  "....OKKKKKKKKO....",
  "....OKKKKKKKKO....",
  "....ORRRRRRGGO....",
  "..OOKKKKKKKKKKOO..",
  "..OOOOOOOOOOOOOO..",
];

const HAT_BEANIE = [
  ".......OOOO.......",
  "......OWWWWO......",
  "....OORRRRRROO....",
  "...ORRRRRRRRrrO...",
  "..OOWWWWWWWWWWO...",
  "..OOOOOOOOOOOOO...",
];

const HAT_BUCKET = [
  ".....OOOOOOOO.....",
  "....OTTTTTTTTO....",
  "...OTTTTTTTTTtO...",
  "...OKKKKKKKKKKO...",
  "..OOTTTTTTTTTTOO..",
  "..O.OOOOOOOOO..O..",
];

// ============================================================================
// Lush Snow-Dusted Christmas Tree (24 x 32 px)
// ============================================================================
const TREE_SPRITE = [
  "...........OO...........",
  "..........OYYO..........",
  "........OOYYYYOO........",
  ".........OYYYYO.........",
  "..........OOOO..........",
  "..........OGGO..........",
  ".........OGLGGGO........",
  "........OGGGGLLO........",
  ".......OGPPGGGGGO.......",
  ".......OWWGGGGGWO.......",
  "......OGGGGGGLGGGO......",
  ".....OGPGGGGGGGGGPO.....",
  "....OGGGGGGLGGGGGGGO....",
  "....OWWGGGGGGGGGGWWO....",
  ".....OGGGGLGGGGGGGO.....",
  "....OGPGGGGGGGGGGGPO....",
  "...OGGGGGLGGGGGLGGGGO...",
  "..OGPGGGGGGGGGGGGGGGPO..",
  "..OWWGGGGGLGGGGGGGGWWO..",
  "...OGGGGGGGGGGGGGGGGO...",
  "..OGPGGGGGLGGGGGLGGGPO..",
  ".OGGGGGGGGGGGGGGGGGGGGO.",
  ".OWWGGGGGGGGLGGGGGGGWWO.",
  "..OOOOOOOOOOOOOOOOOOOO..",
  ".........OTTTTO.........",
  ".........OTTTTO.........",
  ".........OTTTTO.........",
  ".........OTTTTO.........",
  "........OWWWWWWO........",
  ".......OWWWWWWWWO.......",
  ".......OOOOOOOOOO.......",
  "........................",
];

// ============================================================================
// Snow-Capped Vintage Street Lantern (11 x 24 px)
// ============================================================================
const LANTERN_SPRITE = [
  "....OOO....",
  "..OOWWWOO..",
  ".OWWWWWWWO.",
  ".OMMMMMMMO.",
  ".OMGYYYGMO.",
  ".OMGYYYGMO.",
  ".OMGGGGMMO.",
  "..OMMMMMO..",
  "....OMO....",
  "....OMO....",
  "....OMO....",
  "....OMO....",
  "....OMO....",
  "....OMO....",
  "....OMO....",
  "....OMO....",
  "....OMO....",
  "....OMO....",
  "....OMO....",
  "...OMMMO...",
  "..OMMMMMO..",
  ".OWWMMMWWO.",
  ".OOOOOOOOO.",
  "...........",
];

const LANTERN_OFF_SPRITE = [
  "....OOO....",
  "..OOWWWOO..",
  ".OWWWWWWWO.",
  ".OMMMMMMMO.",
  ".OMGGGGMMO.",
  ".OMGGGGMMO.",
  ".OMMMMMMMO.",
  "..OMMMMMO..",
  "....OMO....",
  "....OMO....",
  "....OMO....",
  "....OMO....",
  "....OMO....",
  "....OMO....",
  "....OMO....",
  "....OMO....",
  "....OMO....",
  "....OMO....",
  "....OMO....",
  "...OMMMO...",
  "..OMMMMMO..",
  ".OWWMMMWWO.",
  ".OOOOOOOOO.",
  "...........",
];

const ICON_HEART = [
  ".OO.OO.",
  "ORRORRO",
  "ORRRRRO",
  "ORRRRRO",
  ".ORRRO.",
  "..ORO..",
  "...O...",
];

const ICON_BARK = [
  "O...O.O.",
  "OW.OW.OW",
  "OWOWOWO.",
  ".O...O..",
];

const ICON_NOTE = [
  "...OOOO",
  "..OYYYY",
  "..OY.OY",
  ".OYYOYY",
  "OYY.YYO",
  ".OO..O.",
];

const ICON_EXCLAIM = [
  ".OOOO.",
  ".OYYO.",
  ".OYYO.",
  ".OOOO.",
  ".OYYO.",
  ".OOOO.",
];

const MOON_SPRITE = [
  "................",
  "......WWWWY.....",
  "....WWLLLLYY....",
  "...WWLLLYY......",
  "..WWLLYY........",
  ".WWLLYY.........",
  ".WLLYY..........",
  "WWLLY...........",
  "WWLLY...........",
  ".WLLYY..........",
  ".WWLLYY.........",
  "..WWLLYY........",
  "...WWLLLYY......",
  "....WWLLLLYY....",
  "......WWWWY.....",
  "................",
];

const SUN_SPRITE = [
  ".......YY.......",
  ".......YY.......",
  "..Y...LLLL...Y..",
  "...Y.LLWWLL.Y...",
  "....LLWWWWLL....",
  "...LLWWWWWWLL...",
  "..LLWWWWWWWWLL..",
  "YYLWWWWWWWWWWLYY",
  "YYLWWWWWWWWWWLYY",
  "..LLWWWWWWWWLL..",
  "...LLWWWWWWLL...",
  "....LLWWWWLL....",
  "...Y.LLWWLL.Y...",
  "..Y...LLLL...Y..",
  ".......YY.......",
  ".......YY.......",
];

const CLOUD_LARGE_SPRITE = [
  "........WWWWWW............",
  "......WWWWWWWWWW..........",
  "....WWWWWWWWWWWWWW..WWWW..",
  "..WWWWWWWWWWWWWWWWWWWWWW..",
  ".WWWWWWWWWWWWWWWWWWWWWWWW.",
  "WWWWWWWWWWWWWWWWWWWWWWWWWW",
  "MMMMMMMMMMMMMMMMMMMMMMMMMM",
  ".BBBBBBBBBBBBBBBBBBBBBBBB.",
  "...BBBBBBBBBBBBBBBBBBBB...",
];

const CLOUD_SMALL_SPRITE = [
  ".....WWWWW........",
  "...WWWWWWWWW......",
  "..WWWWWWWWWWWWWW..",
  ".WWWWWWWWWWWWWWWW.",
  "WWWWWWWWWWWWWWWWWW",
  "MMMMMMMMMMMMMMMMMM",
  ".BBBBBBBBBBBBBBBB.",
];

// ============================================================================
// Mini-Game Sprites
// ============================================================================
const GIFT_BOX_SPRITE = [
  "..OO..OO..",
  ".OYYOOYYO.",
  "OOOOOOOOOO",
  "ORRYGGYRRO",
  "OOOOOOOOOO",
  ".ORYGGYRO.",
  ".ORYGGYRO.",
  ".ORYGGYRO.",
  ".ORRRRRRO.",
  ".OOOOOOOO.",
];

const GOLDEN_BELL_SPRITE = [
  "....OO....",
  "...OYYO...",
  "..OYWWYO..",
  "..OYYYYO..",
  ".OYYYYYYO.",
  ".OYYYYYYO.",
  "OYYYYYYYYO",
  "OOOOOOOOOO",
  "....YY....",
  "....OO....",
];

const STAR_ITEM_SPRITE = [
  "....O....",
  "...OWO...",
  ".OOYYYOO.",
  "OWYYYYYYO",
  ".OYYYYYO.",
  "..OYYYO..",
  ".OYYOYYO.",
  ".OO...OO.",
  ".........",
];

const STUMP_SPRITE = [
  "..OOOOOOOO..",
  ".OWWWWWWWWO.",
  ".OWWMMMMWWO.",
  "..OOTTTTOO..",
  "..OTTDTTTO..",
  "..OTTDTTTO..",
  ".OTTTDDTTTO.",
  "OTTTTDDTTTTO",
  "OOOOOOOOOOOO",
  "............",
];

const SNOW_PILE_SPRITE = [
  "....OOOOOO....",
  "..OOWWWWWWO...",
  ".OWWWWWWWWMO..",
  "OWWWWWWWWWBBO.",
  "OMMMMMBBBBBBBO",
  "OOOOOOOOOOOOOO",
];

const ORNAMENT_SPRITE = [
  "...OOO...",
  "...OYO...",
  "..OOOOO..",
  ".ORWWWRRO".slice(0, 9),
  "ORWWRRRRO",
  "ORRRRRRRO",
  ".ORRRRRO.",
  "..OOOOO..",
];

const COAL_DECOY_SPRITE = [
  "....YY....",
  "...ORRO...",
  "..OKKKKO..",
  ".OKKKKKKO.",
  "OKKREERKOO",
  "OKKKKKKKKO",
  "OKDKKKKDKO",
  ".OKDDDDKO.",
  "..OOOOOO..",
  "..........",
];

const MINI_PINE_SPRITE = [
  "......OO......",
  ".....OWWO.....",
  "....OWGGWO....",
  "....OGLLGO....",
  "...OWGGGGWO...",
  "...OGGGGGGO...",
  "..OWGGLLGGWO..",
  "..OGGGGGGGGO..",
  ".OWGGGGGGGGWO.",
  ".OGPPGGGGPPGO.",
  "..OWGGGGGGWO..",
  ".OWGLLGGLLGWO.",
  ".OGGGGGGGGGGO.",
  "OWGGGGGGGGGGWO",
  "OGPPPGGGGPPPGO",
  "OOOOOOOOOOOOOO",
  ".....OTTO.....",
  ".....OTDO.....",
  ".....OTDO.....",
  ".....OOOO.....",
];

const SIGNPOST_SPRITE = [
  ".....OO.....",
  "....OWWO....",
  "..OOOOOO....",
  ".OWWWWWWO...",
  "OOTTTTTTTOO.",
  "OTTRRRRTTTOO",
  "OOTTTTTTTOO.",
  "..OOOOOTOOO.",
  ".....OTDO...",
  ".....OTDO...",
  ".....OTDO...",
  ".....OTDO...",
  ".....OTDO...",
  "....OOTDOO..",
  "...OWWWWWWO.",
  "...OOOOOOOO.",
];

export function buildSpriteBank(palette: ScenePalette): SpriteBank {
  const villagers = palette.villagers.map((vp, idx) => {
    const cm = villagerColors(vp, palette.outline);
    const p = `v${idx}`;
    return {
      idle: [
        compileMatrix(`${p}.idle0`, V_IDLE_0, cm),
        compileMatrix(`${p}.idle1`, V_IDLE_1, cm),
      ] as [PixelSprite, PixelSprite],
      walk: [
        compileMatrix(`${p}.walk0`, V_WALK_0, cm),
        compileMatrix(`${p}.walk1`, V_WALK_1, cm),
        compileMatrix(`${p}.walk2`, V_WALK_2, cm),
        compileMatrix(`${p}.walk3`, V_WALK_3, cm),
      ] as [PixelSprite, PixelSprite, PixelSprite, PixelSprite],
      roll: [
        compileMatrix(`${p}.roll0`, V_ROLL_0, cm),
        compileMatrix(`${p}.roll1`, V_ROLL_1, cm),
      ] as [PixelSprite, PixelSprite],
      build: [
        compileMatrix(`${p}.build0`, V_BUILD_0, cm),
        compileMatrix(`${p}.build1`, V_BUILD_1, cm),
      ] as [PixelSprite, PixelSprite],
      throw: [
        compileMatrix(`${p}.throw0`, V_THROW_0, cm),
        compileMatrix(`${p}.throw1`, V_THROW_1, cm),
      ] as [PixelSprite, PixelSprite],
      hit: compileMatrix(`${p}.hit`, V_HIT, cm),
      cheer: [
        compileMatrix(`${p}.cheer0`, V_CHEER_0, cm),
        compileMatrix(`${p}.cheer1`, V_CHEER_1, cm),
      ] as [PixelSprite, PixelSprite],
      sledSit: [
        compileMatrix(`${p}.sledSit0`, V_SLED_SIT_0, cm),
        compileMatrix(`${p}.sledSit1`, V_SLED_SIT_1, cm),
      ] as [PixelSprite, PixelSprite],
      pullSled: [
        compileMatrix(`${p}.pull0`, V_PULL_0, cm),
        compileMatrix(`${p}.pull1`, V_PULL_1, cm),
      ] as [PixelSprite, PixelSprite],
    };
  });

  const dogMap: ColorMap = {
    O: palette.outline,
    G: palette.dogFur,
    L: palette.dogFurLight,
    S: palette.dogFurShade,
    P: palette.dogEarInner,
    K: palette.dogCheek,
    R: palette.dogScarf,
    E: "#0f172a",
    N: palette.dogNose,
  };

  const dog: DogSprites = {
    wag: [
      compileMatrix("dog.wag0", DOG_WAG_0, dogMap),
      compileMatrix("dog.wag1", DOG_WAG_1, dogMap),
    ],
    run: [
      compileMatrix("dog.run0", DOG_RUN_0, dogMap),
      compileMatrix("dog.run1", DOG_RUN_1, dogMap),
      compileMatrix("dog.run2", DOG_RUN_2, dogMap),
      compileMatrix("dog.run3", DOG_RUN_3, dogMap),
    ],
    jump: compileMatrix("dog.jump", DOG_JUMP, dogMap),
    dig: [
      compileMatrix("dog.dig0", DOG_DIG_0, dogMap),
      compileMatrix("dog.dig1", DOG_DIG_1, dogMap),
    ],
  };

  const sled = compileMatrix("sled", SLED_SPRITE, {
    O: palette.outline,
    H: palette.sledHighlight,
    R: palette.sledRed,
    D: palette.woodDark,
    W: palette.wood,
  });

  const moon = compileMatrix("moon", MOON_SPRITE, {
    W: "#fffef5",
    L: "#fef9c3",
    Y: "#fde047",
  });

  const sun = compileMatrix("sun", SUN_SPRITE, {
    W: "#fffef2",
    L: "#fef08a",
    Y: "#facc15",
  });

  const clouds: [PixelSprite, PixelSprite] = [
    compileMatrix("cloud.large", CLOUD_LARGE_SPRITE, {
      W: "#ffffff",
      M: "#eef6ff",
      B: "#c7defa",
    }),
    compileMatrix("cloud.small", CLOUD_SMALL_SPRITE, {
      W: "#ffffff",
      M: "#eef6ff",
      B: "#c7defa",
    }),
  ];

  const smMap: ColorMap = {
    O: palette.outline,
    W: palette.snowHighlight,
    M: palette.snowMid,
    B: palette.snowShadow,
    K: "#1e293b",
    P: "#fda4af",
    T: "#78350f",
  };

  const snowmanStages = {
    stage1: compileMatrix("sm.stage1", SM_STAGE_1, smMap),
    stage2: compileMatrix("sm.stage2", SM_STAGE_2, smMap),
    stage3: compileMatrix("sm.stage3", SM_STAGE_3, smMap),
  };

  const snowmanHats: Record<HatStyle, PixelSprite> = {
    tophat: compileMatrix("hat.tophat", HAT_TOPHAT, {
      O: palette.outline,
      K: "#1e293b",
      R: "#dc2626",
      G: "#22c55e",
    }),
    beanie: compileMatrix("hat.beanie", HAT_BEANIE, {
      O: palette.outline,
      W: "#ffffff",
      R: "#e11d48",
      r: "#9f1239",
    }),
    bucket: compileMatrix("hat.bucket", HAT_BUCKET, {
      O: palette.outline,
      T: "#38bdf8",
      t: "#0284c7",
      K: "#fde047",
    }),
  };

  const treeBase = compileMatrix("tree", TREE_SPRITE, {
    O: palette.outline,
    Y: "#fde047",
    G: palette.pineMid,
    L: palette.pineLight,
    P: palette.pineDark,
    T: palette.trunk,
    W: palette.snowHighlight,
  });

  const lantern = compileMatrix("lantern", LANTERN_SPRITE, {
    O: palette.outline,
    W: palette.snowHighlight,
    M: palette.lanternMetal,
    G: "#fef08a",
    Y: palette.lanternGlow,
  });

  const lanternOff = compileMatrix("lanternOff", LANTERN_OFF_SPRITE, {
    O: palette.outline,
    W: palette.snowHighlight,
    M: palette.lanternMetal,
    G: "#cbd5e1",
  });

  const icons = {
    heart: compileMatrix("icon.heart", ICON_HEART, {
      O: palette.outline,
      R: "#fb7185",
    }),
    bark: compileMatrix("icon.bark", ICON_BARK, {
      O: palette.outline,
      W: "#ffffff",
    }),
    note: compileMatrix("icon.note", ICON_NOTE, {
      O: palette.outline,
      Y: "#fde047",
    }),
    exclaim: compileMatrix("icon.exclaim", ICON_EXCLAIM, {
      O: palette.outline,
      Y: "#fde047",
    }),
  };

  const game = {
    giftBox: compileMatrix("game.giftBox", GIFT_BOX_SPRITE, {
      O: palette.outline,
      R: "#e11d48",
      Y: "#fde047",
      G: "#f59e0b",
    }),
    goldenBell: compileMatrix("game.goldenBell", GOLDEN_BELL_SPRITE, {
      O: palette.outline,
      W: "#fffbeb",
      Y: "#facc15",
    }),
    starItem: compileMatrix("game.starItem", STAR_ITEM_SPRITE, {
      O: palette.outline,
      W: "#ffffff",
      Y: "#fde047",
    }),
    stump: compileMatrix("game.stump", STUMP_SPRITE, {
      O: palette.outline,
      W: "#ffffff",
      M: "#dbeafe",
      T: palette.wood,
      D: palette.woodDark,
    }),
    snowPile: compileMatrix("game.snowPile", SNOW_PILE_SPRITE, {
      O: palette.outline,
      W: "#ffffff",
      M: "#e2eeff",
      B: "#bfd7f8",
    }),
    ornament: compileMatrix("game.ornament", ORNAMENT_SPRITE, {
      O: palette.outline,
      W: "#ffffff",
      Y: "#fde047",
      R: "#f43f5e",
    }),
    coalDecoy: compileMatrix("game.coalDecoy", COAL_DECOY_SPRITE, {
      O: "#090d16",
      K: "#334155",
      D: "#1e293b",
      R: "#ef4444",
      E: "#fca5a5",
      Y: "#fb923c",
    }),
    miniPine: compileMatrix("game.miniPine", MINI_PINE_SPRITE, {
      O: palette.outline,
      W: palette.snowHighlight,
      L: palette.pineLight,
      G: palette.pineMid,
      P: palette.pineDark,
      T: palette.trunk,
      D: palette.woodDark,
    }),
    signpost: compileMatrix("game.signpost", SIGNPOST_SPRITE, {
      O: palette.outline,
      W: palette.snowHighlight,
      T: palette.wood,
      D: palette.woodDark,
      R: "#ef4444",
    }),
  };

  return {
    villagers,
    dog,
    sled,
    moon,
    sun,
    clouds,
    treeBase,
    lantern,
    lanternOff,
    snowmanStages,
    snowmanHats,
    icons,
    game,
  };
}

export function drawSprite(
  ctx: CanvasRenderingContext2D,
  sprite: PixelSprite,
  anchorX: number,
  anchorY: number,
  facing: 1 | -1 = 1
): void {
  const img = facing === 1 ? sprite.canvas : sprite.flipped;
  const dx = Math.round(anchorX - sprite.w / 2);
  const dy = Math.round(anchorY - sprite.h);
  ctx.drawImage(img, dx, dy);
}
