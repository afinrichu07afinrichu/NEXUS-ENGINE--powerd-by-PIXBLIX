import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { resolve } from "node:path";

const args = process.argv.slice(2);
const value = (name) => {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
};
const projectPath = value("--project");
const target = value("--target") ?? "web";
if (!projectPath) {
  console.error("Usage: npm run game:export -- --project ./MyGame.nexus.json [--target web|android]");
  process.exit(2);
}
if (!["web", "android"].includes(target)) {
  console.error("Unsupported target. Choose web or android.");
  process.exit(2);
}
const source = resolve(projectPath);
if (!existsSync(source)) throw new Error(`Project file not found: ${source}`);
const publicDir = resolve("public");
const stagedProject = resolve(publicDir, "player-project.json");
mkdirSync(publicDir, { recursive: true });
if (existsSync(stagedProject)) throw new Error("public/player-project.json already exists; move it before exporting.");
copyFileSync(source, stagedProject);

function run(command, commandArgs) {
  const result = spawnSync(command, commandArgs, { stdio: "inherit", shell: process.platform === "win32" });
  if (result.status !== 0) throw new Error(`${command} ${commandArgs.join(" ")} failed.`);
}

try {
  run("npx", ["vite", "build", "--config", "vite.player.config.ts"]);
  if (target === "web") {
    console.log("Standalone web game exported to dist-game/.");
    console.log("This build uses the current NEXUS AABB movement/physics foundation; it is not a full commercial-grade engine runtime.");
  } else {
    if (!existsSync(resolve("android"))) {
      throw new Error("Android platform project is not configured. Add a dedicated Capacitor Android project for the game before requesting an APK; the editor's Android project is intentionally not reused.");
    }
    console.error("Android game packaging is not yet automated by this command. Web player export completed; configure a separate game Capacitor project before building APK/AAB.");
    process.exitCode = 3;
  }
} finally {
  rmSync(stagedProject, { force: true });
}
