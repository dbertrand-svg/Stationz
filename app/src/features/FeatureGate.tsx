import React from 'react';
import { features, type FeatureName } from '@/config/features';

/** Rend les enfants uniquement si le flag est actif. */
export function FeatureGate({ flag, children }: { flag: FeatureName; children: React.ReactNode }) {
  return features[flag] ? <>{children}</> : null;
}
