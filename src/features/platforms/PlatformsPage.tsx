import { useEffect, useState } from 'react';
import { ExternalLink, Loader2, Save } from 'lucide-react';
import { apiRequest } from '../../shared/api.ts';
import type { Platform } from '../../shared/types.ts';
import { SafeLink } from '../../shared/components/SafeLink.tsx';
import { useToast } from '../../shared/components/Toast.tsx';

export function PlatformsPage() {
  const { notify } = useToast();
  const [platforms, setPlatforms] = useState<Platform[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSlug, setSelectedSlug] = useState<string>('');
  const [editUrl, setEditUrl] = useState('');
  const [tone, setTone] = useState('');
  const [titleLimit, setTitleLimit] = useState(100);
  const [descriptionLimit, setDescriptionLimit] = useState(1000);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiRequest<{ platforms: Platform[] }>('/platforms')
      .then((res) => {
        if (!active) return;
        setPlatforms(res.platforms);
        if (res.platforms.length > 0) {
          setSelectedSlug(res.platforms[0].slug);
        }
      })
      .catch((err) => {
        if (active) notify(err instanceof Error ? err.message : 'Failed to load platforms.', 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [notify]);

  const activePlatform = platforms.find((p) => p.slug === selectedSlug) || null;

  useEffect(() => {
    if (!activePlatform) return;
    setEditUrl(activePlatform.editUrl);
    setTone(activePlatform.tone);
    setTitleLimit(activePlatform.titleLimit);
    setDescriptionLimit(activePlatform.descriptionLimit);
  }, [activePlatform]);

  async function handleSave() {
    if (!activePlatform) return;
    setSaving(true);
    try {
      const res = await apiRequest<{ platform: Platform }>(`/platforms/${activePlatform.slug}`, {
        method: 'PUT',
        body: JSON.stringify({
          editUrl: editUrl.trim(),
          tone: tone.trim(),
          titleLimit: Number(titleLimit),
          descriptionLimit: Number(descriptionLimit),
        }),
      });
      setPlatforms((prev) =>
        prev.map((p) => (p.slug === res.platform.slug ? res.platform : p))
      );
      notify(`Saved ${res.platform.name}.`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save.', 'error');
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <div className="h-96 rounded-xl bg-[#151518] border border-[#26262B] animate-pulse" />;
  }

  return (
    <div className="grid lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-4 rounded-xl bg-[#151518] border border-[#26262B] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#26262B]">
          <h2 className="text-sm font-semibold text-[#F4F4F5]">Platforms</h2>
        </div>
        <ul className="divide-y divide-[#26262B]">
          {platforms.map((platform) => {
            const isSelected = platform.slug === selectedSlug;
            return (
              <li key={platform.slug}>
                <button
                  type="button"
                  onClick={() => setSelectedSlug(platform.slug)}
                  className={`w-full text-left px-5 py-3.5 transition-colors flex items-center justify-between gap-2 ${
                    isSelected
                      ? 'bg-[#F4F4F5]/10 text-[#E4E4E7]'
                      : 'text-[#F4F4F5] hover:bg-[#1C1C20]/70'
                  }`}
                >
                  <span className="font-medium text-sm">{platform.name}</span>
                  <span className="font-mono text-[11px] text-[#71717A] tabular-nums">
                    {platform.descriptionLimit} chars
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {activePlatform && (
        <section className="lg:col-span-8 rounded-xl bg-[#151518] border border-[#26262B] p-6 space-y-5">
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#26262B]">
            <h2 className="font-display text-xl font-semibold text-[#F4F4F5]">
              {activePlatform.name}
            </h2>
            <SafeLink
              href={activePlatform.editUrl}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#34343C] bg-[#1C1C20] hover:border-[#F4F4F5]/60 px-3.5 py-2 text-xs font-medium text-[#F4F4F5] whitespace-nowrap"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Open</span>
            </SafeLink>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-[#D4D4D8] mb-1.5">
                Edit URL
              </label>
              <input
                type="url"
                value={editUrl}
                onChange={(e) => setEditUrl(e.target.value)}
                className="w-full rounded-lg border border-[#26262B] bg-[#0E0E10] px-3.5 py-2 text-sm text-[#F4F4F5] focus:border-[#F4F4F5] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#D4D4D8] mb-1.5">
                Tone
              </label>
              <textarea
                rows={2}
                value={tone}
                onChange={(e) => setTone(e.target.value)}
                className="w-full rounded-lg border border-[#26262B] bg-[#0E0E10] px-3.5 py-2 text-sm text-[#F4F4F5] focus:border-[#F4F4F5] focus:outline-none resize-y"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-[#D4D4D8] mb-1.5">
                  Title limit
                </label>
                <input
                  type="number"
                  min={20}
                  max={300}
                  value={titleLimit}
                  onChange={(e) => setTitleLimit(Number(e.target.value))}
                  className="w-full rounded-lg border border-[#26262B] bg-[#0E0E10] px-3.5 py-2 font-mono text-sm text-[#F4F4F5] tabular-nums focus:border-[#F4F4F5] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#D4D4D8] mb-1.5">
                  Description limit
                </label>
                <input
                  type="number"
                  min={100}
                  max={5000}
                  value={descriptionLimit}
                  onChange={(e) => setDescriptionLimit(Number(e.target.value))}
                  className="w-full rounded-lg border border-[#26262B] bg-[#0E0E10] px-3.5 py-2 font-mono text-sm text-[#F4F4F5] tabular-nums focus:border-[#F4F4F5] focus:outline-none"
                />
              </div>
            </div>

            <div className="pt-2">
              <h3 className="text-sm font-semibold text-[#F4F4F5] mb-2.5">Field mapping</h3>
              <div className="overflow-x-auto rounded-lg border border-[#26262B]">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#0E0E10] border-b border-[#26262B] text-[#A1A1AA]">
                      <th className="px-4 py-2.5 font-medium">Field</th>
                      <th className="px-4 py-2.5 font-medium">{activePlatform.name}</th>
                      <th className="px-4 py-2.5 font-medium text-right">Max</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#26262B]">
                    {activePlatform.fieldMapping.map((entry, idx) => (
                      <tr key={`${entry.sourceField}-${idx}`}>
                        <td className="px-4 py-2.5 font-mono text-[#D4D4D8]">
                          {entry.sourceField}
                        </td>
                        <td className="px-4 py-2.5 text-[#F4F4F5]">{entry.platformLabel}</td>
                        <td className="px-4 py-2.5 text-right font-mono text-[#A1A1AA] tabular-nums">
                          {entry.maxChars ?? '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex justify-end pt-3 border-t border-[#26262B]">
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="inline-flex items-center gap-2 rounded-lg bg-[#F4F4F5] hover:bg-[#E4E4E7] px-4 py-2 text-sm font-semibold text-[#0E0E10] transition-colors disabled:opacity-60"
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                <span>Save</span>
              </button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
