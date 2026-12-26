import fs from "node:fs";
import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import vue from "@vitejs/plugin-vue";
import { defineConfig, lazyPlugins, type Plugin } from "vite-plus";
import { manejarEndpointRtve } from "./server/rtveLoteria.ts";
import { manejarEndpointSelae } from "./server/selaeLoteria.ts";

/**
 * Plugin local que expone `/api/loteria-navidad.json` y `/api/loteria-selae.json`
 * consultando y parseando las URLs oficiales de RTVE y SELAE.
 */
function rtveLoteriaEndpointPlugin(): Plugin {
  return {
    name: "rtve-loteria-endpoint",
    configureServer(server) {
      server.middlewares.use(manejarEndpointRtve);
      server.middlewares.use(manejarEndpointSelae);
    },
    configurePreviewServer(server) {
      server.middlewares.use(manejarEndpointRtve);
      server.middlewares.use(manejarEndpointSelae);
    },
  };
}

const certPath = path.resolve(import.meta.dirname, ".certs/dev-cert.pem");
const keyPath = path.resolve(import.meta.dirname, ".certs/dev-key.pem");
const packageJson = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, "package.json"), "utf-8")) as { version?: string };
const appVersion = packageJson.version ?? "0.0.0";
const httpsConfig =
  fs.existsSync(certPath) && fs.existsSync(keyPath)
    ? {
        cert: fs.readFileSync(certPath),
        key: fs.readFileSync(keyPath),
      }
    : undefined;

// https://vite.dev/config/
export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(appVersion),
  },
  staged: {
    "*": "vp check --fix",
  },
  fmt: {},
  lint: {
    jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
    rules: { "vite-plus/prefer-vite-plus-imports": "error" },
    options: { typeAware: true, typeCheck: true },
  },
  plugins: lazyPlugins(() => [vue(), tailwindcss(), rtveLoteriaEndpointPlugin()]),
  server: {
    host: true,
    port: 8888,
    open: true,
    https: httpsConfig,
  },
  preview: {
    host: true,
    port: 8888,
    open: true,
    https: httpsConfig,
  },
  resolve: {
    alias: {
      "@": "/src",
      "@components": "/src/components",
      "@views": "/src/views",
      "@stores": "/src/stores",
      "@services": "/src/services",
      "@assets": "/src/assets",
    },
  },
});
