# Changelog

All notable changes to this project are documented here. The project uses [Semantic Versioning](https://semver.org/). Entries are generated from changesets; see [RELEASING.md](RELEASING.md).

## 0.4.0

### Minor Changes

- 2d13396: Long tab labels no longer run to the edge of the indicator on narrower phones. They now keep 6 pt of space and shrink slightly, together, to make room. Labels are also fitted inside the indicator rather than the whole tab, so a smaller `indicatorInset` no longer lets them spill past it.

  New size options:

  - `sizes.labelPadding` (default `6`): space between a label and the edge of its indicator in narrow tabs. `2` gives the previous look.
  - `sizes.labelMinScale` (default `0.85`): how far labels may shrink to fit. `1` turns shrinking off.
  - `sizes.labelMaxFontScale` (default `1.3`): largest system font size labels follow. `1` keeps them at `labelFontSize`.

## 0.3.1

### Patch Changes

- 24fc581: The bar now grows with the system font size, so labels are no longer clipped or crowded when display and font size are both large on Android. In narrow tabs, labels shrink together to one size.

  Fixed a faint vertical line near the end of the collapsed bar on Android when the display size is raised.

## 0.3.0

### Minor Changes

- beccde1: Default bar heights are now 64 pt expanded and 48 pt collapsed (were 66 and 50), so every default size sits on the 4 pt grid. To keep the old look, pass `sizes={{ expanded: { height: 66 }, collapsed: { height: 50 } }}`.

## 0.2.4

### Patch Changes

- 1e40ba7: Fix the bar never collapsing on the web. React Native Web's `isScreenReaderEnabled()` always resolves `true`, so since 0.2.0 the screen-reader setting kept the bar expanded in every browser. It's now ignored on the web, where a screen reader can't be detected. Also, `useShrinkingTabBarScrollHandler` no longer creates Reanimated's scroll handler on the web (it uses the plain listener there), which crashed on re-render in bundlers without the Worklets plugin, such as Expo Snack.

## 0.2.3

### Patch Changes

- 55392f6: The bar now animates in bundlers that don't run the Worklets Babel plugin on `node_modules`, such as Expo Snack and plain webpack setups on the web. Before, it stayed expanded while scrolling there, or threw "`useAnimatedStyle` was used without a dependency array" in development. Every animated hook now passes a complete dependency array.

## 0.2.2

### Patch Changes

- 0f57eb9: `react-native-shrinking-tab-bar/glass` now resolves in tools that ignore the `exports` field: Expo Snack, Metro before React Native 0.79 (unless package exports are switched on), and TypeScript with `moduleResolution: "node"`.
- 4e56579: On Android, `glass()` now fills the bar with an opaque colour. Android has no blur, so the old 95% fill let the list text behind the bar show through, sharp and faint. Pass `fallbackColor` for a see-through fill.

## 0.2.1

### Patch Changes

- 176d46b: 0.2.0 was published without its compiled `lib/` files, so importing it failed. This release includes them.

## 0.2.0

### Minor Changes

- ac4e686: Glass now blurs what's behind the bar on web, and `scheme: 'auto'` follows the bar's `theme` instead of the system. `renderBackground` receives `dark`.
- a03a274: While VoiceOver or TalkBack is on, scrolling no longer collapses or hides the bar. Turn this off with `keepExpandedWithScreenReader={false}`.

## 0.1.0

### Added

- Floating pill tab bar for React Navigation bottom tabs and Expo Router `<Tabs>`, as a drop-in `tabBar`.
- Shrinks to icons on scroll down and expands on scroll up, animated with transforms and opacity only on the UI thread.
- Collapse modes: `icons`, `hide` and `none`, with configurable scroll thresholds per bar or per screen.
- Scroll hooks for Reanimated lists (`useShrinkingTabBarScrollHandler`) and plain lists (`useShrinkingTabBarScrollListener`), plus `useShrinkingTabBarInset` and `useShrinkingTabBar`.
- Light, dark and system themes; every colour and size customisable; centred or full-width layout; `placement` start, center or end.
- Sliding indicator with `slide`, `stretch`, `fade` and `none` transitions, `renderIndicator` for gradients, and per-tab `tabBarActiveBackgroundColor`.
- `tabFocusAnimation: 'pop'` for the newly selected icon.
- Action button beside the bar that shrinks with it.
- Finger scrubbing: drag along the bar to switch tabs, with `onScrubChange` for haptics.
- Glass background in a separate `/glass` entry point: Liquid Glass on iOS 26+, blur on older iOS, frosted fill on Android and web.
- `renderBackground` and `renderTab` for custom drawing.
- RTL support, screen-reader labels and states, badges, keyboard hiding, and hiding the bar per screen.
- Style presets (`minimal`, `compact`, `vibrant`, `fullWidth`, `hideOnScroll`) and `combine()` to merge presets, glass and your own options.
- Development warnings for common setup mistakes.
