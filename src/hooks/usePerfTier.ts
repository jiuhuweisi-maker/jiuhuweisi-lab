import { useEffect, useState } from 'react';
import {
  getPerfTierSnapshot,
  subscribePerfTier,
  type PerfTier,
  type PerfTierSnapshot,
} from '../utils/perfTier';

export function usePerfTier(): PerfTier {
  const [snap, setSnap] = useState<PerfTierSnapshot>(() => getPerfTierSnapshot());

  useEffect(() => {
    setSnap(getPerfTierSnapshot());
    return subscribePerfTier(setSnap);
  }, []);

  return snap.tier;
}
