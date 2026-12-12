import firebaseRulesPlugin from '@firebase/eslint-plugin-security-rules';

export default [
  {
    ignores: ['dist/**/*', 'node_modules/**/*', 'projects/**/*'],
  },
  firebaseRulesPlugin.configs['flat/recommended'],
];
