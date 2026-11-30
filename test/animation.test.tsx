/// <reference types="jest" />
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { act, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { getAnimatedStyle } from 'react-native-reanimated';
import {
  ShrinkingTabBar,
  ShrinkingTabBarProvider,
  useShrinkingTabBar,
  type ShrinkingTabBarProps,
} from '../src';

// What the user sees, not just the collapsed flag: after collapsing, the
// labels fade out, and after expanding they come back. This also runs with
// WITHOUT_WORKLETS_PLUGIN=1, the way Expo Snack and other bundlers that don't
// run the Worklets plugin on node_modules load the package.
jest.useFakeTimers();

async function mount() {
  let controls: ReturnType<typeof useShrinkingTabBar> | undefined;
  function Screen() {
    controls = useShrinkingTabBar();
    return null;
  }
  const props = {
    state: {
      index: 0,
      key: 'tabs',
      routes: ['Home', 'Search'].map((name) => ({ key: name, name })),
    },
    descriptors: {
      Home: { options: { tabBarIcon: () => <Text>H</Text> } },
      Search: { options: { tabBarIcon: () => <Text>S</Text> } },
    },
    navigation: { emit: jest.fn(() => ({})), navigate: jest.fn() },
    insets: { top: 0, bottom: 0, left: 0, right: 0 },
  } as unknown as ShrinkingTabBarProps & BottomTabBarProps;
  await render(
    <ShrinkingTabBarProvider>
      <ShrinkingTabBar {...props} />
      <Screen />
    </ShrinkingTabBarProvider>
  );
  return () => controls!;
}

// The label text sits inside the Animated.View that fades it.
const labelOpacity = () =>
  getAnimatedStyle(screen.getByText('Home').parent as never).opacity;

const settle = async () => {
  await act(async () => {
    jest.advanceTimersByTime(1000);
  });
};

describe('collapse animation', () => {
  it('fades the labels out when the bar collapses and back in when it expands', async () => {
    const controls = await mount();
    await settle();
    expect(labelOpacity()).toBe(1);

    await act(() => controls().collapse());
    await settle();
    expect(controls().progress.value).toBe(1);
    expect(labelOpacity()).toBe(0);

    await act(() => controls().expand());
    await settle();
    expect(controls().progress.value).toBe(0);
    expect(labelOpacity()).toBe(1);
  });
});
