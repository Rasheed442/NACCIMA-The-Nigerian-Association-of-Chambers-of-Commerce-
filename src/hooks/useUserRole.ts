'use client';

import { useState, useEffect } from 'react';

export type UserRole = 'exporter' | 'admin' | 'vetting' | 'naccima_admin';

export function useUserRole() {
  const [role, setRole] = useState<UserRole>('exporter');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const storedRole = localStorage.getItem('userRole');
    if (storedRole === 'admin' || storedRole === 'naccima_admin' || storedRole === 'vetting' || storedRole === 'exporter') {
      setRole(storedRole as UserRole);
    } else {
      setRole('exporter');
    }
  }, []);

  return { role, mounted };
}
