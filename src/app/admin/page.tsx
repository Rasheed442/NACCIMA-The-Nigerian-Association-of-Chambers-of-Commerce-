'use client';

import React, { useEffect, useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Sidebar from '@/components/Sidebar';
import AppHeader from '@/components/AppHeader';
import LogoutModal from '@/components/LogoutModal';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { apiFetch, getBaseUrl, clearAuthData } from '@/utils/api';
import { DayPicker } from 'react-day-picker';
import { format } from 'date-fns';
import { ChevronDown, Calendar, FileX2, FileSearch } from 'lucide-react';
import { useUserRole } from '@/hooks/useUserRole';
import 'react-day-picker/dist/style.css';

const certificateData = [
  { name: 'Cert. of Origin', applications: 482 },
  { name: 'GSP', applications: 320 },
  { name: 'ECOWAS', applications: 214 },
  { name: 'Movement', applications: 118 },
  { name: 'Solid Mineral', applications: 150 },
];

const certificateColors = ['#1d4ed8', '#2563eb', '#0ea5e9', '#7dd3fc', '#14b8a6'];

const statusData = [
  { name: 'Issued', value: 920 },
  { name: 'Under Review', value: 154 },
  { name: 'Paid / Awaiting Review', value: 90 },
  { name: 'Rejected', value: 80 },
  { name: 'Unapproved', value: 7 },
];

const statusColors: Record<string, string> = {
  Issued: '#1d4ed8',
  'Under Review': '#f59e0b',
  'Paid / Awaiting Review': '#10b981',
  Rejected: '#ef4444',
  Unapproved: '#8b5cf6',
};

const recentActivity = [
  {
    title: 'Certificate issued — NACC-2026-00398 (GSP)',
    company: 'Lagos Traders Ltd',
    time: '5 min ago',
    badge: 'success',
  },
  {
    title: 'Certificate unapproved — NACC-2026-00380 (ECOWAS)',
    company: 'Invalid ECOWAS Number',
    time: '1 hr ago',
    badge: 'error',
  },
  {
    title: 'Payment confirmed — NACC-2026-00422',
    company: '₦12,031.88 via Paystack',
    time: '2 hr ago',
    badge: 'neutral',
  },
  {
    title: 'Membership activated — Kano Agro Ltd',
    company: 'Member until 31 Dec 2026',
    time: '3 hr ago',
    badge: 'info',
  },
];

interface DashboardData {
  kpis: {
    totalApplications: number;
    revenueCollected: number;
    averageProcessingDays: number;
    rejectionRate: number;
  };
  applicationsByCertificateType: Array<{
    certificateTypeId: string;
    certificateType: string;
    count: number;
  }>;
  statusBreakdown: Array<{
    status: string;
    count: number;
  }>;
  recentActivity: Array<{
    applicationId: string;
    action: string;
    comment: string;
    actorId: string;
    createdAt: string;
  }>;
}

export default function AdminPage() {
  const router = useRouter();
  const { role } = useUserRole();
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [dateFrom, setDateFrom] = useState<Date | undefined>(new Date('2026-01-01'));
  const [dateTo, setDateTo] = useState<Date | undefined>(new Date('2027-01-01'));
  const [showFromCalendar, setShowFromCalendar] = useState(false);
  const [showToCalendar, setShowToCalendar] = useState(false);

  useEffect(() => {
    const handleOpenLogoutModal = () => setShowLogoutModal(true);
    window.addEventListener('open-logout-modal', handleOpenLogoutModal);
    return () => window.removeEventListener('open-logout-modal', handleOpenLogoutModal);
  }, []);

        const baseUrl = getBaseUrl();
  

  const fetchDashboardData = async () => {
    if (!dateFrom || !dateTo) return;
    setLoading(true);
    try {
      const from = format(dateFrom, 'yyyy-MM-dd') + 'T00:00:00Z';
      const to = format(dateTo, 'yyyy-MM-dd') + 'T00:00:00Z';
      const response = await apiFetch(`${baseUrl}/api/v1/admin/dashboard?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`);
      const data = await response.json();
      if (data.success) {
        setDashboardData(data.data);
      }
    } catch (error) {
      console.error('Failed to fetch dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const transformedCertificateData = useMemo(() => {
    if (!dashboardData) return certificateData;
    return dashboardData.applicationsByCertificateType.map((item) => ({
      name: item.certificateType.replace('NACCIMA ', '').replace(' Certificate', ''),
      applications: item.count,
    }));
  }, [dashboardData]);

  const transformedStatusData = useMemo(() => {
    if (!dashboardData) return statusData;
    const statusMapping: Record<string, string> = {
      SUBMITTED: 'Paid / Awaiting Review',
      UNDER_REVIEW: 'Under Review',
      APPROVED: 'Issued',
      REJECTED: 'Rejected',
      CERTIFICATE_ISSUED: 'Issued',
    };
    return dashboardData.statusBreakdown.map((item) => ({
      name: statusMapping[item.status] || item.status,
      value: item.count,
    }));
  }, [dashboardData]);

  useEffect(() => {
    const fetchTimer = window.setTimeout(() => {
      void fetchDashboardData();
    }, 0);

    return () => window.clearTimeout(fetchTimer);
  }, []);

  const transformedRecentActivity = useMemo(() => {
    if (!dashboardData) return recentActivity;
    return dashboardData.recentActivity.slice(0, 10).map((item) => {
      const timeAgo = new Date(item.createdAt);
      const now = new Date();
      const diffMs = now.getTime() - timeAgo.getTime();
      const diffMins = Math.floor(diffMs / 60000);
      const diffHours = Math.floor(diffMs / 3600000);
      const timeString = diffMins < 60 ? `${diffMins} min ago` : `${diffHours} hr ago`;

      const badgeMapping: Record<string, 'success' | 'error' | 'info' | 'neutral'> = {
        APPROVED: 'success',
        REJECTED: 'error',
        ASSIGNED: 'info',
        SUBMITTED: 'neutral',
      };

      return {
        title: `${item.action} — Application`,
        company: item.comment,
        time: timeString,
        badge: badgeMapping[item.action] || 'neutral',
      };
    });
  }, [dashboardData]);

  const handleLogout = () => {
    setShowLogoutModal(false);
    clearAuthData();
    router.push('/login');
  };

  return (
    <div className="h-screen flex flex-col">
      <div className="h-full flex flex-col bg-white overflow-hidden shadow-[0_2px_16px_rgba(0,0,0,0.1)]">
        <AppHeader role={role} />
        <div className="flex-1 flex overflow-hidden min-h-[560px]">
          <Sidebar role={role} />
          <div className="flex-1 px-[28px] py-[22px] overflow-x-hidden overflow-auto bg-[#fbfbfe]">
            <div className="flex items-start justify-between mb-[18px]">
              <div>
                <div className="text-[22px] font-bold text-[#1a2236] ">Admin Dashboard</div>
                <div className="text-[13px] text-[#6a7a9a] mt-1">Overview as of {new Date().toLocaleDateString()}</div>
              </div>
              
              <div className="flex items-center gap-3">
                <button
                  onClick={() => router.push('/verify-certificate')}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#1a2236] border border-[#d1d5db] rounded-md bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]"
                >
                  <FileSearch className="h-4 w-4 text-[#6b7280]" />
                  Verify Certificate
                </button>
                <div className="relative">
                  <button
                    onClick={() => setShowFromCalendar(!showFromCalendar)}
                    className="flex items-center gap-2 px-3 py-2 text-sm border border-[#d1d5db] rounded-md bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]"
                  >
                    <Calendar className="h-4 w-4 text-[#6b7280]" />
                    <span className="text-[#374151]">{dateFrom ? format(dateFrom, 'MMM dd, yyyy') : 'From'}</span>
                    <ChevronDown className="h-4 w-4 text-[#6b7280]" />
                  </button>
                  {showFromCalendar && (
                    <div className="absolute right-0 mt-2 z-50 bg-white border border-[#e5e7eb] rounded-lg shadow-lg p-3">
                      <DayPicker
                        mode="single"
                        selected={dateFrom}
                        onSelect={(date) => {
                          setDateFrom(date);
                          setShowFromCalendar(false);
                        }}
                      />
                    </div>
                  )}
                </div>

                <div className="relative">
                  <button
                    onClick={() => setShowToCalendar(!showToCalendar)}
                    className="flex items-center gap-2 px-3 py-2 text-sm border border-[#d1d5db] rounded-md bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]"
                  >
                    <Calendar className="h-4 w-4 text-[#6b7280]" />
                    <span className="text-[#374151]">{dateTo ? format(dateTo, 'MMM dd, yyyy') : 'To'}</span>
                    <ChevronDown className="h-4 w-4 text-[#6b7280]" />
                  </button>
                  {showToCalendar && (
                    <div className="absolute right-0 mt-2 z-50 bg-white border border-[#e5e7eb] rounded-lg shadow-lg p-3">
                      <DayPicker
                        mode="single"
                        selected={dateTo}
                        onSelect={(date) => {
                          setDateTo(date);
                          setShowToCalendar(false);
                        }}
                      />
                    </div>
                  )}
                </div>

                <button
                  onClick={fetchDashboardData}
                  disabled={loading}
                  className="px-4 py-2 text-sm font-medium text-white bg-[#1d4ed8] rounded-md hover:bg-[#1e40af] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {loading ? 'Loading...' : 'Apply'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-4 mb-6">
              <button
                type="button"
                onClick={() => router.push('/admin/my-applications')}
                className="rounded border border-[#e5e7eb] bg-white p-5 shadow-sm ring-1 ring-transparent text-left transition hover:ring-[#1d4ed8] hover:shadow-md focus:outline-none focus:ring-2 focus:ring-[#1d4ed8] focus:ring-offset-2"
                aria-label="View all applications"
              >
                <div className="h-1.5 w-14 rounded-full bg-[#1d4ed8] mb-4" />
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="text-[28px] font-semibold text-[#111827]">
                      {loading ? '...' : dashboardData?.kpis.totalApplications.toLocaleString() || '0'}
                    </div>
                    <div className="text-[13px] text-[#6b7280] mt-2">Total Applications</div>
                  </div>
                  <div className="inline-flex items-center rounded bg-[#eff6ff] px-3 py-1 text-[12px] font-medium text-[#1d4ed8]">2026</div>
                </div>
              </button>
              <div className="rounded border border-[#e5e7eb] bg-white p-5 shadow-sm ring-1 ring-transparent transition hover:ring-[#cbd5e1]">
                <div className="h-1.5 w-14 rounded-full bg-[#059669] mb-4" />
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="text-[28px] font-semibold text-[#065f46]">
                      {loading ? '...' : `₦${((dashboardData?.kpis.revenueCollected || 0) / 1000000).toFixed(1)}M`}
                    </div>
                    <div className="text-[13px] text-[#6b7280] mt-2">Revenue Collected</div>
                  </div>
                  <div className="inline-flex items-center rounded bg-[#d1fae5] px-3 py-1 text-[12px] font-medium text-[#047857]">YTD</div>
                </div>
              </div>
              <div className="rounded border border-[#e5e7eb] bg-white p-5 shadow-sm ring-1 ring-transparent transition hover:ring-[#cbd5e1]">
                <div className="h-1.5 w-14 rounded-full bg-[#0f172a] mb-4" />
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="text-[28px] font-semibold text-[#111827]">
                      {loading ? '...' : `${dashboardData?.kpis.averageProcessingDays.toFixed(2) || '0'} days`}
                    </div>
                    <div className="text-[13px] text-[#6b7280] mt-2">Avg. Processing Time</div>
                  </div>
                  <div className="inline-flex items-center rounded bg-[#e2e8f0] px-3 py-1 text-[12px] font-medium text-[#334155]">Fast</div>
                </div>
              </div>
              <div className="rounded border border-[#e5e7eb] bg-white p-5 shadow-sm ring-1 ring-transparent transition hover:ring-[#cbd5e1]">
                <div className="h-1.5 w-14 rounded-full bg-[#dc2626] mb-4" />
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="text-[28px] font-semibold text-[#b91c1c]">
                      {loading ? '...' : `${dashboardData?.kpis.rejectionRate.toFixed(2) || '0'}%`}
                    </div>
                    <div className="text-[13px] text-[#6b7280] mt-2">Rejection Rate</div>
                  </div>
                  <div className="inline-flex items-center rounded bg-[#fee2e2] px-3 py-1 text-[12px] font-medium text-[#991b1b]">Alert</div>
                </div>
              </div>
            </div>

            {!loading && dashboardData && (
              dashboardData.kpis.totalApplications === 0 &&
              dashboardData.kpis.revenueCollected === 0 &&
              dashboardData.applicationsByCertificateType.length === 0 &&
              dashboardData.statusBreakdown.length === 0 &&
              dashboardData.recentActivity.length === 0
            ) ? (
              <div className="flex flex-col items-center justify-center py-20 bg-white border border-[#edf2f7] shadow-sm rounded-lg">
                <FileX2 className="h-16 w-16 text-[#9ca3af] mb-4" />
                <div className="text-[18px] font-semibold text-[#374151] mb-2">No data available</div>
                <div className="text-[14px] text-[#6b7280]">No data available for the selected date range.</div>
              </div>
            ) : (
              <>
            <div className="grid grid-cols-3 gap-4">
              <div className="col-span-2 bg-white border border-[#edf2f7] shadow-sm rounded p-4">
                <div className="text-[16px] font-medium mb-3 pt-2">Applications by Certificate Type (2026)</div>
                <div className="h-[380px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={transformedCertificateData} margin={{ top: 30, right: 0, left: 0, bottom: 0 }}>
                      <CartesianGrid stroke="#e5e7eb" strokeDasharray="3 3" />
                      <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fill: '#4b5563', fontSize: 12 }} />
                      <YAxis tickLine={false} axisLine={false} tick={{ fill: '#4b5563', fontSize: 12 }} />
                      <Tooltip formatter={(value: number) => `${value.toLocaleString()} applications`} />
                      <Bar dataKey="applications" radius={[0, 0, 0, 0]} barSize={48}>
                        {transformedCertificateData.map((entry, index) => (
                          <Cell key={`bar-cell-${index}`} fill={certificateColors[index % certificateColors.length]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="bg-white border border-[#edf2f7] shadow-sm rounded p-4">
                <div className="text-[16px] font-medium mb-3 pt-2">Status Breakdown</div>
                <div className="h-[280px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={transformedStatusData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={54}
                        outerRadius={92}
                        paddingAngle={0}
                      >
                        {transformedStatusData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={statusColors[entry.name] || certificateColors[index % certificateColors.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(value: number) => `${value.toLocaleString()}`} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-4 grid gap-2">
                  {transformedStatusData.map((item) => (
                    <div key={item.name} className="flex items-center justify-between text-[13px] text-[#374151]">
                      <div className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: statusColors[item.name] || certificateColors[0] }} />
                        <span>{item.name}</span>
                      </div>
                      <span className="font-semibold text-[#1f2937]">{item.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-6 bg-white border border-[#edf2f7] shadow-sm rounded-lg p-4">
              <div className="text-[18px] font-semibold text-[#1f2937] mb-4">Recent Activity</div>
              <div className="grid gap-3">
                {transformedRecentActivity.map((item, idx) => (
                  <div
                    key={idx}
                    className={`border rounded-lg p-4 flex items-center justify-between gap-4 ${
                      item.badge === 'success'
                        ? 'border-emerald-200 bg-emerald-50'
                        : item.badge === 'error'
                        ? 'border-rose-200 bg-rose-50'
                        : item.badge === 'info'
                        ? 'border-sky-200 bg-sky-50'
                        : 'border-slate-200 bg-slate-50'
                    }`}
                  >
                    <div>
                      <div className="text-[14px] font-semibold text-[#111827]">{item.title}</div>
                      <div className="text-[13px] text-[#4b5563] mt-1">{item.company}</div>
                    </div>
                    <div className="text-[12px] text-[#6b7280] whitespace-nowrap">{item.time}</div>
                  </div>
                ))}
              </div>
            </div>
              </>
            )}

            <LogoutModal isOpen={showLogoutModal} onClose={() => setShowLogoutModal(false)} onConfirm={handleLogout} />
          </div>
        </div>
      </div>
    </div>
  );
}
