export default [
  {
    ignores: [
      'coverage/**',
      'node_modules/**',
    ],
  },
  {
    files: [
      '**/*.{js,jsx,mjs}',
    ],
    languageOptions: {
      ecmaVersion: 2024,
      sourceType: 'module',
      parserOptions: {
        ecmaFeatures: {
          jsx: true,
        },
      },
    },
  },
];
