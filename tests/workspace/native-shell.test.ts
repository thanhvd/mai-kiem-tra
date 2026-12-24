import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import config from '../../apps/game/capacitor.config.ts';

/* T03. Checks the committed native settings as text, so no Android SDK or Xcode is needed. */
const read = (path: string): string => readFileSync(new URL(`../../apps/game/${path}`, import.meta.url), 'utf8');

const manifest = read('android/app/src/main/AndroidManifest.xml');

describe('T03 native shell', () => {
  it('packages the local web build and never loads a remote page', () => {
    expect(config.webDir).toBe('dist');
    expect(config.server).toBeUndefined();
    expect(manifest).not.toContain('usesCleartextTraffic');
    expect(read('ios/App/App/Info.plist')).not.toContain('NSAppTransportSecurity');
  });

  it('uses the same app ID in the config and both native projects', () => {
    const id = config.appId ?? '';
    expect(id).not.toBe('');
    expect(read('android/app/build.gradle')).toContain(`applicationId "${id}"`);
    const bundleIds = read('ios/App/App.xcodeproj/project.pbxproj').matchAll(/PRODUCT_BUNDLE_IDENTIFIER = ([^;]+);/g);
    expect([...bundleIds].map((match) => match[1])).toEqual([id, id]);
  });

  it('keeps saves unencrypted, without biometrics, and out of iCloud backup', () => {
    expect(config.plugins?.['CapacitorSQLite']).toEqual({
      iosDatabaseLocation: 'Library/CapacitorDatabase',
      iosExcludeFromBackup: true,
      iosIsEncryption: false,
      iosBiometric: { biometricAuth: false },
      androidIsEncryption: false,
      androidBiometric: { biometricAuth: false },
    });
  });

  it('turns off Android backup and device transfer for every storage domain', () => {
    expect(manifest).toContain('android:allowBackup="false"');
    expect(manifest).toContain('android:fullBackupContent="false"');
    expect(manifest).toContain('android:dataExtractionRules="@xml/data_extraction_rules"');
    const rules = read('android/app/src/main/res/xml/data_extraction_rules.xml');
    for (const section of ['cloud-backup', 'device-transfer']) {
      const body = new RegExp(`<${section}>(.*?)</${section}>`, 's').exec(rules)?.[1] ?? '';
      const excluded = [...body.matchAll(/<exclude domain="(\w+)" path="\." \/>/g)].map((match) => match[1]);
      expect(excluded.sort()).toEqual(['database', 'external', 'file', 'root', 'sharedpref']);
      expect(body).not.toContain('<include');
    }
  });

  it('asks for no permission beyond INTERNET', () => {
    const entries = [...manifest.matchAll(/<uses-permission[^>]*>/g)].map((match) => match[0]);
    const removed = entries.filter((entry) => entry.includes('tools:node="remove"'));
    expect(entries.filter((entry) => !removed.includes(entry))).toEqual([
      '<uses-permission android:name="android.permission.INTERNET" />',
    ]);
    // Libraries can add permissions when manifests merge, so the known ones are removed by name.
    expect(removed.join()).toContain('android.permission.USE_BIOMETRIC');
    expect(removed.join()).toContain('android.permission.USE_FINGERPRINT');
    expect(read('ios/App/App/Info.plist')).not.toMatch(/NS\w+UsageDescription/);
  });

  it('commits no signing team', () => {
    expect(read('ios/App/App.xcodeproj/project.pbxproj')).not.toContain('DEVELOPMENT_TEAM');
  });
});
