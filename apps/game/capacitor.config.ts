import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  // Temporary ID for local builds. The project owner picks the final one before any release:
  // changing it later makes a different app, with none of the existing saves.
  appId: 'vn.maikiemtra.dev',
  appName: 'Mai Kiểm Tra!',
  webDir: 'dist',
  plugins: {
    CapacitorSQLite: {
      // Saves are a child's local play profile, so they stay out of iCloud backup.
      // The plugin only applies the exclusion to a subfolder set here, not to its default Documents.
      iosDatabaseLocation: 'Library/CapacitorDatabase',
      iosExcludeFromBackup: true,
      iosIsEncryption: false,
      iosBiometric: { biometricAuth: false },
      androidIsEncryption: false,
      androidBiometric: { biometricAuth: false },
    },
  },
};

export default config;
