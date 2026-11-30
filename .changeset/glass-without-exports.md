---
'react-native-shrinking-tab-bar': patch
---

`react-native-shrinking-tab-bar/glass` now resolves in tools that ignore the `exports` field: Expo Snack, Metro before React Native 0.79 (unless package exports are switched on), and TypeScript with `moduleResolution: "node"`.
