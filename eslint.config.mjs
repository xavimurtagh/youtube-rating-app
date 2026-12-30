import next from 'eslint-config-next/core-web-vitals';

const config = [
  { ignores: ['.next/**', '.screenshots/**', 'node_modules/**', 'public/**', 'next-env.d.ts'] },
  ...next,
  {
    rules: {
      'react/no-unescaped-entities': 'off',
      '@next/next/no-img-element': 'off',
      // For the React compiler, which we don't use. rules-of-hooks and
      // exhaustive-deps, which catch real bugs, stay on.
      'react-hooks/set-state-in-effect': 'off',
      'react-hooks/refs': 'off',
      'react-hooks/immutability': 'off',
      'react-hooks/purity': 'off',
      'react-hooks/preserve-manual-memoization': 'off',
      'react-hooks/static-components': 'off',
    },
  },
];

export default config;
