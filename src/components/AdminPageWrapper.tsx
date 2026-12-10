'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useUserRole } from '@/hooks/useUserRole';

interface AdminPageWrapperProps {
  children: React.ReactNode;
  requireFullAdmin?: boolean; // If true, NACCIMA Admin users are redirected
}

export function AdminPageWrapper({ children, requireFullAdmin = false }: AdminPageWrapperProps) {
  const router = useRouter();
  const { role, mounted } = useUserRole();

  useEffect(() => {
    if (!mounted) return;

    // NACCIMA Admin users cannot access restricted pages (Certificate Types, Staff Accounts, etc.)
    if (requireFullAdmin && role === 'naccima_admin') {
      router.replace('/admin');
      return;
    }
  }, [mounted, role, router]);

  if (!mounted) {
    return null;
  }

  if (requireFullAdmin && role === 'naccima_admin') {
    return null;
  }

  return <>{children}</>;
}
