import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const dir = (p) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@shared": dir("../shared"), "@": dir("./src") } },
  server: {
    port: 5180,
    strictPort: true, // message clair si le port est déjà pris
    fs: { allow: [dir("."), dir("../shared")] },
    // Le navigateur voit une seule adresse : le cookie de session marche partout.
    proxy: { "/api": `http://localhost:${process.env.PORT ?? 4000}` },
  },
});
