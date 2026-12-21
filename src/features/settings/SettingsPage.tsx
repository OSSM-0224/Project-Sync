import { useEffect, useState, type FormEvent } from 'react';
import { Check, Copy, Download, Loader2, Puzzle, Save } from 'lucide-react';
import { apiRequest, getAuthToken } from '../../shared/api.ts';
import type { ExtensionFileItem, Project, StagedExtensionPayload } from '../../shared/types.ts';
import { useAuth } from '../auth/AuthContext.tsx';
import { useToast } from '../../shared/components/Toast.tsx';

export function SettingsPage() {
  const { user, storageMode, updateUser } = useAuth();
  const { notify } = useToast();
  const [name, setName] = useState(user?.name || '');
  const [githubUsername, setGithubUsername] = useState(user?.githubUsername || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [extensionFiles, setExtensionFiles] = useState<ExtensionFileItem[]>([]);
  const [activeFile, setActiveFile] = useState<string>('selectors.js');
  const [stagedPayload, setStagedPayload] = useState<StagedExtensionPayload | null>(null);
  const [copiedFile, setCopiedFile] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    apiRequest<{ files: ExtensionFileItem[] }>('/extension/files')
      .then((res) => {
        setExtensionFiles(res.files);
        if (res.files.length > 0 && !res.files.some((f) => f.filename === 'selectors.js')) {
          setActiveFile(res.files[0].filename);
        }
      })
      .catch(() => {});

    apiRequest<{ payload: StagedExtensionPayload | null }>('/extension/staged')
      .then((res) => setStagedPayload(res.payload))
      .catch(() => {});
  }, []);

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await updateUser({ name: name.trim(), githubUsername: githubUsername.trim() });
      notify('Profile updated.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update profile.', 'error');
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleCopyFile(file: ExtensionFileItem) {
    try {
      await navigator.clipboard.writeText(file.content);
      setCopiedFile(file.filename);
      notify(`Copied ${file.filename}.`, 'success');
      window.setTimeout(() => setCopiedFile(null), 1800);
    } catch {
      notify('Clipboard blocked.', 'error');
    }
  }

  async function handleDownloadFile(filename: string) {
    try {
      const token = getAuthToken();
      const res = await fetch(`/api/extension/files/${encodeURIComponent(filename)}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error('Download failed.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename.split('/').pop() || filename;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      notify(`Failed to download ${filename}.`, 'error');
    }
  }

  async function handleExportBackup() {
    setExporting(true);
    try {
      const data = await apiRequest<{ projects: Project[] }>('/projects');
      const blob = new Blob([JSON.stringify(data.projects, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'projectsync-projects-backup.json';
      a.click();
      URL.revokeObjectURL(url);
      notify('Exported JSON.', 'success');
    } catch {
      notify('Export failed.', 'error');
    } finally {
      setExporting(false);
    }
  }

  const currentFile = extensionFiles.find((f) => f.filename === activeFile) || extensionFiles[0];

  return (
    <div className="space-y-6">
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 rounded-xl bg-[#151518] border border-[#26262B] p-6">
          <h2 className="text-base font-semibold text-[#F4F4F5]">Account</h2>
          <form onSubmit={handleSaveProfile} className="mt-4 space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-[#D4D4D8] mb-1.5">Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-lg border border-[#26262B] bg-[#0E0E10] px-3.5 py-2 text-sm text-[#F4F4F5] focus:border-[#F4F4F5] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#D4D4D8] mb-1.5">GitHub</label>
                <input
                  type="text"
                  value={githubUsername}
                  onChange={(e) => setGithubUsername(e.target.value)}
                  placeholder="username"
                  className="w-full rounded-lg border border-[#26262B] bg-[#0E0E10] px-3.5 py-2 text-sm text-[#F4F4F5] placeholder-[#71717A] focus:border-[#F4F4F5] focus:outline-none"
                />
              </div>
            </div>
            <div className="text-xs text-[#71717A]">
              {user?.email} · {storageMode === 'mongodb' ? 'MongoDB' : 'Local store'}
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingProfile}
                className="inline-flex items-center gap-2 rounded-lg bg-[#F4F4F5] hover:bg-[#E4E4E7] px-4 py-2 text-sm font-semibold text-[#0E0E10] transition-colors disabled:opacity-60"
              >
                {savingProfile ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                <span>Save</span>
              </button>
            </div>
          </form>
        </section>

        <section className="lg:col-span-5 rounded-xl bg-[#151518] border border-[#26262B] p-6 space-y-4">
          <h2 className="text-base font-semibold text-[#F4F4F5]">Staged payload</h2>
          {stagedPayload ? (
            <div className="space-y-1.5 text-xs">
              <p className="text-[#F4F4F5] font-medium">{stagedPayload.fields.title}</p>
              <p className="text-[#E4E4E7]">{stagedPayload.platformName}</p>
            </div>
          ) : (
            <p className="text-xs text-[#71717A]">None staged.</p>
          )}
          <div className="pt-3 border-t border-[#26262B]">
            <button
              type="button"
              disabled={exporting}
              onClick={handleExportBackup}
              className="inline-flex items-center gap-2 rounded-lg border border-[#34343C] bg-[#1C1C20] hover:border-[#F4F4F5]/60 px-3.5 py-2 text-xs font-medium text-[#F4F4F5]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{exporting ? 'Exporting...' : 'Export JSON'}</span>
            </button>
          </div>
        </section>
      </div>

      <section className="rounded-xl bg-[#151518] border border-[#26262B] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#26262B] flex items-center gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F4F4F5]/12 text-[#E4E4E7]">
            <Puzzle className="h-4 w-4" />
          </div>
          <h2 className="text-base font-semibold text-[#F4F4F5]">Chrome Extension</h2>
        </div>

        <div className="grid lg:grid-cols-12">
          <div className="lg:col-span-3 border-b lg:border-b-0 lg:border-r border-[#26262B] p-3 space-y-1">
            {extensionFiles.map((file) => (
              <button
                key={file.filename}
                type="button"
                onClick={() => setActiveFile(file.filename)}
                className={`w-full text-left px-3 py-2 rounded-md font-mono text-xs transition-colors ${
                  file.filename === currentFile?.filename
                    ? 'bg-[#F4F4F5]/12 text-[#E4E4E7]'
                    : 'text-[#A1A1AA] hover:bg-[#1C1C20] hover:text-[#F4F4F5]'
                }`}
              >
                {file.filename}
              </button>
            ))}
          </div>

          <div className="lg:col-span-9 flex flex-col min-w-0">
            {currentFile && (
              <>
                <div className="flex items-center justify-between gap-3 px-5 py-3 border-b border-[#26262B] bg-[#0E0E10]/50">
                  <span className="font-mono text-xs text-[#D4D4D8]">{currentFile.filename}</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopyFile(currentFile)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#34343C] px-2.5 py-1 text-xs text-[#D4D4D8] hover:text-white"
                    >
                      {copiedFile === currentFile.filename ? (
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>Copy</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadFile(currentFile.filename)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#34343C] px-2.5 py-1 text-xs text-[#D4D4D8] hover:text-white"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Download</span>
                    </button>
                  </div>
                </div>
                <pre className="p-5 overflow-x-auto max-h-[400px] text-xs font-mono leading-relaxed text-[#D4D4D8] bg-[#0E0E10]">
                  <code>{currentFile.content}</code>
                </pre>
              </>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
