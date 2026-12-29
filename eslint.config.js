import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['dist/', 'node_modules/', 'coverage/'] },
  js.configs.recommended,
  { rules: { eqeqeq: 'error', 'prefer-const': 'error' } },
  { files: ['src/**/*.js'], languageOptions: { globals: globals.browser } },
  {
    // Les règles du jeu ne dépendent ni du navigateur ni de Phaser.
    files: ['src/core/**/*.js'],
    rules: {
      'no-restricted-imports': ['error', { patterns: ['phaser', '../scenes/*'] }],
      'no-restricted-globals': ['error', 'window', 'document', 'localStorage'],
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: 'La simulation doit rester déterministe.' },
      ],
    },
  },
  {
    // The service worker runs outside the page.
    files: ['build/sw.template.js'],
    languageOptions: { globals: globals.serviceworker },
  },
  {
    files: ['build/pwaPlugin.js', 'tests/**/*.js', 'tools/**/*.mjs', '*.config.js'],
    languageOptions: { globals: globals.node },
  },
];
