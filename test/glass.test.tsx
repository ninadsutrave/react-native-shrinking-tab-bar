/// <reference types="jest" />
import { render } from '@testing-library/react-native';
import {
  Platform,
  processColor,
  StyleSheet,
  type ViewStyle,
} from 'react-native';
import { glass, type GlassOptions } from '../src/glass';

jest.mock('expo-blur', () => ({ BlurView: 'BlurView' }));
jest.mock('expo-glass-effect', () => ({
  GlassView: 'GlassView',
  isLiquidGlassAvailable: () => false,
}));

async function androidFill(options: GlassOptions = {}, dark = false) {
  const { renderBackground } = glass(options);
  const { toJSON } = await render(
    <>
      {renderBackground({
        progress: { value: 0 } as never,
        borderRadius: 20,
        dark,
      })}
    </>
  );
  // The outer View is the fill; the one inside it is the top highlight.
  const fill = toJSON() as { props: { style?: ViewStyle } } | null;
  return StyleSheet.flatten(fill?.props.style)?.backgroundColor;
}

function alpha(color: unknown) {
  const c = processColor(color as string);
  return typeof c === 'number' ? ((c >>> 24) & 255) / 255 : NaN;
}

describe('glass on Android', () => {
  const os = Platform.OS;
  beforeAll(() => {
    Platform.OS = 'android';
  });
  afterAll(() => {
    Platform.OS = os;
  });

  // With no blur, a see-through fill shows the list text behind the bar.
  it('fills the bar with an opaque colour in light and dark', async () => {
    expect(alpha(await androidFill({}, false))).toBe(1);
    expect(alpha(await androidFill({}, true))).toBe(1);
  });

  it('uses fallbackColor when given', async () => {
    expect(await androidFill({ fallbackColor: 'rgba(0, 0, 0, 0.5)' })).toBe(
      'rgba(0, 0, 0, 0.5)'
    );
  });
});
