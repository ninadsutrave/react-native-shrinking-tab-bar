---
'react-native-shrinking-tab-bar': patch
---

The bar now animates in bundlers that don't run the Worklets Babel plugin on `node_modules`, such as Expo Snack and plain webpack setups on the web. Before, it stayed expanded while scrolling there, or threw "`useAnimatedStyle` was used without a dependency array" in development. Every animated hook now passes a complete dependency array.
