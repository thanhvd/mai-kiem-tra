import { spawnSync } from 'node:child_process';
import { existsSync, lstatSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = fileURLToPath(new URL('../../', import.meta.url));
export const game = join(root, 'apps/game');
const webIndex = join(game, 'dist/index.html');

export function fail(...lines) {
  for (const line of lines) {
    console.error(`FAIL ${line}`);
  }
  process.exit(1);
}

export function run(command, args, { cwd = root, env = {} } = {}) {
  console.log(`$ ${command.startsWith(root) ? relative(root, command) : command} ${args.join(' ')}`);
  const result = spawnSync(command, args, { cwd, env: { ...process.env, ...env }, stdio: 'inherit' });
  if (result.error) {
    fail(`Không chạy được ${command}: ${result.error.message}`);
  }
  if (result.status !== 0) {
    fail(`${command} kết thúc với mã ${result.status ?? result.signal}`);
  }
}

export function requireWebBuild() {
  if (!existsSync(webIndex)) {
    fail('Thiếu apps/game/dist/index.html. Chạy npm run build:web trước.');
  }
  const measured = readdirSync(join(game, 'dist/assets')).some((name) => name.startsWith('DeviceReport'));
  console.log(measured ? 'Bản web: thử máy, có bảng số đo (build:device)' : 'Bản web: thường (build:web)');
}

/** The CLI reports usage data by default when an agent or CI-like tool runs it, so it is switched off here. */
export function capSync(platform) {
  run(join(root, 'node_modules/.bin/cap'), ['sync', platform], { cwd: game, env: { CAP_TELEMETRY_DISABLED: '1' } });
}

/** Removing the previous output first means a file found after the build was made by this build. */
export function removeOldOutput(path) {
  rmSync(path, { recursive: true, force: true });
}

function sizeOf(path) {
  const info = lstatSync(path);
  return info.isDirectory()
    ? readdirSync(path).reduce((total, name) => total + sizeOf(join(path, name)), 0)
    : info.size;
}

export function requireOutput(path, startedAt) {
  if (!existsSync(path)) {
    fail(`Build xong nhưng không thấy ${relative(root, path)}`);
  }
  // Allow for file systems that store whole seconds.
  if (statSync(path).mtimeMs < startedAt - 1000) {
    fail(`${relative(root, path)} cũ hơn lần build này`);
  }
  const bytes = sizeOf(path);
  if (bytes === 0) {
    fail(`${relative(root, path)} rỗng`);
  }
  return bytes;
}

export function requireSameWebBuild(copiedIndex) {
  if (!existsSync(copiedIndex) || !readFileSync(copiedIndex).equals(readFileSync(webIndex))) {
    fail(`${relative(root, copiedIndex)} không khớp apps/game/dist/index.html`);
  }
}

export function pass(path, bytes) {
  console.log(`PASS ${relative(root, path)} (${(bytes / 1024 / 1024).toFixed(1)} MB). Chỉ là kết quả biên dịch, chưa chạy trên thiết bị.`);
}
