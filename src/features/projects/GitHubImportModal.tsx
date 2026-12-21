import { useEffect, useState, type FormEvent } from 'react';
import { ChevronDown, ChevronRight, Download, Github, Loader2, Star, X } from 'lucide-react';
import { apiRequest, formatShortDate } from '../../shared/api.ts';
import type {
  GitHubRepo,
  Platform,
  PlatformChoiceItem,
  PlatformSlug,
  Project,
} from '../../shared/types.ts';
import { useAuth } from '../auth/AuthContext.tsx';
import { useToast } from '../../shared/components/Toast.tsx';
import { PlatformChoicesField, buildDefaultChoices } from './PlatformChoicesField.tsx';

export function GitHubImportModal({
  open,
  onClose,
  onImported,
}: {
  open: boolean;
  onClose: () => void;
  onImported: (project: Project) => void;
}) {
  const { user, updateUser } = useAuth();
  const { notify } = useToast();
  const [username, setUsername] = useState(user?.githubUsername || '');
  const [repos, setRepos] = useState<GitHubRepo[]>([]);
  const [loading, setLoading] = useState(false);
  const [importingId, setImportingId] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [hasSearched, setHasSearched] = useState(false);
  const [platforms, setPlatforms] = useState<Platform[]>([]);
  const [platformChoices, setPlatformChoices] = useState<Record<string, PlatformChoiceItem>>({});
  const [showChoices, setShowChoices] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
    apiRequest<{ platforms: Platform[] }>('/platforms')
      .then((res) => {
        if (!active) return;
        setPlatforms(res.platforms);
        setPlatformChoices(buildDefaultChoices(res.platforms));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [open]);

  if (!open) return null;

  async function handleFetch(e: FormEvent) {
    e.preventDefault();
    const clean = username.trim();
    if (!clean) return;
    setError('');
    setLoading(true);
    setHasSearched(true);
    try {
      const data = await apiRequest<{ repos: GitHubRepo[] }>(
        `/github/repos?username=${encodeURIComponent(clean)}`
      );
      setRepos(data.repos);
      if (user && user.githubUsername !== clean) {
        updateUser({ githubUsername: clean }).catch(() => {});
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch repositories.');
      setRepos([]);
    } finally {
      setLoading(false);
    }
  }

  async function handleImport(repo: GitHubRepo) {
    setImportingId(repo.id);
    try {
      const techStack = Array.from(
        new Set([...(repo.language ? [repo.language] : []), ...repo.topics.slice(0, 6)])
      );
      const res = await apiRequest<{ project: Project }>('/projects', {
        method: 'POST',
        body: JSON.stringify({
          title: repo.name
            .replace(/[-_]+/g, ' ')
            .replace(/\b\w/g, (c) => c.toUpperCase()),
          shortDescription: repo.description.slice(0, 260),
          detailedDescription: repo.description,
          techStack,
          role: 'Creator & Developer',
          githubUrl: repo.htmlUrl,
          liveUrl: repo.homepage || '',
          tags: repo.topics.slice(0, 5),
          sourceRepo: repo.fullName,
          platformChoices: Object.values(platformChoices),
        }),
      });
      notify(`Imported "${repo.name}".`, 'success');
      onImported(res.project);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Import failed.', 'error');
    } finally {
      setImportingId(null);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="github-import-title"
    >
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col rounded-xl bg-[#151518] border border-[#26262B] overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#26262B]">
          <div className="flex items-center gap-2.5">
            <Github className="h-5 w-5 text-[#F4F4F5]" />
            <h2 id="github-import-title" className="text-lg font-semibold text-[#F4F4F5]">
              GitHub Import
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-[#71717A] hover:text-[#F4F4F5] rounded-md"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form
          onSubmit={handleFetch}
          className="flex items-center gap-2.5 px-6 py-4 border-b border-[#26262B] bg-[#0E0E10]/50"
        >
          <input
            type="text"
            required
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="GitHub username"
            className="flex-1 rounded-lg border border-[#26262B] bg-[#151518] px-3.5 py-2 text-sm text-[#F4F4F5] placeholder-[#71717A] focus:border-[#F4F4F5] focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg bg-[#F4F4F5] hover:bg-[#E4E4E7] px-4 py-2 text-sm font-semibold text-[#0E0E10] transition-colors whitespace-nowrap disabled:opacity-60"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>Fetch</span>
          </button>
        </form>

        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {platforms.length > 0 && (
            <div className="rounded-lg border border-[#26262B] bg-[#0E0E10]/50 overflow-hidden">
              <button
                type="button"
                onClick={() => setShowChoices((v) => !v)}
                className="w-full flex items-center justify-between px-3.5 py-2.5 text-xs font-medium text-[#D4D4D8] hover:bg-[#1C1C20]/60 transition-colors"
              >
                <span>Platform status before import</span>
                {showChoices ? (
                  <ChevronDown className="h-3.5 w-3.5 text-[#71717A]" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5 text-[#71717A]" />
                )}
              </button>
              {showChoices && (
                <div className="px-3.5 pb-3.5">
                  <PlatformChoicesField
                    platforms={platforms}
                    choices={platformChoices}
                    onChange={(slug: PlatformSlug, next: PlatformChoiceItem) =>
                      setPlatformChoices((prev) => ({ ...prev, [slug]: next }))
                    }
                  />
                </div>
              )}
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
              {error}
            </div>
          )}

          {!loading && !error && hasSearched && repos.length === 0 && (
            <p className="py-10 text-center text-sm text-[#71717A]">No repositories found.</p>
          )}

          {repos.length > 0 && (
            <ul className="divide-y divide-[#26262B]">
              {repos.map((repo) => (
                <li
                  key={repo.id}
                  className="py-3.5 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#F4F4F5] truncate">{repo.name}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-[#71717A] tabular-nums">
                      <span>{repo.language || 'Code'}</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1">
                        <Star className="h-3 w-3" />
                        {repo.stargazersCount}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{formatShortDate(repo.updatedAt)}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={importingId === repo.id}
                    onClick={() => handleImport(repo)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#34343C] bg-[#1C1C20] hover:border-[#F4F4F5] px-3 py-1.5 text-xs font-medium text-[#F4F4F5] transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
                  >
                    {importingId === repo.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Download className="h-3.5 w-3.5" />
                    )}
                    <span>Import</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
