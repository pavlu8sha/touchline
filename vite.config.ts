import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";
/* `--mode file` packs everything into one index.html that opens from a disk. */
export default defineConfig(({ mode }) => ({
  assetsInclude: ["**/*.glb"],
  base: "./",
  plugins: mode === "file" ? [viteSingleFile()] : [],
}));
