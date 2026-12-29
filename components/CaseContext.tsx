import { createContext, useContext } from 'react';
import type { Workspace } from '../types';

export const CaseContext = createContext<{
  current: Workspace;
  update: (patch: Partial<Workspace>) => Promise<boolean>;
} | null>(null);

export function useCase() {
  const value = useContext(CaseContext);
  if (!value) throw new Error('Open a case first.');
  return value;
}
