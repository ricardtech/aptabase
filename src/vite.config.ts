import react from "@vitejs/plugin-react-swc";
import path from "path";
import { defineConfig } from "vite";
const pkg = require("./package.json");
const apiProxyTarget = process.env.VITE_API_TARGET || "http://localhost:5261";

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  define: {
    "import.meta.env.APP_VERSION": JSON.stringify(pkg.version),
    "process.env.REACT_APP_VERSION": JSON.stringify(pkg.version),
  },
  publicDir: "webapp/public",
  build: {
    outDir: "wwwroot",
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (id.includes("node_modules/react/") || id.includes("node_modules/react-dom/") || id.includes("node_modules/react-router-dom/")) {
            return "react";
          }
          if (id.includes("node_modules/chart.js/") || id.includes("node_modules/chartjs-plugin-annotation/")) {
            return "chartjs";
          }
        },
      },
    },
  },
  server: {
    host: "0.0.0.0",
    port: 3000,
    headers: {
      "Content-Security-Policy": `default-src 'self'; img-src 'self' data: https:; style-src 'self' 'unsafe-inline' https://client.crisp.chat; script-src 'self' 'unsafe-inline' https://client.crisp.chat https://static.cloudflareinsights.com; font-src 'self' https://client.crisp.chat; connect-src 'self' http://localhost:3000 https://localhost:3000 ws://localhost:3000 wss://localhost:3000 https://raw.githubusercontent.com wss://client.relay.crisp.chat https://client.crisp.chat; worker-src 'self' blob:;`,
    },
    proxy: {
      "/uploads": {
        target: apiProxyTarget,
        changeOrigin: true,
        secure: false,
      },
      "/api": {
        target: apiProxyTarget,
        changeOrigin: true,
        secure: false,
      },
      "/webhook": {
        target: apiProxyTarget,
        changeOrigin: true,
        secure: false,
      },
    },
  },
  resolve: {
    conditions: ["development", "browser"],
    alias: [
      {
        find: "@components",
        replacement: path.resolve(__dirname, "./webapp/components"),
      },
      {
        find: "@fns",
        replacement: path.resolve(__dirname, "./webapp/fns"),
      },
      {
        find: "@hooks",
        replacement: path.resolve(__dirname, "./webapp/hooks"),
      },
      {
        find: "@features",
        replacement: path.resolve(__dirname, "./webapp/features"),
      },
    ],
  },
});
