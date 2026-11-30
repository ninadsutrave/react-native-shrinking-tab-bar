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

const TABS = ['Home', 'Search', 'Tickets', 'Profile'];

async function mount(extra: Partial<ShrinkingTabBarProps> = {}) {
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
      routes: TABS.map((name) => ({ key: name, name })),
    },
    descriptors: Object.fromEntries(
      TABS.map((name) => [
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
