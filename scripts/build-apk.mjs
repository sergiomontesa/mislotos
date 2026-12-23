import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const rootDir = path.resolve(import.meta.dirname, "..");
const androidDir = path.join(rootDir, "android");
const distDir = path.join(rootDir, "dist");
const apkOrigen = path.join(androidDir, "app", "build", "outputs", "apk", "debug", "app-debug.apk");
const apkDestino = path.join(distDir, "mislotos.apk");
const esWindows = process.platform === "win32";

function ejecutar(comando, args, cwd = rootDir) {
  execFileSync(comando, args, {
    cwd,
    stdio: "inherit",
    shell: esWindows,
  });
}

console.log("1/4 Compilando aplicación web...");
ejecutar("vp", ["run", "build"]);

console.log("2/4 Sincronizando assets con Android...");
ejecutar("vp", ["exec", "cap", "sync", "android"]);

console.log("3/4 Generando APK de Android...");
ejecutar(esWindows ? "gradlew.bat" : "./gradlew", ["assembleDebug"], androidDir);

if (!fs.existsSync(apkOrigen)) {
  throw new Error(`No se encontró el APK generado en ${apkOrigen}`);
}

console.log("4/4 Copiando APK a dist/mislotos.apk...");
fs.mkdirSync(distDir, { recursive: true });
fs.copyFileSync(apkOrigen, apkDestino);

const { size } = fs.statSync(apkDestino);
console.log(`APK listo en ${apkDestino} (${size} bytes)`);
