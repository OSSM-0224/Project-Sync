import { useEffect, useState } from 'react';
import { FolderPlus, Grid3x3 } from 'lucide-react';
import { apiRequest, formatRelativeTime } from '../../shared/api.ts';
import type { MatrixRow, Platform, PlatformSlug, SyncState } from '../../shared/types.ts';
import { StatusBadge } from '../../shared/components/StatusBadge.tsx';
import { EmptyState } from '../../shared/components/EmptyState.tsx';
import { SafeLink } from '../../shared/components/SafeLink.tsx';
import { useToast } from '../../shared/components/Toast.tsx';

export function SyncMatrixPage({
  refreshKey,
  onSelectProjectPlatform,
  onAddProject,
  onMutated,
}: {
  refreshKey: number;
  onSelectProjectPlatform: (projectId: string, platformSlug: PlatformSlug) => void;
  onAddProject: () => void;
  onMutated: () => void;
}) {
  const { notify } = useToast();
  const [platforms, setPlatforms] = useState<Platform[]>([]);
  const [rows, setRows] = useState<MatrixRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingCell, setUpdatingCell] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiRequest<{ platforms: Platform[]; rows: MatrixRow[] }>('/sync/matrix')
      .then((res) => {
        if (!active) return;
        setPlatforms(res.platforms);
        setRows(res.rows);
      })
      .catch((err) => {
        if (active) notify(err instanceof Error ? err.message : 'Failed to load sync matrix.', 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshKey, notify]);

  async function updateCell(projectId: string, slug: PlatformSlug, status: SyncState) {
    const key = `${projectId}:${slug}`;
    setUpdatingCell(key);
    try {
      await apiRequest(`/sync/${projectId}/${slug}`, {
        method: 'PUT',
        body: JSON.stringify({ status }),
      });
      setRows((prev) =>
        prev.map((row) => {
          if (row.project.id !== projectId) return row;
          return {
            ...row,
            cells: {
              ...row.cells,
              [slug]: {
                ...row.cells[slug],
                status,
                lastSyncedAt: status === 'updated' ? new Date().toISOString() : row.cells[slug]?.lastSyncedAt,
                updatedAt: new Date().toISOString(),
              },
            },
          };
        })
      );
      notify(`Updated to ${status.replace('_', ' ')}.`, 'success');
      onMutated();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not update status.', 'error');
    } finally {
      setUpdatingCell(null);
    }
  }

  if (loading) {
    return <div className="h-72 rounded-xl bg-[#151518] border border-[#26262B] animate-pulse" />;
  }

  if (rows.length === 0) {
    return (
      <EmptyState
        icon={Grid3x3}
        title="No projects yet"
        description="Add a project to track sync status across platforms."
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
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-end gap-2.5 text-xs">
        <StatusBadge status="pending" compact />
        <StatusBadge status="ready" compact />
        <StatusBadge status="updated" compact />
        <StatusBadge status="needs_update" compact />
        <StatusBadge status="skipped" compact />
      </div>

      <div className="rounded-xl bg-[#151518] border border-[#26262B] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left min-w-[840px]">
            <thead>
              <tr className="border-b border-[#26262B] bg-[#0E0E10]/60 text-xs font-medium text-[#A1A1AA]">
                <th className="px-5 py-3.5 w-[240px]">Project</th>
                {platforms.map((platform) => (
                  <th key={platform.slug} className="px-3.5 py-3.5 text-center">
                    {platform.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#26262B]">
              {rows.map((row) => (
                <tr key={row.project.id} className="hover:bg-[#1C1C20]/40 transition-colors">
                  <td className="px-5 py-4 align-middle">
                    <button
                      type="button"
                      onClick={() => onSelectProjectPlatform(row.project.id, platforms[0]?.slug || 'naukri')}
                      className="text-left group"
                    >
                      <p className="font-medium text-sm text-[#F4F4F5] group-hover:text-[#E4E4E7] transition-colors truncate max-w-[210px]">
                        {row.project.title}
                      </p>
                      <p className="text-xs text-[#71717A] truncate max-w-[210px]">
                        {formatRelativeTime(row.project.updatedAt)}
                      </p>
                    </button>
                  </td>
                  {platforms.map((platform) => {
                    const cell = row.cells[platform.slug];
                    const status: SyncState = cell?.status || 'pending';
                    const cellKey = `${row.project.id}:${platform.slug}`;
                    return (
                      <td key={platform.slug} className="px-3 py-3.5 text-center align-middle">
                        <div className="flex flex-col items-center gap-1.5">
                          <select
                            aria-label={`${row.project.title} on ${platform.name}`}
                            disabled={updatingCell === cellKey}
                            value={status}
                            onChange={(e) =>
                              updateCell(row.project.id, platform.slug, e.target.value as SyncState)
                            }
                            className={`rounded border px-2 py-1 text-[11px] font-medium focus:outline-none cursor-pointer disabled:opacity-50 ${
                              status === 'updated'
                                ? 'text-emerald-400 bg-emerald-500/10 border-emerald-500/25'
                                : status === 'ready'
                                ? 'text-sky-400 bg-sky-500/10 border-sky-500/25'
                                : status === 'needs_update'
                                ? 'text-amber-400 bg-amber-500/10 border-amber-500/25'
                                : status === 'skipped'
                                ? 'text-[#71717A] bg-[#151518] border-[#26262B]'
                                : 'text-[#A1A1AA] bg-[#1C1C20] border-[#2F2F36]'
                            }`}
                          >
                            <option value="pending" className="bg-[#151518] text-[#F4F4F5]">
                              Pending
                            </option>
                            <option value="ready" className="bg-[#151518] text-[#F4F4F5]">
                              Ready
                            </option>
                            <option value="updated" className="bg-[#151518] text-[#F4F4F5]">
                              Updated
                            </option>
                            <option value="needs_update" className="bg-[#151518] text-[#F4F4F5]">
                              Needs Update
                            </option>
                            <option value="skipped" className="bg-[#151518] text-[#F4F4F5]">
                              Skipped
                            </option>
                          </select>
                          <div className="flex items-center gap-1.5 text-[11px]">
                            <button
                              type="button"
                              onClick={() => onSelectProjectPlatform(row.project.id, platform.slug)}
                              className="text-[#71717A] hover:text-[#E4E4E7] transition-colors"
                            >
                              {cell?.hasContent ? 'Open' : 'Generate'}
                            </button>
                            {cell?.existsOnPlatform && (
                              <>
                                <span className="text-[#34343C]" aria-hidden="true">·</span>
                                {cell.platformProjectUrl ? (
                                  <SafeLink
                                    href={cell.platformProjectUrl}
                                    title={cell.platformProjectTitle || 'Linked on platform'}
                                    className="text-[#A1A1AA] hover:text-[#F4F4F5] underline"
                                  >
                                    Linked
                                  </SafeLink>
                                ) : (
                                  <span
                                    title={cell.platformProjectTitle || 'Exists on platform'}
                                    className="text-[#A1A1AA]"
                                  >
                                    Linked
                                  </span>
                                )}
                                {cell.matchConfidence !== null && (
                                  <span className="font-mono text-[10px] text-amber-400 tabular-nums">
                                    {Math.round(cell.matchConfidence * 100)}%
                                  </span>
                                )}
                              </>
                            )}
                          </div>
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
