'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { DemoProvider } from '../../lib/demo-context';
import { FuelShell } from '../fuel/chrome';

export default function LayoutShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  if (pathname === '/login') {
    return <>{children}</>;
  }

  return (
    <DemoProvider>
      <FuelShell>{children}</FuelShell>
    </DemoProvider>
  );
}
