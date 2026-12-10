import type { TimeOfDay } from "./types";

export interface VillagerPalette {
  hat: string;
  hatShadow: string;
  hatTrim: string;
  hair: string;
  coat: string;
  coatShadow: string;
  scarf: string;
  scarfShadow: string;
  mitten: string;
  pants: string;
  skin: string;
  cheek: string;
  boots: string;
}

export interface ScenePalette {
  timeOfDay: TimeOfDay;
  isLight: boolean;
  outline: string;
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  star: string;
  starDim: string;
  moon: string;
  moonGlow: string;
  sunGlow: string;
  horizonPine: string;
  horizonPineLit: string;
  panelBg: string;
  panelBorder: string;
  panelAccent: string;
  snowHighlight: string;
  snowMid: string;
  snowShadow: string;
  snowDeep: string;
  footprint: string;
  wood: string;
  woodDark: string;
  sledRed: string;
  sledHighlight: string;
  dogFur: string;
  dogFurLight: string;
  dogFurShade: string;
  dogEarInner: string;
  dogCheek: string;
  dogScarf: string;
  dogNose: string;
  pineDark: string;
  pineMid: string;
  pineLight: string;
  trunk: string;
  lanternMetal: string;
  lanternGlow: string;
  villagers: VillagerPalette[];
  scarfColors: string[];
}

function readCssVar(name: string): string {
  if (typeof window === "undefined") return "";
  return getComputedStyle(document.documentElement)
    .getPropertyValue(name)
    .trim();
}

export function resolvePalette(timeOfDay: TimeOfDay = "night"): ScenePalette {
  const theme = document.documentElement.getAttribute("data-theme");
  const isLight = theme === "light";
  const isDay = timeOfDay === "day";

  const hostBg = readCssVar("--color-background-primary");
  const hostSecondary = readCssVar("--color-background-secondary");
  const hostBorder = readCssVar("--color-border-primary");

  return {
    timeOfDay,
    isLight,
    outline: "#151924",
    skyTop: isDay ? "#5ab2f5" : isLight ? "#1b273c" : hostBg || "#1b202b",
    skyMid: isDay ? "#96d2fb" : isLight ? "#24344e" : "#222734",
    skyBottom: isDay ? "#d4eefc" : isLight ? "#2d405e" : "#283040",
    star: "#f8fafc",
    starDim: "#94a3b8",
    moon: "#fef3c7",
    moonGlow: "#fef08a",
    sunGlow: "#fde047",
    horizonPine: isDay ? "#8ab8e3" : isLight ? "#1d2d44" : "#1a212e",
    horizonPineLit: isDay ? "#a5ccef" : isLight ? "#253852" : "#212938",
    panelBg: isLight ? "#2c3442" : hostSecondary || "#282c34",
    panelBorder: isLight ? "#465268" : hostBorder || "#3a404c",
    panelAccent: "#4b5568",
    snowHighlight: "#ffffff",
    snowMid: isDay ? "#f0f7ff" : "#e3efff",
    snowShadow: isDay ? "#cfe3fc" : "#bfd7f8",
    snowDeep: isDay ? "#9ec0eb" : "#8fb0dc",
    footprint: isDay ? "#b6d1f3" : "#a6c1e8",
    wood: "#a36334",
    woodDark: "#6a3a18",
    sledRed: "#e11d48",
    sledHighlight: "#fb7185",
    dogFur: "#eba34d",
    dogFurLight: "#fff0d1",
    dogFurShade: "#bf6f24",
    dogEarInner: "#fda4af",
    dogCheek: "#fda4af",
    dogScarf: "#ef4444",
    dogNose: "#1e293b",
    pineDark: "#14532d",
    pineMid: "#15803d",
    pineLight: "#22c55e",
    trunk: "#713f12",
    lanternMetal: "#334155",
    lanternGlow: "#fde047",
    villagers: [
      {
        hat: "#ef4444",
        hatShadow: "#b91c1c",
        hatTrim: "#fff5f5",
        hair: "#5c3a21",
        coat: "#e11d48",
        coatShadow: "#9f1239",
        scarf: "#fef3c7",
        scarfShadow: "#fde68a",
        mitten: "#ffffff",
        pants: "#1e293b",
        skin: "#ffd8be",
        cheek: "#fda4af",
        boots: "#4a2511",
      },
      {
        hat: "#14b8a6",
        hatShadow: "#0f766e",
        hatTrim: "#f0fdfa",
        hair: "#292524",
        coat: "#0d9488",
        coatShadow: "#115e59",
        scarf: "#fbbf24",
        scarfShadow: "#d97706",
        mitten: "#fef3c7",
        pants: "#334155",
        skin: "#f6c9a8",
        cheek: "#fb7185",
        boots: "#451a03",
      },
      {
        hat: "#818cf8",
        hatShadow: "#4f46e5",
        hatTrim: "#eef2ff",
        hair: "#d97706",
        coat: "#6366f1",
        coatShadow: "#3730a3",
        scarf: "#fda4af",
        scarfShadow: "#f43f5e",
        mitten: "#ffe4e6",
        pants: "#1e293b",
        skin: "#ffe4cc",
        cheek: "#fda4af",
        boots: "#3f2010",
      },
      {
        hat: "#f59e0b",
        hatShadow: "#b45309",
        hatTrim: "#fffbeb",
        hair: "#451a03",
        coat: "#16a34a",
        coatShadow: "#14532d",
        scarf: "#fb7185",
        scarfShadow: "#e11d48",
        mitten: "#fef3c7",
        pants: "#292524",
        skin: "#f5c6a0",
        cheek: "#fda4af",
        boots: "#451a03",
      },
    ],
    scarfColors: ["#ef4444", "#38bdf8", "#f59e0b", "#a855f7", "#10b981"],
  };
}
