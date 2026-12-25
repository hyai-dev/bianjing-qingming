import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  publicDir: process.env.ZHIHU_BUILD === "1" ? false : "public",
  build: {
    outDir: "dist",
    emptyOutDir: true,
    assetsDir: "assets",
    sourcemap: false,
    chunkSizeWarningLimit: 800,
  },
});
