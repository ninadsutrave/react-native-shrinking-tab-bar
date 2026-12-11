/// <reference types="jest" />
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { act, render, screen } from '@testing-library/react-native';
import { StyleSheet, Text } from 'react-native';
import { getAnimatedStyle } from 'react-native-reanimated';
import {
  DEFAULT_SIZES,
  ShrinkingTabBar,
  ShrinkingTabBarProvider,
  useShrinkingTabBar,
  useShrinkingTabBarInset,
  type ShrinkingTabBarProps,
} from '../src';

// Pins the default sizes to the 4 pt grid and checks the bar is drawn at
// those sizes in both states, with an icon and a label still fitting.
jest.useFakeTimers();

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: jest.fn(),
}));
const windowSize = jest.requireMock(
  'react-native/Libraries/Utilities/useWindowDimensions'
).default as jest.Mock;
const setWindow = (width: number, fontScale: number) =>
  windowSize.mockReturnValue({ width, height: 800, scale: 3, fontScale });
beforeEach(() => setWindow(390, 1));

const TABS = ['Home', 'Search', 'Tickets', 'Profile'];

async function mount(
  extra: Partial<ShrinkingTabBarProps> = {},
  tabs: string[] = TABS
) {
  let controls: ReturnType<typeof useShrinkingTabBar> | undefined;
  let inset = 0;
  function Screen() {
    controls = useShrinkingTabBar();
    inset = useShrinkingTabBarInset();
    return null;
  }
  const props = {
    state: {
      index: 0,
      key: 'tabs',
      routes: tabs.map((name) => ({ key: name, name })),
    },
    descriptors: Object.fromEntries(
      tabs.map((name) => [
        name,
        { options: { tabBarIcon: () => <Text>{name[0]}</Text> } },
      ])
    ),
    navigation: { emit: jest.fn(() => ({})), navigate: jest.fn() },
    insets: { top: 0, bottom: 0, left: 0, right: 0 },
    testID: 'bar',
    ...extra,
  } as unknown as ShrinkingTabBarProps & BottomTabBarProps;
  await render(
    <ShrinkingTabBarProvider>
      <ShrinkingTabBar {...props} />
      <Screen />
    </ShrinkingTabBarProvider>
  );
  return { controls: () => controls!, inset: () => inset };
}

const settle = async () => {
  await act(async () => {
    jest.advanceTimersByTime(1000);
  });
};

type Node = { children: (Node | string)[] };
function allNodes(node: Node, out: Node[] = []): Node[] {
  out.push(node);
  for (const c of node.children) if (typeof c !== 'string') allNodes(c, out);
  return out;
}

// Every vertical scale the bar's animated views are drawn with right now.
function scaleYs(): number[] {
  const out: number[] = [];
  for (const node of allNodes(screen.getByTestId('bar') as unknown as Node)) {
    let style: { transform?: Record<string, number>[] } | undefined;
    try {
      style = getAnimatedStyle(node as never) as typeof style;
    } catch {
      continue;
    }
    for (const t of style?.transform ?? []) {
      if (typeof t.scaleY === 'number') out.push(Number(t.scaleY.toFixed(4)));
    }
  }
  return out;
}

const chrome = 2 * (DEFAULT_SIZES.padding + DEFAULT_SIZES.borderWidth);
const content =
  DEFAULT_SIZES.iconSize +
  DEFAULT_SIZES.labelGap +
  DEFAULT_SIZES.labelLineHeight;

describe('default sizes', () => {
  it('sit on the 4 pt grid', () => {
    expect(DEFAULT_SIZES.expanded).toEqual({ itemWidth: 84, height: 64 });
    expect(DEFAULT_SIZES.collapsed).toEqual({ itemWidth: 60, height: 48 });
    for (const n of [
      DEFAULT_SIZES.expanded.itemWidth,
      DEFAULT_SIZES.expanded.height,
      DEFAULT_SIZES.collapsed.itemWidth,
      DEFAULT_SIZES.collapsed.height,
      DEFAULT_SIZES.iconSize,
      DEFAULT_SIZES.padding,
    ]) {
      expect(n % 4).toBe(0);
    }
  });

  it('leave room for the icon and label inside the expanded bar', () => {
    expect(DEFAULT_SIZES.expanded.height - chrome).toBeGreaterThanOrEqual(
      content
    );
    expect(DEFAULT_SIZES.collapsed.height - chrome).toBeGreaterThanOrEqual(
      DEFAULT_SIZES.iconSize
    );
  });

  it('lays the bar out at 64 pt and keeps lists clear of it', async () => {
    const { inset } = await mount();
    const bar = StyleSheet.flatten(screen.getByTestId('bar').props.style);
    expect(bar.height).toBe(64);
    expect(bar.width).toBe(4 * 84 + chrome);
    // 64 pt bar + 12 pt default bottom offset.
    expect(inset()).toBe(76);
  });

  it('draws the bar at 48 pt when collapsed and 64 pt when expanded', async () => {
    const { controls } = await mount();
    await settle();
    expect(scaleYs()).not.toContain(0.75);

    await act(() => controls().collapse());
    await settle();
    expect(scaleYs()).toContain(48 / 64);

    await act(() => controls().expand());
    await settle();
    expect(scaleYs()).not.toContain(0.75);
  });

  it('raises the collapsed height so a kept label still fits', async () => {
    const { controls } = await mount({ keepLabelsWhenCollapsed: true });
    await act(() => controls().collapse());
    await settle();
    const minWithLabels = content + chrome + 4; // 57
    expect(scaleYs()).toContain(Number((minWithLabels / 64).toFixed(4)));
  });
});

describe('large system font', () => {
  const FIVE = ['Explore', 'Shortlist', 'My listings', 'Chats', 'Profile'];

  // Label boxes are the views sized to the label line height.
  function labelBoxHeights(): number[] {
    return allNodes(screen.getByTestId('bar') as unknown as Node)
      .map((n) =>
        StyleSheet.flatten((n as { props?: { style?: never } }).props?.style)
      )
      .filter(
        (st) =>
          st && 'marginTop' in st && st.marginTop === DEFAULT_SIZES.labelGap
      )
      .map((st) => st.height as number);
  }

  it('grows the label box, the bar and the inset at font scale 1.3', async () => {
    setWindow(346, 1.3);
    const { inset } = await mount({}, FIVE);
    const lineH = Math.ceil(15 * 1.3); // 20
    expect(labelBoxHeights()).toEqual(Array(5).fill(lineH));
    const bar = StyleSheet.flatten(screen.getByTestId('bar').props.style);
    expect(bar.height).toBe(64 + 5);
    expect(inset()).toBe(64 + 5 + 12);
  });

  it('caps the growth at 1.3', async () => {
    setWindow(390, 2);
    await mount();
    const bar = StyleSheet.flatten(screen.getByTestId('bar').props.style);
    expect(bar.height).toBe(69);
  });

  // Reports natural label widths the way onTextLayout does on a device,
  // then returns the font size of each visible label.
  async function layoutLabels(widths: Record<string, number>) {
    for (const [title, width] of Object.entries(widths)) {
      const copy = screen
        .getAllByText(title, { includeHiddenElements: true })
        .find((t) => t.props.onTextLayout);
      await act(async () => {
        copy!.props.onTextLayout({ nativeEvent: { lines: [{ width }] } });
      });
    }
    return FIVE.map(
      (title) =>
        StyleSheet.flatten(
          screen
            .getAllByText(title, { includeHiddenElements: true })
            .find((t) => !t.props.onTextLayout)!.props.style
        ).fontSize as number
    );
  }

  // Label box styles in the bar: the views sized to the label line height.
  function labelBoxStyles() {
    return allNodes(screen.getByTestId('bar') as unknown as Node)
      .map((n) =>
        StyleSheet.flatten((n as { props?: { style?: never } }).props?.style)
      )
      .filter(
        (st) =>
          st && 'marginTop' in st && st.marginTop === DEFAULT_SIZES.labelGap
      ) as { paddingHorizontal?: number }[];
  }

  // The shared scale is rounded down to a whole pixel font size, since
  // Android rounds font sizes up. The mock screen is 3 px per pt, at font
  // scale 1.3: 12 * 1.3 * 3 = 46.8 px.
  const fit = (r: number) => Math.floor(46.8 * r) / 46.8;

  // At 346 pt, 5 slots of 60.8 pt. With the default 6 pt labelPadding there
  // is 60.8 - 12 = 48.8 pt of room for a label.
  it('shrinks every label by the same amount in narrow slots', async () => {
    setWindow(346, 1.3);
    await mount({}, FIVE);
    const sizes = await layoutLabels({
      'Explore': 40,
      'Shortlist': 46,
      'My listings': 52,
      'Chats': 30,
      'Profile': 38,
    });
    const scale = fit(48.8 / 52);
    for (const size of sizes) expect(size).toBeCloseTo(12 * scale);
  });

  it('stops shrinking at 85% and leaves the rest to "…"', async () => {
    setWindow(346, 1.3);
    await mount({}, FIVE);
    // 48.8 / 60 = 0.81, below the floor.
    const sizes = await layoutLabels({ 'My listings': 60 });
    for (const size of sizes) expect(size).toBeCloseTo(12 * 0.85);
  });

  it('keeps full size when every label fits', async () => {
    setWindow(346, 1.3);
    await mount({}, FIVE);
    const sizes = await layoutLabels({ 'My listings': 44 });
    expect(sizes).toEqual(Array(5).fill(12));
  });

  it('pads the label box by labelPadding plus the indicator inset', async () => {
    setWindow(346, 1.3);
    await mount({ sizes: { indicatorInset: 3 } }, FIVE);
    for (const st of labelBoxStyles()) expect(st.paddingHorizontal).toBe(9);
  });

  it('labelPadding: 2 gives the 0.3.1 fit', async () => {
    setWindow(346, 1.3);
    await mount({ sizes: { labelPadding: 2 } }, FIVE);
    const sizes = await layoutLabels({ 'My listings': 60 });
    const scale = fit(56.8 / 60);
    for (const size of sizes) expect(size).toBeCloseTo(12 * scale);
  });

  it('fits labels inside the indicator, not the whole tab', async () => {
    setWindow(346, 1.3);
    await mount({ sizes: { indicatorInset: 4 } }, FIVE);
    // 60.8 - 2 * (4 + 6) = 40.8 pt of room.
    const sizes = await layoutLabels({ 'My listings': 44 });
    const scale = fit(40.8 / 44);
    for (const size of sizes) expect(size).toBeCloseTo(12 * scale);
  });

  it('labelMinScale sets the floor, and 1 turns shrinking off', async () => {
    setWindow(346, 1.3);
    await mount({ sizes: { labelMinScale: 0.7 } }, FIVE);
    let sizes = await layoutLabels({ 'My listings': 60 });
    const scale = fit(48.8 / 60);
    for (const size of sizes) expect(size).toBeCloseTo(12 * scale);

    await mount({ sizes: { labelMinScale: 1 } }, FIVE);
    sizes = await layoutLabels({ 'My listings': 60 });
    expect(sizes).toEqual(Array(5).fill(12));
  });

  it('labelMaxFontScale: 1 keeps labels and the bar at their set size', async () => {
    setWindow(390, 1.3);
    const { inset } = await mount({ sizes: { labelMaxFontScale: 1 } });
    expect(labelBoxHeights()).toEqual(Array(4).fill(15));
    const bar = StyleSheet.flatten(screen.getByTestId('bar').props.style);
    expect(bar.height).toBe(64);
    expect(inset()).toBe(76);
    expect(screen.getByText('Home').props.maxFontSizeMultiplier).toBe(1);
  });

  it('labelMaxFontScale raises the cap', async () => {
    setWindow(390, 2);
    await mount({ sizes: { labelMaxFontScale: 1.5 } });
    // ceil(15 * 1.5) = 23, so the bar grows by 8.
    expect(labelBoxHeights()).toEqual(Array(4).fill(23));
    const bar = StyleSheet.flatten(screen.getByTestId('bar').props.style);
    expect(bar.height).toBe(72);
  });

  it('changes nothing at font scale 1', async () => {
    const { inset } = await mount();
    expect(labelBoxHeights()).toEqual(Array(4).fill(15));
    const bar = StyleSheet.flatten(screen.getByTestId('bar').props.style);
    expect(bar.height).toBe(64);
    expect(inset()).toBe(76);
    // Wide slots measure nothing: one Text per label.
    expect(
      screen.getAllByText('Home', { includeHiddenElements: true })
    ).toHaveLength(1);
  });
});
