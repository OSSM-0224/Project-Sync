import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Github,
  Loader2,
  Pencil,
  Save,
  Send,
  Wand2,
} from 'lucide-react';
import { apiRequest, formatShortDate } from '../../shared/api.ts';
import type {
  Platform,
  PlatformContent,
  PlatformSlug,
  Project,
  SyncState,
  SyncStatus,
} from '../../shared/types.ts';
import { StatusBadge } from '../../shared/components/StatusBadge.tsx';
import { SafeLink } from '../../shared/components/SafeLink.tsx';
import { ImageWithFallback } from '../../shared/components/ImageWithFallback.tsx';
import { useToast } from '../../shared/components/Toast.tsx';

interface ProjectDetailResponse {
  project: Project;
  platforms: Platform[];
  contents: PlatformContent[];
  syncs: SyncStatus[];
}

export function ProjectDetailPage({
  projectId,
  initialPlatform,
  refreshKey,
  onBack,
  onEditProject,
  onMutated,
}: {
  projectId: string;
  initialPlatform?: PlatformSlug;
  refreshKey: number;
  onBack: () => void;
  onEditProject: (project: Project) => void;
  onMutated: () => void;
}) {
  const { notify } = useToast();
  const [data, setData] = useState<ProjectDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeSlug, setActiveSlug] = useState<PlatformSlug>(initialPlatform || 'naukri');

  const [draftTitle, setDraftTitle] = useState('');
  const [draftDescription, setDraftDescription] = useState('');
  const [draftHighlights, setDraftHighlights] = useState('');
  const [draftTech, setDraftTech] = useState('');
  const [draftModel, setDraftModel] = useState('manual');

  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [staging, setStaging] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [aiError, setAiError] = useState('');

  const [existsOnPlatform, setExistsOnPlatform] = useState(false);
  const [platformProjectTitle, setPlatformProjectTitle] = useState('');
  const [platformProjectUrl, setPlatformProjectUrl] = useState('');
  const [savingLink, setSavingLink] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiRequest<ProjectDetailResponse>(`/projects/${projectId}`)
      .then((res) => {
        if (!active) return;
        setData(res);
      })
      .catch((err) => {
        if (active) notify(err instanceof Error ? err.message : 'Failed to load project.', 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [projectId, refreshKey, notify]);

  const activePlatform = useMemo(
    () => data?.platforms.find((p) => p.slug === activeSlug) || data?.platforms[0] || null,
    [data, activeSlug]
  );

  const activeContent = useMemo(
    () => data?.contents.find((c) => c.platformSlug === activePlatform?.slug) || null,
    [data, activePlatform]
  );

  const activeSync = useMemo(
    () => data?.syncs.find((s) => s.platformSlug === activePlatform?.slug) || null,
    [data, activePlatform]
  );

  useEffect(() => {
    if (!data || !activePlatform) return;
    setAiError('');
    if (activeContent) {
      setDraftTitle(activeContent.generatedTitle);
      setDraftDescription(activeContent.generatedDescription);
      setDraftHighlights(activeContent.generatedHighlights.join('\n'));
      setDraftTech(activeContent.techStackText);
      setDraftModel(activeContent.modelUsed);
    } else {
      setDraftTitle(data.project.title);
      setDraftDescription(data.project.detailedDescription || data.project.shortDescription);
      setDraftHighlights(data.project.keyAchievements.join('\n'));
      setDraftTech(data.project.techStack.join(', '));
      setDraftModel('source');
    }
    setExistsOnPlatform(Boolean(activeSync?.existsOnPlatform));
    setPlatformProjectTitle(activeSync?.platformProjectTitle || '');
    setPlatformProjectUrl(activeSync?.platformProjectUrl || '');
  }, [data, activePlatform, activeContent, activeSync]);

  async function copyText(key: string, value: string, label: string) {
    if (!value) {
      notify(`Nothing to copy for ${label}.`, 'info');
      return;
    }
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      notify(`Copied ${label}.`, 'success');
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      notify('Clipboard blocked.', 'error');
    }
  }

  async function handleGenerate() {
    if (!activePlatform) return;
    setAiError('');
    setGenerating(true);
    try {
      const res = await apiRequest<{
        generated: {
          generatedTitle: string;
          generatedDescription: string;
          generatedHighlights: string[];
          techStackText: string;
          modelUsed: string;
        };
      }>(`/ai/generate/${projectId}/${activePlatform.slug}`, {
        method: 'POST',
      });
      setDraftTitle(res.generated.generatedTitle);
      setDraftDescription(res.generated.generatedDescription);
      setDraftHighlights(res.generated.generatedHighlights.join('\n'));
      setDraftTech(res.generated.techStackText);
      setDraftModel(res.generated.modelUsed);
      notify(`Generated ${activePlatform.name} copy.`, 'success');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'AI generation failed.';
      setAiError(message);
      notify(message, 'error');
    } finally {
      setGenerating(false);
    }
  }

  async function handleSaveDraft() {
    if (!activePlatform) return;
    setSaving(true);
    try {
      await apiRequest(`/content/${projectId}/${activePlatform.slug}`, {
        method: 'PUT',
        body: JSON.stringify({
          generatedTitle: draftTitle,
          generatedDescription: draftDescription,
          generatedHighlights: draftHighlights
            .split('\n')
            .map((h) => h.replace(/^[-*•]\s*/, '').trim())
            .filter(Boolean),
          techStackText: draftTech,
          modelUsed: draftModel === 'source' ? 'manual' : draftModel,
        }),
      });
      notify(`Saved ${activePlatform.name} draft.`, 'success');
      const updated = await apiRequest<ProjectDetailResponse>(`/projects/${projectId}`);
      setData(updated);
      onMutated();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save draft.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleStageForExtension() {
    if (!activePlatform) return;
    setStaging(true);
    try {
      const res = await apiRequest<{ payload: unknown }>(
        `/extension/stage/${projectId}/${activePlatform.slug}`,
        { method: 'POST' }
      );
      window.postMessage(
        { type: 'PROJECTSYNC_STAGED_PAYLOAD', payload: res.payload },
        window.location.origin
      );
      notify(`Staged for ${activePlatform.name}.`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not stage data.', 'error');
    } finally {
      setStaging(false);
    }
  }

  async function handleSetStatus(status: SyncState) {
    if (!activePlatform) return;
    setUpdatingStatus(true);
    try {
      await apiRequest(`/sync/${projectId}/${activePlatform.slug}`, {
        method: 'PUT',
        body: JSON.stringify({ status }),
      });
      notify(`Marked ${status.replace('_', ' ')}.`, 'success');
      const updated = await apiRequest<ProjectDetailResponse>(`/projects/${projectId}`);
      setData(updated);
      onMutated();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not update status.', 'error');
    } finally {
      setUpdatingStatus(false);
    }
  }

  async function handleSaveLink() {
    if (!activePlatform) return;
    setSavingLink(true);
    try {
      await apiRequest(`/sync/${projectId}/${activePlatform.slug}`, {
        method: 'PUT',
        body: JSON.stringify({
          status: activeSync?.status || 'pending',
          existsOnPlatform,
          platformProjectTitle: platformProjectTitle.trim(),
          platformProjectUrl: platformProjectUrl.trim(),
        }),
      });
      notify(`Saved ${activePlatform.name} link.`, 'success');
      const updated = await apiRequest<ProjectDetailResponse>(`/projects/${projectId}`);
      setData(updated);
      onMutated();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not save link.', 'error');
    } finally {
      setSavingLink(false);
    }
  }

  if (loading || !data || !activePlatform) {
    return (
      <div className="space-y-4">
        <div className="h-24 rounded-xl bg-[#151518] border border-[#26262B] animate-pulse" />
        <div className="h-96 rounded-xl bg-[#151518] border border-[#26262B] animate-pulse" />
      </div>
    );
  }

  const { project, platforms, syncs } = data;
  const currentStatus: SyncState = activeSync?.status || 'pending';
  const descLen = draftDescription.length;
  const titleLen = draftTitle.length;
  const descOverLimit = descLen > activePlatform.descriptionLimit;
  const titleOverLimit = titleLen > activePlatform.titleLimit;

  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-[#151518] border border-[#26262B] p-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F5] mb-3"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Projects</span>
            </button>
            <h1 className="font-display text-2xl font-semibold text-[#F4F4F5] tracking-tight">
              {project.title}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#71717A]">
              <span>{project.role || 'Developer'}</span>
              {project.startDate && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {formatShortDate(project.startDate)} –{' '}
                    {project.isOngoing
                      ? 'Present'
                      : project.endDate
                      ? formatShortDate(project.endDate)
                      : 'N/A'}
                  </span>
                </>
              )}
              {project.techStack.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{project.techStack.join(', ')}</span>
                </>
              )}
            </div>
            {(project.githubUrl || project.liveUrl) && (
              <div className="mt-3 flex flex-wrap items-center gap-4 text-xs">
                {project.githubUrl && (
                  <SafeLink
                    href={project.githubUrl}
                    className="inline-flex items-center gap-1.5 text-[#D4D4D8] hover:text-[#E4E4E7]"
                  >
                    <Github className="h-3.5 w-3.5" />
                    <span>GitHub</span>
                  </SafeLink>
                )}
                {project.liveUrl && (
                  <SafeLink
                    href={project.liveUrl}
                    className="inline-flex items-center gap-1.5 text-[#D4D4D8] hover:text-[#E4E4E7]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>Live</span>
                  </SafeLink>
                )}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => onEditProject(project)}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#34343C] bg-[#1C1C20] hover:border-[#F4F4F5]/60 px-3.5 py-2 text-sm font-medium text-[#F4F4F5] whitespace-nowrap shrink-0"
          >
            <Pencil className="h-3.5 w-3.5" />
            <span>Edit</span>
          </button>
        </div>

        {project.screenshots.length > 0 && (
          <div className="mt-5 pt-5 border-t border-[#26262B] grid grid-cols-2 sm:grid-cols-4 gap-3">
            {project.screenshots.map((shot, i) => (
              <div
                key={`${shot.url.slice(0, 20)}-${i}`}
                className="rounded-lg overflow-hidden border border-[#26262B] bg-[#0E0E10]"
              >
                <ImageWithFallback
                  src={shot.url}
                  alt={shot.caption || `Screenshot ${i + 1}`}
                  className="h-24 w-full object-cover"
                  fallbackTitle={shot.caption || 'Screenshot'}
                />
                {shot.caption && (
                  <p className="px-2 py-1 text-[11px] text-[#A1A1AA] truncate">{shot.caption}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {platforms.map((platform) => {
          const entry = syncs.find((s) => s.platformSlug === platform.slug);
          const isActive = platform.slug === activePlatform.slug;
          return (
            <button
              key={platform.slug}
              type="button"
              onClick={() => setActiveSlug(platform.slug)}
              className={`flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                isActive
                  ? 'border-[#F4F4F5] bg-[#F4F4F5]/12 text-[#E4E4E7]'
                  : 'border-[#26262B] bg-[#151518] text-[#A1A1AA] hover:text-[#F4F4F5] hover:border-[#34343C]'
              }`}
            >
              <span>{platform.name}</span>
              <span
                className={`text-[11px] font-mono ${
                  entry?.status === 'updated'
                    ? 'text-emerald-400'
                    : entry?.status === 'ready'
                    ? 'text-sky-400'
                    : entry?.status === 'needs_update'
                    ? 'text-amber-400'
                    : 'text-[#71717A]'
                }`}
              >
                {entry?.status === 'updated'
                  ? 'Updated'
                  : entry?.status === 'ready'
                  ? 'Ready'
                  : entry?.status === 'needs_update'
                  ? 'Outdated'
                  : entry?.status === 'skipped'
                  ? 'Skipped'
                  : 'Pending'}
              </span>
            </button>
          );
        })}
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-8 rounded-xl bg-[#151518] border border-[#26262B] p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#26262B]">
            <div className="flex items-center gap-3 flex-wrap">
              <h2 className="text-lg font-semibold text-[#F4F4F5]">{activePlatform.name}</h2>
              <StatusBadge status={currentStatus} compact />
            </div>
            <button
              type="button"
              disabled={generating}
              onClick={handleGenerate}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#F4F4F5] hover:bg-[#E4E4E7] px-4 py-2 text-sm font-semibold text-[#0E0E10] transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              {generating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Generating...</span>
                </>
              ) : (
                <>
                  <Wand2 className="h-4 w-4" />
                  <span>Generate</span>
                </>
              )}
            </button>
          </div>

          {aiError && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
              {aiError}
            </div>
          )}

          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label className="text-sm font-medium text-[#D4D4D8]">Title</label>
              <div className="flex items-center gap-3">
                <span
                  className={`font-mono text-xs tabular-nums ${
                    titleOverLimit ? 'text-red-400' : 'text-[#71717A]'
                  }`}
                >
                  {titleLen}/{activePlatform.titleLimit}
                </span>
                <button
                  type="button"
                  onClick={() => copyText('title', draftTitle, 'title')}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F5]"
                >
                  {copiedKey === 'title' ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>Copy</span>
                </button>
              </div>
            </div>
            <input
              type="text"
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              className="w-full rounded-lg border border-[#26262B] bg-[#0E0E10] px-3.5 py-2 text-sm text-[#F4F4F5] focus:border-[#F4F4F5] focus:outline-none"
            />
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label className="text-sm font-medium text-[#D4D4D8]">Description</label>
              <div className="flex items-center gap-3">
                <span
                  className={`font-mono text-xs tabular-nums ${
                    descOverLimit ? 'text-red-400' : 'text-[#71717A]'
                  }`}
                >
                  {descLen}/{activePlatform.descriptionLimit}
                </span>
                <button
                  type="button"
                  onClick={() => copyText('desc', draftDescription, 'description')}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F5]"
                >
                  {copiedKey === 'desc' ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>Copy</span>
                </button>
              </div>
            </div>
            <textarea
              rows={7}
              value={draftDescription}
              onChange={(e) => setDraftDescription(e.target.value)}
              className="w-full rounded-lg border border-[#26262B] bg-[#0E0E10] px-3.5 py-2.5 text-sm leading-relaxed text-[#F4F4F5] focus:border-[#F4F4F5] focus:outline-none resize-y"
            />
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label className="text-sm font-medium text-[#D4D4D8]">Tech stack</label>
              <button
                type="button"
                onClick={() => copyText('tech', draftTech, 'tech stack')}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F5]"
              >
                {copiedKey === 'tech' ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>Copy</span>
              </button>
            </div>
            <input
              type="text"
              value={draftTech}
              onChange={(e) => setDraftTech(e.target.value)}
              className="w-full rounded-lg border border-[#26262B] bg-[#0E0E10] px-3.5 py-2 text-sm text-[#F4F4F5] focus:border-[#F4F4F5] focus:outline-none"
            />
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label className="text-sm font-medium text-[#D4D4D8]">Highlights</label>
              <button
                type="button"
                onClick={() => copyText('highlights', draftHighlights, 'highlights')}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F5]"
              >
                {copiedKey === 'highlights' ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>Copy</span>
              </button>
            </div>
            <textarea
              rows={3}
              value={draftHighlights}
              onChange={(e) => setDraftHighlights(e.target.value)}
              className="w-full rounded-lg border border-[#26262B] bg-[#0E0E10] px-3.5 py-2 text-sm text-[#F4F4F5] focus:border-[#F4F4F5] focus:outline-none resize-y"
            />
          </div>

          <div className="flex items-center justify-between gap-3 pt-4 border-t border-[#26262B]">
            <p className="text-xs text-[#71717A]">
              {activeContent ? `Saved ${formatShortDate(activeContent.updatedAt)}` : 'Unsaved draft'}
            </p>
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveDraft}
              className="inline-flex items-center gap-2 rounded-lg bg-[#1C1C20] border border-[#34343C] hover:border-[#F4F4F5] px-4 py-2 text-sm font-medium text-[#F4F4F5] transition-colors disabled:opacity-60"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              <span>Save</span>
            </button>
          </div>
        </section>

        <aside className="lg:col-span-4 space-y-5">
          <div className="rounded-xl bg-[#151518] border border-[#26262B] p-5 space-y-3">
            <h3 className="text-sm font-semibold text-[#F4F4F5]">Actions</h3>

            <button
              type="button"
              disabled={staging}
              onClick={handleStageForExtension}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#F4F4F5] hover:bg-[#E4E4E7] px-4 py-2.5 text-sm font-semibold text-[#0E0E10] transition-colors disabled:opacity-60"
            >
              {staging ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              <span>Send to extension</span>
            </button>

            <SafeLink
              href={activePlatform.editUrl}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-[#34343C] bg-[#1C1C20] hover:border-[#F4F4F5]/60 px-4 py-2.5 text-sm font-medium text-[#F4F4F5] transition-colors"
            >
              <ExternalLink className="h-4 w-4" />
              <span>Open {activePlatform.name}</span>
            </SafeLink>

            <button
              type="button"
              disabled={updatingStatus || currentStatus === 'updated'}
              onClick={() => handleSetStatus('updated')}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 px-4 py-2.5 text-sm font-medium text-emerald-400 transition-colors disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{currentStatus === 'updated' ? 'Updated' : 'Mark as updated'}</span>
            </button>

            <div className="pt-2 border-t border-[#26262B]">
              <label className="block text-xs text-[#A1A1AA] mb-1.5">Status</label>
              <select
                value={currentStatus}
                disabled={updatingStatus}
                onChange={(e) => handleSetStatus(e.target.value as SyncState)}
                className="w-full rounded-lg border border-[#26262B] bg-[#0E0E10] px-3 py-2 text-xs text-[#F4F4F5] focus:border-[#F4F4F5] focus:outline-none"
              >
                <option value="pending">Pending</option>
                <option value="ready">Ready</option>
                <option value="updated">Updated</option>
                <option value="needs_update">Needs Update</option>
                <option value="skipped">Skipped</option>
              </select>
            </div>
          </div>

          <div className="rounded-xl bg-[#151518] border border-[#26262B] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#F4F4F5]">Platform link</h3>
              {activeSync?.matchConfidence !== null && activeSync?.matchConfidence !== undefined && (
                <span className="font-mono text-[11px] text-amber-400 tabular-nums">
                  {Math.round(activeSync.matchConfidence * 100)}% match
                </span>
              )}
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-[#D4D4D8] cursor-pointer">
              <input
                type="checkbox"
                checked={existsOnPlatform}
                onChange={(e) => setExistsOnPlatform(e.target.checked)}
                className="accent-[#F4F4F5] rounded"
              />
              <span>Already on {activePlatform.name}</span>
            </label>
            <input
              type="text"
              value={platformProjectTitle}
              onChange={(e) => setPlatformProjectTitle(e.target.value)}
              placeholder="Title on platform"
              className="w-full rounded-lg border border-[#26262B] bg-[#0E0E10] px-3 py-2 text-xs text-[#F4F4F5] placeholder-[#71717A] focus:border-[#F4F4F5] focus:outline-none"
            />
            <input
              type="url"
              value={platformProjectUrl}
              onChange={(e) => setPlatformProjectUrl(e.target.value)}
              placeholder="Project URL (optional)"
              className="w-full rounded-lg border border-[#26262B] bg-[#0E0E10] px-3 py-2 text-xs text-[#F4F4F5] placeholder-[#71717A] focus:border-[#F4F4F5] focus:outline-none"
            />
            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="text-[11px] text-[#71717A] truncate">
                {activeSync?.lastSyncedAt ? `Synced ${formatShortDate(activeSync.lastSyncedAt)}` : 'Not synced'}
              </span>
              <button
                type="button"
                disabled={savingLink}
                onClick={handleSaveLink}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#34343C] bg-[#1C1C20] hover:border-[#F4F4F5]/60 px-3 py-1.5 text-xs font-medium text-[#F4F4F5] disabled:opacity-60"
              >
                {savingLink ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />}
                <span>Save link</span>
              </button>
            </div>
          </div>

          <div className="rounded-xl bg-[#151518] border border-[#26262B] p-5 space-y-2">
            <h3 className="text-sm font-semibold text-[#F4F4F5]">Fields</h3>
            {[
              { key: 'role', label: 'Role', value: project.role },
              { key: 'github', label: 'GitHub', value: project.githubUrl },
              { key: 'live', label: 'Live URL', value: project.liveUrl },
              { key: 'start', label: 'Start', value: project.startDate },
              { key: 'end', label: 'End', value: project.isOngoing ? 'Present' : project.endDate },
            ].map((item) => (
              <div
                key={item.key}
                className="flex items-center justify-between gap-3 py-1.5 text-xs border-b border-[#26262B] last:border-b-0"
              >
                <div className="min-w-0">
                  <p className="text-[#71717A]">{item.label}</p>
                  <p className="text-[#D4D4D8] truncate">{item.value || '—'}</p>
                </div>
                {item.value && (
                  <button
                    type="button"
                    onClick={() => copyText(item.key, item.value, item.label)}
                    className="shrink-0 text-[#A1A1AA] hover:text-[#F4F4F5]"
                    aria-label={`Copy ${item.label}`}
                  >
                    {copiedKey === item.key ? (
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                )}
              </div>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
