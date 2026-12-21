import { useState } from 'react';
import { FolderPlus } from 'lucide-react';
import { AuthProvider, useAuth } from './features/auth/AuthContext.tsx';
import { AuthPage } from './features/auth/AuthPage.tsx';
import { ToastProvider } from './shared/components/Toast.tsx';
import { Sidebar } from './shared/components/Sidebar.tsx';
import { TopBar } from './shared/components/TopBar.tsx';
import { DashboardPage } from './features/dashboard/DashboardPage.tsx';
import { ProjectsPage } from './features/projects/ProjectsPage.tsx';
import { ProjectDetailPage } from './features/projects/ProjectDetailPage.tsx';
import { ProjectFormModal } from './features/projects/ProjectFormModal.tsx';
import { GitHubImportModal } from './features/projects/GitHubImportModal.tsx';
import { PlatformsPage } from './features/platforms/PlatformsPage.tsx';
import { SyncMatrixPage } from './features/sync/SyncMatrixPage.tsx';
import { SettingsPage } from './features/settings/SettingsPage.tsx';
import type { NavSection, PlatformSlug, Project } from './shared/types.ts';

function WorkspaceShell() {
  const { user, logout } = useAuth();
  const [section, setSection] = useState<NavSection>('dashboard');
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [initialPlatform, setInitialPlatform] = useState<PlatformSlug | undefined>(undefined);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [githubOpen, setGithubOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  if (!user) {
    return <AuthPage />;
  }

  function triggerRefresh() {
    setRefreshKey((k) => k + 1);
  }

  function openAddProject() {
    setEditingProject(null);
    setFormOpen(true);
  }

  function openEditProject(project: Project) {
    setEditingProject(project);
    setFormOpen(true);
  }

  function handleNavigate(next: NavSection) {
    setSection(next);
    setSelectedProjectId(null);
    setInitialPlatform(undefined);
  }

  function handleSelectProject(projectId: string, platformSlug?: PlatformSlug) {
    setSection('projects');
    setSelectedProjectId(projectId);
    setInitialPlatform(platformSlug);
  }

  const breadcrumbs = (() => {
    if (section === 'projects' && selectedProjectId) {
      return [
        { label: 'Projects', onClick: () => handleNavigate('projects') },
        { label: 'Workspace' },
      ];
    }
    const labels: Record<NavSection, string> = {
      dashboard: 'Dashboard',
      projects: 'Projects',
      platforms: 'Platforms',
      sync: 'Sync Status',
      settings: 'Settings',
    };
    return [{ label: labels[section] }];
  })();

  return (
    <div className="min-h-screen flex bg-[#0E0E10] text-[#F4F4F5]">
      <Sidebar
        active={section}
        onNavigate={handleNavigate}
        user={user}
        onLogout={logout}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          breadcrumbs={breadcrumbs}
          onOpenMenu={() => setMobileMenuOpen(true)}
          action={
            <button
              type="button"
              onClick={openAddProject}
              className="inline-flex items-center gap-2 rounded-lg bg-[#F4F4F5] hover:bg-[#E4E4E7] px-3.5 py-2 text-sm font-semibold text-[#0E0E10] transition-colors whitespace-nowrap shrink-0"
            >
              <FolderPlus className="h-4 w-4" />
              <span className="hidden sm:inline">Add Project</span>
            </button>
          }
        />

        <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {section === 'dashboard' && (
            <DashboardPage
              refreshKey={refreshKey}
              onAddProject={openAddProject}
              onOpenGitHubImport={() => setGithubOpen(true)}
              onSelectProject={(id) => handleSelectProject(id)}
              onNavigate={handleNavigate}
            />
          )}

          {section === 'projects' && !selectedProjectId && (
            <ProjectsPage
              refreshKey={refreshKey}
              onAddProject={openAddProject}
              onEditProject={openEditProject}
              onOpenGitHubImport={() => setGithubOpen(true)}
              onSelectProject={(id) => handleSelectProject(id)}
              onMutated={triggerRefresh}
            />
          )}

          {section === 'projects' && selectedProjectId && (
            <ProjectDetailPage
              projectId={selectedProjectId}
              initialPlatform={initialPlatform}
              refreshKey={refreshKey}
              onBack={() => setSelectedProjectId(null)}
              onEditProject={openEditProject}
              onMutated={triggerRefresh}
            />
          )}

          {section === 'platforms' && <PlatformsPage />}

          {section === 'sync' && (
            <SyncMatrixPage
              refreshKey={refreshKey}
              onSelectProjectPlatform={(id, slug) => handleSelectProject(id, slug)}
              onAddProject={openAddProject}
              onMutated={triggerRefresh}
            />
          )}

          {section === 'settings' && <SettingsPage />}
        </main>
      </div>

      <ProjectFormModal
        open={formOpen}
        editingProject={editingProject}
        onClose={() => setFormOpen(false)}
        onSaved={(project) => {
          triggerRefresh();
          if (!editingProject) {
            handleSelectProject(project.id);
          }
        }}
      />

      <GitHubImportModal
        open={githubOpen}
        onClose={() => setGithubOpen(false)}
        onImported={(project) => {
          triggerRefresh();
          setGithubOpen(false);
          handleSelectProject(project.id);
        }}
      />
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <WorkspaceShell />
      </AuthProvider>
    </ToastProvider>
  );
}
