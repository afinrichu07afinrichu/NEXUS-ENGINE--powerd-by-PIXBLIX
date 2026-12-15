import { mkdir } from "node:fs/promises";
import sharp from "sharp";
import pngToIco from "png-to-ico";
import { writeFile } from "node:fs/promises";

await mkdir("assets", { recursive: true });
await sharp("public/icon.svg").resize(1024, 1024).png().toFile("public/icon-512.png");
await sharp("public/icon.svg").resize(1024, 1024).png().toFile("assets/icon-only.png");
await writeFile("public/icon.ico", await pngToIco("public/icon-512.png"));
console.log("Generated NEXUS ENGINE PWA and native app icons.");
