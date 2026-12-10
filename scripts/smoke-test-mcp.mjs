import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "..");

async function main() {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "agy-xmas-test-"));
  const htmlPath = path.join(REPO_ROOT, "dist", "snow-village.html");
  const launcher = path.join(REPO_ROOT, "bin", "agy-xmas-server");

  const child = spawn(
    "bash",
    [launcher, `--data-dir=${tempDir}`, `--html-path=${htmlPath}`],
    {
      stdio: ["pipe", "pipe", "pipe"],
    }
  );

  let stderrLog = "";
  child.stderr.on("data", (chunk) => {
    stderrLog += chunk.toString();
  });

  const pending = new Map();
  let stdoutBuf = "";

  child.stdout.on("data", (chunk) => {
    stdoutBuf += chunk.toString();
    let idx = stdoutBuf.indexOf("\n");
    while (idx !== -1) {
      const line = stdoutBuf.slice(0, idx).trim();
      stdoutBuf = stdoutBuf.slice(idx + 1);
      if (line) {
        const msg = JSON.parse(line);
        if (msg.id !== undefined && pending.has(msg.id)) {
          const { resolve, reject } = pending.get(msg.id);
          pending.delete(msg.id);
          if (msg.error) {
            reject(new Error(`RPC error ${msg.error.code}: ${msg.error.message}`));
          } else {
            resolve(msg.result);
          }
        }
      }
      idx = stdoutBuf.indexOf("\n");
    }
  });

  let nextId = 1;
  function request(method, params = {}) {
    const id = nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error(`Timeout waiting for ${method} (stderr: ${stderrLog})`));
      }, 6000);
      pending.set(id, {
        resolve: (val) => {
          clearTimeout(timer);
          resolve(val);
        },
        reject: (err) => {
          clearTimeout(timer);
          reject(err);
        },
      });
      child.stdin.write(
        `${JSON.stringify({ jsonrpc: "2.0", id, method, params })}\n`
      );
    });
  }

  function notify(method, params = {}) {
    child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", method, params })}\n`);
  }

  try {
    const initRes = await request("initialize", {
      protocolVersion: "2024-11-05",
      capabilities: {},
      clientInfo: { name: "smoke-test", version: "1.0.0" },
    });
    assert.ok(initRes.capabilities?.tools, "Server must declare tools capability");
    assert.ok(
      initRes.capabilities?.resources,
      "Server must declare resources capability"
    );

    notify("notifications/initialized");

    const toolsRes = await request("tools/list");
    const openTool = toolsRes.tools.find((t) => t.name === "open_snow_village");
    assert.ok(openTool, "open_snow_village tool must be listed");
    assert.equal(
      openTool._meta?.ui?.resourceUri,
      "ui://agy-xmas/snow-village.html",
      "open_snow_village _meta.ui.resourceUri mismatch"
    );
    const entrypoints =
      openTool._meta?.["com.google.antigravity/ui"]?.entrypoints ?? [];
    assert.ok(
      entrypoints.some((e) => e.type === "aux_pane") &&
        entrypoints.some((e) => e.type === "global"),
      "Entrypoints must include aux_pane and global"
    );

    const resList = await request("resources/list");
    const uiRes = resList.resources.find(
      (r) => r.uri === "ui://agy-xmas/snow-village.html"
    );
    assert.ok(uiRes, "UI resource must be listed");
    assert.equal(uiRes.mimeType, "text/html;profile=mcp-app");

    const readRes = await request("resources/read", {
      uri: "ui://agy-xmas/snow-village.html",
    });
    assert.equal(readRes.contents[0].mimeType, "text/html;profile=mcp-app");
    assert.ok(
      readRes.contents[0].text.includes("<canvas id=\"village-canvas\""),
      "UI HTML must contain #village-canvas"
    );

    const openEmpty = await request("tools/call", {
      name: "open_snow_village",
      arguments: {},
    });
    assert.equal(openEmpty.structuredContent.state.snowIntensity, "normal");
    assert.equal(openEmpty.structuredContent.state.showTree, true);

    const saveRes = await request("tools/call", {
      name: "save_village_state",
      arguments: { snowIntensity: "blizzard", showTree: false },
    });
    assert.equal(saveRes.structuredContent.state.snowIntensity, "blizzard");
    assert.equal(saveRes.structuredContent.state.showTree, false);

    const getRes = await request("tools/call", {
      name: "get_village_state",
      arguments: {},
    });
    assert.equal(getRes.structuredContent.state.snowIntensity, "blizzard");
    assert.equal(getRes.structuredContent.state.showTree, false);

    const diskState = JSON.parse(
      await fs.readFile(path.join(tempDir, "state.json"), "utf8")
    );
    assert.equal(diskState.snowIntensity, "blizzard");
    assert.equal(diskState.showTree, false);

    console.log("MCP smoke test passed: tools, resources, entrypoints, and persistence OK.");
  } finally {
    child.kill("SIGTERM");
    await fs.rm(tempDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
