import { useEffect } from 'react';

import { useDashboardStore } from '../state/dashboardStore';
import { useDeckStore } from './useDeckStore';

const HOLD_AFTER_MANUAL_SEC = 60;

export function useAutoAdvance() {
  const interval = useDeckStore((state) => state.autoAdvanceSec);
  const page = useDeckStore((state) => state.page);
  const pageCount = useDeckStore((state) => state.pageCount);
  const manualHold = useDeckStore((state) => state.manualHold);
  const menuOpen = useDashboardStore((state) => state.menuOpen);

  useEffect(() => {
    if (!interval || pageCount < 2 || menuOpen) {
      return;
    }
    const seconds = manualHold ? Math.max(interval, HOLD_AFTER_MANUAL_SEC) : interval;
    const timer = setTimeout(() => useDeckStore.getState().autoAdvance(), seconds * 1000);
    return () => clearTimeout(timer);
  }, [interval, page, pageCount, manualHold, menuOpen]);
}
