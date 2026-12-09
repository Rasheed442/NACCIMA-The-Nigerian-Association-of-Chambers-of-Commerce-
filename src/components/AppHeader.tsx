'use client';

import React, { useState, useEffect } from 'react';

interface UserData {
  firstName: string;
  lastName: string;
  roles: string[];
  permissions: string[];
}

interface AppHeaderProps {
  showMemberBadge?: boolean;
  memberLabel?: string;
  companyName?: string;
  companyInitials?: string;
  role?: 'exporter' | 'admin' | 'vetting' | 'naccima_admin';
}

export default function AppHeader({
  showMemberBadge = true,
  memberLabel = '★ MEMBER',
  companyName = 'Lagos Traders Ltd',
  companyInitials = 'LT',
  role = 'exporter',
}: AppHeaderProps) {
  const [userData, setUserData] = useState<UserData | null>(null);

  useEffect(() => {
    const storedUserData = localStorage.getItem('userData');
    if (storedUserData) {
      try {
        setUserData(JSON.parse(storedUserData));
      } catch {
        // Ignore parse errors
      }
    }
  }, []);

  const headerBg = role === 'admin' || role === 'naccima_admin' ? 'bg-[#2d1b69]' : role === 'vetting' ? 'bg-[#1a3a2a]' : 'bg-[#1a3a5c]';
  const roleTag = role === 'admin' ? 'Admin Panel' : role === 'naccima_admin' ? 'NACCIMA Operations' : role === 'vetting' ? 'Staff Portal — Vetting' : 'E-Certificate Platform';
  const userName = userData ? `${userData.firstName} ${userData.lastName}` : companyName;
  const userInitials = userData 
    ? `${userData.firstName.charAt(0)}${userData.lastName.charAt(0)}` 
    : companyInitials;
  const userRole = userData?.roles?.[0] || '';

  return (
    <div className={`h-13.75 ${headerBg} flex items-center px-7.5 gap-3 shrink-0`}>
      <div className="flex items-end gap-2">
        <div className="text-[18px] font-extrabold text-white tracking-[0.3px]">
          NACCIMA
        </div>
        <div className="text-[12px] text-[#7ec8e3] font-normal pb-1">{roleTag}</div>
      </div>
      <div className="ml-auto flex items-center gap-[14px]">
        {role === 'admin' ?"": <div className="flex items-center gap-[14px]">
              <div className="w-[30px] h-[30px] rounded-full bg-[rgba(255,255,255,0.12)] flex items-center justify-center cursor-pointer relative text-[#cde] text-[13px]">
          🔔
          <div className="absolute top-1 right-[5px] w-[7px] h-[7px] rounded-full bg-[#f59e0b] border-[1.5px] border-[#1a3a5c]"></div>
        </div>
        {showMemberBadge && (
          <div className="flex items-center gap-[6px]">
            <span className="inline-block text-[10px] font-bold px-2 py-[2px] rounded-[10px] bg-[#d1fae5] text-[#065f46]">
             ★ {userRole}
            </span>
            {/* {userRole && (
              <span className="inline-block text-[10px] font-semibold px-2 py-[2px] rounded-[10px] bg-[#e0e7ff] text-[#4338ca]">
                {userRole}
              </span>
            )} */}
          </div>
        )} 
        </div>}
     

        <div className="flex items-center gap-2 cursor-pointer">
          <div className={`w-8.75 h-8.75 rounded-full flex items-center justify-center text-[11px] font-bold text-white ${role === 'admin' || role === 'naccima_admin' ? 'bg-[#7b4fb1]' : role === 'vetting' ? 'bg-[#1e8449]' : 'bg-[#2c6ea3]'}`}>
            {userInitials}
          </div>
          <span className="text-[13px] text-[#c8ddf0]">{userName}</span>
        </div>
      </div>
    </div>
  );
}
