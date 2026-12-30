import path from "node:path";

const REQUIRED_SIGNING_ENV = [
  "NEXUS_ANDROID_KEYSTORE_FILE",
  "NEXUS_ANDROID_KEYSTORE_PASSWORD",
  "NEXUS_ANDROID_KEY_ALIAS",
  "NEXUS_ANDROID_KEY_PASSWORD",
];

/** Validate release signing inputs without writing secret values into project files. */
export function validateAndroidSigningEnv(env = process.env) {
  const missing = REQUIRED_SIGNING_ENV.filter(name => !env[name]);
  if (missing.length) {
    throw new Error(`Android release signing is missing required environment variables: ${missing.join(", ")}`);
  }
  if (!path.isAbsolute(env.NEXUS_ANDROID_KEYSTORE_FILE)) {
    throw new Error("NEXUS_ANDROID_KEYSTORE_FILE must be an absolute path");
  }
  return { keystoreFile: env.NEXUS_ANDROID_KEYSTORE_FILE };
}

/** Add environment-backed signing to a generated Capacitor Groovy app/build.gradle. */
export function configureGradleReleaseSigning(source) {
  if (typeof source !== "string" || !/android\s*\{/.test(source)) {
    throw new TypeError("Android Gradle file does not contain an android block");
  }
  if (!/buildTypes\s*\{[\s\S]*?release\s*\{/.test(source)) {
    throw new Error("Android Gradle file does not contain a release build type");
  }

  let configured = source;
  if (!/signingConfigs\s*\{/.test(configured)) {
    configured = configured.replace(/android\s*\{/, match => `${match}
    signingConfigs {
        release {
            storeFile file(System.getenv("NEXUS_ANDROID_KEYSTORE_FILE"))
            storePassword System.getenv("NEXUS_ANDROID_KEYSTORE_PASSWORD")
            keyAlias System.getenv("NEXUS_ANDROID_KEY_ALIAS")
            keyPassword System.getenv("NEXUS_ANDROID_KEY_PASSWORD")
        }
    }`);
  }

  if (!/signingConfig\s+signingConfigs\.release/.test(configured)) {
    configured = configured.replace(/(buildTypes\s*\{[\s\S]*?release\s*\{)/, `$1
            signingConfig signingConfigs.release`);
  }
  return configured;
}
