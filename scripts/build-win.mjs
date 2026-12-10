import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "..");

function findDotnet() {
  const localDotnet = path.join(os.homedir(), ".dotnet", "dotnet");
  if (fs.existsSync(localDotnet)) return localDotnet;
  return "dotnet";
}

const standalone = process.argv.includes("--standalone");
const dotnet = findDotnet();
const csproj = path.join(REPO_ROOT, "overlay-win", "XmasOverlay.csproj");
const outDir = path.join(
  REPO_ROOT,
  "dist",
  standalone ? "win-x64-standalone" : "win-x64"
);

execFileSync(
  dotnet,
  [
    "publish",
    csproj,
    "-c",
    "Release",
    "-r",
    "win-x64",
    "--self-contained",
    standalone ? "true" : "false",
    "-p:PublishSingleFile=true",
    "-p:EnableWindowsTargeting=true",
    "-o",
    outDir,
  ],
  { stdio: "inherit" }
);

console.log(`Built Windows executable in ${outDir}`);
