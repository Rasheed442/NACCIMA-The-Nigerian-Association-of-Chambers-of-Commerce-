'use client';

import React, { Suspense, useState, useEffect } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { isCompanyActive } from '@/utils/api';

interface SidebarProps {
  role?: 'exporter' | 'admin' | 'vetting' | 'naccima_admin';
}

interface Application {
  id: string;
  status: string;
}

// Local calendar date (YYYY-MM-DD). toISOString() would give the UTC date,
// which is wrong for part of the day in timezones like Lagos (UTC+1).
const getLocalToday = () => new Date().toLocaleDateString('en-CA');

function SidebarInner({ role = 'exporter' }: SidebarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentStatus = searchParams.get('status');
  const currentDate = searchParams.get('date');
  const [approvedTodayCount, setApprovedTodayCount] = useState(0);
  const [mounted, setMounted] = useState(false);
  const [applications, setApplications] = useState<Application[]>([]);
  const [applicationsCount, setApplicationsCount] = useState(0);
  const [certificatesCount, setCertificatesCount] = useState(0);
  const [issuedCertificatesCount, setIssuedCertificatesCount] = useState(0);
  const [vettingQueueCount, setVettingQueueCount] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  // Listen for unsaved changes event from template designer
  useEffect(() => {
    const handleUnsavedChanges = (e: CustomEvent) => {
      setHasUnsavedChanges(e.detail);
    };

    window.addEventListener('template-unsaved-changes', handleUnsavedChanges as EventListener);

    return () => {
      window.removeEventListener('template-unsaved-changes', handleUnsavedChanges as EventListener);
    };
  }, []);

  const handleNavigation = (path: string) => {
    if (hasUnsavedChanges) {
      if (confirm('You have unsaved changes. Are you sure you want to leave?')) {
        setHasUnsavedChanges(false);
        router.push(path);
      }
    } else {
      router.push(path);
    }
  };

  const getBaseApiUrl = () => {
    const rawBaseUrl = process.env.NEXT_PUBLIC_API;
    if (!rawBaseUrl) {
      return '';
    }
    return rawBaseUrl.replace(/\/+$/, '');
  };

  const fetchAdminData = async () => {
    setIsLoading(true);
    try {
      const accessToken = localStorage.getItem('accessToken');
      if (!accessToken) {
        return;
      }

      const baseUrl = getBaseApiUrl();
      if (!baseUrl) {
        return;
      }

      // Fetch applications count
      const appsResponse = await fetch(`${baseUrl}/api/v1/admin/certificates/applications?page=0&size=1`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`,
        },
      });

      const appsResult = await appsResponse.json();
      if (appsResponse.ok && appsResult.data) {
        setApplicationsCount(appsResult.data.totalElements || 0);
      }

      // Fetch certificates count
      const certsResponse = await fetch(`${baseUrl}/api/v1/admin/certificates?page=0&size=1`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`,
        },
      });

      const certsResult = await certsResponse.json();
      if (certsResponse.ok && certsResult.data) {
        setCertificatesCount(certsResult.data.totalElements || 0);
      }
    } catch (err) {
      console.error('Failed to fetch admin data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchApplications = async () => {
    setIsLoading(true);
    try {
      const accessToken = localStorage.getItem('accessToken');
      if (!accessToken) {
        return;
      }

      const baseUrl = getBaseApiUrl();
      if (!baseUrl) {
        return;
      }

      const response = await fetch(`${baseUrl}/api/v1/certificates/applications`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`,
        },
      });

      const result = await response.json();

      if (response.ok && result.data) {
        const apps = Array.isArray(result.data) ? result.data : [result.data];
        setApplications(apps);
      }
    } catch (err) {
      console.error('Failed to fetch applications:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const normalizeCount = (payload: unknown): number => {
    if (Array.isArray(payload)) {
      return payload.length;
    }

    if (!payload || typeof payload !== 'object') {
      return 0;
    }

    const record = payload as Record<string, unknown>;

    if (typeof record.totalElements === 'number') {
      return record.totalElements;
    }

    if (typeof record.total === 'number') {
      return record.total;
    }

    if (typeof record.count === 'number') {
      return record.count;
    }

    if (Array.isArray(record.items)) {
      return record.items.length;
    }

    if (Array.isArray(record.content)) {
      return record.content.length;
    }

    if (Array.isArray(record.certificates)) {
      return record.certificates.length;
    }

    if (Array.isArray(record.applications)) {
      return record.applications.length;
    }

    if (record.data && record.data !== payload) {
      return normalizeCount(record.data);
    }

    return 0;
  };

  const fetchVettingQueueCount = async () => {
    setIsLoading(true);
    try {
      const accessToken = localStorage.getItem('accessToken');
      const baseUrl = getBaseApiUrl();
      if (!accessToken || !baseUrl) return;

      // Match the queue page's default Submitted filter so its badge and
      // table always report the same total.
      const response = await fetch(`${baseUrl}/api/v1/admin/certificates/vetting/applications?status=SUBMITTED`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`,
        },
      });
      const result = await response.json().catch(() => ({}));

      if (response.ok && result?.success !== false) {
        setVettingQueueCount(normalizeCount(result?.data ?? result));
      }

      // Approved today badge (size=1: only totalElements is needed)
      const approvedResponse = await fetch(
        `${baseUrl}/api/v1/admin/certificates/vetting/applications?status=APPROVED&date=${getLocalToday()}&page=0&size=1`,
        {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${accessToken}`,
          },
        }
      );
      const approvedResult = await approvedResponse.json().catch(() => ({}));

      if (approvedResponse.ok && approvedResult?.success !== false) {
        setApprovedTodayCount(normalizeCount(approvedResult?.data ?? approvedResult));
      }
    } catch (err) {
      console.error('Failed to fetch vetting queue count:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchIssuedCertificates = async () => {
    try {
      const accessToken = localStorage.getItem('accessToken');
      if (!accessToken) {
        return;
      }

      const baseUrl = getBaseApiUrl();
      if (!baseUrl) {
        return;
      }

      const response = await fetch(`${baseUrl}/api/v1/certificates/my`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`,
        },
      });

      const result = await response.json().catch(() => ({}));

      if (response.ok) {
        const certificates = Array.isArray(result?.data)
          ? result.data
          : Array.isArray(result)
            ? result
            : result?.data
              ? [result.data]
              : null;

        if (certificates) {
          setIssuedCertificatesCount(
            certificates.filter((certificate: Record<string, unknown>) => certificate.voided !== true).length
          );
          return;
        }

        const nextCount = normalizeCount(result.data ?? result);
        if (nextCount > 0 || Object.keys(result).length > 0) {
          setIssuedCertificatesCount(nextCount);
          return;
        }
      }

      setIssuedCertificatesCount(0);

      const appsResponse = await fetch(`${baseUrl}/api/v1/certificates/applications`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`,
        },
      });

      const appsResult = await appsResponse.json().catch(() => ({}));

      if (appsResponse.ok) {
        const apps = Array.isArray(appsResult.data)
          ? appsResult.data
          : Array.isArray(appsResult)
            ? appsResult
            : appsResult && typeof appsResult === 'object' && Array.isArray((appsResult as Record<string, unknown>).items)
              ? (appsResult as Record<string, unknown>).items as unknown[]
              : [];

        const issuedApps = apps.filter((app: Record<string, unknown>) => {
          const record = app as Record<string, unknown>;
          return record.voided !== true && Boolean(
            record.certificateNumber ||
            record.verificationCode ||
            record.issuedAt ||
            record.certificateId ||
            record.hasCertificate ||
            record.status === 'VALID' ||
            record.status === 'ISSUED'
          );
        });

        setIssuedCertificatesCount(issuedApps.length || apps.length || 0);
      }
    } catch (err) {
      console.error('Failed to fetch issued certificates:', err);
    }
  };

  useEffect(() => {
    const mountTimer = window.setTimeout(() => setMounted(true), 0);
    return () => window.clearTimeout(mountTimer);
  }, []);

  useEffect(() => {
    if (!mounted) return;

    const fetchTimer = window.setTimeout(() => {
      if (role === 'admin' || role === 'naccima_admin') {
        void fetchAdminData();
      } else if (role === 'exporter') {
        void fetchApplications();
        void fetchIssuedCertificates();
      } else if (role === 'vetting') {
        void fetchVettingQueueCount();
      }
    }, 0);

    return () => window.clearTimeout(fetchTimer);
  }, [mounted, role]);

  const allCount = role === 'admin' || role === 'naccima_admin' ? applicationsCount : applications.length;
  const canCreateApplication = role === 'exporter' && isCompanyActive();
  const pendingPaymentCount = applications.filter(app => (
    app.status !== 'ISSUED' &&
    app.status !== 'CERTIFICATE_ISSUED' &&
    app.status !== 'REJECTED'
  )).length;
  const underReviewCount = applications.filter(app => app.status === 'UNDER_REVIEW').length;
  const issuedCount = role === 'admin' || role === 'naccima_admin' ? certificatesCount : issuedCertificatesCount;

  if (!mounted) {
    return (
      <nav className="w-[200px] bg-[#f8fafd] border-r border-[#dde3ee] flex-shrink-0 py-[18px] overflow-hidden opacity-0">
        <div className="px-[16px] py-[10px] flex items-center gap-2 text-[13px] text-[#4a5a7a]">
          <span className="w-[15px] text-center">🏠</span> Dashboard
        </div>
      </nav>
    );
  }

  const sidebarBg = role === 'admin' || role === 'naccima_admin' ? 'bg-[#f6f4fb]' : 'bg-[#f8fafd]';
  const borderColor = role === 'admin' || role === 'naccima_admin' ? 'border-[#e6e0f2]' : 'border-[#dde3ee]';
  const dashboardPath = role === 'admin' || role === 'naccima_admin' ? '/admin' : '/exporter-dashboard';
  const companyProfilePath = role === 'admin' || role === 'naccima_admin' ? '/admin/company-profiles' : '/exporter/company-profile';
  const newApplicationPath = role === 'admin' || role === 'naccima_admin' ? '/admin/new-application' : '/new-application';
  const myApplicationsPath = role === 'admin' || role === 'naccima_admin' ? '/admin/my-applications' : '/my-applications';
  const issuedCertificatesPath = role === 'admin' || role === 'naccima_admin' ? '/admin/issued-certificates' : '/issued-certs';
  const certificateTypesPath = '/admin/certificate-types';
  const feeManagementPath = '/admin/fee-management';
  const staffAccountsPath = '/admin/staff-accounts';

  // Vetting sub-pages share one route and differ only by query string,
  // so the active item is decided from the search params.
  const onReviewPage = pathname === '/vetting-review';
  const isApprovedTodayActive = onReviewPage && currentStatus === 'APPROVED' && currentDate === getLocalToday();
  const isRejectedActive = onReviewPage && currentStatus === 'REJECTED';
  const isMyReviewsActive = onReviewPage && !isApprovedTodayActive && !isRejectedActive;

  const renderAdminSidebar = () => (
    <>
      <div className={`px-[16px] text-[15px] py-[10px] flex items-center gap-2 text-[13px] cursor-pointer border-l-3 transition-all ${pathname === dashboardPath ? 'bg-[#e8f0fe] text-[#1a4a8a] border-l-[#3a7bd5] font-semibold' : 'text-[#4a5a7a] border-transparent hover:bg-[#edf2ff] hover:text-[#2c4a7a]'}`} onClick={() => handleNavigation(dashboardPath)}>
        <span className=" w-[15px]  text-center">🏠</span> Dashboard
      </div>
      <div className={`px-[16px] text-[15px] py-[10px] flex items-center gap-2 text-[13px] cursor-pointer border-l-3 transition-all ${pathname === myApplicationsPath ? 'bg-[#e8f0fe] text-[#1a4a8a] border-l-[#3a7bd5] font-semibold' : 'text-[#4a5a7a] border-transparent hover:bg-[#edf2ff] hover:text-[#2c4a7a]'}`} onClick={() => handleNavigation(myApplicationsPath)}>
        <span className="text-[13px] w-[15px] text-center">📄</span> All Applications {isLoading ? '' : <span className="ml-auto bg-[#d97706] text-white text-[9px] font-bold px-[5px] py-[1px] rounded-[8px]">{allCount}</span>}
      </div>
      <div className={`px-[16px] py-[10px] flex items-center gap-2 text-[13px] cursor-pointer border-l-3 transition-all ${pathname === issuedCertificatesPath ? 'bg-[#e8f0fe] text-[#1a4a8a] border-l-[#3a7bd5] font-semibold' : 'text-[#4a5a7a] border-transparent hover:bg-[#edf2ff] hover:text-[#2c4a7a]'}`} onClick={() => handleNavigation(issuedCertificatesPath)}>
        <span className="text-[13px] w-[15px] text-center">🎖️</span> Issued Certificates {isLoading ? '' : <span className="ml-auto bg-[#059669] text-white text-[9px] font-bold px-[5px] py-[1px] rounded-[8px]">{issuedCount}</span>}
      </div>

      <div className="px-[16px] text-[12px] py-[3px_16px_6px] text-[9px] font-medium pt-3 text-[#8a9aba] uppercase tracking-[0.8px]">Company Management</div>
      <div className={`px-[16px] text-[15px] py-[10px] flex items-center gap-2 text-[13px] cursor-pointer border-l-3 transition-all ${pathname === companyProfilePath ? 'bg-[#e8f0fe] text-[#1a4a8a] border-l-[#3a7bd5] font-semibold' : 'text-[#4a5a7a] border-transparent hover:bg-[#edf2ff] hover:text-[#2c4a7a]'}`} onClick={() => handleNavigation(companyProfilePath)}>
        <span className="text-[13px] w-[15px] text-center">🏢</span> Company Profiles
      </div>

      <div className="px-[16px] text-[12px] py-[3px_16px_6px] text-[9px] font-medium pt-3 text-[#8a9aba] uppercase tracking-[0.8px]">Configuration</div>
      <div className={`px-[16px] text-[15px] py-[10px] flex items-center gap-2 text-[13px] cursor-pointer border-l-3 transition-all ${pathname === certificateTypesPath ? 'bg-[#e8f0fe] text-[#1a4a8a] border-l-[#3a7bd5] font-semibold' : 'text-[#4a5a7a] border-transparent hover:bg-[#edf2ff] hover:text-[#2c4a7a]'}`} onClick={() => handleNavigation(certificateTypesPath)}>
        <span className="text-[13px] w-[15px] text-center">📋</span> Certificate Types
      </div>
      {/* <div className={`px-[16px] text-[15px] py-[10px] flex items-center gap-2 text-[13px] cursor-pointer border-l-3 transition-all ${pathname === feeManagementPath ? 'bg-[#e8f0fe] text-[#1a4a8a] border-l-[#3a7bd5] font-semibold' : 'text-[#4a5a7a] border-transparent hover:bg-[#edf2ff] hover:text-[#2c4a7a]'}`} onClick={() => handleNavigation(feeManagementPath)}>
        <span className="text-[13px] w-[15px] text-center">💰</span> Fee Management
      </div> */}
      <div className={`px-[16px] text-[15px] py-[10px] flex items-center gap-2 text-[13px] cursor-pointer border-l-3 transition-all ${pathname === staffAccountsPath ? 'bg-[#e8f0fe] text-[#1a4a8a] border-l-[#3a7bd5] font-semibold' : 'text-[#4a5a7a] border-transparent hover:bg-[#edf2ff] hover:text-[#2c4a7a]'}`} onClick={() => handleNavigation(staffAccountsPath)}>
        <span className="text-[13px] w-[15px] text-center">👥</span> Staff Accounts
      </div>
      
      <div className="px-[16px] text-[12px] py-[3px_16px_6px] text-[9px] font-medium pt-3 text-[#8a9aba] uppercase tracking-[0.8px]">Reports</div>
      <div className="px-[16px] text-[15px] py-[10px] flex items-center gap-2 text-[13px] text-[#4a5a7a] cursor-pointer border-l-3 border-transparent transition-all hover:bg-[#edf2ff] hover:text-[#2c4a7a]">
        <span className="text-[13px] w-[15px] text-center">📊</span> Analytics
      </div>
      <div className="px-[16px] text-[15px] py-[10px] flex items-center gap-2 text-[13px] text-[#4a5a7a] cursor-pointer border-l-3 border-transparent transition-all hover:bg-[#edf2ff] hover:text-[#2c4a7a]">
        <span className="text-[13px] w-[15px] text-center">💳</span> Payment Reports
      </div>
      <div className="px-[16px] text-[15px] py-[10px] flex items-center gap-2 text-[13px] text-[#4a5a7a] cursor-pointer border-l-3 border-transparent transition-all hover:bg-[#edf2ff] hover:text-[#2c4a7a]">
        <span className="text-[13px] w-[15px] text-center">📝</span> Audit Log
      </div>
    </>
  );

  const renderVettingSidebar = () => (
    <>
      <div className={`px-[16px] text-[15px] py-[10px] flex items-center gap-2 text-[13px] cursor-pointer border-l-3 transition-all ${pathname === '/vetting-queue' ? 'bg-[#e8f0fe] text-[#1a4a8a] border-l-[#3a7bd5] font-semibold' : 'text-[#4a5a7a] border-transparent hover:bg-[#edf2ff] hover:text-[#2c4a7a]'}`} onClick={() => handleNavigation('/vetting-queue')}>
        <span className="text-[13px] w-[15px] text-center">📥</span> Applications Queue {isLoading ? '' : <span className="ml-auto bg-[#e53e3e] text-white text-[9px] font-bold px-[5px] py-[1px] rounded-[8px]">{vettingQueueCount}</span>}
      </div>
      <div className={`px-[16px] text-[15px] py-[10px] flex items-center gap-2 text-[13px] cursor-pointer border-l-3 transition-all ${isMyReviewsActive ? 'bg-[#e8f0fe] text-[#1a4a8a] border-l-[#3a7bd5] font-semibold' : 'text-[#4a5a7a] border-transparent hover:bg-[#edf2ff] hover:text-[#2c4a7a]'}`} onClick={() => handleNavigation('/vetting-review')}>
        <span className="text-[13px] w-[15px] text-center">🗂️</span> My Reviews
      </div>
      <div className={`px-[16px] text-[15px] py-[10px] flex items-center gap-2 text-[13px] cursor-pointer border-l-3 transition-all ${isApprovedTodayActive ? 'bg-[#e8f0fe] text-[#1a4a8a] border-l-[#3a7bd5] font-semibold' : 'text-[#4a5a7a] border-transparent hover:bg-[#edf2ff] hover:text-[#2c4a7a]'}`} onClick={() => handleNavigation(`/vetting-review?status=APPROVED&date=${getLocalToday()}`)}>
        <span className="text-[13px] w-[15px] text-center">✅</span> Approved Today {isLoading ? '' : <span className="ml-auto bg-[#059669] text-white text-[9px] font-bold px-[5px] py-[1px] rounded-[8px]">{approvedTodayCount}</span>}
      </div>
      <div className={`px-[16px] text-[15px] py-[10px] flex items-center gap-2 text-[13px] cursor-pointer border-l-3 transition-all ${isRejectedActive ? 'bg-[#e8f0fe] text-[#1a4a8a] border-l-[#3a7bd5] font-semibold' : 'text-[#4a5a7a] border-transparent hover:bg-[#edf2ff] hover:text-[#2c4a7a]'}`} onClick={() => handleNavigation('/vetting-review?status=REJECTED')}>
        <span className="text-[13px] w-[15px] text-center">❌</span> Rejected
      </div>
      <div className="px-[16px] text-[15px] py-[10px] flex items-center gap-2 text-[13px] text-[#4a5a7a] cursor-pointer border-l-3 border-transparent transition-all hover:bg-[#edf2ff] hover:text-[#2c4a7a]">
        <span className="text-[13px] w-[15px] text-center">📊</span> Reports
      </div>
    </>
  );

  const renderExporterSidebar = () => (
    <>
      <div className={`px-[16px] text-[15px] py-[10px] flex items-center gap-2 text-[13px] cursor-pointer border-l-3 transition-all ${pathname === dashboardPath ? 'bg-[#e8f0fe] text-[#1a4a8a] border-l-[#3a7bd5] font-semibold' : 'text-[#4a5a7a] border-transparent hover:bg-[#edf2ff] hover:text-[#2c4a7a]'}`} onClick={() => handleNavigation(dashboardPath)}>
        <span className=" w-[15px]  text-center">🏠</span> Dashboard
      </div>
      <div
        className={`px-[16px] text-[14px] py-[10px] flex items-center gap-2 text-[13px] border-l-3 transition-all ${canCreateApplication ? `cursor-pointer ${pathname.startsWith(newApplicationPath) ? 'bg-[#e8f0fe] text-[#1a4a8a] border-l-[#3a7bd5] font-semibold' : 'text-[#4a5a7a] border-transparent hover:bg-[#edf2ff] hover:text-[#2c4a7a]'}` : 'text-[#9aa9c2] border-transparent cursor-not-allowed'}`}
        title={canCreateApplication ? undefined : 'Your company must be activated before creating applications'}
        onClick={() => { if (canCreateApplication) handleNavigation(newApplicationPath); }}
      >
        <span className=" w-[15px] text-center">➕</span> New Application
      </div>
      <div className="px-[16px] text-[12px] pb-1 py-[3px_16px_6px] font-medium text-[#8a9aba] uppercase tracking-[0.8px] mt-2">My Applications</div>
      <div className={`px-[16px] text-[15px] py-[10px] flex items-center gap-2 text-[13px] cursor-pointer border-l-3 transition-all ${pathname === myApplicationsPath ? 'bg-[#e8f0fe] text-[#1a4a8a] border-l-[#3a7bd5] font-semibold' : 'text-[#4a5a7a] border-transparent hover:bg-[#edf2ff] hover:text-[#2c4a7a]'}`} onClick={() => handleNavigation(myApplicationsPath)}>
        <span className="text-[13px] w-[15px] text-center">📄</span> All Applications {isLoading ? '' : <span className="ml-auto bg-[#d97706] text-white text-[9px] font-bold px-[5px] py-[1px] rounded-[8px]">{allCount}</span>}
      </div>
      <div className={`px-[16px] text-[15px] py-[10px] flex items-center gap-2 text-[13px] cursor-pointer border-l-3 transition-all ${pathname === myApplicationsPath && currentStatus === 'PENDING' ? 'bg-[#e8f0fe] text-[#1a4a8a] border-l-[#3a7bd5] font-semibold' : 'text-[#4a5a7a] border-transparent hover:bg-[#edf2ff] hover:text-[#2c4a7a]'}`} onClick={() => handleNavigation(myApplicationsPath + '?status=PENDING')}>
        <span className="text-[13px] w-[15px] text-center">🕐</span> Pending Payment {isLoading ? '' : <span className="ml-auto bg-[#e53e3e] text-white text-[9px] font-bold px-[5px] py-[1px] rounded-[8px]">{pendingPaymentCount}</span>}
      </div>
      <div className={`px-[16px] text-[15px] py-[10px] flex items-center gap-2 text-[13px] cursor-pointer border-l-3 transition-all ${pathname === myApplicationsPath && currentStatus === 'UNDER_REVIEW' ? 'bg-[#e8f0fe] text-[#1a4a8a] border-l-[#3a7bd5] font-semibold' : 'text-[#4a5a7a] border-transparent hover:bg-[#edf2ff] hover:text-[#2c4a7a]'}`} onClick={() => handleNavigation(myApplicationsPath + '?status=UNDER_REVIEW')}>
        <span className="text-[13px] w-[15px] text-center">🔍</span> Under Review {isLoading ? '' : <span className="ml-auto bg-[#d97706] text-white text-[9px] font-bold px-[5px] py-[1px] rounded-[8px]">{underReviewCount}</span>}
      </div>
      <div className="px-[16px] text-[12px] py-[3px_16px_6px] text-[9px] font-medium pt-3 text-[#8a9aba] uppercase tracking-[0.8px]">Certificates</div>
      <div className={`px-[16px] py-[10px] flex items-center gap-2 text-[13px] cursor-pointer border-l-3 transition-all ${pathname === '/issued-certs' ? 'bg-[#e8f0fe] text-[#1a4a8a] border-l-[#3a7bd5] font-semibold' : 'text-[#4a5a7a] border-transparent hover:bg-[#edf2ff] hover:text-[#2c4a7a]'}`} onClick={() => handleNavigation('/issued-certs')}>
        <span className="text-[13px] w-[15px] text-center">🎖️</span> Issued Certs {isLoading ? '' : <span className="ml-auto bg-[#059669] text-white text-[9px] font-bold px-[5px] py-[1px] rounded-[8px]">{issuedCertificatesCount}</span>}
      </div>
      <div className="px-[16px] text-[12px] py-[3px_16px_6px] text-[9px] font-medium text-[#8a9aba] uppercase tracking-[0.8px] pt-3">Account</div>
      <div className="px-[16px] text-[15px] py-[10px] flex items-center gap-2 text-[13px] text-[#4a5a7a] cursor-pointer border-l-3 border-transparent transition-all hover:bg-[#edf2ff] hover:text-[#2c4a7a]" onClick={() => handleNavigation(companyProfilePath)}>
        <span className="text-[13px] w-[15px] text-center">🏢</span> Company Profile
      </div>
      {/* <div className={`px-[16px] text-[15px] py-[10px] flex items-center gap-2 text-[13px] cursor-pointer border-l-3 transition-all ${pathname === '/my-documents' ? 'bg-[#e8f0fe] text-[#1a4a8a] border-l-[#3a7bd5] font-semibold' : 'text-[#4a5a7a] border-transparent hover:bg-[#edf2ff] hover:text-[#2c4a7a]'}`} onClick={() => router.push('/my-documents')}>
        <span className="text-[13px] w-[15px] text-center">📁</span> My Documents
      </div> */}
    </>
  );

  const renderNaccimaAdminSidebar = () => (
    <>
      <div className={`px-[16px] text-[15px] py-[10px] flex items-center gap-2 text-[13px] cursor-pointer border-l-3 transition-all ${pathname === dashboardPath ? 'bg-[#e8f0fe] text-[#1a4a8a] border-l-[#3a7bd5] font-semibold' : 'text-[#4a5a7a] border-transparent hover:bg-[#edf2ff] hover:text-[#2c4a7a]'}`} onClick={() => handleNavigation(dashboardPath)}>
        <span className=" w-[15px]  text-center">🏠</span> Dashboard
      </div>
      <div className={`px-[16px] text-[15px] py-[10px] flex items-center gap-2 text-[13px] cursor-pointer border-l-3 transition-all ${pathname === myApplicationsPath ? 'bg-[#e8f0fe] text-[#1a4a8a] border-l-[#3a7bd5] font-semibold' : 'text-[#4a5a7a] border-transparent hover:bg-[#edf2ff] hover:text-[#2c4a7a]'}`} onClick={() => handleNavigation(myApplicationsPath)}>
        <span className="text-[13px] w-[15px] text-center">📄</span> All Applications {isLoading ? '' : <span className="ml-auto bg-[#d97706] text-white text-[9px] font-bold px-[5px] py-[1px] rounded-[8px]">{allCount}</span>}
      </div>
      <div className={`px-[16px] py-[10px] flex items-center gap-2 text-[13px] cursor-pointer border-l-3 transition-all ${pathname === issuedCertificatesPath ? 'bg-[#e8f0fe] text-[#1a4a8a] border-l-[#3a7bd5] font-semibold' : 'text-[#4a5a7a] border-transparent hover:bg-[#edf2ff] hover:text-[#2c4a7a]'}`} onClick={() => handleNavigation(issuedCertificatesPath)}>
        <span className="text-[13px] w-[15px] text-center">🎖️</span> Issued Certificates {isLoading ? '' : <span className="ml-auto bg-[#059669] text-white text-[9px] font-bold px-[5px] py-[1px] rounded-[8px]">{issuedCount}</span>}
      </div>
    </>
  );

  return (
    <nav className={`w-[250px] ${sidebarBg} border-r ${borderColor} flex-shrink-0 flex flex-col h-screen opacity-100 transition-opacity duration-200`}>
      <div className=" overflow-y-auto py-[18px]">
        {role === 'admin' ? renderAdminSidebar() : role === 'naccima_admin' ? renderNaccimaAdminSidebar() : role === 'vetting' ? renderVettingSidebar() : renderExporterSidebar()}
      </div>
      <div className="px-[16px] py-[20px] my-[60px] flex items-center gap-2 text-[15px] text-[#e53e3e] cursor-pointer w-full transition-all hover:bg-[#fef2f2] hover:text-[#dc2626] border-t border-[#dc2626] flex-shrink-0" onClick={() => window.dispatchEvent(new CustomEvent('open-logout-modal'))}>
        <span className="text-[15px] w-3.75 text-center">🚪</span> Log Out
      </div>
    </nav>
  );
}

// useSearchParams needs a Suspense boundary, otherwise pages that render the
// sidebar can fail to build/prerender.
export default function Sidebar(props: SidebarProps) {
  return (
    <Suspense fallback={null}>
      <SidebarInner {...props} />
    </Suspense>
  );
}