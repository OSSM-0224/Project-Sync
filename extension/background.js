/**
 * ProjectSync Background Service Worker (Manifest V3)
 *
 * Uses chrome.storage.session so JWT tokens stay strictly in memory for the
 * browser session and are never persisted to plaintext disk storage.
 */

const DEFAULT_API_BASE = 'http://localhost:3000';
const FIELD_MAP_CACHE_KEY = 'aiFieldMapCache';

async function getLocalFieldMap(platformSlug) {
  const data = await chrome.storage.local.get([FIELD_MAP_CACHE_KEY]);
  const all = data[FIELD_MAP_CACHE_KEY] || {};
  const entry = all[platformSlug];
  if (entry && entry.mapping && typeof entry.mapping === 'object' && Object.keys(entry.mapping).length > 0) {
    return entry;
  }
  return null;
}

async function saveLocalFieldMap(platformSlug, entry) {
  const data = await chrome.storage.local.get([FIELD_MAP_CACHE_KEY]);
  const all = data[FIELD_MAP_CACHE_KEY] || {};
  all[platformSlug] = {
    mapping: entry.mapping,
    modelUsed: entry.modelUsed || 'gemini-helium',
    updatedAt: entry.updatedAt || new Date().toISOString(),
  };
  await chrome.storage.local.set({ [FIELD_MAP_CACHE_KEY]: all });
}

async function getSessionState() {
  const data = await chrome.storage.session.get(['apiBase', 'token', 'user', 'activeAutofill']);
  return {
    apiBase: data.apiBase || DEFAULT_API_BASE,
    token: data.token || null,
    user: data.user || null,
    activeAutofill: data.activeAutofill || null,
  };
}

async function apiFetch(path, options = {}) {
  const state = await getSessionState();
  const base = state.apiBase.replace(/\/+$/, '');
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  if (state.token) {
    headers.Authorization = `Bearer ${state.token}`;
  }
  const response = await fetch(`${base}/api${path}`, {
    ...options,
    headers,
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.error || `Request failed (${response.status})`);
  }
  return payload;
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  (async () => {
    try {
      if (message.type === 'GET_STATE') {
        const state = await getSessionState();
        sendResponse({ ok: true, state });
        return;
      }

      if (message.type === 'LOGIN') {
        const base = (message.apiBase || DEFAULT_API_BASE).replace(/\/+$/, '');
        const res = await fetch(`${base}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: message.email, password: message.password }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Login failed.');
        await chrome.storage.session.set({
          apiBase: base,
          token: data.token,
          user: data.user,
        });
        sendResponse({ ok: true, user: data.user });
        return;
      }

      if (message.type === 'LOGOUT') {
        await chrome.storage.session.remove(['token', 'user', 'activeAutofill']);
        sendResponse({ ok: true });
        return;
      }

      if (message.type === 'LOAD_WORKSPACE') {
        const [projectsRes, platformsRes, stagedRes] = await Promise.all([
          apiFetch('/projects'),
          apiFetch('/platforms'),
          apiFetch('/extension/staged'),
        ]);
        sendResponse({
          ok: true,
          projects: projectsRes.projects || [],
          platforms: platformsRes.platforms || [],
          staged: stagedRes.payload || null,
        });
        return;
      }

      if (message.type === 'PREPARE_PROJECT_PLATFORM') {
        const res = await apiFetch(
          `/extension/stage/${encodeURIComponent(message.projectId)}/${encodeURIComponent(message.platformSlug)}`,
          { method: 'POST' }
        );
        await chrome.storage.session.set({ activeAutofill: res.payload });
        sendResponse({ ok: true, payload: res.payload });
        return;
      }

      if (message.type === 'MARK_UPDATED') {
        await apiFetch(
          `/sync/${encodeURIComponent(message.projectId)}/${encodeURIComponent(message.platformSlug)}`,
          {
            method: 'PUT',
            body: JSON.stringify({
              status: 'updated',
              existsOnPlatform: true,
              ...(message.platformProjectTitle
                ? { platformProjectTitle: message.platformProjectTitle }
                : {}),
              ...(message.platformProjectUrl
                ? { platformProjectUrl: message.platformProjectUrl }
                : {}),
              ...(typeof message.matchConfidence === 'number'
                ? { matchConfidence: message.matchConfidence }
                : {}),
            }),
          }
        );
        sendResponse({ ok: true });
        return;
      }

      if (message.type === 'LINK_EXISTING_SYNC') {
        await apiFetch(
          `/sync/${encodeURIComponent(message.projectId)}/${encodeURIComponent(message.platformSlug)}`,
          {
            method: 'PUT',
            body: JSON.stringify({
              status: 'ready',
              existsOnPlatform: true,
              platformProjectTitle: message.platformProjectTitle || '',
              platformProjectUrl: message.platformProjectUrl || '',
              matchConfidence:
                typeof message.matchConfidence === 'number'
                  ? message.matchConfidence
                  : null,
            }),
          }
        );
        sendResponse({ ok: true });
        return;
      }

      if (message.type === 'SKIP_SYNC') {
        await apiFetch(
          `/sync/${encodeURIComponent(message.projectId)}/${encodeURIComponent(message.platformSlug)}`,
          {
            method: 'PUT',
            body: JSON.stringify({
              status: 'skipped',
              existsOnPlatform: false,
            }),
          }
        );
        sendResponse({ ok: true });
        return;
      }

      if (message.type === 'PUSH_IMPORT_SUGGESTIONS') {
        const res = await apiFetch('/import-suggestions', {
          method: 'POST',
          body: JSON.stringify({
            platformSlug: message.platformSlug,
            items: message.items,
          }),
        });
        sendResponse({ ok: true, created: res.created || [], skippedDuplicates: res.skippedDuplicates || 0 });
        return;
      }

      if (message.type === 'GET_AI_FIELD_MAP') {
        const slug = String(message.platformSlug || '').trim();
        if (!slug) {
          sendResponse({ ok: false, error: 'Missing platformSlug.' });
          return;
        }
        const localEntry = await getLocalFieldMap(slug);
        if (localEntry) {
          sendResponse({
            ok: true,
            source: 'chrome-storage',
            mapping: localEntry.mapping,
            modelUsed: localEntry.modelUsed,
            updatedAt: localEntry.updatedAt,
          });
          return;
        }
        const dbRes = await apiFetch(`/ai/map-fields/${encodeURIComponent(slug)}`);
        if (dbRes.mapping && Object.keys(dbRes.mapping).length > 0) {
          await saveLocalFieldMap(slug, dbRes);
          sendResponse({
            ok: true,
            source: 'db-cache',
            mapping: dbRes.mapping,
            modelUsed: dbRes.modelUsed,
            updatedAt: dbRes.updatedAt,
          });
          return;
        }
        sendResponse({ ok: true, source: 'none', mapping: null });
        return;
      }

      if (message.type === 'REQUEST_AI_FIELD_MAP') {
        const slug = String(message.platformSlug || '').trim();
        const fields = Array.isArray(message.fields) ? message.fields : [];
        if (!slug || fields.length === 0) {
          sendResponse({ ok: false, error: 'No form structure extracted.' });
          return;
        }
        const aiRes = await apiFetch('/ai/map-fields', {
          method: 'POST',
          body: JSON.stringify({
            platformSlug: slug,
            fields,
            forceRefresh: Boolean(message.forceRefresh),
          }),
        });
        if (aiRes.mapping && Object.keys(aiRes.mapping).length > 0) {
          await saveLocalFieldMap(slug, aiRes);
        }
        sendResponse({
          ok: true,
          mapping: aiRes.mapping || {},
          cached: Boolean(aiRes.cached),
          modelUsed: aiRes.modelUsed || 'gemini-helium',
          updatedAt: aiRes.updatedAt || null,
        });
        return;
      }

      sendResponse({ ok: false, error: 'Unknown message type.' });
    } catch (err) {
      sendResponse({ ok: false, error: err instanceof Error ? err.message : String(err) });
    }
  })();

  return true;
});
