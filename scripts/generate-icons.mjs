import { mkdir } from "node:fs/promises";
import sharp from "sharp";

await mkdir("assets", { recursive: true });
await sharp("public/icon.svg").resize(1024, 1024).png().toFile("public/icon-512.png");
await sharp("public/icon.svg").resize(1024, 1024).png().toFile("assets/icon-only.png");
console.log("Generated NEXUS ENGINE PWA and native app icons.");
