import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "..");

async function syncWinAssets() {
  const htmlSrc = path.join(REPO_ROOT, "dist", "snow-village.html");
  const icoSrc = path.join(REPO_ROOT, "assets", "AppIcon.ico");
  const winAssetsDir = path.join(REPO_ROOT, "overlay-win", "Assets");

  await fs.mkdir(winAssetsDir, { recursive: true });
  await Promise.all([
    fs.copyFile(htmlSrc, path.join(winAssetsDir, "snow-village.html")),
    fs.copyFile(icoSrc, path.join(winAssetsDir, "AppIcon.ico")),
  ]);

  console.log(`Synced Windows assets into ${winAssetsDir}`);
}

syncWinAssets().catch((err) => {
  console.error("Failed to sync Windows assets:", err);
  process.exit(1);
});
