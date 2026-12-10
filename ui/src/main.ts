import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
  type McpUiHostContext,
} from "@modelcontextprotocol/ext-apps";
import { type GameKind, MiniGameController } from "./games";
import { resolvePalette } from "./palette";
import { SnowVillageRenderer } from "./renderer";
import { SnowVillageSimulation } from "./simulation";
import {
  playDogBark,
  playNextJingleBellNote,
  playSledLaunch,
  playSnowDrop,
  playTreeTwinkle,
  playVillagerPop,
} from "./sound";
import { buildSpriteBank } from "./sprites";
import { computeMetrics } from "./terrain";
import type {
  SnowIntensity,
  TimeOfDay,
  TriggerEvent,
  VillageSettings,
} from "./types";

const STORAGE_KEY = "agy-xmas-snow-village-v1";

const DEFAULT_SETTINGS: VillageSettings = {
  snowIntensity: "normal",
  timeOfDay: "night",
  showTree: true,
  showLantern: true,
  paused: false,
  dogCount: 1,
  villagerCount: 6,
};

const SNOW_LABELS: Record<SnowIntensity, string> = {
  light: "🌨️ 잔잔",
  normal: "🌨️ 보통",
  blizzard: "🌨️ 폭설",
};

const SNOW_CYCLE: SnowIntensity[] = ["light", "normal", "blizzard"];

interface OverlayNativeBridge {
  __AGY_XMAS_OVERLAY__?: boolean;
  __AGY_XMAS_EDIT_MODE__?: boolean;
  __AGY_XMAS_PLATFORM__?: "mac" | "win";
  webkit?: {
    messageHandlers?: {
      overlay?: {
        postMessage(payload: Record<string, unknown>): void;
      };
    };
  };
  chrome?: {
    webview?: {
      postMessage(payload: Record<string, unknown>): void;
    };
  };
  __agyXmasOverlay?: {
    setEditMode(editing: boolean): void;
    triggerEvent(ev: TriggerEvent): void;
    setSnowIntensity(level: SnowIntensity): void;
    setTimeOfDay(mode: TimeOfDay): void;
    toggleTimeOfDay(): void;
    toggleTree(): void;
    handleGlobalClick(xRatio: number, yRatio: number): void;
    getState(): VillageSettings;
  };
}

function loadLocalSettings(): VillageSettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<VillageSettings>;
    return { ...DEFAULT_SETTINGS, ...parsed };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function saveLocalSettings(settings: VillageSettings): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage failures inside sandboxed/opaque iframe origins
  }
}

function isRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === "object" && val !== null;
}

function detectOverlayMode(): boolean {
  const win = window as unknown as OverlayNativeBridge;
  if (win.__AGY_XMAS_OVERLAY__) return true;
  const params = new URLSearchParams(window.location.search);
  return params.get("mode") === "overlay";
}

function postOverlayMessage(payload: Record<string, unknown>): void {
  const win = window as unknown as OverlayNativeBridge;
  try {
    win.webkit?.messageHandlers?.overlay?.postMessage(payload);
    win.chrome?.webview?.postMessage(payload);
  } catch {
    // Ignore when not running inside native WebView overlay
  }
}

function main(): void {
  const win = window as unknown as OverlayNativeBridge;
  const overlayMode = detectOverlayMode();

  const stage = document.getElementById("stage") as HTMLElement;
  const canvas = document.getElementById("village-canvas") as HTMLCanvasElement;
  const hintBadge = document.getElementById("hint-badge") as HTMLElement;
  const btnSnow = document.getElementById("btn-snow") as HTMLButtonElement;
  const btnTime = document.getElementById("btn-time") as HTMLButtonElement;
  const btnTree = document.getElementById("btn-tree") as HTMLButtonElement;
  const btnGame = document.getElementById("btn-game") as HTMLButtonElement;
  const btnLock = document.getElementById("btn-lock") as HTMLButtonElement;
  const btnClose = document.getElementById("btn-close") as HTMLButtonElement | null;
  const gamePicker = document.getElementById("game-picker") as HTMLElement;
  const gameHud = document.getElementById("game-hud") as HTMLElement;
  const gameTitle = document.getElementById("game-title") as HTMLElement;
  const gameStat = document.getElementById("game-stat") as HTMLElement;
  const gameBest = document.getElementById("game-best") as HTMLElement;
  const btnGameRestart = document.getElementById("btn-game-restart") as HTMLButtonElement;
  const btnGameExit = document.getElementById("btn-game-exit") as HTMLButtonElement;
  const gameButtons = Array.from(
    document.querySelectorAll<HTMLButtonElement>("[data-game]")
  );
  const winResizeGrip = document.getElementById("win-resize-grip") as HTMLElement | null;
  const eventButtons = Array.from(
    document.querySelectorAll<HTMLButtonElement>("[data-event]")
  );

  if (overlayMode) {
    document.documentElement.classList.add("is-overlay");
    if (win.__AGY_XMAS_PLATFORM__ === "win") {
      document.documentElement.classList.add("is-win");
    }
    hintBadge.textContent = "드래그: 이동 · 우측 하단: 크기 · 우클릭: 메뉴/잠금해제";
    if (win.__AGY_XMAS_EDIT_MODE__ === false) {
      document.documentElement.classList.add("is-locked");
    }
    window.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      if (
        win.__AGY_XMAS_PLATFORM__ === "win" &&
        !document.documentElement.classList.contains("is-locked")
      ) {
        postOverlayMessage({ action: "contextMenu" });
      }
    });

    if (win.__AGY_XMAS_PLATFORM__ === "win") {
      hintBadge.addEventListener("pointerdown", (e) => {
        if (e.button !== 0 || document.documentElement.classList.contains("is-locked")) {
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        postOverlayMessage({ action: "startDrag" });
      });

      winResizeGrip?.addEventListener("pointerdown", (e) => {
        if (e.button !== 0 || document.documentElement.classList.contains("is-locked")) {
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        postOverlayMessage({ action: "startResize" });
      });
    }
  }

  let settings: VillageSettings = loadLocalSettings();
  let palette = resolvePalette(settings.timeOfDay);
  let sprites = buildSpriteBank(palette);

  const initialRect = stage.getBoundingClientRect();
  const initialMetrics = computeMetrics(
    Math.max(320, initialRect.width || window.innerWidth),
    Math.max(overlayMode ? 110 : 240, initialRect.height || window.innerHeight),
    overlayMode
  );

  const sim = new SnowVillageSimulation(initialMetrics, settings);
  const renderer = new SnowVillageRenderer();
  const game = new MiniGameController();

  const motionQuery = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  sim.reducedMotion = Boolean(motionQuery?.matches);
  motionQuery?.addEventListener?.("change", (ev) => {
    sim.reducedMotion = ev.matches;
  });

  function refreshThemeAssets(): void {
    palette = resolvePalette(settings.timeOfDay);
    sprites = buildSpriteBank(palette);
  }

  function syncToolbar(): void {
    btnSnow.textContent = SNOW_LABELS[settings.snowIntensity];
    btnTime.textContent = settings.timeOfDay === "day" ? "☀️ 낮" : "🌙 밤";
    btnTime.classList.toggle("pill-btn--day", settings.timeOfDay === "day");
    btnTree.classList.toggle("is-active", settings.showTree);
  }

  function applySettings(
    patch: Partial<VillageSettings>,
    persistToServer: boolean
  ): void {
    const prevTime = settings.timeOfDay;
    settings = { ...settings, ...patch };
    sim.updateSettings(settings);
    if (settings.timeOfDay !== prevTime) {
      refreshThemeAssets();
    }
    syncToolbar();
    saveLocalSettings(settings);

    if (overlayMode) {
      postOverlayMessage({ action: "stateChanged", state: settings });
      return;
    }

    if (persistToServer && mcpConnected && app.getHostCapabilities()?.serverTools) {
      void app
        .callServerTool({
          name: "save_village_state",
          arguments: patch,
        })
        .catch(() => {});
    }
  }

  // --- MCP Apps SDK Setup (skipped in transparent desktop overlay mode) ---
  const app = new App({ name: "Agy Xmas — Snow Village", version: "1.1.0" }, {});
  let mcpConnected = false;

  function applyHostCtx(ctx?: McpUiHostContext): void {
    if (!ctx) return;
    if (ctx.theme) {
      applyDocumentTheme(ctx.theme);
    }
    if (ctx.styles?.variables) {
      applyHostStyleVariables(ctx.styles.variables);
    }
    refreshThemeAssets();
  }

  if (!overlayMode) {
    // Register handlers BEFORE connect() so no notification is missed
    app.ontoolinput = ({ arguments: args }) => {
      if (!isRecord(args)) return;
      const patch: Partial<VillageSettings> = {};
      if (
        args.snowIntensity === "light" ||
        args.snowIntensity === "normal" ||
        args.snowIntensity === "blizzard"
      ) {
        patch.snowIntensity = args.snowIntensity;
      }
      if (args.timeOfDay === "day" || args.timeOfDay === "night") {
        patch.timeOfDay = args.timeOfDay;
      }
      if (typeof args.showTree === "boolean") {
        patch.showTree = args.showTree;
      }
      if (Object.keys(patch).length > 0) {
        applySettings(patch, false);
      }
    };

    app.ontoolresult = (result) => {
      const sc = result.structuredContent;
      if (!isRecord(sc)) return;

      if (isRecord(sc.state)) {
        applySettings(sc.state as Partial<VillageSettings>, false);
      }
      if (
        sc.triggerEvent === "snowman" ||
        sc.triggerEvent === "snowball_fight" ||
        sc.triggerEvent === "sled" ||
        sc.triggerEvent === "dog_zoomies"
      ) {
        sim.triggerEvent(sc.triggerEvent);
      }
    };

    app.onhostcontextchanged = (ctx) => {
      applyHostCtx(ctx);
    };

    if (window.parent !== window) {
      void app
        .connect()
        .then(async () => {
          mcpConnected = true;
          applyHostCtx(app.getHostContext());
          if (app.getHostCapabilities()?.serverTools) {
            try {
              const res = await app.callServerTool({
                name: "get_village_state",
                arguments: {},
              });
              if (
                isRecord(res.structuredContent) &&
                isRecord(res.structuredContent.state)
              ) {
                applySettings(
                  res.structuredContent.state as Partial<VillageSettings>,
                  false
                );
              }
            } catch {
              // Keep default/local state if initial fetch fails
            }
          }
        })
        .catch(() => {
          mcpConnected = false;
        });
    }
  } else {
    // Expose native Swift bridge API
    win.__agyXmasOverlay = {
      setEditMode(editing: boolean) {
        document.documentElement.classList.toggle("is-locked", !editing);
      },
      triggerEvent(ev: TriggerEvent) {
        sim.triggerEvent(ev);
      },
      setSnowIntensity(level: SnowIntensity) {
        applySettings({ snowIntensity: level }, false);
      },
      setTimeOfDay(mode: TimeOfDay) {
        applySettings({ timeOfDay: mode }, false);
      },
      toggleTimeOfDay() {
        applySettings(
          { timeOfDay: settings.timeOfDay === "day" ? "night" : "day" },
          false
        );
      },
      toggleTree() {
        applySettings({ showTree: !settings.showTree }, false);
      },
      handleGlobalClick(xRatio: number, yRatio: number) {
        const vx = Math.max(0, Math.min(1, xRatio)) * sim.metrics.vw;
        const vy = Math.max(0, Math.min(1, yRatio)) * sim.metrics.vh;
        handleVirtualClick(vx, vy);
      },
      getState() {
        return { ...settings };
      },
    };
  }

  // --- Toolbar & Canvas Interactions ---
  for (const btn of eventButtons) {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const ev = btn.dataset.event as TriggerEvent | undefined;
      if (ev) {
        sim.triggerEvent(ev);
      }
    });
  }

  btnSnow.addEventListener("click", (e) => {
    e.stopPropagation();
    const idx = SNOW_CYCLE.indexOf(settings.snowIntensity);
    const next = SNOW_CYCLE[(idx + 1) % SNOW_CYCLE.length];
    applySettings({ snowIntensity: next }, true);
  });

  btnTime.addEventListener("click", (e) => {
    e.stopPropagation();
    const next: TimeOfDay = settings.timeOfDay === "day" ? "night" : "day";
    applySettings({ timeOfDay: next }, true);
  });

  btnTree.addEventListener("click", (e) => {
    e.stopPropagation();
    applySettings({ showTree: !settings.showTree }, true);
  });

  function syncGameHud(): void {
    const snap = game.getHudSnapshot();
    btnGame.classList.toggle("is-active", snap.active);
    gameHud.hidden = !snap.active;
    if (!snap.active) return;

    gameTitle.textContent = snap.title;
    if (snap.finished) {
      gameStat.textContent = snap.summary;
      gameBest.textContent = "";
    } else if (snap.kind === "target") {
      const comboText = snap.combo > 1 ? ` · ${snap.combo}콤보` : "";
      const tag = snap.statusTag ? `${snap.statusTag} · ` : "";
      gameStat.textContent = `${tag}${snap.score}점${comboText} · ${snap.timeLeft}s`;
      gameBest.textContent = `최고 ${snap.bestScore}`;
    } else if (snap.kind === "runner") {
      const hearts = "♥".repeat(Math.max(0, snap.lives));
      const tag = snap.statusTag ? `${snap.statusTag} · ` : "";
      gameStat.textContent = `${tag}${hearts} · ${snap.score}점`;
      gameBest.textContent = `최고 ${snap.bestScore}`;
    } else if (snap.kind === "treasure") {
      const tag = snap.statusTag ? `${snap.statusTag} · ` : "";
      gameStat.textContent = `${tag}보물 ${snap.foundCount}/${snap.totalCount} · ${snap.timeLeft}s`;
      gameBest.textContent = `최고 ${snap.bestScore}`;
    }
  }

  function startGame(kind: GameKind): void {
    gamePicker.hidden = true;
    if (kind === "none") {
      game.stop();
      sim.exitGameMode();
    } else {
      sim.enterGameMode(kind);
      game.start(kind, sim);
    }
    syncGameHud();
  }

  btnGame.addEventListener("click", (e) => {
    e.stopPropagation();
    if (game.kind !== "none" && gamePicker.hidden) {
      gamePicker.hidden = false;
    } else {
      gamePicker.hidden = !gamePicker.hidden;
    }
  });

  for (const gb of gameButtons) {
    gb.addEventListener("click", (e) => {
      e.stopPropagation();
      const kind = gb.dataset.game as GameKind | undefined;
      if (kind) {
        startGame(kind);
      }
    });
  }

  btnGameRestart.addEventListener("click", (e) => {
    e.stopPropagation();
    if (game.kind !== "none") {
      startGame(game.kind);
    }
  });

  btnGameExit.addEventListener("click", (e) => {
    e.stopPropagation();
    startGame("none");
  });

  window.addEventListener("keydown", (e) => {
    if (game.handleKeyDown(e.key)) {
      e.preventDefault();
    }
  });

  btnLock.addEventListener("click", (e) => {
    e.stopPropagation();
    gamePicker.hidden = true;
    document.documentElement.classList.add("is-locked");
    postOverlayMessage({ action: "lock" });
  });

  btnClose?.addEventListener("click", (e) => {
    e.stopPropagation();
    postOverlayMessage({ action: "quit" });
  });

  function toVirtualCoords(clientX: number, clientY: number): [number, number] {
    const rect = canvas.getBoundingClientRect();
    const xRatio = rect.width > 0 ? (clientX - rect.left) / rect.width : 0.5;
    const yRatio = rect.height > 0 ? (clientY - rect.top) / rect.height : 0.5;
    return [xRatio * sim.metrics.vw, yRatio * sim.metrics.vh];
  }

  canvas.addEventListener("pointermove", (e) => {
    const [vx, vy] = toVirtualCoords(e.clientX, e.clientY);
    sim.setHover(vx, vy);
    game.setHover(vx, vy);
  });

  canvas.addEventListener("pointerleave", () => {
    sim.setHover(null, null);
    game.setHover(null, null);
  });

  function handleVirtualClick(vx: number, vy: number): void {
    if (game.kind !== "none") {
      gamePicker.hidden = true;
      game.handleClick(vx, vy, sim);
      syncGameHud();
      return;
    }

    const hit = sim.handleClick(vx, vy);
    switch (hit) {
      case "snowman": {
        const played = playNextJingleBellNote();
        if (played.isFinale) {
          sim.spawnSparkles(vx, vy - 6, 16);
          sim.spawnBubble(vx, vy - 16, "heart");
        }
        break;
      }
      case "tree":
        playTreeTwinkle();
        break;
      case "villager":
        playVillagerPop();
        break;
      case "dog":
        playDogBark();
        break;
      case "sled":
        playSledLaunch();
        break;
      case "snowball":
        playSnowDrop();
        break;
    }
  }

  canvas.addEventListener("click", (e) => {
    const [vx, vy] = toVirtualCoords(e.clientX, e.clientY);
    handleVirtualClick(vx, vy);
  });

  // --- Responsive ResizeObserver ---
  const resizeObserver = new ResizeObserver((entries) => {
    const entry = entries[0];
    if (!entry) return;
    const { width, height } = entry.contentRect;
    if (width < 20 || height < 20) return;
    const nextMetrics = computeMetrics(width, height, overlayMode);
    sim.resize(nextMetrics);
  });
  resizeObserver.observe(stage);

  syncToolbar();
  if (overlayMode) {
    postOverlayMessage({ action: "stateChanged", state: settings });
  }

  // --- Render Loop ---
  let lastTs = performance.now();
  let hudTick = 0;
  function frame(now: number): void {
    const dt = (now - lastTs) / 1000;
    lastTs = now;
    sim.step(dt);
    if (game.kind !== "none") {
      game.step(Math.min(0.05, Math.max(0.001, dt)), sim);
      hudTick += dt;
      if (hudTick >= 0.1) {
        hudTick = 0;
        syncGameHud();
      }
    }
    renderer.render(canvas, sim, palette, sprites, overlayMode, game);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

main();
