import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "..");

async function build() {
  const templatePath = path.join(REPO_ROOT, "ui", "template.html");
  const entryTs = path.join(REPO_ROOT, "ui", "src", "main.ts");
  const entryCss = path.join(REPO_ROOT, "ui", "src", "styles.css");
  const outDir = path.join(REPO_ROOT, "dist");
  const outHtml = path.join(outDir, "snow-village.html");

  const [template, jsRes, cssRes] = await Promise.all([
    fs.readFile(templatePath, "utf8"),
    esbuild.build({
      entryPoints: [entryTs],
      bundle: true,
      write: false,
      minify: true,
      format: "iife",
      platform: "browser",
      target: ["es2022"],
    }),
    esbuild.build({
      entryPoints: [entryCss],
      bundle: true,
      write: false,
      minify: true,
      loader: { ".css": "css" },
    }),
  ]);

  const jsCode = jsRes.outputFiles[0]?.text ?? "";
  const cssCode = cssRes.outputFiles[0]?.text ?? "";

  if (!jsCode.trim() || !cssCode.trim()) {
    throw new Error("Bundled JS or CSS output is empty.");
  }

  // Avoid closing tags inside inline scripts/styles
  const safeJs = jsCode.replace(/<\/script/gi, "<\\/script");
  const safeCss = cssCode.replace(/<\/style/gi, "<\\/style");

  const html = template
    .replace("/*__INLINE_CSS__*/", () => safeCss)
    .replace("/*__INLINE_JS__*/", () => safeJs);

  if (/<script\b[^>]*\bsrc=/i.test(html) || /<link\b[^>]*\bhref=/i.test(html)) {
    throw new Error("Self-contained HTML must not reference external scripts or stylesheets.");
  }

  await fs.mkdir(outDir, { recursive: true });
  await fs.writeFile(outHtml, html, "utf8");

  const bytes = Buffer.byteLength(html, "utf8");
  console.log(`Built ${outHtml} (${(bytes / 1024).toFixed(1)} KiB)`);
}

build().catch((err) => {
  console.error("Build failed:", err);
  process.exit(1);
});
