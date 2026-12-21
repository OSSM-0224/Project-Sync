import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ExternalLink,
  FolderPlus,
  Github,
  Pencil,
  Search,
  Trash2,
} from 'lucide-react';
import { apiRequest, formatShortDate } from '../../shared/api.ts';
import type { ImportSuggestion, Project } from '../../shared/types.ts';
import { EmptyState } from '../../shared/components/EmptyState.tsx';
import { ConfirmDialog } from '../../shared/components/ConfirmDialog.tsx';
import { SafeLink } from '../../shared/components/SafeLink.tsx';
import { useToast } from '../../shared/components/Toast.tsx';
import { ImportSuggestionsPanel } from './ImportSuggestionsPanel.tsx';

export function ProjectsPage({
  refreshKey,
  onAddProject,
  onEditProject,
  onOpenGitHubImport,
  onSelectProject,
  onMutated,
}: {
  refreshKey: number;
  onAddProject: () => void;
  onEditProject: (project: Project) => void;
  onOpenGitHubImport: () => void;
  onSelectProject: (projectId: string) => void;
  onMutated: () => void;
}) {
  const { notify } = useToast();
  const [projects, setProjects] = useState<Project[]>([]);
  const [suggestions, setSuggestions] = useState<ImportSuggestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedTag, setSelectedTag] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Project | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      apiRequest<{ projects: Project[] }>('/projects'),
      apiRequest<{ suggestions: ImportSuggestion[] }>('/import-suggestions').catch(() => ({
        suggestions: [],
      })),
    ])
      .then(([projRes, sugRes]) => {
        if (!active) return;
        setProjects(projRes.projects);
        setSuggestions(sugRes.suggestions);
      })
      .catch((err) => {
        if (active) notify(err instanceof Error ? err.message : 'Failed to load projects.', 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshKey, notify]);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    for (const p of projects) {
      for (const t of p.tags) set.add(t);
    }
    return Array.from(set).sort();
  }, [projects]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      if (selectedTag && !p.tags.includes(selectedTag)) return false;
      if (!q) return true;
      return [p.title, p.shortDescription, p.role, ...p.techStack, ...p.tags]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [projects, search, selectedTag]);

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/projects/${deleteTarget.id}`, { method: 'DELETE' });
      notify(`Deleted "${deleteTarget.title}".`, 'success');
      setDeleteTarget(null);
      onMutated();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to delete project.', 'error');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-1 flex-col sm:flex-row gap-3 max-w-2xl">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search projects..."
              className="w-full rounded-lg border border-[#26262B] bg-[#151518] pl-9 pr-3.5 py-2 text-sm text-[#F4F4F5] placeholder-[#71717A] focus:border-[#F4F4F5] focus:outline-none"
            />
          </div>
          {allTags.length > 0 && (
            <select
              value={selectedTag}
              onChange={(e) => setSelectedTag(e.target.value)}
              aria-label="Filter by tag"
              className="rounded-lg border border-[#26262B] bg-[#151518] px-3 py-2 text-sm text-[#F4F4F5] focus:border-[#F4F4F5] focus:outline-none"
            >
              <option value="">All tags</option>
              {allTags.map((tag) => (
                <option key={tag} value={tag}>
                  {tag}
                </option>
              ))}
            </select>
          )}
        </div>

        <button
          type="button"
          onClick={onOpenGitHubImport}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#34343C] bg-[#151518] hover:bg-[#1C1C20] px-3.5 py-2 text-sm font-medium text-[#D4D4D8] transition-colors whitespace-nowrap shrink-0"
        >
          <Github className="h-4 w-4" />
          <span>GitHub Import</span>
        </button>
      </div>

      {!loading && suggestions.length > 0 && (
        <ImportSuggestionsPanel
          suggestions={suggestions}
          projects={projects}
          onResolved={onMutated}
        />
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 rounded-xl bg-[#151518] border border-[#26262B] animate-pulse" />
          ))}
        </div>
      ) : projects.length === 0 ? (
        <EmptyState
          icon={FolderPlus}
          title="No projects yet"
          description=""
          action={
            <button
              type="button"
              onClick={onAddProject}
              className="inline-flex items-center gap-2 rounded-lg bg-[#F4F4F5] hover:bg-[#E4E4E7] px-4 py-2 text-sm font-semibold text-[#0E0E10]"
            >
              <FolderPlus className="h-4 w-4" />
              <span>Add Project</span>
            </button>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No matches"
          description="Try a different search or tag."
        />
      ) : (
        <div className="rounded-xl bg-[#151518] border border-[#26262B] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[700px]">
              <thead>
                <tr className="border-b border-[#26262B] text-xs font-medium text-[#A1A1AA]">
                  <th className="px-5 py-3.5">Project</th>
                  <th className="px-4 py-3.5">Timeline</th>
                  <th className="px-4 py-3.5">Sync</th>
                  <th className="px-4 py-3.5">Links</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#26262B]">
                {filtered.map((project) => {
                  const counts = project.syncSummary || {
                    pending: 5,
                    ready: 0,
                    updated: 0,
                    needs_update: 0,
                    skipped: 0,
                  };
                  return (
                    <tr
                      key={project.id}
                      className="hover:bg-[#1C1C20]/55 transition-colors"
                    >
                      <td className="px-5 py-4 align-middle">
                        <button
                          type="button"
                          onClick={() => onSelectProject(project.id)}
                          className="group text-left"
                        >
                          <p className="font-medium text-sm text-[#F4F4F5] group-hover:text-[#E4E4E7] transition-colors flex items-center gap-1.5">
                            <span>{project.title}</span>
                            <ArrowRight className="h-3.5 w-3.5 opacity-0 group-hover:opacity-100 transition-opacity" />
                          </p>
                          <p className="mt-0.5 text-xs text-[#71717A]">
                            {[project.role, project.techStack.slice(0, 3).join(', ')]
                              .filter(Boolean)
                              .join(' · ') || 'Developer'}
                          </p>
                        </button>
                      </td>
                      <td className="px-4 py-4 align-middle text-xs text-[#A1A1AA] tabular-nums whitespace-nowrap">
                        {project.startDate ? formatShortDate(project.startDate) : '—'}
                        {project.startDate && (
                          <>
                            {' '}–{' '}
                            {project.isOngoing
                              ? 'Present'
                              : project.endDate
                              ? formatShortDate(project.endDate)
                              : '—'}
                          </>
                        )}
                      </td>
                      <td className="px-4 py-4 align-middle text-xs tabular-nums whitespace-nowrap text-[#A1A1AA]">
                        <span className="text-emerald-400 font-medium">{counts.updated}</span> updated
                        {' · '}
                        <span className="text-sky-400 font-medium">{counts.ready}</span> ready
                        {counts.needs_update > 0 && (
                          <>
                            {' · '}
                            <span className="text-amber-400 font-medium">{counts.needs_update}</span> outdated
                          </>
                        )}
                        {counts.skipped > 0 && (
                          <>
                            {' · '}
                            <span className="text-[#71717A] font-medium">{counts.skipped}</span> skipped
                          </>
                        )}
                      </td>
                      <td className="px-4 py-4 align-middle whitespace-nowrap">
                        <div className="flex items-center gap-3 text-xs text-[#A1A1AA]">
                          {project.githubUrl && (
                            <SafeLink
                              href={project.githubUrl}
                              title="GitHub"
                              className="hover:text-[#F4F4F5] inline-flex items-center gap-1"
                            >
                              <Github className="h-3.5 w-3.5" />
                              <span>Repo</span>
                            </SafeLink>
                          )}
                          {project.liveUrl && (
                            <SafeLink
                              href={project.liveUrl}
                              title="Live"
                              className="hover:text-[#F4F4F5] inline-flex items-center gap-1"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                              <span>Live</span>
                            </SafeLink>
                          )}
                          {!project.githubUrl && !project.liveUrl && (
                            <span className="text-[#475569]">—</span>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-4 align-middle text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onSelectProject(project.id)}
                            className="px-2.5 py-1.5 rounded-md text-xs font-medium text-[#E4E4E7] hover:bg-[#F4F4F5]/12 transition-colors"
                          >
                            Open
                          </button>
                          <button
                            type="button"
                            onClick={() => onEditProject(project)}
                            aria-label={`Edit ${project.title}`}
                            className="p-1.5 rounded-md text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#1C1C20]"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(project)}
                            aria-label={`Delete ${project.title}`}
                            className="p-1.5 rounded-md text-[#A1A1AA] hover:text-red-400 hover:bg-red-500/10"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete project"
        description={`Delete "${deleteTarget?.title}" and its saved platform drafts?`}
        confirmLabel="Delete"
        destructive
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
