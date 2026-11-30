export default {
  // Apps run the Worklets plugin on this package themselves; tests need it too.
  // WITHOUT_WORKLETS_PLUGIN=1 runs the tests the way bundlers that skip the
  // plugin for node_modules (Expo Snack, plain webpack) see this package.
  env: {
    test: {
      plugins: process.env.WITHOUT_WORKLETS_PLUGIN
        ? []
        : ['react-native-worklets/plugin'],
    },
  },
  overrides: [
    {
      exclude: /\/node_modules\//,
      presets: ['module:react-native-builder-bob/babel-preset'],
    },
    {
      include: /\/node_modules\//,
      presets: ['module:@react-native/babel-preset'],
    },
  ],
};
