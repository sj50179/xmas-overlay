import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { readState, writeState } from "./state.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "..");

const APP_URI = "ui://agy-xmas/snow-village.html";
const APP_MIME_TYPE = "text/html;profile=mcp-app";
const VALID_EVENTS = ["snowman", "snowball_fight", "sled", "dog_zoomies"];

function parseCliArgs(argv) {
  let dataDir = path.join(os.homedir(), ".gemini", "config", "plugins-data", "agy-xmas");
  let htmlPath = path.join(REPO_ROOT, "dist", "snow-village.html");

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg.startsWith("--data-dir=")) {
      dataDir = arg.slice("--data-dir=".length);
    } else if (arg === "--data-dir" && i + 1 < argv.length) {
      dataDir = argv[++i];
    } else if (arg.startsWith("--html-path=")) {
      htmlPath = arg.slice("--html-path=".length);
    } else if (arg === "--html-path" && i + 1 < argv.length) {
      htmlPath = argv[++i];
    }
  }

  return {
    dataDir: path.resolve(dataDir),
    htmlPath: path.resolve(htmlPath),
  };
}

const { dataDir, htmlPath } = parseCliArgs(process.argv.slice(2));

const server = new McpServer(
  {
    name: "agy-xmas-snow-village",
    version: "1.0.0",
  },
  {
    capabilities: {
      tools: {},
      resources: {},
    },
  }
);

server.registerResource(
  "Snow Village UI",
  APP_URI,
  {
    title: "Snow Village Pixel Art",
    description: "Interactive pixel-art winter snow village scene",
    mimeType: APP_MIME_TYPE,
    _meta: {
      ui: {
        prefersBorder: false,
      },
    },
  },
  async () => {
    const html = await fs.readFile(htmlPath, "utf8");
    return {
      contents: [
        {
          uri: APP_URI,
          mimeType: APP_MIME_TYPE,
          text: html,
          _meta: {
            ui: {
              prefersBorder: false,
            },
          },
        },
      ],
    };
  }
);

const openSnowVillageSchema = {
  snowIntensity: z
    .enum(["light", "normal", "blizzard"])
    .optional()
    .describe("Snowfall intensity: light, normal, or blizzard."),
  timeOfDay: z
    .enum(["day", "night"])
    .optional()
    .describe("Time of day atmosphere: day or night."),
  showTree: z
    .boolean()
    .optional()
    .describe("Whether to display the twinkling pixel Christmas tree."),
  triggerEvent: z
    .enum(["snowman", "snowball_fight", "sled", "dog_zoomies"])
    .optional()
    .describe("Optional immediate winter event to trigger on open."),
};

server.registerTool(
  "open_snow_village",
  {
    title: "Snow Village",
    description:
      "Open the interactive pixel-art winter snow village widget where pixel villagers build snowmen, have snowball fights, ride sleds, and play with a dog.",
    inputSchema: openSnowVillageSchema,
    _meta: {
      ui: {
        resourceUri: APP_URI,
      },
      "com.google.antigravity/ui": {
        entrypoints: [
          { type: "aux_pane", title: "Snow Village" },
          { type: "global", title: "Snow Village" },
        ],
      },
    },
  },
  async (args = {}) => {
    const patch = {};
    if (args.snowIntensity !== undefined) {
      patch.snowIntensity = args.snowIntensity;
    }
    if (args.timeOfDay !== undefined) {
      patch.timeOfDay = args.timeOfDay;
    }
    if (args.showTree !== undefined) {
      patch.showTree = args.showTree;
    }
    const state =
      Object.keys(patch).length > 0
        ? await writeState(dataDir, patch)
        : await readState(dataDir);

    const triggerEvent =
      args.triggerEvent && VALID_EVENTS.includes(args.triggerEvent)
        ? args.triggerEvent
        : null;

    const summaryParts = [
      `Snow Village opened (snow: ${state.snowIntensity}, tree: ${state.showTree ? "on" : "off"}).`,
    ];
    if (triggerEvent) {
      summaryParts.push(`Triggered event: ${triggerEvent}.`);
    }

    return {
      content: [{ type: "text", text: summaryParts.join(" ") }],
      structuredContent: {
        state,
        triggerEvent,
      },
    };
  }
);

server.registerTool(
  "get_village_state",
  {
    title: "Get Village State",
    description: "Read persisted Snow Village settings.",
    _meta: {
      ui: {
        visibility: ["app"],
      },
    },
  },
  async () => {
    const state = await readState(dataDir);
    return {
      content: [{ type: "text", text: JSON.stringify(state) }],
      structuredContent: { state },
    };
  }
);

const saveStateSchema = {
  snowIntensity: z.enum(["light", "normal", "blizzard"]).optional(),
  timeOfDay: z.enum(["day", "night"]).optional(),
  showTree: z.boolean().optional(),
  showLantern: z.boolean().optional(),
  paused: z.boolean().optional(),
  dogCount: z.union([z.literal(1), z.literal(2)]).optional(),
  villagerCount: z.number().int().min(3).max(10).optional(),
};

server.registerTool(
  "save_village_state",
  {
    title: "Save Village State",
    description: "Persist Snow Village settings.",
    inputSchema: saveStateSchema,
    _meta: {
      ui: {
        visibility: ["app"],
      },
    },
  },
  async (args = {}) => {
    const state = await writeState(dataDir, args);
    return {
      content: [{ type: "text", text: JSON.stringify(state) }],
      structuredContent: { state },
    };
  }
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error("Snow Village MCP server error:", err);
  process.exit(1);
});
