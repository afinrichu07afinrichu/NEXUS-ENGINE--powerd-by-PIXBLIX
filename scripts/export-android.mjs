#!/usr/bin/env node
import { mkdir, readFile, access, copyFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import { validateNexusExportProject } from "./project-export-validation.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const inputArg = process.argv[2];
const prepareOnly = process.argv.includes("--prepare-only");
if (!inputArg || inputArg.startsWith("--")) {
  console.error("Usage: npm run android:export -- <path-to-project.nexus.json> [--prepare-only]");
  process.exit(2);
}
const inputPath = path.resolve(process.cwd(), inputArg);
const project = JSON.parse(await readFile(inputPath, "utf8"));
if (!validateNexusExportProject(project)) {
  throw new Error("Invalid NEXUS project. Export cancelled before Android packaging.");
}

const packageSlug = project.name.toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 40) || "game";
const appId = `com.lumonexa.games.${packageSlug}`;
const capacitorEnv = { ...process.env, NEXUS_APP_ID: appId, NEXUS_APP_NAME: project.name };

const gameDir = path.join(root, "public", "game");
await mkdir(gameDir, { recursive: true });
await copyFile(inputPath, path.join(gameDir, "project.nexus.json"));

const run = (command, args, cwd = root) => new Promise((resolve, reject) => {
  const child = spawn(command, args, { cwd, stdio: "inherit", shell: process.platform === "win32", env: capacitorEnv });
  child.on("error", reject);
  child.on("exit", code => code === 0 ? resolve() : reject(new Error(`${command} ${args.join(" ")} exited with code ${code}`)));
});

await run("npm", ["run", "build"]);
const dist = path.join(root, "dist");
await copyFile(path.join(dist, "player.html"), path.join(dist, "index.html"));

const androidDir = path.join(root, "android");
const gradleWrapper = path.join(androidDir, process.platform === "win32" ? "gradlew.bat" : "gradlew");
try {
  await access(gradleWrapper);
} catch {
  try {
    await access(androidDir);
    throw new Error("An Android folder exists without a Gradle wrapper. Back it up or repair it before exporting; refusing to overwrite it.");
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("An Android folder")) throw error;
    await run("npx", ["cap", "add", "android"]);
  }
}
const gradleSettings = path.join(androidDir, "settings.gradle");
try {
  let settingsSource = await readFile(gradleSettings, "utf8");
  const mirror = 'maven { url "https://maven-central.storage-download.googleapis.com/maven2/" }';
  if (!settingsSource.includes(mirror)) {
    settingsSource = settingsSource.replace(/repositories\s*\{/g, match => match + "\n        " + mirror);
    await writeFile(gradleSettings, settingsSource);
  }
} catch (error) {
  throw new Error("Unable to configure the Android Gradle dependency repositories.", { cause: error });
}
await run("node", ["scripts/generate-android-icons.mjs"]);
await run("npx", ["cap", "sync", "android"]);
const gradleFile = path.join(androidDir, "app", "build.gradle");
try {
  const gradleSource = await readFile(gradleFile, "utf8");
  const applicationId = gradleSource.match(/applicationId\s+[=]?\s*["']([^"']+)["']/)?.[1];
  if (applicationId && applicationId !== appId) {
    throw new Error(`This Android folder belongs to ${applicationId}, but this project requires ${appId}. Use a fresh repository checkout for a different exported game.`);
  }
} catch (error) {
  if (error instanceof Error && error.message.startsWith("This Android folder")) throw error;
  throw new Error("Unable to verify the generated Android application id.", { cause: error });
}

if (prepareOnly) {
  console.log("Standalone game web assets and Android project are prepared. Run Gradle release tasks to create signed release artifacts.");
  process.exit(0);
}

let buildSucceeded = false;
for (let attempt = 1; attempt <= 3; attempt += 1) {
  try {
    await run(gradleWrapper, ["--no-daemon", "--max-workers=2", "assembleDebug", "bundleDebug"], androidDir);
    buildSucceeded = true;
    break;
  } catch (error) {
    if (attempt === 3) throw error;
    const delayMs = attempt * 90000;
    console.warn(`Android Gradle build failed on attempt ${attempt}/3; retrying after ${delayMs / 1000}s in case of transient dependency-server throttling.`);
    await new Promise(resolve => setTimeout(resolve, delayMs));
  }
}
if (!buildSucceeded) throw new Error("Android debug APK/AAB build did not complete.");
console.log(`Android application id: ${appId}`);
console.log(`Android debug game APK: ${path.join(androidDir, "app/build/outputs/apk/debug/app-debug.apk")}`);
console.log(`Android debug game AAB: ${path.join(androidDir, "app/build/outputs/bundle/debug/app-debug.aab")}`);
console.log("These debug artifacts are for sideload/testing only, not Google Play production releases.");
