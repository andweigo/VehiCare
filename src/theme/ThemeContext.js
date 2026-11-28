import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { themes } from './themes';

const THEME_STORAGE_KEY = '@vehicare_theme';
const DEFAULT_THEME_NAME = 'dark';

const ThemeContext = createContext({
  theme: themes.dark,
  themeName: DEFAULT_THEME_NAME,
  isReady: false,
  setThemeName: () => {},
  toggleTheme: () => {},
});

export const ThemeProvider = ({ children }) => {
  const [themeName, setThemeNameState] = useState(DEFAULT_THEME_NAME);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    let isMounted = true;

    const loadTheme = async () => {
      try {
        const storedTheme = await AsyncStorage.getItem(THEME_STORAGE_KEY);
        if (isMounted && storedTheme && themes[storedTheme]) {
          setThemeNameState(storedTheme);
        }
      } catch (error) {
        console.warn('Could not load theme:', error);
      } finally {
        if (isMounted) {
          setIsReady(true);
        }
      }
    };

    loadTheme();

    return () => {
      isMounted = false;
    };
  }, []);

  const theme = useMemo(() => themes[themeName] || themes.dark, [themeName]);

  const setThemeName = useCallback(async (nextTheme, userId = null) => {
    if (!themes[nextTheme]) {
      return;
    }

    // Update immediately so theme switching feels instantaneous
    setThemeNameState(nextTheme);

    try {
      await AsyncStorage.setItem(THEME_STORAGE_KEY, nextTheme);
      if (userId) {
        await AsyncStorage.setItem(`@vehicare_theme_${userId}`, nextTheme);
      }
    } catch (error) {
      console.warn('Could not save theme:', error);
    }
  }, []);

  const toggleTheme = useCallback((userId = null) => {
    setThemeName(themeName === 'dark' ? 'light' : 'dark', userId);
  }, [themeName, setThemeName]);

  const contextValue = useMemo(
    () => ({ theme, themeName, isReady, setThemeName, toggleTheme }),
    [theme, themeName, isReady, setThemeName, toggleTheme],
  );

  return (
    <ThemeContext.Provider value={contextValue}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);

  if (!context) {
    throw new Error('useTheme must be used within ThemeProvider');
  }

  return context;
};

export default ThemeContext;
