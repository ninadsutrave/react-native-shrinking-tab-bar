import { fixupConfigRules } from '@eslint/compat';
import { FlatCompat } from '@eslint/eslintrc';
import js from '@eslint/js';
import prettier from 'eslint-plugin-prettier';
import { defineConfig } from 'eslint/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const compat = new FlatCompat({
  baseDirectory: __dirname,
  recommendedConfig: js.configs.recommended,
  allConfig: js.configs.all,
});

export default defineConfig([
  {
    extends: fixupConfigRules(compat.extends('@react-native', 'prettier')),
    plugins: { prettier },
    rules: {
      'react/react-in-jsx-scope': 'off',
      'prettier/prettier': 'error',
    },
  },
  {
    // Bundlers that don't run the Worklets plugin on node_modules (Expo Snack,
    // plain webpack) only know what an animated hook reads from its
    // dependency array, so every one needs a complete array. (The one
    // useAnimatedReaction is checked by hand: the rule can't read its shape.)
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      'react-hooks/exhaustive-deps': [
        'error',
        {
          additionalHooks:
            '(useAnimatedStyle|useDerivedValue|useAnimatedProps)',
        },
      ],
    },
  },
  {
    ignores: [
      'node_modules/',
      'lib/',
      'example/dist/',
      'example/android/',
      'example/ios/',
      'demo/dist/',
      'website/demo/',
      'website/site.js',
    ],
  },
]);
