import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: process.env.NEXUS_APP_ID ?? "com.lumonexa.nexusengine",
  appName: process.env.NEXUS_APP_NAME ?? "NEXUS ENGINE",
  webDir: "dist",
  bundledWebRuntime: false
};

export default config;
