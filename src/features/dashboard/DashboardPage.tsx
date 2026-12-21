import { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  FolderPlus,
  Github,
  Grid3x3,
  Puzzle,
} from 'lucide-react';
import { apiRequest, formatRelativeTime } from '../../shared/api.ts';
import type { DashboardSummary, NavSection } from '../../shared/types.ts';
import { StatusBadge } from '../../shared/components/StatusBadge.tsx';
import { EmptyState } from '../../shared/components/EmptyState.tsx';
import { SafeLink } from '../../shared/components/SafeLink.tsx';

export function DashboardPage({
  onAddProject,
  onOpenGitHubImport,
  onSelectProject,
  onNavigate,
  refreshKey,
}: {
  onAddProject: () => void;
  onOpenGitHubImport: () => void;
  onSelectProject: (projectId: string) => void;
  onNavigate: (section: NavSection) => void;
  refreshKey: number;
}) {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    apiRequest<DashboardSummary>('/dashboard/summary')
      .then((data) => {
        if (active) setSummary(data);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load dashboard.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshKey]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 rounded-xl bg-[#151518] border border-[#26262B] animate-pulse" />
          ))}
        </div>
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 h-64 rounded-xl bg-[#151518] border border-[#26262B] animate-pulse" />
          <div className="lg:col-span-5 h-64 rounded-xl bg-[#151518] border border-[#26262B] animate-pulse" />
        </div>
      </div>
    );
  }

  if (error || !summary) {
    return (
      <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-6 text-sm text-red-300">
        {error || 'Dashboard data could not be loaded.'}
      </div>
    );
  }

  const pendingOrNeeds = summary.pendingCount + summary.needsUpdateCount;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl bg-[#151518] border border-[#26262B] p-5">
          <p className="text-xs font-medium text-[#A1A1AA]">Total projects</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-[#F4F4F5] tabular-nums">
            {summary.totalProjects}
          </p>
        </div>

        <div className="rounded-xl bg-[#151518] border border-[#26262B] p-5">
          <p className="text-xs font-medium text-[#A1A1AA]">Pending updates</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-[#F4F4F5] tabular-nums">
            {pendingOrNeeds}
          </p>
        </div>

        <div className="rounded-xl bg-[#151518] border border-[#26262B] p-5">
          <p className="text-xs font-medium text-[#A1A1AA]">Ready</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-sky-400 tabular-nums">
            {summary.readyCount}
          </p>
        </div>

        <div className="rounded-xl bg-[#151518] border border-[#26262B] p-5">
          <p className="text-xs font-medium text-[#A1A1AA]">Updated</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-emerald-400 tabular-nums">
            {summary.updatedCount}
          </p>
        </div>
      </div>

      {summary.pendingSuggestionsCount > 0 && (
        <button
          type="button"
          onClick={() => onNavigate('projects')}
          className="w-full rounded-xl border border-amber-500/25 bg-[#151518] hover:bg-[#1C1C20] px-5 py-3 flex items-center justify-between gap-3 text-left transition-colors"
        >
          <span className="text-sm text-[#F4F4F5]">
            {summary.pendingSuggestionsCount}{' '}
            {summary.pendingSuggestionsCount === 1 ? 'import suggestion' : 'import suggestions'}
          </span>
          <span className="text-xs font-medium text-amber-400 whitespace-nowrap">Review</span>
        </button>
      )}

      {summary.totalProjects === 0 ? (
        <EmptyState
          icon={FolderPlus}
          title="No projects yet"
          description="Add a project or import a GitHub repository."
          action={
            <>
              <button
                type="button"
                onClick={onAddProject}
                className="inline-flex items-center gap-2 rounded-lg bg-[#F4F4F5] hover:bg-[#E4E4E7] px-4 py-2 text-sm font-semibold text-[#0E0E10] transition-colors"
              >
                <FolderPlus className="h-4 w-4" />
                <span>Add Project</span>
              </button>
              <button
                type="button"
                onClick={onOpenGitHubImport}
                className="inline-flex items-center gap-2 rounded-lg border border-[#34343C] bg-[#151518] hover:bg-[#1C1C20] px-4 py-2 text-sm font-medium text-[#F4F4F5] transition-colors"
              >
                <Github className="h-4 w-4" />
                <span>GitHub Import</span>
              </button>
            </>
          }
        />
      ) : (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-7 rounded-xl bg-[#151518] border border-[#26262B] overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#26262B]">
              <h2 className="text-base font-semibold text-[#F4F4F5]">Recently updated</h2>
              <button
                type="button"
                onClick={() => onNavigate('projects')}
                className="text-xs font-medium text-[#E4E4E7] hover:text-[#F4F4F5] transition-colors whitespace-nowrap"
              >
                View all
              </button>
            </div>
            <ul className="divide-y divide-[#26262B]">
              {summary.recentProjects.map((project) => (
                <li key={project.id}>
                  <button
                    type="button"
                    onClick={() => onSelectProject(project.id)}
                    className="w-full text-left px-5 py-3.5 hover:bg-[#1C1C20]/70 transition-colors flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-sm text-[#F4F4F5] truncate">{project.title}</p>
                      <p className="mt-0.5 text-xs text-[#71717A] truncate">
                        {[project.role, project.techStack.slice(0, 3).join(', ')]
                          .filter(Boolean)
                          .join(' · ') || 'Developer'}
                      </p>
                    </div>
                    <span className="text-xs text-[#71717A] font-mono tabular-nums whitespace-nowrap shrink-0">
                      {formatRelativeTime(project.updatedAt)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section className="lg:col-span-5 rounded-xl bg-[#151518] border border-[#26262B] overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#26262B]">
              <h2 className="text-base font-semibold text-[#F4F4F5]">Platforms</h2>
              <button
                type="button"
                onClick={() => onNavigate('sync')}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#E4E4E7] hover:text-[#F4F4F5] transition-colors whitespace-nowrap"
              >
                <Grid3x3 className="h-3.5 w-3.5" />
                <span>Matrix</span>
              </button>
            </div>
            <ul className="divide-y divide-[#26262B]">
              {summary.platformBreakdown.map((item) => {
                const total = summary.totalProjects || 1;
                const pct = Math.round((item.updated / total) * 100);
                return (
                  <li key={item.slug} className="px-5 py-3.5">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-sm font-medium text-[#F4F4F5]">{item.name}</span>
                        <SafeLink
                          href={item.editUrl}
                          title={`Open ${item.name}`}
                          className="text-[#71717A] hover:text-[#F4F4F5] transition-colors"
                        >
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </SafeLink>
                      </div>
                      <span className="font-mono text-xs font-medium text-[#D4D4D8] tabular-nums">
                        {item.updated}/{summary.totalProjects}
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 w-full rounded-full bg-[#242429] overflow-hidden">
                      <div
                        className="h-full bg-[#F4F4F5] transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-7 rounded-xl bg-[#151518] border border-[#26262B] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#26262B]">
            <h2 className="text-base font-semibold text-[#F4F4F5]">Recent activity</h2>
          </div>
          {summary.recentActivity.length === 0 ? (
            <div className="px-5 py-8 text-sm text-[#71717A]">No sync activity yet.</div>
          ) : (
            <ul className="divide-y divide-[#26262B]">
              {summary.recentActivity.map((entry) => (
                <li
                  key={entry.id}
                  className="px-5 py-3 flex items-center justify-between gap-4 hover:bg-[#1C1C20]/50 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onSelectProject(entry.projectId)}
                    className="min-w-0 text-left"
                  >
                    <p className="text-sm text-[#F4F4F5] truncate">{entry.projectTitle}</p>
                    <p className="text-xs text-[#71717A]">
                      {entry.platformName} · {formatRelativeTime(entry.updatedAt)}
                    </p>
                  </button>
                  <StatusBadge status={entry.status} compact />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="lg:col-span-5 rounded-xl bg-[#151518] border border-[#26262B] p-5 flex flex-col justify-between">
          <div>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#F4F4F5]/12 text-[#E4E4E7]">
              <Puzzle className="h-4 w-4" />
            </div>
            <h2 className="mt-4 text-base font-semibold text-[#F4F4F5]">Chrome Extension</h2>
            <p className="mt-1 text-sm text-[#A1A1AA]">
              Autofill forms and submit manually.
            </p>
          </div>
          <div className="mt-5 flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="rounded-lg border border-[#34343C] bg-[#1C1C20] hover:border-[#F4F4F5]/60 px-4 py-2 text-sm font-medium text-[#F4F4F5] transition-colors whitespace-nowrap"
            >
              Extension files
            </button>
            <button
              type="button"
              onClick={onOpenGitHubImport}
              className="inline-flex items-center gap-2 rounded-lg border border-[#26262B] hover:bg-[#1C1C20] px-4 py-2 text-sm font-medium text-[#D4D4D8] transition-colors whitespace-nowrap"
            >
              <Github className="h-4 w-4" />
              <span>GitHub Import</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
