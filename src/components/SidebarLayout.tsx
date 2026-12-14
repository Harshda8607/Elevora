import React, { useState } from 'react';
import {
  Compass,
  FileText,
  GraduationCap,
  LayoutDashboard,
  Layers,
  LogOut,
  Menu,
  Mic,
  Target,
  TrendingUp,
  UserCheck,
  X,
} from 'lucide-react';
import type { ModuleId, StudentProfile } from '../types/elevora';

interface SidebarLayoutProps {
  activeModule: ModuleId;
  onSelectModule: (mod: ModuleId) => void;
  profile: StudentProfile;
  overallReadiness: number;
  onLogout: () => Promise<void>;
  children: React.ReactNode;
}

export const NAV_ITEMS: { id: ModuleId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'identity', label: 'Identity Hub', icon: UserCheck },
  { id: 'career', label: 'Career Map', icon: Compass },
  { id: 'academics', label: 'Academics', icon: TrendingUp },
  { id: 'skills', label: 'Skill Studio', icon: Layers },
  { id: 'resume', label: 'Resume Lab', icon: FileText },
  { id: 'interview', label: 'Interview Arena', icon: Mic },
  { id: 'growth', label: 'Growth Journey', icon: Target },
  { id: 'admissions', label: 'Admissions', icon: GraduationCap },
];

export const SidebarLayout: React.FC<SidebarLayoutProps> = ({
  activeModule,
  onSelectModule,
  profile,
  overallReadiness,
  onLogout,
  children,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [avatarError, setAvatarError] = useState(false);
  const activeItem = NAV_ITEMS.find((item) => item.id === activeModule) ?? NAV_ITEMS[0];

  const handleNav = (id: ModuleId) => {
    onSelectModule(id);
    setMobileOpen(false);
  };

  const initials = (profile.fullName || 'S')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const SidebarContent = (
    <div className="flex flex-col h-full bg-[#0B1020] border-r border-white/[0.08]">
      <div className="px-5 h-16 flex items-center justify-between border-b border-white/[0.08]">
        <button
          type="button"
          onClick={() => handleNav('dashboard')}
          className="text-lg font-display font-bold tracking-tight text-[#F8FAFC] whitespace-nowrap cursor-pointer"
        >
          ELEVORA
        </button>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-2 text-[#94A3B8] hover:text-[#F8FAFC]"
          aria-label="Close menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="px-4 py-4 border-b border-white/[0.06]">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl overflow-hidden bg-[#121A30] border border-white/[0.1] shrink-0 flex items-center justify-center">
            {!avatarError ? (
              <img
                src="/src/assets/images/avatar_student_profile_1797180221988.jpg"
                alt={profile.fullName}
                referrerPolicy="no-referrer"
                onError={() => setAvatarError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-xs font-semibold text-[#F8FAFC]">{initials}</span>
            )}
          </div>
          <div className="min-w-0">
            <div className="text-sm font-medium text-[#F8FAFC] truncate">{profile.fullName}</div>
            <div className="text-xs text-[#94A3B8] truncate">
              {profile.targetRole || 'Set target role'}
            </div>
          </div>
        </div>
        <div className="mt-3 flex items-center justify-between text-xs text-[#94A3B8]">
          <span>Growth Scorecard</span>
          <span className="font-mono-tabular text-[#22D3EE]">{overallReadiness}%</span>
        </div>
        <div className="mt-1.5 h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-[#4169E1] via-[#8B5CF6] to-[#22D3EE] transition-all duration-300"
            style={{ width: `${Math.min(100, Math.max(0, overallReadiness))}%` }}
          />
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = item.id === activeModule;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNav(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                isActive
                  ? 'bg-[#4169E1]/20 text-[#F8FAFC] border border-[#4169E1]/40'
                  : 'text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/[0.04] border border-transparent'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#22D3EE]' : 'text-[#94A3B8]'}`} />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-white/[0.08]">
        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-white/[0.08] hover:border-white/20 text-xs font-medium text-[#94A3B8] hover:text-[#F8FAFC] transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen aurora-backdrop text-[#F8FAFC] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[260px] shrink-0 sticky top-0 h-screen">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-[260px] h-full">{SidebarContent}</div>
          <button
            type="button"
            aria-label="Close overlay"
            className="flex-1 bg-black/60"
            onClick={() => setMobileOpen(false)}
          />
        </div>
      )}

      {/* Main Content Viewport */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 px-6 border-b border-white/[0.08] bg-[#0B1020]/85 backdrop-blur-md flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-[#94A3B8] hover:text-[#F8FAFC]"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm text-[#94A3B8] truncate">
              <span>ELEVORA</span>
              <span className="mx-2" aria-hidden="true">/</span>
              <span className="text-[#F8FAFC] font-medium">{activeItem.label}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onSelectModule('identity')}
              className="px-3.5 py-1.5 rounded-lg border border-white/[0.1] hover:border-white/25 text-xs font-medium text-[#F8FAFC] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Edit Profile
            </button>
          </div>
        </header>

        <main className="flex-1 p-6 lg:p-8 max-w-[1280px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
};
