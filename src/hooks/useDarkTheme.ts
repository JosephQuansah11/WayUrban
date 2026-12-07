import {useCallback, useEffect, useState} from 'react';

export function useDarkTheme(initialDark = false) {
  const [isDark, setIsDark] = useState(initialDark);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [isDark]);

  const toggleDark = useCallback(() => {
    setIsDark((prev) => !prev);
  }, []);

  return {isDark, toggleDark};
}
