const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  ...expoConfig,
  {
    ignores: ['**/.expo/**', '**/.wrangler/**', '**/node_modules/**'],
  },
  {
    files: ['{app,components,constants,services}/**'],
    ignores: ['components/icons.ts'],
    rules: {
      'no-restricted-imports': ['error', {
        paths: [
          { name: 'lucide-react-native', message: 'Add the icon to components/icons.ts instead.', allowTypeImports: true },
          { name: 'react-native', importNames: ['Alert'], message: 'Use Dialog from services/dialog, which matches the app.' },
        ],
      }],
    },
  },
  {
    rules: {
      // These React Compiler diagnostics flag established React Native patterns
      // in this app; keep them visible without blocking the Expo lint command.
      'react-hooks/immutability': 'warn',
      'react-hooks/purity': 'warn',
      'react-hooks/refs': 'warn',
      'react-hooks/set-state-in-effect': 'warn',
      // Dynamic icon components are selected from a fixed set of stateless icons.
      'react-hooks/static-components': 'warn',
    },
  },
]);
