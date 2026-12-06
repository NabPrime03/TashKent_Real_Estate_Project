import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { Platform } from 'react-native';

const STORAGE_KEY = 'tashkent_font_scale';
const MIN_SCALE = 0.85;
const MAX_SCALE = 1.25;
const STEP = 0.05;

interface FontScaleContextValue {
  fontScale: number;
  increaseFont: () => void;
  decreaseFont: () => void;
  resetFont: () => void;
  canIncrease: boolean;
  canDecrease: boolean;
}

const FontScaleContext = createContext<FontScaleContextValue>({
  fontScale: 1,
  increaseFont: () => {},
  decreaseFont: () => {},
  resetFont: () => {},
  canIncrease: true,
  canDecrease: true,
});

function clampScale(val: number): number {
  const rounded = Math.round(val * 100) / 100;
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, rounded));
}

export function FontScaleProvider({ children }: { children: React.ReactNode }) {
  const [fontScale, setFontScale] = useState<number>(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = Number(saved);
          if (!Number.isNaN(parsed) && parsed >= MIN_SCALE && parsed <= MAX_SCALE) {
            return clampScale(parsed);
          }
        }
      } catch {
        // Ignore storage errors
      }
    }
    return 1;
  });

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    document.documentElement.style.fontSize = `${(16 * fontScale).toFixed(2)}px`;
    document.body.style.fontSize = `${(14 * fontScale).toFixed(2)}px`;
    try {
      window.localStorage.setItem(STORAGE_KEY, String(fontScale));
    } catch {
      // Ignore storage errors
    }
  }, [fontScale]);

  const increaseFont = useCallback(() => {
    setFontScale((prev) => clampScale(prev + STEP));
  }, []);

  const decreaseFont = useCallback(() => {
    setFontScale((prev) => clampScale(prev - STEP));
  }, []);

  const resetFont = useCallback(() => {
    setFontScale(1);
  }, []);

  return (
    <FontScaleContext.Provider
      value={{
        fontScale,
        increaseFont,
        decreaseFont,
        resetFont,
        canIncrease: fontScale < MAX_SCALE - 0.001,
        canDecrease: fontScale > MIN_SCALE + 0.001,
      }}
    >
      {children}
    </FontScaleContext.Provider>
  );
}

export function useFontScale() {
  return useContext(FontScaleContext);
}
