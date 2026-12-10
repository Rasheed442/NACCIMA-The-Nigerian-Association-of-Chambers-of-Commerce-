'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import Sidebar from '@/components/Sidebar';
import AppHeader from '@/components/AppHeader';
import LogoutModal from '@/components/LogoutModal';
import { ChevronDown, ArrowRight } from 'lucide-react';
import { ClipLoader } from 'react-spinners';
import { apiFetch, getBaseUrl } from '@/utils/api';
import { useUserRole } from '@/hooks/useUserRole';

interface Application {
  approvalNumber: string;
  applicationId: string;
  companyId: string;
  companyName: string;
  tin: string;
  certificateTypeId: string;
  certificateType: string;
  status: 'DRAFT' | 'SUBMITTED' | 'PAID' | 'PENDING_PAYMENT' | 'UNDER_REVIEW' | 'APPROVED' | 'REJECTED' | 'CERTIFICATE_ISSUED' | 'UNAPPROVED';
  submittedAt?: string;
  paidAt?: string;
  totalValueFob: number;
  valueCurrency: string;
  assignedTo?: string;
  assignedToName?: string;
}

interface StaffMember {
  id?: string;
  userId?: string;
  firstName?: string;
  lastName?: string;
  username?: string;
  email?: string;
  roleCode?: string;
  roleName?: string;
  enabled?: boolean;
}

const isCertificateOfficer = (member: StaffMember) => member.roleCode === 'CERTIFICATE_OFFICER';

// Avoid encoding pasted whitespace (for example, a leading tab) into the API
// query. A phrase such as "GSP Certificate" is sent as one clean search term.
const normalizeSearchQuery = (value: string) => value.replace(/\s+/g, ' ').trim();

const ACTION_MENU_WIDTH = 140;

export default function AdminApplications() {
  const router = useRouter();
  const { role } = useUserRole();
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [applications, setApplications] = useState<Application[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(0);
  const [pageSize] = useState(20);
  const [totalPages, setTotalPages] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterCertType, setFilterCertType] = useState('');
  const [filterCompanyId, setFilterCompanyId] = useState('');
  const [filterFromDate, setFilterFromDate] = useState('');
  const [filterToDate, setFilterToDate] = useState('');
  const [tempFromDate, setTempFromDate] = useState('');
  const [tempToDate, setTempToDate] = useState('');
  const [certTypeDropdownOpen, setCertTypeDropdownOpen] = useState(false);
  const [statusDropdownOpen, setStatusDropdownOpen] = useState(false);
  const [dateDropdownOpen, setDateDropdownOpen] = useState(false);
  const [certificateTypes, setCertificateTypes] = useState<any[]>([]);
  const [transportModes, setTransportModes] = useState<any[]>([]);
  const [staffMembers, setStaffMembers] = useState<StaffMember[]>([]);
  const [isLoadingFilters, setIsLoadingFilters] = useState(false);
  const [pendingActionId, setPendingActionId] = useState<string | null>(null);
  const [assigningReviewerId, setAssigningReviewerId] = useState<string | null>(null);
  const [assignModalAppId, setAssignModalAppId] = useState<string | null>(null);
  const [staffSearchQuery, setStaffSearchQuery] = useState('');
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Action menu is rendered through a portal (see below), so instead of a
  // simple open/closed flag we also need the applicationId it belongs to and
  // the screen coordinates to render it at.
  const [openActionMenu, setOpenActionMenu] = useState<string | null>(null);
  const [actionMenuPosition, setActionMenuPosition] = useState<{ top: number; left: number } | null>(null);
  const [isMounted, setIsMounted] = useState(false);

  const tableScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // createPortal needs document.body, which only exists client-side.
    setIsMounted(true);
  }, []);

  useEffect(() => {
    const handleOpenLogoutModal = () => setShowLogoutModal(true);
    window.addEventListener('open-logout-modal', handleOpenLogoutModal);
    return () => window.removeEventListener('open-logout-modal', handleOpenLogoutModal);
  }, []);

  useEffect(() => {
    if (!toast) return;

    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    fetchApplications();
    fetchCertificateTypes();
    fetchTransportModes();
    fetchStaffMembers();
  }, [currentPage, filterStatus, filterCertType, filterCompanyId, filterFromDate, filterToDate]);

  // Close the action menu if the table is scrolled (its button has moved out
  // from under the fixed-position menu) or the window resizes.
  useEffect(() => {
    if (!openActionMenu) return;

    const closeMenu = () => {
      setOpenActionMenu(null);
      setActionMenuPosition(null);
    };

    const scrollEl = tableScrollRef.current;
    scrollEl?.addEventListener('scroll', closeMenu);
    window.addEventListener('resize', closeMenu);

    return () => {
      scrollEl?.removeEventListener('scroll', closeMenu);
      window.removeEventListener('resize', closeMenu);
    };
  }, [openActionMenu]);

  const fetchCertificateTypes = async () => {
    setIsLoadingFilters(true);
    try {
      const baseUrl = getBaseUrl();
      if (!baseUrl) {
        return;
      }

      const response = await apiFetch(`${baseUrl}/api/v1/certificates/types`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      const result = await response.json();

      if (response.ok) {
        // The certificate-types endpoint may return either a direct array or
        // an array wrapped in `data`, as it does on the exporter page.
        const types = Array.isArray(result)
          ? result
          : Array.isArray(result.data)
            ? result.data
            : [];
        setCertificateTypes(types);
      }
    } catch (err) {
      console.error('Failed to fetch certificate types:', err);
    } finally {
      setIsLoadingFilters(false);
    }
  };

  const fetchTransportModes = async () => {
    try {
      const baseUrl = getBaseUrl();
      if (!baseUrl) {
        return;
      }

      const response = await apiFetch(`${baseUrl}/api/v1/certificates/reference/transport-modes`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      const result = await response.json();

      if (response.ok && result.data) {
        setTransportModes(Array.isArray(result.data) ? result.data : [result.data]);
      }
    } catch (err) {
      console.error('Failed to fetch transport modes:', err);
    }
  };

  const fetchStaffMembers = async () => {
    try {
      const baseUrl = getBaseUrl();
      if (!baseUrl) {
        return;
      }

      const response = await apiFetch(`${baseUrl}/api/v1/admin/staff`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      const result = await response.json();

      if (response.ok) {
        const members = Array.isArray(result.data)
          ? result.data
          : Array.isArray(result)
            ? result
            : [];

        const availableStaff = members.filter((member: StaffMember) => member?.enabled !== false);
        setStaffMembers((availableStaff.length > 0 ? availableStaff : members).filter(isCertificateOfficer));
      }
    } catch (err) {
      console.error('Failed to fetch staff members:', err);
      setStaffMembers([]);
    }
  };

  const fetchApplications = async () => {
    setIsLoading(true);
    setError(null);

    try {
      const baseUrl = getBaseUrl();
      if (!baseUrl) {
        setError('API URL not configured');
        return;
      }

      const params = new URLSearchParams();
      params.append('page', currentPage.toString());
      params.append('size', pageSize.toString());

      if (filterStatus) params.append('status', filterStatus);
      if (filterCertType) params.append('certificateTypeId', filterCertType);
      if (filterCompanyId) params.append('companyId', filterCompanyId);
      // Search is intentionally applied in the browser below. Do not send it
      // to the backend as a query parameter.
      if (filterFromDate) params.append('from', new Date(filterFromDate).toISOString());
      if (filterToDate) params.append('to', new Date(filterToDate).toISOString());

      const response = await apiFetch(`${baseUrl}/api/v1/admin/certificates/applications?${params.toString()}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      const result = await response.json();

      if (response.ok && result.data) {
        const apps = Array.isArray(result.data.content) ? result.data.content : [result.data.content];
        setApplications(apps);
        setTotalPages(result.data.totalPages || 0);
      } else {
        setError(result.message || 'Failed to fetch applications');
      }
    } catch (err) {
      console.error('Failed to fetch applications:', err);
      setError('Failed to fetch applications');
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = () => {
    setShowLogoutModal(false);
    router.push('/');
  };

  const handleAssignApplication = async (app: Application, reviewerId: string) => {
    if (app.status !== 'PAID') {
      const message = 'Only paid applications can be assigned for vetting.';
      setActionError(message);
      setToast({ type: 'error', message });
      return;
    }

    const reviewer = staffMembers.find((member) => (member.userId || member.id) === reviewerId);
    if (!reviewer || !isCertificateOfficer(reviewer)) {
      const message = 'Applications can only be assigned to a Certificate Officer.';
      setActionError(message);
      setToast({ type: 'error', message });
      return;
    }

    setOpenActionMenu(null);
    setActionMenuPosition(null);
    setActionError(null);
    setPendingActionId(app.applicationId);
    setAssigningReviewerId(reviewerId);

    try {
      const baseUrl = getBaseUrl();
      if (!baseUrl) {
        throw new Error('API base URL is not configured');
      }

      const response = await apiFetch(`${baseUrl}/api/v1/admin/certificates/vetting/applications/${app.applicationId}/assign`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          reviewerId,
        }),
      });

      const payload = await response.json();

      if (!response.ok || payload?.success === false) {
        const message = payload?.message || 'Failed to assign application.';
        setActionError(message);
        setToast({ type: 'error', message });
        console.error('Failed to assign application:', message);
        return;
      }

      const selectedStaff = staffMembers.find((member) => (member.userId || member.id) === reviewerId);
      const staffLabel = selectedStaff ? `${selectedStaff.firstName || ''} ${selectedStaff.lastName || ''}`.trim() || selectedStaff.username || selectedStaff.email : 'selected staff member';
      const successMessage = `Application assigned to ${staffLabel} successfully.`;

      setActionError(null);
      setToast({ type: 'success', message: successMessage });
      setAssignModalAppId(null);
      await fetchApplications();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Assign application failed.';
      setActionError(message);
      setToast({ type: 'error', message });
      console.error('Assign application failed:', err);
    } finally {
      setPendingActionId(null);
      setAssigningReviewerId(null);
    }
  };

  const handleApplicationDecision = async (app: Application, decision: 'APPROVE' | 'REJECT') => {
    if (app.status !== 'UNDER_REVIEW') {
      setActionError('Only applications under review can be approved or rejected.');
      return;
    }

    setOpenActionMenu(null);
    setActionMenuPosition(null);
    setActionError(null);
    setPendingActionId(app.applicationId);

    try {
      const baseUrl = getBaseUrl();
      if (!baseUrl) {
        throw new Error('API base URL is not configured');
      }

      const response = await apiFetch(`${baseUrl}/api/v1/admin/certificates/vetting/applications/${app.applicationId}/decision`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          decision,
          comment:
            decision === 'APPROVE'
              ? 'Application approved by admin after review.'
              : 'Application rejected by admin after review.',
        }),
      });

      const payload = await response.json();

      if (!response.ok || payload?.success === false) {
        const message = payload?.message || `Failed to ${decision.toLowerCase()} application.`;
        setActionError(message);
        return;
      }

      await fetchApplications();
    } catch (err) {
      const message = err instanceof Error ? err.message : `Failed to ${decision.toLowerCase()} application.`;
      setActionError(message);
      console.error(`Decision failed (${decision}):`, err);
    } finally {
      setPendingActionId(null);
    }
  };

  // Toggles the menu for a given row and records the button's on-screen
  // position so the portal-rendered menu can be placed under it with
  // `position: fixed` — independent of the scrollable table container.
  const handleToggleActionMenu = (app: Application, event: React.MouseEvent<HTMLButtonElement>) => {
    if (openActionMenu === app.applicationId) {
      setOpenActionMenu(null);
      setActionMenuPosition(null);
      return;
    }

    const rect = event.currentTarget.getBoundingClientRect();
    const left = Math.min(
      rect.right - ACTION_MENU_WIDTH,
      window.innerWidth - ACTION_MENU_WIDTH - 8
    );

    setActionMenuPosition({
      top: rect.bottom + 4,
      left: Math.max(8, left),
    });
    setOpenActionMenu(app.applicationId);
  };

  const closeActionMenu = () => {
    setOpenActionMenu(null);
    setActionMenuPosition(null);
  };

  const assignModalApp = applications.find((app) => app.applicationId === assignModalAppId) || null;
  const filteredStaffMembers = staffMembers.filter((member) => {
    const fullName = `${member.firstName || ''} ${member.lastName || ''}`.trim();
    const haystack = [fullName, member.username, member.email, member.roleName, member.roleCode].filter(Boolean).join(' ').toLowerCase();
    return haystack.includes(staffSearchQuery.toLowerCase());
  });

  const getStatusBadge = (status: Application['status']) => {
    const badges: Record<Application['status'], string> = {
      DRAFT: 'bg-[#f3f4f6] text-[#6b7280]',
      SUBMITTED: 'bg-[#dbeafe] text-[#1e40af]',
      PAID: 'bg-[#e0e7ff] text-[#3730a3]',
      PENDING_PAYMENT: 'bg-[#dbeafe] text-[#1e40af]',
      UNDER_REVIEW: 'bg-[#fef3c7] text-[#92400e]',
      APPROVED: 'bg-[#d1fae5] text-[#065f46]',
      REJECTED: 'bg-[#fee2e2] text-[#9b1c1c]',
      CERTIFICATE_ISSUED: 'bg-[#e0e7ff] text-[#3730a3]',
      UNAPPROVED: 'bg-[#fdf2f8] text-[#9d174d]',
    };
    const labels: Record<Application['status'], string> = {
      DRAFT: 'Draft',
      SUBMITTED: 'Submitted',
      PAID: 'Paid',
      PENDING_PAYMENT: 'Pending Payment',
      UNDER_REVIEW: 'Under Review',
      APPROVED: 'Approved',
      REJECTED: 'Rejected',
      CERTIFICATE_ISSUED: 'Certificate Issued',
      UNAPPROVED: 'Unapproved',
    };
    return (
      <span className={`inline-block text-[14px] font-medium px-2 py-[4px] rounded whitespace-nowrap ${badges[status] || 'bg-[#f3f4f6] text-[#6b7280]'}`}>
        {labels[status] || status}
      </span>
    );
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return '—';
    return new Date(dateString).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const getStats = () => {
    const pendingReview = applications.filter(app => app.status === 'UNDER_REVIEW').length;
    const approvedThisMonth = applications.filter(app => {
      if (app.status !== 'APPROVED') return false;
      const appDate = new Date(app.submittedAt || '');
      const now = new Date();
      return appDate.getMonth() === now.getMonth() && appDate.getFullYear() === now.getFullYear();
    }).length;
    const rejectedThisMonth = applications.filter(app => {
      if (app.status !== 'REJECTED') return false;
      const appDate = new Date(app.submittedAt || '');
      const now = new Date();
      return appDate.getMonth() === now.getMonth() && appDate.getFullYear() === now.getFullYear();
    }).length;
    return {
      pendingReview,
      reviewedToday: 0,
      approvedThisMonth,
      rejectedThisMonth,
    };
  };

  const stats = getStats();

  const getFilteredApplications = () => {
    const normalizedSearch = normalizeSearchQuery(searchQuery).toLowerCase();
    if (!normalizedSearch) return applications;

    return applications.filter((application) =>
      [
        application.applicationId,
        application.companyName,
        application.tin,
        application.certificateType,
        application.status,
      ].some((value) => value?.toLowerCase().includes(normalizedSearch))
    );
  };

  const filteredApps = getFilteredApplications();
  const openActionApp = filteredApps.find((app) => app.applicationId === openActionMenu) || null;

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
  };

  return (
    <div className="h-screen flex flex-col">
      <div className="h-full flex flex-col bg-white overflow-hidden shadow-[0_2px_16px_rgba(0,0,0,0.1)]">
        <AppHeader role={role} />
        <div className="flex-1 flex overflow-visible min-h-[560px]">
          <Sidebar role={role} />
          <div className="flex-1 px-[22px] py-[20px] overflow-x-hidden overflow-y-visible">
            <div className="mb-4">
              <div className="text-[20px] font-medium text-[#1a2236]">Applications Queue</div>
              <div className="text-[12px] text-[#6a7a9a]">All applications awaiting review and approval</div>
            </div>

            {/* Summary Cards */}
            <div className="flex gap-3 mb-4">
              <div className="flex-1 bg-white border border-[#dde3ee] px-[14px] py-[12px] shadow-[0_1px_4px_rgba(0,0,0,0.05)]">
                <div className="text-[24px] font-extrabold text-[#92400e] mb-[2px]">{stats.pendingReview}</div>
                <div className="text-[10.5px] text-[#6a7a9a] font-medium">Pending Review</div>
              </div>
              <div className="flex-1 bg-white border border-[#dde3ee] px-[14px] py-[12px] shadow-[0_1px_4px_rgba(0,0,0,0.05)]">
                <div className="text-[24px] font-extrabold text-[#1a4a8a] mb-[2px]">{stats.reviewedToday}</div>
                <div className="text-[10.5px] text-[#6a7a9a] font-medium">Reviewed Today</div>
              </div>
              <div className="flex-1 bg-white border border-[#dde3ee] px-[14px] py-[12px] shadow-[0_1px_4px_rgba(0,0,0,0.05)]">
                <div className="text-[24px] font-extrabold text-[#065f46] mb-[2px]">{stats.approvedThisMonth}</div>
                <div className="text-[10.5px] text-[#6a7a9a] font-medium">Approved This Month</div>
              </div>
              <div className="flex-1 bg-white border border-[#dde3ee] px-[14px] py-[12px] shadow-[0_1px_4px_rgba(0,0,0,0.05)]">
                <div className="text-[24px] font-extrabold text-[#9b1c1c] mb-[2px]">{stats.rejectedThisMonth}</div>
                <div className="text-[10.5px] text-[#6a7a9a] font-medium">Rejected This Month</div>
              </div>
            </div>

            {/* Filter Section */}
            <div className="flex flex-wrap items-center gap-2 mb-4">
              {/* Certificate Type Dropdown */}
              <div className="relative">
                <button
                  className="flex items-center gap-2 px-3 py-2 border border-[#d1d5db] rounded-[4px] text-[12px] bg-white min-w-[180px]"
                  onClick={() => setCertTypeDropdownOpen(!certTypeDropdownOpen)}
                >
                  <span className="flex-1 text-left">
                    {filterCertType === ''
                      ? 'All Certificate Types'
                      : certificateTypes.find(cert => cert.id === filterCertType)?.name || filterCertType}
                  </span>
                  <ChevronDown size={14} />
                </button>
                {certTypeDropdownOpen && (
                  <div className="absolute top-full left-0 mt-1 bg-white border border-[#d1d5db] rounded-[4px] shadow-lg z-10 min-w-[180px]">
                    <div
                      className="px-3 py-2 hover:bg-[#f1f4f9] cursor-pointer text-[12px]"
                      onClick={() => { setFilterCertType(''); setCurrentPage(0); setCertTypeDropdownOpen(false); }}
                    >
                      All Certificate Types
                    </div>
                    {certificateTypes.map((cert) => (
                      <div
                        key={cert.id}
                        className="px-3 py-2 hover:bg-[#f1f4f9] cursor-pointer text-[12px]"
                        onClick={() => {
                          // The admin endpoint filters with certificateTypeId,
                          // so retain the ID while presenting the human-readable name.
                          setFilterCertType(cert.id);
                          setCurrentPage(0);
                          setCertTypeDropdownOpen(false);
                        }}
                      >
                        {cert.name}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Status Dropdown */}
              <div className="relative">
                <button
                  className="flex items-center gap-2 px-3 py-2 border border-[#d1d5db] rounded-[4px] text-[12px] bg-white min-w-[140px]"
                  onClick={() => setStatusDropdownOpen(!statusDropdownOpen)}
                >
                  <span className="flex-1 text-left">
                    {filterStatus === '' ? 'All Statuses' : filterStatus}
                  </span>
                  <ChevronDown size={14} />
                </button>
                {statusDropdownOpen && (
                  <div className="absolute top-full left-0 mt-1 bg-white border border-[#d1d5db] rounded-[4px] shadow-lg z-10 min-w-[140px]">
                    <div
                      className="px-3 py-2 hover:bg-[#f1f4f9] cursor-pointer text-[12px]"
                      onClick={() => { setFilterStatus(''); setStatusDropdownOpen(false); }}
                    >
                      All Statuses
                    </div>
                    <div
                      className="px-3 py-2 hover:bg-[#f1f4f9] cursor-pointer text-[12px]"
                      onClick={() => { setFilterStatus('SUBMITTED'); setStatusDropdownOpen(false); }}
                    >
                      Submitted
                    </div>
                    <div
                      className="px-3 py-2 hover:bg-[#f1f4f9] cursor-pointer text-[12px]"
                      onClick={() => { setFilterStatus('PAID'); setStatusDropdownOpen(false); }}
                    >
                      Paid
                    </div>
                    <div
                      className="px-3 py-2 hover:bg-[#f1f4f9] cursor-pointer text-[12px]"
                      onClick={() => { setFilterStatus('UNDER_REVIEW'); setStatusDropdownOpen(false); }}
                    >
                      Under Review
                    </div>
                    <div
                      className="px-3 py-2 hover:bg-[#f1f4f9] cursor-pointer text-[12px]"
                      onClick={() => { setFilterStatus('APPROVED'); setStatusDropdownOpen(false); }}
                    >
                      Approved
                    </div>
                    <div
                      className="px-3 py-2 hover:bg-[#f1f4f9] cursor-pointer text-[12px]"
                      onClick={() => { setFilterStatus('REJECTED'); setStatusDropdownOpen(false); }}
                    >
                      Rejected
                    </div>
                  </div>
                )}
              </div>

              {/* Date Range Dropdown */}
              <div className="relative">
                <button
                  className="flex items-center gap-2 px-3 py-2 border border-[#d1d5db] rounded-[4px] text-[12px] bg-white min-w-[140px]"
                  onClick={() => setDateDropdownOpen(!dateDropdownOpen)}
                >
                  <span className="flex-1 text-left">
                    {filterFromDate || filterToDate ? 'Date Range' : 'All Dates'}
                  </span>
                  <ChevronDown size={14} />
                </button>
                {dateDropdownOpen && (
                  <div className="absolute top-full left-0 mt-1 bg-white border border-[#d1d5db] rounded-[4px] shadow-lg z-10 min-w-[200px] p-3">
                    <div className="flex flex-col gap-2">
                      <div>
                        <label className="text-[11px] font-medium text-[#374151] mb-1 block">From Date</label>
                        <input
                          type="datetime-local"
                          className="w-full px-2 py-1.5 border border-[#d1d5db] rounded-[4px] text-[11px]"
                          value={tempFromDate}
                          onChange={(e) => setTempFromDate(e.target.value)}
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-medium text-[#374151] mb-1 block">To Date</label>
                        <input
                          type="datetime-local"
                          className="w-full px-2 py-1.5 border border-[#d1d5db] rounded-[4px] text-[11px]"
                          value={tempToDate}
                          onChange={(e) => setTempToDate(e.target.value)}
                        />
                      </div>
                      <button
                        className="mt-2 px-3 py-1.5 bg-[#1a4a8a] text-white rounded-[4px] text-[11px] font-medium hover:bg-[#153c70]"
                        onClick={() => {
                          setFilterFromDate(tempFromDate);
                          setFilterToDate(tempToDate);
                          setDateDropdownOpen(false);
                        }}
                      >
                        Apply
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Company ID Input */}
              <input
                type="text"
                placeholder="Company ID..."
                className="px-3 py-2 border border-[#d1d5db] rounded-[4px] placeholder:text-[13px] text-[13px] w-[150px]"
                value={filterCompanyId}
                onChange={(e) => setFilterCompanyId(e.target.value)}
              />

              <input
                type="text"
                placeholder="Search by company name..."
                className="px-3 py-2 border border-[#d1d5db] rounded-[4px] placeholder:text-[13px] text-[13px] flex-1"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(normalizeSearchQuery(e.target.value));
                  setCurrentPage(0);
                }}
              />
              <button className="px-4 py-2 bg-[#1a4a8a] text-white rounded-[4px] text-[12px] font-medium hover:bg-[#153c70]">
                Filter
              </button>
            </div>

            {actionError && (
              <div className="mb-3 rounded-[6px] border border-[#fecaca] bg-[#fff1f2] px-3 py-2 text-[12px] text-[#991b1b]">
                {actionError}
              </div>
            )}

            {pendingActionId && (
              <div className="mb-3 flex items-center gap-2 rounded-[6px] border border-[#bfdbfe] bg-[#eff6ff] px-3 py-2 text-[12px] text-[#1d4ed8]">
                <ClipLoader size={14} color="#1d4ed8" />
                <span>Processing request...</span>
              </div>
            )}

            <div ref={tableScrollRef} className="relative overflow-auto pt-4 rounded border border-[#dde3ee]">
              {isLoading ? (
                <div className="flex flex-col items-center justify-center py-12">
                  <ClipLoader size={40} color="#1a4a8a" />
                  <div className="text-[#6a7a9a] mt-3">Loading applications...</div>
                </div>
              ) : error ? (
                <div className="text-center py-8 text-[#e53e3e]">{error}</div>
              ) : filteredApps.length === 0 ? (
                <div className="text-center py-8 text-[#6a7a9a]">No applications found</div>
              ) : (
                <table className="w-full border-collapse text-[12px]">
                  <thead className="sticky top-0 z-2">
                    <tr className="bg-[#f1f4f9] text-[14px] text-[#4a5a7a] font-medium">
                      <th className="px-[11px] py-[8px] text-left border-b-2 border-[#dde3ee] whitespace-nowrap">Approval #</th>
                      <th className="px-[11px] py-[8px] text-left border-b-2 border-[#dde3ee] whitespace-nowrap">Company</th>
                      <th className="px-[11px] py-[8px] text-left border-b-2 border-[#dde3ee] whitespace-nowrap">TIN</th>
                      <th className="px-[11px] py-[8px] text-left border-b-2 border-[#dde3ee] whitespace-nowrap">Cert Type</th>
                      <th className="px-[11px] py-[8px] text-left border-b-2 border-[#dde3ee] whitespace-nowrap">Submitted</th>
                      {/* <th className="px-[11px] py-[8px] text-left border-b-2 border-[#dde3ee] whitespace-nowrap">FOB</th> */}
                      <th className="px-[11px] py-[8px] text-left border-b-2 border-[#dde3ee] whitespace-nowrap">Status</th>
                      <th className="px-[11px] py-[8px] text-left border-b-2 border-[#dde3ee] whitespace-nowrap">Assigned To</th>
                      <th className="px-[11px] py-[8px] text-left border-b-2 border-[#dde3ee] whitespace-nowrap">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredApps.map((app) => (
                      <tr key={app.approvalNumber} className="hover:bg-[#f8faff] text-[14px] transition-colors">
                        <td className="px-[11px] py-[10px] border-b border-[#edf0f5] font-mono text-[#1a4a8a] whitespace-nowrap">{app.approvalNumber}</td>
                        <td className="px-[11px] py-[10px] border-b border-[#edf0f5] whitespace-nowrap">{app.companyName || '—'}</td>
                        <td className="px-[11px] py-[10px] border-b border-[#edf0f5] whitespace-nowrap font-mono">{app.tin || '—'}</td>
                        <td className="px-[11px] py-[10px] border-b border-[#edf0f5] whitespace-nowrap">{app.certificateType || '—'}</td>
                        <td className="px-[11px] py-[10px] border-b border-[#edf0f5] whitespace-nowrap">{formatDate(app.submittedAt)}</td>
                        {/* <td className="px-[11px] py-[10px] border-b border-[#edf0f5] whitespace-nowrap">{app.totalValueFob ? `${app.valueCurrency || 'USD'} ${app.totalValueFob.toLocaleString()}` : '—'}</td> */}
                        <td className="px-[11px] py-[10px] border-b border-[#edf0f5] whitespace-nowrap">{getStatusBadge(app.status)}</td>
                        <td className="px-[11px] py-[10px] border-b border-[#edf0f5] whitespace-nowrap">{app.assignedToName || '—'}</td>
                        <td className="px-[11px] py-[10px] border-b border-[#edf0f5] whitespace-nowrap">
                          {app.status === 'PAID' && (!app.assignedTo || app.assignedTo.trim() === '') ? (
                            <button
                              className="inline-flex items-center gap-1 px-[9px] py-[5px] rounded-[6px] text-[14px] font-medium cursor-pointer border-none transition-all bg-white text-[#2a3a56] border border-[#ccd3e0] hover:bg-[#f1f4f9]"
                              onClick={() => setAssignModalAppId(app.applicationId)}
                            >
                              Assign
                              <ChevronDown size={12} />
                            </button>
                          ) : app.status === 'UNDER_REVIEW' ? (
                            <button
                              className="inline-flex items-center gap-1 px-[9px] py-[5px] rounded border border-gray-300 text-[12px] font-medium cursor-pointer transition-all bg-white text-[#2a3a56]  hover:bg-[#f1f4f9]"
                              onClick={() => router.push(`/admin/my-applications/${app.applicationId}`)}
                            >
                              View
                            </button>
                          ) : (
                            <button
                              className="inline-flex items-center gap-1 px-[9px] py-[5px] rounded text-[13px] font-medium cursor-pointer border-none transition-all bg-[#1a4a8a] text-white hover:bg-[#153c70]"
                              onClick={() => router.push(`/admin/my-applications/${app.applicationId}/review`)}
                            >
                              Review
                              <ArrowRight className="w-3.5 h-3.5" />

                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
            {filteredApps.length > 0 && totalPages > 0 && (
              <div className="flex items-center justify-between mt-4">
                <div className="text-[13px] text-[#6a7a9a] font-medium">
                  Showing {currentPage * pageSize + 1} to {Math.min((currentPage + 1) * pageSize, applications.length)} of {applications.length} results
                </div>
                <div className="flex items-center gap-1">
                  <button
                    className="px-3 py-2 rounded-lg text-[13px] font-medium cursor-pointer border-none transition-all bg-white text-[#2a3a56] border border-[#ccd3e0] hover:bg-[#f1f4f9] disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1"
                    onClick={() => handlePageChange(0)}
                    disabled={currentPage === 0}
                  >
                    First
                  </button>
                  <button
                    className="px-3 py-2 rounded-lg text-[13px] font-medium cursor-pointer border-none transition-all bg-white text-[#2a3a56] border border-[#ccd3e0] hover:bg-[#f1f4f9] disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1"
                    onClick={() => handlePageChange(currentPage - 1)}
                    disabled={currentPage === 0}
                  >
                    ←
                  </button>
                  {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                    let pageNum;
                    if (totalPages <= 5) {
                      pageNum = i;
                    } else if (currentPage < 3) {
                      pageNum = i;
                    } else if (currentPage > totalPages - 3) {
                      pageNum = totalPages - 5 + i;
                    } else {
                      pageNum = currentPage - 2 + i;
                    }

                    return (
                      <button
                        key={pageNum}
                        className={`px-3 py-2 rounded-lg text-[13px] font-medium cursor-pointer border-none transition-all ${currentPage === pageNum
                          ? 'bg-[#1a4a8a] text-white'
                          : 'bg-white text-[#2a3a56] border border-[#ccd3e0] hover:bg-[#f1f4f9]'
                          }`}
                        onClick={() => handlePageChange(pageNum)}
                      >
                        {pageNum + 1}
                      </button>
                    );
                  })}
                  <button
                    className="px-3 py-2 rounded-lg text-[13px] font-medium cursor-pointer border-none transition-all bg-white text-[#2a3a56] border border-[#ccd3e0] hover:bg-[#f1f4f9] disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1"
                    onClick={() => handlePageChange(currentPage + 1)}
                    disabled={currentPage >= totalPages - 1}
                  >
                    →
                  </button>
                  <button
                    className="px-3 py-2 rounded-lg text-[13px] font-medium cursor-pointer border-none transition-all bg-white text-[#2a3a56] border border-[#ccd3e0] hover:bg-[#f1f4f9] disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1"
                    onClick={() => handlePageChange(totalPages - 1)}
                    disabled={currentPage >= totalPages - 1 || totalPages === 0}
                  >
                    Last
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {isMounted && assignModalApp && createPortal(
        <div className="fixed inset-0 z-[9998] flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-[560px] pb-10 rounded bg-white shadow-[0_18px_60px_rgba(15,23,42,0.25)]">
            <div className="flex items-center justify-between border-b border-[#edf0f5] px-5 py-4">
              <div>
                <div className="text-[18px] font-semibold text-[#1a2236]">Assign Application</div>
                <div className="text-[12px] text-[#6a7a9a]">{assignModalApp.companyName || 'Application'} • {assignModalApp.applicationId}</div>
              </div>
              <button
                type="button"
                className="text-[20px] leading-none text-[#64748b] hover:text-[#1a2236]"
                onClick={() => setAssignModalAppId(null)}
              >
                ×
              </button>
            </div>

            <div className="px-5 py-4">
              {pendingActionId === assignModalApp.applicationId && (
                <div className="mb-3 flex items-center gap-2 rounded-[6px] border border-[#bfdbfe] bg-[#eff6ff] px-3 py-2 text-[12px] text-[#1d4ed8]">
                  <ClipLoader size={14} color="#1d4ed8" />
                  <span>Assigning application...</span>
                </div>
              )}

              <div className="mb-3">
                <input
                  type="text"
                  value={staffSearchQuery}
                  onChange={(e) => setStaffSearchQuery(e.target.value)}
                  placeholder="Search Certificate Officers by name or email"
                  className="w-full rounded-[6px] border border-[#d1d5db] px-3 py-2 text-[12px] outline-none focus:border-[#3a7bd5]"
                />
              </div>

              <div className="max-h-[320px] cursor-pointer overflow-y-auto rounded border border-[#edf0f5]">
                {filteredStaffMembers.length === 0 ? (
                  <div className="px-4 py-6 text-center text-[12px] text-[#6a7a9a]">No Certificate Officers found.</div>
                ) : (
                  filteredStaffMembers.map((member) => {
                    const memberId = member.userId || member.id;
                    if (!memberId) return null;

                    const fullName = `${member.firstName || ''} ${member.lastName || ''}`.trim();
                    const label = fullName || member.username || member.email || 'Staff member';
                    const roleLabel = member.roleName || member.roleCode || 'Staff';
                    const thisMemberIsAssigning = assigningReviewerId === memberId && pendingActionId === assignModalApp.applicationId;

                    return (
                      <button
                        key={memberId}
                        type="button"
                        className="flex cursor-pointer w-full items-center justify-between gap-3 border-b border-[#bec0c3] px-4 py-3 text-left last:border-b-0 hover:bg-[#f8fafc] disabled:opacity-60 disabled:cursor-not-allowed"
                        onClick={() => handleAssignApplication(assignModalApp, memberId)}
                        disabled={pendingActionId === assignModalApp.applicationId}
                      >
                        <div>
                          <div className="text-[13px] font-semibold text-[#1a2236]">{label}</div>
                          <div className="text-[11px] text-[#6a7a9a]">{member.email || member.username || roleLabel}</div>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="text-[14px] text-[#3a7bd5] font-medium">{roleLabel}</div>
                          {thisMemberIsAssigning && <ClipLoader size={12} color="#1d4ed8" />}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      {toast && (
        <div className="fixed bottom-5 right-5 z-[9999] max-w-[320px]">
          <div
            className={`flex items-start gap-3 rounded-[10px] border px-4 py-3 shadow-[0_10px_30px_rgba(0,0,0,0.15)] ${toast.type === 'success'
              ? 'border-[#bbf7d0] bg-[#f0fdf4] text-[#166534]'
              : 'border-[#fecaca] bg-[#fff1f2] text-[#991b1b]'
              }`}
          >
            <div className="mt-0.5 text-[16px]">{toast.type === 'success' ? '✅' : '⚠️'}</div>
            <div className="text-[12px] font-medium leading-5">{toast.message}</div>
          </div>
        </div>
      )}

      <LogoutModal isOpen={showLogoutModal} onClose={() => setShowLogoutModal(false)} onConfirm={handleLogout} />
    </div>
  );
}
