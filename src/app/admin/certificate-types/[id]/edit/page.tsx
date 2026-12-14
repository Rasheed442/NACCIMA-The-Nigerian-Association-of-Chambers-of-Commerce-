'use client';

import React, { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Sidebar from '@/components/Sidebar';
import AppHeader from '@/components/AppHeader';
import LogoutModal from '@/components/LogoutModal';
import { apiFetch, getBaseUrl } from '@/utils/api';
import { TemplateDesigner } from '../../components/template-designer';

interface CertificateType {
  id: string;
  code: string;
  name: string;
  description: string;
  active: boolean;
  applicableFields: string[];
  requiredDocuments: string;
  feeStructure: {
    type: 'FLAT' | 'PERCENTAGE';
    vatRate: number;
    memberAmount?: number;
    nonMemberAmount?: number;
    memberRate?: number;
    nonMemberRate?: number;
  };
  templateUrl: string;
  certNumberPrefix: string;
  applicationCount: number;
  templateConfig: string;
  numberingConfig?: {
    method?: string;
    padding?: number;
    incrementStep?: number;
    resetFrequency?: string;
    separator?: string;
    format?: string;
  };
}

export default function EditCertificateType() {
  const router = useRouter();
  const params = useParams();
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [certificateType, setCertificateType] = useState<CertificateType | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handleOpenLogoutModal = () => setShowLogoutModal(true);
    window.addEventListener('open-logout-modal', handleOpenLogoutModal);
    return () => window.removeEventListener('open-logout-modal', handleOpenLogoutModal);
  }, []);

  const fetchCertificateType = async (id: string) => {
    setIsLoading(true);
    setError(null);
    
    try {
      const baseUrl = getBaseUrl();
      if (!baseUrl) {
        setError('API URL not configured');
        return;
      }

      const response = await apiFetch(`${baseUrl}/api/v1/admin/certificate-types/${id}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      const result = await response.json();

      if (response.ok) {
        setCertificateType(result.data || result);
      } else {
        setError(result.message || 'Failed to fetch certificate type');
      }
    } catch (err) {
      console.error('Failed to fetch certificate type:', err);
      setError('Failed to fetch certificate type');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!params.id) return;

    const fetchTimer = window.setTimeout(() => {
      void fetchCertificateType(params.id as string);
    }, 0);

    return () => window.clearTimeout(fetchTimer);
  }, [params.id]);

  const handleLogout = () => {
    setShowLogoutModal(false);
    router.push('/login');
  };

  if (isLoading) {
    return (
      <div className="h-screen flex flex-col">
        <div className="h-full flex flex-col bg-white overflow-hidden shadow-[0_2px_16px_rgba(0,0,0,0.1)]">
          <AppHeader role="admin" />
          <div className="flex-1 flex overflow-hidden min-h-[560px]">
            <Sidebar role="admin" />
            <div className="flex-1 px-[22px] py-[20px] overflow-x-hidden overflow-auto">
              <TemplateDesignerSkeleton />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error || !certificateType) {
    console.log('Edit page - error or no certificateType:', { error, certificateType });
    return (
      <div className="h-screen flex flex-col">
        <div className="h-full flex flex-col bg-white overflow-hidden shadow-[0_2px_16px_rgba(0,0,0,0.1)]">
          <AppHeader role="admin" />
          <div className="flex-1 flex overflow-hidden min-h-[560px]">
            <Sidebar role="admin" />
            <div className="flex-1 px-[22px] py-[20px] overflow-x-hidden overflow-auto">
              <div className="flex flex-col items-center justify-center py-12">
                <div className="text-red-600 mb-3">{error || 'Certificate type not found'}</div>
                <button
                  onClick={() => router.push('/admin/certificate-types')}
                  className="px-4 py-2 bg-[#1a4a8a] text-white rounded"
                >
                  Back to Certificate Types
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  console.log('Edit page - rendering TemplateDesigner with:', { mode: 'edit', certificateType });
  return (
    <div className="h-screen flex flex-col">
      <div className="h-full flex flex-col bg-white overflow-hidden shadow-[0_2px_16px_rgba(0,0,0,0.1)]">
        <AppHeader role="admin" />
        <div className="flex-1 flex overflow-hidden min-h-[560px]">
          <Sidebar role="admin" />
          <TemplateDesigner mode="edit" certificateType={certificateType} />
        </div>
      </div>

      <LogoutModal isOpen={showLogoutModal} onClose={() => setShowLogoutModal(false)} onConfirm={handleLogout} />
    </div>
  );
}

function SkeletonBlock({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded-[6px] bg-[#e8edf5] ${className}`} />;
}

function TemplateDesignerSkeleton() {
  return (
    <div className="flex gap-4 h-full">
      {/* Left palette */}
      <div className="w-[210px] shrink-0 hidden lg:flex flex-col gap-2">
        <SkeletonBlock className="h-9 w-full" />
        {Array.from({ length: 10 }).map((_, i) => (
          <SkeletonBlock key={i} className="h-9 w-full" />
        ))}
      </div>

      {/* Canvas area */}
      <div className="flex-1 flex flex-col gap-3 min-w-0">
        <div className="flex items-center gap-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <SkeletonBlock key={i} className="h-8 w-16" />
          ))}
        </div>
        <div className="flex-1 rounded-[12px] border border-[#dde3ee] bg-white p-6 overflow-hidden">
          <div className="mx-auto max-w-[640px] flex flex-col gap-3">
            <SkeletonBlock className="h-10 w-2/3 mx-auto" />
            <SkeletonBlock className="h-5 w-1/3 mx-auto" />
            <div className="mt-6 border border-[#dde3ee] rounded-[10px] p-4 flex flex-col gap-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <SkeletonBlock key={i} className="h-6 w-full" />
              ))}
            </div>
            <div className="border border-[#dde3ee] rounded-[10px] p-4 flex flex-col gap-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <SkeletonBlock key={i} className="h-6 w-full" />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
