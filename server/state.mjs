import fs from "node:fs/promises";
import path from "node:path";

export const DEFAULT_STATE = Object.freeze({
  snowIntensity: "normal",
  timeOfDay: "night",
  showTree: true,
  showLantern: true,
  paused: false,
  dogCount: 1,
  villagerCount: 6,
});

const VALID_INTENSITIES = new Set(["light", "normal", "blizzard"]);
const VALID_TIMES = new Set(["day", "night"]);

export function normalizeState(raw) {
  const obj = raw && typeof raw === "object" ? raw : {};
  const snowIntensity = VALID_INTENSITIES.has(obj.snowIntensity)
    ? obj.snowIntensity
    : DEFAULT_STATE.snowIntensity;
  const timeOfDay = VALID_TIMES.has(obj.timeOfDay)
    ? obj.timeOfDay
    : DEFAULT_STATE.timeOfDay;
  const showTree =
    typeof obj.showTree === "boolean" ? obj.showTree : DEFAULT_STATE.showTree;
  const showLantern =
    typeof obj.showLantern === "boolean"
      ? obj.showLantern
      : DEFAULT_STATE.showLantern;
  const paused =
    typeof obj.paused === "boolean" ? obj.paused : DEFAULT_STATE.paused;
  const dogCount = obj.dogCount === 2 ? 2 : 1;
  const villagerCount =
    typeof obj.villagerCount === "number" &&
    Number.isFinite(obj.villagerCount) &&
    obj.villagerCount >= 3 &&
    obj.villagerCount <= 10
      ? Math.round(obj.villagerCount)
      : DEFAULT_STATE.villagerCount;

  return {
    snowIntensity,
    timeOfDay,
    showTree,
    showLantern,
    paused,
    dogCount,
    villagerCount,
  };
}

export async function readState(dataDir) {
  const filePath = path.join(dataDir, "state.json");
  try {
    const raw = await fs.readFile(filePath, "utf8");
    return normalizeState(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_STATE };
  }
}

export async function writeState(dataDir, patch) {
  const current = await readState(dataDir);
  const next = normalizeState({ ...current, ...(patch || {}) });
  await fs.mkdir(dataDir, { recursive: true });
  const filePath = path.join(dataDir, "state.json");
  const tmpPath = `${filePath}.tmp.${process.pid}.${Date.now()}`;
  await fs.writeFile(tmpPath, `${JSON.stringify(next, null, 2)}\n`, "utf8");
  await fs.rename(tmpPath, filePath);
  return next;
}
