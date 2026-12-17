import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";
import { nodePolyfills } from 'vite-plugin-node-polyfills'
import vue from "@vitejs/plugin-vue";

export default defineConfig({
  base: "",
  build: {
    outDir: "docs",
    emptyOutDir: true,
  },
  plugins: [
    vue(),
    nodePolyfills({
        globals: {
            process: true
        }
    })
  ],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "@lib": fileURLToPath(new URL("./lib", import.meta.url)),
    },
  },
});
