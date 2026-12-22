import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";
export default defineConfig({
  assetsInclude: ["**/*.glb"],
  base: "./",
  plugins: [viteSingleFile()],
});
