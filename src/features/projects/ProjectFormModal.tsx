import { useEffect, useState, type FormEvent, type ChangeEvent } from 'react';
import { Loader2, Plus, Trash2, Upload, X } from 'lucide-react';
import { apiRequest } from '../../shared/api.ts';
import type {
  Platform,
  PlatformChoiceItem,
  PlatformSlug,
  Project,
  ProjectScreenshot,
} from '../../shared/types.ts';
import { useToast } from '../../shared/components/Toast.tsx';
import { ImageWithFallback } from '../../shared/components/ImageWithFallback.tsx';
import { PlatformChoicesField, buildDefaultChoices } from './PlatformChoicesField.tsx';

function parseListInput(raw: string): string[] {
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export function ProjectFormModal({
  open,
  editingProject,
  onClose,
  onSaved,
}: {
  open: boolean;
  editingProject: Project | null;
  onClose: () => void;
  onSaved: (project: Project) => void;
}) {
  const { notify } = useToast();
  const [title, setTitle] = useState('');
  const [role, setRole] = useState('');
  const [shortDescription, setShortDescription] = useState('');
  const [detailedDescription, setDetailedDescription] = useState('');
  const [techStackText, setTechStackText] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [githubUrl, setGithubUrl] = useState('');
  const [liveUrl, setLiveUrl] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [isOngoing, setIsOngoing] = useState(false);
  const [achievementsText, setAchievementsText] = useState('');
  const [screenshots, setScreenshots] = useState<ProjectScreenshot[]>([]);
  const [newShotUrl, setNewShotUrl] = useState('');
  const [newShotCaption, setNewShotCaption] = useState('');
  const [platforms, setPlatforms] = useState<Platform[]>([]);
  const [platformChoices, setPlatformChoices] = useState<Record<string, PlatformChoiceItem>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editingProject) {
      setTitle(editingProject.title);
      setRole(editingProject.role);
      setShortDescription(editingProject.shortDescription);
      setDetailedDescription(editingProject.detailedDescription);
      setTechStackText(editingProject.techStack.join(', '));
      setTagsText(editingProject.tags.join(', '));
      setGithubUrl(editingProject.githubUrl);
      setLiveUrl(editingProject.liveUrl);
      setStartDate(editingProject.startDate);
      setEndDate(editingProject.endDate);
      setIsOngoing(editingProject.isOngoing);
      setAchievementsText(editingProject.keyAchievements.join('\n'));
      setScreenshots(editingProject.screenshots || []);
    } else {
      setTitle('');
      setRole('');
      setShortDescription('');
      setDetailedDescription('');
      setTechStackText('');
      setTagsText('');
      setGithubUrl('');
      setLiveUrl('');
      setStartDate('');
      setEndDate('');
      setIsOngoing(false);
      setAchievementsText('');
      setScreenshots([]);
    }
    setNewShotUrl('');
    setNewShotCaption('');

    if (!editingProject) {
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
    }
  }, [open, editingProject]);

  if (!open) return null;

  function addScreenshotUrl() {
    const clean = newShotUrl.trim();
    if (!clean) return;
    setScreenshots((prev) => [...prev, { url: clean, caption: newShotCaption.trim() }]);
    setNewShotUrl('');
    setNewShotCaption('');
  }

  function handleFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      notify('Choose an image file.', 'error');
      return;
    }
    if (file.size > 1_500_000) {
      notify('Max image size is 1.5 MB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (result) {
        setScreenshots((prev) => [...prev, { url: result, caption: file.name }]);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSaving(true);

    const payload = {
      title: title.trim(),
      role: role.trim(),
      shortDescription: shortDescription.trim(),
      detailedDescription: detailedDescription.trim(),
      techStack: parseListInput(techStackText),
      tags: parseListInput(tagsText),
      githubUrl: githubUrl.trim(),
      liveUrl: liveUrl.trim(),
      startDate: startDate.trim(),
      endDate: isOngoing ? '' : endDate.trim(),
      isOngoing,
      keyAchievements: achievementsText
        .split('\n')
        .map((line) => line.replace(/^[-*•]\s*/, '').trim())
        .filter(Boolean),
      screenshots,
    };

    const createPayload = {
      ...payload,
      platformChoices: Object.values(platformChoices),
    };

    try {
      const res = editingProject
        ? await apiRequest<{ project: Project }>(`/projects/${editingProject.id}`, {
            method: 'PUT',
            body: JSON.stringify(payload),
          })
        : await apiRequest<{ project: Project }>('/projects', {
            method: 'POST',
            body: JSON.stringify(createPayload),
          });
      notify(editingProject ? 'Project updated.' : 'Project created.', 'success');
      onSaved(res.project);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save project.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-form-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col rounded-xl bg-[#151518] border border-[#26262B] overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#26262B]">
          <h2 id="project-form-title" className="text-lg font-semibold text-[#F4F4F5]">
            {editingProject ? 'Edit project' : 'Add project'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-[#71717A] hover:text-[#F4F4F5] rounded-md"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {error && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-sm text-red-300">
              {error}
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-[#D4D4D8] mb-1.5">Title *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Project title"
                className="w-full rounded-lg border border-[#26262B] bg-[#0E0E10] px-3.5 py-2 text-sm text-[#F4F4F5] placeholder-[#71717A] focus:border-[#F4F4F5] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#D4D4D8] mb-1.5">Role</label>
              <input
                type="text"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="Full-Stack Developer"
                className="w-full rounded-lg border border-[#26262B] bg-[#0E0E10] px-3.5 py-2 text-sm text-[#F4F4F5] placeholder-[#71717A] focus:border-[#F4F4F5] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#D4D4D8] mb-1.5">Tags</label>
              <input
                type="text"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="Backend, SaaS"
                className="w-full rounded-lg border border-[#26262B] bg-[#0E0E10] px-3.5 py-2 text-sm text-[#F4F4F5] placeholder-[#71717A] focus:border-[#F4F4F5] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#D4D4D8] mb-1.5">Summary</label>
            <input
              type="text"
              maxLength={360}
              value={shortDescription}
              onChange={(e) => setShortDescription(e.target.value)}
              placeholder="Short one-line summary"
              className="w-full rounded-lg border border-[#26262B] bg-[#0E0E10] px-3.5 py-2 text-sm text-[#F4F4F5] placeholder-[#71717A] focus:border-[#F4F4F5] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[#D4D4D8] mb-1.5">Description</label>
            <textarea
              rows={4}
              value={detailedDescription}
              onChange={(e) => setDetailedDescription(e.target.value)}
              placeholder="Architecture, decisions, and outcomes"
              className="w-full rounded-lg border border-[#26262B] bg-[#0E0E10] px-3.5 py-2 text-sm text-[#F4F4F5] placeholder-[#71717A] focus:border-[#F4F4F5] focus:outline-none resize-y"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[#D4D4D8] mb-1.5">Tech stack</label>
            <input
              type="text"
              value={techStackText}
              onChange={(e) => setTechStackText(e.target.value)}
              placeholder="React, Node.js, MongoDB"
              className="w-full rounded-lg border border-[#26262B] bg-[#0E0E10] px-3.5 py-2 text-sm text-[#F4F4F5] placeholder-[#71717A] focus:border-[#F4F4F5] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[#D4D4D8] mb-1.5">Achievements</label>
            <textarea
              rows={3}
              value={achievementsText}
              onChange={(e) => setAchievementsText(e.target.value)}
              placeholder="One bullet per line"
              className="w-full rounded-lg border border-[#26262B] bg-[#0E0E10] px-3.5 py-2 text-sm text-[#F4F4F5] placeholder-[#71717A] focus:border-[#F4F4F5] focus:outline-none resize-y"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-[#D4D4D8] mb-1.5">GitHub URL</label>
              <input
                type="url"
                value={githubUrl}
                onChange={(e) => setGithubUrl(e.target.value)}
                placeholder="https://github.com/..."
                className="w-full rounded-lg border border-[#26262B] bg-[#0E0E10] px-3.5 py-2 text-sm text-[#F4F4F5] placeholder-[#71717A] focus:border-[#F4F4F5] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#D4D4D8] mb-1.5">Live URL</label>
              <input
                type="url"
                value={liveUrl}
                onChange={(e) => setLiveUrl(e.target.value)}
                placeholder="https://..."
                className="w-full rounded-lg border border-[#26262B] bg-[#0E0E10] px-3.5 py-2 text-sm text-[#F4F4F5] placeholder-[#71717A] focus:border-[#F4F4F5] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#D4D4D8] mb-1.5">Start</label>
              <input
                type="month"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-lg border border-[#26262B] bg-[#0E0E10] px-3.5 py-2 text-sm text-[#F4F4F5] focus:border-[#F4F4F5] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#D4D4D8] mb-1.5">End</label>
              <input
                type="month"
                value={endDate}
                disabled={isOngoing}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full rounded-lg border border-[#26262B] bg-[#0E0E10] px-3.5 py-2 text-sm text-[#F4F4F5] focus:border-[#F4F4F5] focus:outline-none disabled:opacity-45"
              />
              <label className="mt-2 inline-flex items-center gap-2 text-xs text-[#A1A1AA] cursor-pointer">
                <input
                  type="checkbox"
                  checked={isOngoing}
                  onChange={(e) => setIsOngoing(e.target.checked)}
                  className="accent-[#F4F4F5] rounded"
                />
                <span>Ongoing</span>
              </label>
            </div>
          </div>

          <div className="pt-2 border-t border-[#26262B]">
            <label className="block text-sm font-medium text-[#D4D4D8] mb-2">Screenshots</label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="url"
                value={newShotUrl}
                onChange={(e) => setNewShotUrl(e.target.value)}
                placeholder="Image URL"
                className="flex-1 rounded-lg border border-[#26262B] bg-[#0E0E10] px-3.5 py-2 text-sm text-[#F4F4F5] placeholder-[#71717A] focus:border-[#F4F4F5] focus:outline-none"
              />
              <input
                type="text"
                value={newShotCaption}
                onChange={(e) => setNewShotCaption(e.target.value)}
                placeholder="Caption"
                className="sm:w-32 rounded-lg border border-[#26262B] bg-[#0E0E10] px-3.5 py-2 text-sm text-[#F4F4F5] placeholder-[#71717A] focus:border-[#F4F4F5] focus:outline-none"
              />
              <button
                type="button"
                onClick={addScreenshotUrl}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#34343C] bg-[#1C1C20] hover:bg-[#242429] px-3.5 py-2 text-sm font-medium text-[#F4F4F5] whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                <span>Add</span>
              </button>
            </div>

            <div className="mt-2.5">
              <label className="inline-flex items-center gap-2 rounded-lg border border-dashed border-[#34343C] hover:border-[#F4F4F5]/60 px-3.5 py-2 text-xs font-medium text-[#D4D4D8] cursor-pointer transition-colors">
                <Upload className="h-3.5 w-3.5" />
                <span>Upload image</span>
                <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
              </label>
            </div>

            {screenshots.length > 0 && (
              <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-3">
                {screenshots.map((shot, idx) => (
                  <div
                    key={`${shot.url.slice(0, 24)}-${idx}`}
                    className="group relative rounded-lg overflow-hidden border border-[#26262B] bg-[#0E0E10]"
                  >
                    <ImageWithFallback
                      src={shot.url}
                      alt={shot.caption || `Screenshot ${idx + 1}`}
                      className="h-24 w-full object-cover"
                      fallbackTitle={shot.caption || 'Screenshot'}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setScreenshots((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label="Remove screenshot"
                      className="absolute top-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded bg-black/75 text-white hover:bg-red-600 transition-colors"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {!editingProject && platforms.length > 0 && (
            <PlatformChoicesField
              platforms={platforms}
              choices={platformChoices}
              onChange={(slug: PlatformSlug, next: PlatformChoiceItem) =>
                setPlatformChoices((prev) => ({ ...prev, [slug]: next }))
              }
            />
          )}

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#26262B]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-[#34343C] text-sm font-medium text-[#D4D4D8] hover:bg-[#1C1C20] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-[#F4F4F5] hover:bg-[#E4E4E7] px-5 py-2 text-sm font-semibold text-[#0E0E10] transition-colors disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{editingProject ? 'Save' : 'Create'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
