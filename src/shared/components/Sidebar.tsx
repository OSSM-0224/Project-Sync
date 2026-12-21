import {
  FolderKanban,
  Grid3x3,
  Layers,
  LayoutDashboard,
  LogOut,
  Settings,
  X,
} from 'lucide-react';
import type { NavSection, User } from '../types.ts';

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  Icon: typeof LayoutDashboard;
}> = [
  { id: 'dashboard', label: 'Dashboard', Icon: LayoutDashboard },
  { id: 'projects', label: 'Projects', Icon: FolderKanban },
  { id: 'platforms', label: 'Platforms', Icon: Layers },
  { id: 'sync', label: 'Sync Status', Icon: Grid3x3 },
  { id: 'settings', label: 'Settings', Icon: Settings },
];

export function Sidebar({
  active,
  onNavigate,
  user,
  onLogout,
  mobileOpen,
  onCloseMobile,
}: {
  active: NavSection;
  onNavigate: (section: NavSection) => void;
  user: User;
  onLogout: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}) {
  const initials = user.name
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const content = (
    <div className="flex h-full flex-col bg-[#151518] border-r border-[#26262B]">
      <div className="flex h-16 items-center justify-between px-5 border-b border-[#26262B]">
        <button
          type="button"
          onClick={() => {
            onNavigate('dashboard');
            onCloseMobile();
          }}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#F4F4F5] text-xs font-bold text-[#0E0E10]">
            PS
          </span>
          <span className="font-display text-[17px] font-bold tracking-tight text-[#F4F4F5]">
            ProjectSync
          </span>
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 text-[#A1A1AA] hover:text-[#F4F4F5] rounded-md"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto" aria-label="Main navigation">
        {NAV_ITEMS.map(({ id, label, Icon }) => {
          const isActive = active === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                onNavigate(id);
                onCloseMobile();
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                isActive
                  ? 'bg-[#F4F4F5]/12 text-[#E4E4E7]'
                  : 'text-[#A1A1AA] hover:bg-[#1C1C20] hover:text-[#F4F4F5]'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-[#26262B]">
        <div className="flex items-center gap-3 px-2.5 py-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#242429] text-xs font-semibold text-[#F4F4F5]">
            {initials || 'U'}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-[#F4F4F5]">{user.name}</p>
            <p className="truncate text-xs text-[#71717A]">{user.email}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="mt-1 w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium text-[#A1A1AA] hover:bg-[#1C1C20] hover:text-[#F4F4F5] transition-colors whitespace-nowrap"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span>Sign out</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-[248px] shrink-0 h-screen sticky top-0">
        {content}
      </aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/65"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[264px] max-w-[82vw] h-full">
            {content}
          </aside>
        </div>
      )}
    </>
  );
}
