import { useCallback, useEffect, useState } from 'react';
import {
  applyAppIconToDocument,
  loadSavedAppIconId,
  saveAppIconId,
} from '../services/appIcon';
import { type Theme } from './useTheme';

export function useAppIcon(theme: Theme) {
  const [appIconId, setAppIconId] = useState<string>(() => loadSavedAppIconId());

  useEffect(() => {
    applyAppIconToDocument(appIconId);
  }, [appIconId, theme]);

  const selectAppIcon = useCallback((nextId: string) => {
    setAppIconId(nextId);
    saveAppIconId(nextId);
    applyAppIconToDocument(nextId);
  }, []);

  return { appIconId, selectAppIcon };
}
