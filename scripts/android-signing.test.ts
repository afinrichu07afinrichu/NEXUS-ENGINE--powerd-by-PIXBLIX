import { describe, expect, it } from "vitest";
import { configureGradleReleaseSigning, validateAndroidSigningEnv } from "./android-signing";

const signingEnv = {
  NEXUS_ANDROID_KEYSTORE_FILE: "/tmp/upload-key.jks",
  NEXUS_ANDROID_KEYSTORE_PASSWORD: "test-only",
  NEXUS_ANDROID_KEY_ALIAS: "upload",
  NEXUS_ANDROID_KEY_PASSWORD: "test-only",
};

describe("Android release signing helpers", () => {
  it("requires all signing environment values", () => {
    expect(() => validateAndroidSigningEnv({})).toThrow(/missing required environment variables/);
  });

  it("requires an absolute keystore path", () => {
    expect(() => validateAndroidSigningEnv({ ...signingEnv, NEXUS_ANDROID_KEYSTORE_FILE: "upload.jks" })).toThrow(/absolute path/);
    expect(validateAndroidSigningEnv(signingEnv).keystoreFile).toBe("/tmp/upload-key.jks");
  });

  it("injects environment-backed signing without embedding secret values", () => {
    const gradle = "android {\n    buildTypes {\n        release {\n            minifyEnabled false\n        }\n    }\n}";
    const configured = configureGradleReleaseSigning(gradle);
    expect(configured).toContain('storePassword System.getenv("NEXUS_ANDROID_KEYSTORE_PASSWORD")');
    expect(configured).toContain("signingConfig signingConfigs.release");
    expect(configured).not.toContain("test-only");
  });

  it("does not duplicate signing configuration", () => {
    const gradle = "android { signingConfigs { release { storeFile file(System.getenv(\"NEXUS_ANDROID_KEYSTORE_FILE\")) } } buildTypes { release { signingConfig signingConfigs.release } } }";
    const configured = configureGradleReleaseSigning(gradle);
    expect(configured.match(/signingConfigs\s*\{/g)).toHaveLength(1);
    expect(configured.match(/signingConfig\s+signingConfigs\.release/g)).toHaveLength(1);
  });

  it("rejects unexpected Gradle structure", () => {
    expect(() => configureGradleReleaseSigning("plugins {}")).toThrow(/android block/);
    expect(() => configureGradleReleaseSigning("android { buildTypes { debug {} } }")).toThrow(/release build type/);
  });
});
