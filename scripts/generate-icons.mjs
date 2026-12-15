import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";
import pngToIco from "png-to-ico";

await mkdir("assets", { recursive: true });
const source = sharp("public/icon-source.webp");
await source.clone().resize(512, 512).png().toFile("public/icon-512.png");
await source.clone().resize(192, 192).png().toFile("public/icon-192.png");
await source.clone().resize(180, 180).png().toFile("public/apple-touch-icon.png");
await source.clone().resize(32, 32).png().toFile("public/favicon-32.png");
await source.clone().resize(1024, 1024).png().toFile("assets/icon-only.png");
await writeFile("public/icon.ico", await pngToIco("public/icon-512.png"));
console.log("Generated NEXUS ENGINE icons from the approved original PIXBLIX artwork.");
