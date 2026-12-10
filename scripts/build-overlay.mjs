import { execFileSync } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "..");

async function buildOverlay() {
  const htmlSrc = path.join(REPO_ROOT, "dist", "snow-village.html");
  const icnsSrc = path.join(REPO_ROOT, "assets", "AppIcon.icns");
  const swiftSrc = path.join(REPO_ROOT, "overlay", "XmasOverlay.swift");
  const appDir = path.join(REPO_ROOT, "dist", "XmasOverlay.app");
  const contentsDir = path.join(appDir, "Contents");
  const macosDir = path.join(contentsDir, "MacOS");
  const resourcesDir = path.join(contentsDir, "Resources");

  // Ensure snow-village.html exists first
  await fs.access(htmlSrc);

  await fs.mkdir(macosDir, { recursive: true });
  await fs.mkdir(resourcesDir, { recursive: true });

  const binPath = path.join(macosDir, "XmasOverlay");
  const cacheDir = "/tmp/agy-xmas-swift-cache";
  await fs.mkdir(cacheDir, { recursive: true });
  execFileSync(
    "swiftc",
    [
      "-O",
      "-module-cache-path",
      cacheDir,
      "-framework",
      "Cocoa",
      "-framework",
      "WebKit",
      "-framework",
      "Carbon",
      "-o",
      binPath,
      swiftSrc,
    ],
    {
      stdio: "inherit",
      env: { ...process.env, CLANG_MODULE_CACHE_PATH: cacheDir },
    }
  );

  const infoPlist = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleDevelopmentRegion</key>
  <string>ko</string>
  <key>CFBundleExecutable</key>
  <string>XmasOverlay</string>
  <key>CFBundleIdentifier</key>
  <string>com.xmas.overlay</string>
  <key>CFBundleInfoDictionaryVersion</key>
  <string>6.0</string>
  <key>CFBundleName</key>
  <string>XmasOverlay</string>
  <key>CFBundleDisplayName</key>
  <string>XmasOverlay</string>
  <key>CFBundleIconFile</key>
  <string>AppIcon</string>
  <key>CFBundlePackageType</key>
  <string>APPL</string>
  <key>CFBundleShortVersionString</key>
  <string>1.1.1</string>
  <key>CFBundleVersion</key>
  <string>1</string>
  <key>LSMinimumSystemVersion</key>
  <string>13.0</string>
  <key>LSUIElement</key>
  <true/>
  <key>NSHighResolutionCapable</key>
  <true/>
</dict>
</plist>
`;

  const plistPath = path.join(contentsDir, "Info.plist");
  await fs.writeFile(plistPath, infoPlist, "utf8");
  await fs.copyFile(htmlSrc, path.join(resourcesDir, "snow-village.html"));
  try {
    await fs.access(icnsSrc);
    await fs.copyFile(icnsSrc, path.join(resourcesDir, "AppIcon.icns"));
  } catch {
    console.warn("AppIcon.icns not found; skipping icon copy.");
  }

  execFileSync("plutil", ["-lint", plistPath], { stdio: "inherit" });

  try {
    execFileSync("codesign", ["--force", "--deep", "--sign", "-", appDir], {
      stdio: "inherit",
    });
  } catch (err) {
    console.warn("codesign skipped or failed:", err.message);
  }

  try {
    execFileSync("touch", [appDir]);
  } catch {
    // ignore touch errors
  }

  console.log(`Built ${appDir}`);
}

buildOverlay().catch((err) => {
  console.error("Overlay build failed:", err);
  process.exit(1);
});
