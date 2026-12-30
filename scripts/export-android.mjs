#!/usr/bin/env node
import { cp, mkdir, readFile, access, copyFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const inputArg = process.argv[2];
if (!inputArg) {
  console.error("Usage: npm run android:export -- <path-to-project.nexus.json>");
  process.exit(2);
}
const inputPath = path.resolve(process.cwd(), inputArg);
const project = JSON.parse(await readFile(inputPath, "utf8"));
if (!project || project.formatVersion !== 1 || typeof project.name !== "string" ||
    !project.scene || !Array.isArray(project.scene.objects) || project.scene.objects.length > 10000) {
  throw new Error("Invalid NEXUS project: expected formatVersion 1 and a scene.objects array (maximum 10,000 objects).");
}
const ids = new Set();
for (const object of project.scene.objects) {
  if (!object || typeof object.id !== "string" || ids.has(object.id) ||
      !["box", "sphere", "plane"].includes(object.kind) ||
      ![object.position, object.rotation, object.scale].every(vector =>
        Array.isArray(vector) && vector.length === 3 && vector.every(Number.isFinite)) ||
      object.scale.some(value => value <= 0) || !/^#[0-9a-fA-F]{6}$/.test(object.color)) {
    throw new Error("Invalid NEXUS scene object. Export cancelled before Android packaging.");
  }
  ids.add(object.id);
}
for (const script of project.scripts ?? []) {
  if (!script || !ids.has(script.objectId) || typeof script.source !== "string" || typeof script.enabled !== "boolean") {
    throw new Error("Invalid project script reference. Export cancelled before Android packaging.");
  }
}

const gameDir = path.join(root, "public", "game");
await mkdir(gameDir, { recursive: true });
await copyFile(inputPath, path.join(gameDir, "project.nexus.json"));
const run = (command, args) => new Promise((resolve, reject) => {
  const child = spawn(command, args, { cwd: root, stdio: "inherit", shell: process.platform === "win32" });
  child.on("error", reject);
  child.on("exit", code => code === 0 ? resolve() : reject(new Error(`${command} ${args.join(" ")} exited with code ${code}`)));
});

await run("npm", ["run", "build"]);
const dist = path.join(root, "dist");
await copyFile(path.join(dist, "player.html"), path.join(dist, "index.html"));
try {
  await access(path.join(root, "android", "gradlew"));
} catch {
  await run("npx", ["cap", "add", "android"]);
}
await run("npx", ["cap", "sync", "android"]);
const gradle = path.join(root, "android", process.platform === "win32" ? "gradlew.bat" : "gradlew");
await run(gradle, ["assembleDebug"]);
const apk = path.join(root, "android", "app", "build", "outputs", "apk", "debug", "app-debug.apk");
console.log(`Android debug game APK created: ${apk}`);
console.log("This is a debug-signed sideload build, not a Play Store release. Configure a release keystore and complete physical-device QA before publishing.");
