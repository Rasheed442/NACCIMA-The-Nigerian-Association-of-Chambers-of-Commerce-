'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Sidebar from '@/components/Sidebar';
import AppHeader from '@/components/AppHeader';
import LogoutModal from '@/components/LogoutModal';
import { useUserRole } from '@/hooks/useUserRole';
import { TemplateDesigner } from '../components/template-designer';

export default function NewCertificateType() {
  const router = useRouter();
  const { role } = useUserRole();
  const [showLogoutModal, setShowLogoutModal] = useState(false);

  const handleLogout = () => {
    setShowLogoutModal(false);
    router.push('/login');
  };

  return (
    <div className="h-screen flex flex-col">
      <div className="h-full flex flex-col bg-white overflow-hidden shadow-[0_2px_16px_rgba(0,0,0,0.1)]">
        <AppHeader role={role} />
        <div className="flex-1 flex overflow-hidden min-h-[560px]">
          <Sidebar role={role} />
          <TemplateDesigner mode="create" />
        </div>
      </div>

      <LogoutModal isOpen={showLogoutModal} onClose={() => setShowLogoutModal(false)} onConfirm={handleLogout} />
    </div>
  );
}
