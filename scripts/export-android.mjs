import { spawnSync } from "node:child_process";
import { existsSync, statSync } from "node:fs";
import { resolve } from "node:path";

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { stdio: "inherit", shell: process.platform === "win32", ...options });
  if (result.status !== 0) process.exit(result.status ?? 1);
}
run("npm", ["run", "build"]);
run("npx", ["cap", "sync", "android"]);
run(process.platform === "win32" ? "android\\gradlew.bat" : "./android/gradlew", ["assembleDebug"], { cwd: resolve("android") });
const apk = resolve("android/app/build/outputs/apk/debug/app-debug.apk");
if (!existsSync(apk) || statSync(apk).size < 100_000) {
  throw new Error("Android APK was not produced or is unexpectedly small.");
}
console.log(`Android debug APK ready: ${apk}`);
console.log("Note: debug APK is for testing/sideloading, not a Play Store release.");
