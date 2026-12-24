import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { capSync, fail, game, pass, removeOldOutput, requireOutput, requireSameWebBuild, requireWebBuild, run } from './shared.mjs';

const ios = join(game, 'ios');
const project = join(ios, 'App/App.xcodeproj');
const lock = join(project, 'project.xcworkspace/xcshareddata/swiftpm/Package.resolved');
const derivedData = join(ios, 'DerivedData');
const app = join(derivedData, 'Build/Products/Debug-iphonesimulator/App.app');

const xcode = spawnSync('xcodebuild', ['-version'], { encoding: 'utf8' });
if (xcode.error || xcode.status !== 0) {
  fail('Cần Xcode đầy đủ trên macOS, không chỉ Command Line Tools.', (xcode.stderr ?? '').trim() || 'Không chạy được xcodebuild.');
}
console.log(xcode.stdout.trim().replace('\n', ' · '));

requireWebBuild();
capSync('ios');
requireSameWebBuild(join(ios, 'App/App/public/index.html'));
removeOldOutput(app);
const startedAt = Date.now();
run(
  'xcodebuild',
  [
    'build',
    '-project', project,
    '-scheme', 'App',
    '-configuration', 'Debug',
    '-destination', 'generic/platform=iOS Simulator',
    '-derivedDataPath', derivedData,
    // With a lockfile, a dependency that drifted fails the build instead of silently updating.
    // To update on purpose, delete Package.resolved, run again and review its diff.
    ...(existsSync(lock) ? ['-disableAutomaticPackageResolution'] : []),
    '-quiet',
    'CODE_SIGNING_ALLOWED=NO',
  ],
  { cwd: ios },
);
const bytes = requireOutput(app, startedAt);
requireOutput(join(app, 'App'), startedAt);
requireSameWebBuild(join(app, 'public/index.html'));
if (!existsSync(lock)) {
  fail('Không thấy Package.resolved sau khi build, phiên bản phụ thuộc SPM chưa được khóa.');
}
pass(app, bytes);
