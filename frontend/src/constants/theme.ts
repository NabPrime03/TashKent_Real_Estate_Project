import { Platform } from 'react-native';

export const SERIF_STYLE =
  Platform.OS === 'web'
    ? ({ fontFamily: "'Cormorant Garamond', Georgia, serif" } as any)
    : undefined;

export const NUMERIC_STYLE =
  Platform.OS === 'web'
    ? ({
        fontFamily: "'Jost', system-ui, sans-serif",
        fontVariantNumeric: 'tabular-nums',
      } as any)
    : undefined;
