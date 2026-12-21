import type { Platform, PlatformChoiceItem, PlatformChoiceValue, PlatformSlug } from '../../shared/types.ts';

export function buildDefaultChoices(platforms: Platform[]): Record<PlatformSlug, PlatformChoiceItem> {
  const map = {} as Record<PlatformSlug, PlatformChoiceItem>;
  for (const p of platforms) {
    map[p.slug] = {
      platformSlug: p.slug,
      choice: 'not_added',
      platformProjectTitle: '',
      platformProjectUrl: '',
    };
  }
  return map;
}

export function PlatformChoicesField({
  platforms,
  choices,
  onChange,
}: {
  platforms: Platform[];
  choices: Record<string, PlatformChoiceItem>;
  onChange: (slug: PlatformSlug, next: PlatformChoiceItem) => void;
}) {
  if (platforms.length === 0) return null;

  return (
    <div className="pt-2 border-t border-[#26262B] space-y-2.5">
      <div className="flex items-center justify-between">
        <label className="text-sm font-medium text-[#D4D4D8]">Platform status</label>
        <span className="text-[11px] text-[#71717A]">Per platform</span>
      </div>
      <div className="divide-y divide-[#26262B] rounded-lg border border-[#26262B] bg-[#0E0E10]">
        {platforms.map((platform) => {
          const item: PlatformChoiceItem = choices[platform.slug] || {
            platformSlug: platform.slug,
            choice: 'not_added',
            platformProjectTitle: '',
            platformProjectUrl: '',
          };

          const setChoice = (choice: PlatformChoiceValue) =>
            onChange(platform.slug, { ...item, choice });

          return (
            <div key={platform.slug} className="p-3 space-y-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#F4F4F5]">{platform.name}</span>
                <select
                  aria-label={`Status on ${platform.name}`}
                  value={item.choice}
                  onChange={(e) => setChoice(e.target.value as PlatformChoiceValue)}
                  className="rounded-md border border-[#26262B] bg-[#151518] px-2.5 py-1.5 text-xs text-[#F4F4F5] focus:border-[#F4F4F5] focus:outline-none"
                >
                  <option value="not_added">Not added yet</option>
                  <option value="exists">Already on platform (link)</option>
                  <option value="skip">Skip</option>
                </select>
              </div>
              {item.choice === 'exists' && (
                <div className="grid sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={item.platformProjectTitle}
                    onChange={(e) =>
                      onChange(platform.slug, {
                        ...item,
                        platformProjectTitle: e.target.value,
                      })
                    }
                    placeholder="Existing title on platform"
                    className="rounded-md border border-[#26262B] bg-[#151518] px-2.5 py-1.5 text-xs text-[#F4F4F5] placeholder-[#71717A] focus:border-[#F4F4F5] focus:outline-none"
                  />
                  <input
                    type="url"
                    value={item.platformProjectUrl}
                    onChange={(e) =>
                      onChange(platform.slug, {
                        ...item,
                        platformProjectUrl: e.target.value,
                      })
                    }
                    placeholder="Existing URL (optional)"
                    className="rounded-md border border-[#26262B] bg-[#151518] px-2.5 py-1.5 text-xs text-[#F4F4F5] placeholder-[#71717A] focus:border-[#F4F4F5] focus:outline-none"
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
