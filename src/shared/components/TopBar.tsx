import type { ReactNode } from 'react';
import { Menu } from 'lucide-react';

export function TopBar({
  breadcrumbs,
  action,
  onOpenMenu,
}: {
  breadcrumbs: Array<{ label: string; onClick?: () => void }>;
  action?: ReactNode;
  onOpenMenu: () => void;
}) {
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[#26262B] bg-[#0E0E10]/95 backdrop-blur px-4 sm:px-6 lg:px-8">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="Open navigation menu"
          className="lg:hidden flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#26262B] bg-[#151518] text-[#D4D4D8] hover:text-white"
        >
          <Menu className="h-4 w-4" />
        </button>

        <nav className="flex items-center gap-2 text-sm min-w-0 overflow-hidden" aria-label="Breadcrumb">
          {breadcrumbs.map((crumb, idx) => {
            const isLast = idx === breadcrumbs.length - 1;
            return (
              <span key={`${crumb.label}-${idx}`} className="flex items-center gap-2 min-w-0">
                {idx > 0 && <span className="text-[#475569] shrink-0">/</span>}
                {crumb.onClick && !isLast ? (
                  <button
                    type="button"
                    onClick={crumb.onClick}
                    className="text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors truncate max-w-[160px] whitespace-nowrap"
                  >
                    {crumb.label}
                  </button>
                ) : (
                  <span
                    className={`truncate ${
                      isLast ? 'font-semibold text-[#F4F4F5]' : 'text-[#A1A1AA]'
                    }`}
                  >
                    {crumb.label}
                  </span>
                )}
              </span>
            );
          })}
        </nav>
      </div>

      {action && <div className="flex items-center gap-2.5 shrink-0">{action}</div>}
    </header>
  );
}
