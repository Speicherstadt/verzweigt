import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { paraglideVitePlugin } from "@inlang/paraglide-js";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig } from "vite";

const pkg = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")) as { version: string };

export default defineConfig({
  server: { port: 3000 },
  resolve: {
    alias: {
      "~": fileURLToPath(new URL("./src", import.meta.url)),
      // Diffs ohne Highlighting: highlight.js nicht mitliefern (src/lib/diff-highlighter-stub.ts)
      "@git-diff-view/lowlight": fileURLToPath(new URL("./src/lib/diff-highlighter-stub.ts", import.meta.url)),
    },
  },
  define: { __VERZWEIGT_VERSION__: JSON.stringify(pkg.version) },
  plugins: [
    paraglideVitePlugin({
      project: "./project.inlang",
      outdir: "./src/paraglide",
      // Keine Sprache in der URL, /de wäre sonst ein Benutzer: erst das Cookie (Umschalter), dann der Browser, dann Englisch
      strategy: ["cookie", "preferredLanguage", "baseLocale"],
      cookieName: "verzweigt-locale",
    }),
    tailwindcss(),
    tanstackStart({ srcDirectory: "src" }),
    // node-server statt bun: Bun.serve trennt Antworten, die länger als sein idleTimeout brauchen (wie in Haben)
    nitro({ preset: "node-server", compressPublicAssets: { gzip: true, brotli: true } }),
    viteReact(),
  ],
  ssr: {
    // Shiki lädt Grammatiken und Themes zur Laufzeit aus seinem Paket
    external: ["shiki"],
  },
});
