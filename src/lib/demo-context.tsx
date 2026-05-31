'use client';

import { createContext, useContext, type ReactNode } from 'react';

interface DemoContextType {
  isDemo: boolean;
  isAuthenticated: boolean;
}

const DemoContext = createContext<DemoContextType>({
  isDemo: false,
  isAuthenticated: true,
});

export function DemoProvider({ children }: { children: ReactNode }) {
  return (
    <DemoContext.Provider value={{ isDemo: false, isAuthenticated: true }}>
      {children}
    </DemoContext.Provider>
  );
}

export function useDemo() {
  return useContext(DemoContext);
}
