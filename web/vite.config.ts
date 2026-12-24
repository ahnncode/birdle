import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// The app lives in web/ and imports the rules from ../core and the dataset from ../data.
export default defineConfig({
  root: __dirname,
  // Relative asset paths, so the build works at any URL (a deploy preview, a subfolder).
  base: "./",
  plugins: [react()],
  server: { fs: { allow: [".."] } },
  build: { outDir: "dist", emptyOutDir: true },
});
