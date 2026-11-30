---
'react-native-shrinking-tab-bar': patch
---

Fix the bar never collapsing on the web. React Native Web's `isScreenReaderEnabled()` always resolves `true`, so since 0.2.0 the screen-reader setting kept the bar expanded in every browser. It's now ignored on the web, where a screen reader can't be detected. Also, `useShrinkingTabBarScrollHandler` no longer creates Reanimated's scroll handler on the web (it uses the plain listener there), which crashed on re-render in bundlers without the Worklets plugin, such as Expo Snack.
