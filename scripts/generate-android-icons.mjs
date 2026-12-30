import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";

const sourcePath = "public/icon-source.webp";
const resourceRoot = "android/app/src/main/res";
const densities = [
  ["mdpi", 48, 108],
  ["hdpi", 72, 162],
  ["xhdpi", 96, 216],
  ["xxhdpi", 144, 324],
  ["xxxhdpi", 192, 432]
];

async function writePng(input, output) {
  await sharp(input).png().toFile(output);
}

for (const [density, launcherSize, adaptiveSize] of densities) {
  const folder = `${resourceRoot}/mipmap-${density}`;
  await mkdir(folder, { recursive: true });
  await sharp(sourcePath).resize(launcherSize, launcherSize, { fit: "cover" }).png().toFile(`${folder}/ic_launcher.png`);
  await sharp(sourcePath).resize(launcherSize, launcherSize, { fit: "cover" }).png().toFile(`${folder}/ic_launcher_round.png`);

  const foregroundSize = Math.round(adaptiveSize * 0.66);
  const foreground = await sharp(sourcePath).resize(foregroundSize, foregroundSize, { fit: "contain" }).png().toBuffer();
  const adaptive = sharp({
    create: {
      width: adaptiveSize,
      height: adaptiveSize,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 }
    }
  });
  const foregroundPath = `${folder}/ic_launcher_foreground.png`;
  await adaptive.composite([{ input: foreground, gravity: "centre" }]).png().toFile(foregroundPath);
}

const adaptiveDir = `${resourceRoot}/mipmap-anydpi-v26`;
const valuesDir = `${resourceRoot}/values`;
await mkdir(adaptiveDir, { recursive: true });
await mkdir(valuesDir, { recursive: true });
const adaptiveXml = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
</adaptive-icon>
`;
await writeFile(`${adaptiveDir}/ic_launcher.xml`, adaptiveXml);
await writeFile(`${adaptiveDir}/ic_launcher_round.xml`, adaptiveXml);
await writeFile(`${valuesDir}/ic_launcher_background.xml`, `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">#090D18</color>
</resources>
`);
console.log("Generated Android launcher and adaptive icons from the NEXUS source artwork.");
