import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { capSync, fail, game, pass, removeOldOutput, requireOutput, requireSameWebBuild, requireWebBuild, run } from './shared.mjs';

const JDK_MAJOR = 21;
const android = join(game, 'android');
const outputs = join(android, 'app/build/outputs/apk/debug');
const apk = join(outputs, 'app-debug.apk');

function javaMajor(home) {
  const result = spawnSync(home ? join(home, 'bin/java') : 'java', ['-version'], { encoding: 'utf8' });
  return Number(/version "(\d+)/.exec(result.stderr ?? '')?.[1] ?? 0);
}

/** GitHub runners default to an older JDK and publish newer ones as JAVA_HOME_<major>_<arch>. */
function findJdk() {
  const homes = [process.env.JAVA_HOME, process.env.JAVA_HOME_21_X64, process.env.JAVA_HOME_21_arm64];
  for (const home of [...homes.filter(Boolean), '']) {
    if (javaMajor(home) >= JDK_MAJOR) {
      return { home };
    }
  }
  return undefined;
}

const jdk = findJdk();
const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
const missing = [];
if (!jdk) {
  missing.push(`Cần JDK ${JDK_MAJOR} trở lên. Java đang dùng: ${javaMajor(process.env.JAVA_HOME) || 'không có'}. Đặt JAVA_HOME tới JDK ${JDK_MAJOR}.`);
}
if (sdk ? !existsSync(sdk) : !existsSync(join(android, 'local.properties'))) {
  missing.push('Cần Android SDK. Đặt ANDROID_HOME, hoặc sdk.dir trong apps/game/android/local.properties (không commit file này).');
}
if (missing.length > 0) {
  fail(...missing);
}

requireWebBuild();
capSync('android');
requireSameWebBuild(join(android, 'app/src/main/assets/public/index.html'));
removeOldOutput(outputs);
const startedAt = Date.now();
run('./gradlew', ['assembleDebug', '--no-daemon'], { cwd: android, env: { JAVA_HOME: jdk.home } }); // Empty means the java in PATH, not an older JAVA_HOME.
pass(apk, requireOutput(apk, startedAt));
