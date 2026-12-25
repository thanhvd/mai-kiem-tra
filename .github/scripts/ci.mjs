import { existsSync, readFileSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('../../', import.meta.url)));
const stages = ['docs', 'web', 'content', 'balance', 'e2e', 'candidate'];
const read = path => readFileSync(path, 'utf8').trim();
function requireCheck(ok, message) {
  if (!ok) throw new Error(message);
}
function run(cmd, ...args) {
  console.log('+', cmd, ...args);
  execFileSync(cmd, args, { stdio: 'inherit' });
}

const stage = read('.github/ci-stage');
const level = stages.indexOf(stage);
requireCheck(level >= 0, 'Sai .github/ci-stage');
if (process.env.GITHUB_EVENT_NAME === 'pull_request') {
  // HEAD is the synthetic merge commit. Its first parent is the base.
  const old = execFileSync('git', ['ls-tree', 'HEAD^1', '--', '.github/ci-stage'], {encoding: 'utf8'});
  if (old.trim()) {
    const prev = execFileSync('git', ['show', 'HEAD^1:.github/ci-stage'], {encoding: 'utf8'}).trim();
    requireCheck(stages.includes(prev) && level >= stages.indexOf(prev), 'PR hạ mức CI');
  }
}
console.log('Mức CI', stage);
for (const path of ['CLAUDE.md', 'docs/GITHUB-CICD.md', 'docs/Mai-Kiem-Tra-Plan.md',
  'docs/MKT-STATUS-TEMPLATE.md', '.github/workflows/ci.yml', '.github/workflows/mobile.yml']) {
  requireCheck(read(path), 'File rỗng ' + path);
}
const roles = ['orchestrator','art-audio','balance','content','gameplay','platform','qa','release','reviewer','ui'];
for (const role of roles) {
  const name = 'mkt-' + role;
  const agent = read('.claude/agents/' + name + '.md');
  requireCheck(agent.split(/^---\s*$/m)[1]?.split(/\r?\n/).includes('name: ' + name), 'Sai agent ' + name);
}
const tickets = [...read('docs/MKT-ROUTING.md').matchAll(/^\| P[0-6] · T(\d{2}) \| `mkt-([a-z-]+)` \|/gm)];
requireCheck(tickets.length === 28 && tickets.every(([, id, role], i) =>
  Number(id) === i + 1 && roles.includes(role)), 'Kiểm tra thứ tự T01–T28 và đầu mối');
run('python3', '.github/scripts/check_specs.py');
if (level === 0) {
  for (const file of ['package.json','package-lock.json','pnpm-lock.yaml','yarn.lock','bun.lock','bun.lockb',
    'apps','packages','src','services','tests','tools','index.html','android','ios']) {
    requireCheck(!existsSync(file), 'Đã có ' + file + '. T01 cần bật web và hoàn tất cấu hình.');
  }
  console.log('PASS docs · Chỉ kiểm cấu trúc. Chưa build hay test game.');
  process.exit(0);
}

const node = read('.node-version');
requireCheck(/^\d+\.\d+\.\d+$/.test(node) && process.versions.node === node, 'Cần Node chính xác theo .node-version');
const pkg = JSON.parse(read('package.json'));
const npm = execFileSync('npm', ['--version'], {encoding:'utf8'}).trim();
requireCheck(pkg.packageManager === 'npm@' + npm, 'Khớp packageManager với npm đi kèm Node đã khóa');
requireCheck(existsSync('package-lock.json') && !['pnpm-lock.yaml','yarn.lock','bun.lock','bun.lockb'].some(existsSync),
  'Cần một package-lock.json ở gốc');
const scripts = ['typecheck', 'lint', 'test', 'build:web'];
if (level >= 2) scripts.push('validate:content');
if (level >= 3) scripts.push('test:balance');
if (level >= 4) scripts.push('test:e2e');
if (level >= 5) scripts.push('verify:release');
for (const key of ['dev', ...scripts]) {
  requireCheck(typeof pkg.scripts?.[key] === 'string' && pkg.scripts[key].trim(), 'Thiếu script ' + key);
}
run('npm', 'ci');
for (const key of scripts) {
  if (key === 'test:e2e' && process.env.GITHUB_ACTIONS === 'true') {
    run('./node_modules/.bin/playwright', 'install', '--with-deps', 'chromium');
  }
  run('npm', 'run', key);
  if (key === 'build:web') {
    const index = 'apps/game/dist/index.html';
    requireCheck(statSync(index).isFile() && read(index), 'Thiếu index.html trong build web');
  }
}
console.log('PASS', stage, scripts.join(', '));
