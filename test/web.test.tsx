/// <reference types="jest" />
import { act, renderHook } from '@testing-library/react-native';
import { Platform } from 'react-native';
import {
  ShrinkingTabBarProvider,
  useShrinkingTabBar,
  useShrinkingTabBarScrollHandler,
} from '../src';

// Counts calls to Reanimated's scroll handler without changing it.
const mockCreated = jest.fn();
jest.mock('react-native-reanimated', () => {
  const actual = jest.requireActual('react-native-reanimated');
  return {
    ...actual,
    useAnimatedScrollHandler: (...args: unknown[]) => {
      mockCreated();
      return actual.useAnimatedScrollHandler(...args);
    },
  };
});

// On the web the scroll hook must not create Reanimated's scroll handler:
// without the Worklets plugin (Expo Snack) comparing it between renders throws
// "t.every is not a function". The plain listener does the work instead.
describe('scroll handler on the web', () => {
  const os = Platform.OS;
  beforeEach(() => mockCreated.mockClear());
  afterEach(() => {
    Platform.OS = os;
  });

  async function scrollTwiceAndRerender() {
    const { result, rerender } = await renderHook(
      () => ({
        onScroll: useShrinkingTabBarScrollHandler() as unknown as (
          e: unknown
        ) => void,
        bar: useShrinkingTabBar(),
      }),
      { wrapper: ShrinkingTabBarProvider }
    );
    for (let i = 0; i < 3; i++) await rerender({});
    const scroll = (y: number) =>
      result.current.onScroll({
        nativeEvent: {
          contentOffset: { x: 0, y },
          contentSize: { width: 400, height: 5000 },
          layoutMeasurement: { width: 400, height: 800 },
        },
      });
    await act(() => {
      scroll(10);
      scroll(400);
    });
    await rerender({});
    return result.current.bar.collapsed.value;
  }

  it('never creates a Reanimated scroll handler, survives re-renders and still collapses', async () => {
    Platform.OS = 'web';
    expect(await scrollTwiceAndRerender()).toBe(true);
    expect(mockCreated).not.toHaveBeenCalled();
  });

  // On iOS and Android, Reanimated's handler needs the Worklets plugin (as in
  // every Reanimated app), so this only applies to runs with the plugin.
  const withPlugin = process.env.WITHOUT_WORKLETS_PLUGIN ? it.skip : it;
  withPlugin('still uses the Reanimated handler on native', async () => {
    Platform.OS = 'ios';
    await renderHook(() => useShrinkingTabBarScrollHandler(), {
      wrapper: ShrinkingTabBarProvider,
    });
    expect(mockCreated).toHaveBeenCalled();
  });
});
