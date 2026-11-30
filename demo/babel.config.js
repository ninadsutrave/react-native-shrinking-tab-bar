const path = require('path');
const { getConfig } = require('react-native-builder-bob/babel-config');
const pkg = require('../package.json');

const root = path.resolve(__dirname, '..');

module.exports = function (api) {
  api.cache(true);

  return getConfig(
    {
      // WITHOUT_WORKLETS_PLUGIN=1 builds the demo the way Expo Snack and plain
      // webpack setups load this package: without the Worklets Babel plugin.
      presets: [
        [
          'babel-preset-expo',
          process.env.WITHOUT_WORKLETS_PLUGIN
            ? { worklets: false, reanimated: false }
            : {},
        ],
      ],
    },
    { root, pkg }
  );
};
