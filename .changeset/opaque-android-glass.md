---
'react-native-shrinking-tab-bar': patch
---

On Android, `glass()` now fills the bar with an opaque colour. Android has no blur, so the old 95% fill let the list text behind the bar show through, sharp and faint. Pass `fallbackColor` for a see-through fill.
