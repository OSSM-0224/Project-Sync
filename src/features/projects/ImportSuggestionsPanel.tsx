import { useState } from 'react';
import { Check, Link2, Loader2, X } from 'lucide-react';
import { apiRequest } from '../../shared/api.ts';
import type { ImportSuggestion, Project } from '../../shared/types.ts';
import { SafeLink } from '../../shared/components/SafeLink.tsx';
import { useToast } from '../../shared/components/Toast.tsx';

export function ImportSuggestionsPanel({
  suggestions,
  projects,
  onResolved,
}: {
  suggestions: ImportSuggestion[];
  projects: Project[];
  onResolved: () => void;
}) {
  const { notify } = useToast();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [selectedTargets, setSelectedTargets] = useState<Record<string, string>>({});

  if (suggestions.length === 0) return null;

  async function handleConfirmNew(s: ImportSuggestion) {
    setBusyId(s.id);
    try {
      await apiRequest(`/import-suggestions/${s.id}/confirm-new`, { method: 'POST' });
      notify(`Imported "${s.title}" as a new project.`, 'success');
      onResolved();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to import.', 'error');
    } finally {
      setBusyId(null);
    }
  }

  async function handleLinkExisting(s: ImportSuggestion) {
    const projectId = selectedTargets[s.id] || s.matchedProjectId || projects[0]?.id || '';
    if (!projectId) {
      notify('Select a dashboard project to link.', 'error');
      return;
    }
    setBusyId(s.id);
    try {
      await apiRequest(`/import-suggestions/${s.id}/link-existing`, {
        method: 'POST',
        body: JSON.stringify({ projectId }),
      });
      notify(`Linked "${s.title}" on ${s.platformName}.`, 'success');
      onResolved();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to link.', 'error');
    } finally {
      setBusyId(null);
    }
  }

  async function handleDismiss(s: ImportSuggestion) {
    setBusyId(s.id);
    try {
      await apiRequest(`/import-suggestions/${s.id}/dismiss`, { method: 'POST' });
      notify(`Dismissed "${s.title}".`, 'info');
      onResolved();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to dismiss.', 'error');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="rounded-xl bg-[#151518] border border-amber-500/25 overflow-hidden">
      <div className="px-5 py-3.5 border-b border-[#26262B] flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-[#F4F4F5]">
          Platform import suggestions ({suggestions.length})
        </h2>
      </div>
      <ul className="divide-y divide-[#26262B]">
        {suggestions.map((item) => {
          const isBusy = busyId === item.id;
          const targetProjectId =
            selectedTargets[item.id] ?? item.matchedProjectId ?? projects[0]?.id ?? '';
          return (
            <li
              key={item.id}
              className="px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="font-medium text-[#F4F4F5]">{item.title}</span>
                  <span className="text-xs text-[#71717A]">· {item.platformName}</span>
                  {item.platformProjectUrl && (
                    <SafeLink
                      href={item.platformProjectUrl}
                      className="text-xs text-[#A1A1AA] hover:text-[#F4F4F5] underline"
                    >
                      View
                    </SafeLink>
                  )}
                </div>
                {item.description && (
                  <p className="text-xs text-[#A1A1AA] line-clamp-2 max-w-2xl">
                    {item.description}
                  </p>
                )}
                {item.matchedProjectTitle && (
                  <p className="text-xs text-amber-400 tabular-nums">
                    Possible match: {item.matchedProjectTitle}
                    {item.matchConfidence !== null
                      ? ` (${Math.round(item.matchConfidence * 100)}%)`
                      : ''}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {projects.length > 0 && (
                  <div className="flex items-center gap-1.5">
                    <select
                      aria-label={`Link ${item.title} to existing project`}
                      value={targetProjectId}
                      disabled={isBusy}
                      onChange={(e) =>
                        setSelectedTargets((prev) => ({ ...prev, [item.id]: e.target.value }))
                      }
                      className="max-w-[180px] rounded-md border border-[#26262B] bg-[#0E0E10] px-2.5 py-1.5 text-xs text-[#F4F4F5] focus:border-[#F4F4F5] focus:outline-none"
                    >
                      {projects.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.title}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={isBusy || !targetProjectId}
                      onClick={() => handleLinkExisting(item)}
                      className="inline-flex items-center gap-1 rounded-md border border-[#34343C] bg-[#1C1C20] hover:bg-[#242429] px-2.5 py-1.5 text-xs font-medium text-[#F4F4F5] whitespace-nowrap disabled:opacity-50"
                    >
                      <Link2 className="h-3.5 w-3.5" />
                      <span>Link existing</span>
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => handleConfirmNew(item)}
                  className="inline-flex items-center gap-1 rounded-md bg-[#F4F4F5] hover:bg-[#E4E4E7] px-2.5 py-1.5 text-xs font-semibold text-[#0E0E10] whitespace-nowrap disabled:opacity-50"
                >
                  {isBusy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Check className="h-3.5 w-3.5" />
                  )}
                  <span>Create new</span>
                </button>

                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => handleDismiss(item)}
                  aria-label={`Dismiss ${item.title}`}
                  className="p-1.5 rounded-md text-[#71717A] hover:text-[#F4F4F5] hover:bg-[#1C1C20] disabled:opacity-50"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
