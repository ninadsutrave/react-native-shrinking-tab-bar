---
'react-native-shrinking-tab-bar': minor
---

Long tab labels no longer run to the edge of the indicator on narrower phones. They now keep 6 pt of space and shrink slightly, together, to make room. Labels are also fitted inside the indicator rather than the whole tab, so a smaller `indicatorInset` no longer lets them spill past it.

New size options:

- `sizes.labelPadding` (default `6`): space between a label and the edge of its indicator in narrow tabs. `2` gives the previous look.
- `sizes.labelMinScale` (default `0.85`): how far labels may shrink to fit. `1` turns shrinking off.
- `sizes.labelMaxFontScale` (default `1.3`): largest system font size labels follow. `1` keeps them at `labelFontSize`.
