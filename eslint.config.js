import { dirname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const CORE_PURITY = 'packages/core must stay pure: pass time, seed, data and I/O in from outside.';
const CORE_SOURCE = fileURLToPath(new URL('./packages/core/src', import.meta.url)) + sep;

/** Core has no dependencies, so every import must resolve to a file inside its own src. */
const coreImports = {
  meta: { type: 'problem', schema: [], messages: { outside: CORE_PURITY } },
  create(context) {
    const check = (node) => {
      const source = node.source;
      if (!source) {
        return;
      }
      const path = source.type === 'Literal' ? source.value : undefined;
      const inside =
        typeof path === 'string' &&
        /^\.{1,2}\//.test(path) &&
        resolve(dirname(context.filename), path).startsWith(CORE_SOURCE);
      if (!inside) {
        context.report({ node, messageId: 'outside' });
      }
    };
    return {
      ImportDeclaration: check,
      ExportNamedDeclaration: check,
      ExportAllDeclaration: check,
      ImportExpression: check,
      TSImportType: check,
    };
  },
};

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/dist-trial/**',
      '**/coverage/**',
      'delivery/**',
      '.claude/**',
      '.agents/**',
      'docs/**',
      // Native projects. Their only scripts are copies of the built game.
      'apps/game/android/**',
      'apps/game/ios/**',
    ],
  },
  js.configs.recommended,
  {
    files: ['**/*.{js,mjs}'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [tseslint.configs.strict, tseslint.configs.stylistic],
  },
  {
    files: ['apps/game/src/**/*.{ts,tsx}'],
    extends: [reactHooks.configs.flat.recommended],
  },
  {
    files: ['packages/core/src/**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}'],
    ignores: ['**/*.test.ts'],
    plugins: { mkt: { rules: { 'core-imports': coreImports } } },
    rules: {
      'mkt/core-imports': 'error',
      'no-restricted-globals': [
        'error',
        ...[
          'window',
          'document',
          'navigator',
          'fetch',
          'localStorage',
          'sessionStorage',
          'indexedDB',
          'process',
          'require',
          'performance',
          'crypto',
          'globalThis',
          'setTimeout',
          'setInterval',
        ].map((name) => ({ name, message: CORE_PURITY })),
      ],
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: CORE_PURITY },
        { object: 'Date', property: 'now', message: CORE_PURITY },
      ],
      'no-restricted-syntax': [
        'error',
        { selector: "NewExpression[callee.name='Date'][arguments.length=0]", message: CORE_PURITY },
        { selector: "CallExpression[callee.name='Date']", message: CORE_PURITY },
      ],
    },
  },
);
