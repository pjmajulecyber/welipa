// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'node_modules/*', '.expo/*', 'coverage/*'],
  },
  {
    files: ['**/*.ts', '**/*.tsx'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      'no-console': ['error', { allow: ['warn', 'error'] }],
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/api/mock', '@/api/mock/*', '**/api/mock/*'],
              message: 'Screens and features must go through ApiClient (useApi), never the mock directly.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/api/**', 'src/dev/**', 'src/test/**', '**/__tests__/**', 'jest.setup.ts'],
    rules: { 'no-restricted-imports': 'off' },
  },
]);
