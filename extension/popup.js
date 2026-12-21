const loginView = document.getElementById('login-view');
const appView = document.getElementById('app-view');
const logoutBtn = document.getElementById('logout-btn');
const apiBaseInput = document.getElementById('api-base-input');
const emailInput = document.getElementById('email-input');
const passwordInput = document.getElementById('password-input');
const loginBtn = document.getElementById('login-btn');
const siteBar = document.getElementById('site-bar');
const duplicateCard = document.getElementById('duplicate-card');
const duplicateHeading = document.getElementById('duplicate-heading');
const duplicateMeta = document.getElementById('duplicate-meta');
const dupUpdateBtn = document.getElementById('dup-update-btn');
const dupCreateBtn = document.getElementById('dup-create-btn');
const dupSkipBtn = document.getElementById('dup-skip-btn');
const stagedCard = document.getElementById('staged-card');
const stagedTitle = document.getElementById('staged-title');
const autofillStagedBtn = document.getElementById('autofill-staged-btn');
const projectSelect = document.getElementById('project-select');
const platformSelect = document.getElementById('platform-select');
const autofillBtn = document.getElementById('autofill-btn');
const openBtn = document.getElementById('open-btn');
const importPlatformBtn = document.getElementById('import-platform-btn');
const markUpdatedBtn = document.getElementById('mark-updated-btn');
const statusMsg = document.getElementById('status-msg');

let cachedPlatforms = [];
let cachedStaged = null;
let pendingDuplicate = null; // { payload, existingMatch, confidence }

function setStatus(text, kind = '') {
  statusMsg.textContent = text;
  statusMsg.className = `status ${kind}`;
}

function sendMessage(msg) {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage(msg, (response) => {
      resolve(response || { ok: false, error: 'Extension worker unavailable.' });
    });
  });
}

async function getActiveTab() {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  return tabs[0] || null;
}

function renderSelectOptions(selectEl, items, valueKey, labelKey) {
  while (selectEl.firstChild) selectEl.removeChild(selectEl.firstChild);
  for (const item of items) {
    const opt = document.createElement('option');
    opt.value = item[valueKey];
    opt.textContent = item[labelKey];
    selectEl.appendChild(opt);
  }
}

function hideDuplicateCard() {
  pendingDuplicate = null;
  duplicateCard.classList.add('hidden');
}

function showDuplicateCard(payload, existingMatch, confidence, platformName) {
  pendingDuplicate = { payload, existingMatch, confidence };
  duplicateHeading.textContent = `Looks like ${existingMatch.title} already exists here.`;
  duplicateMeta.textContent = `Match: ${Math.round(confidence * 100)}% · ${platformName}`;
  duplicateCard.classList.remove('hidden');
}

async function runAutofillOnActiveTab(payload, skipDuplicateCheck = false) {
  const tab = await getActiveTab();
  if (!tab || !tab.id) {
    setStatus('No active tab.', 'error');
    return;
  }
  chrome.tabs.sendMessage(
    tab.id,
    { type: 'AUTOFILL_PROJECT', payload, skipDuplicateCheck },
    (response) => {
      if (chrome.runtime.lastError || !response) {
        setStatus('Open a supported job site and refresh.', 'error');
        return;
      }
      if (!response.ok) {
        setStatus(response.error || 'Autofill failed.', 'error');
        return;
      }
      if (response.duplicateFound && response.existingMatch) {
        showDuplicateCard(
          payload,
          response.existingMatch,
          response.confidence,
          response.platform
        );
        setStatus('Choose Update existing, Create new, or Skip.');
        return;
      }
      hideDuplicateCard();
      const filledCount = (response.filled || []).length;
      const sourceLabel = formatSourceLabel(response.source);
      if (filledCount === 0) {
        setStatus(`No inputs found on ${response.platform}.`, 'error');
      } else {
        setStatus(
          `Filled ${filledCount} field(s) (${sourceLabel}). Submit manually.`,
          'success'
        );
      }
    }
  );
}

function formatSourceLabel(source) {
  if (source === 'ai_cache' || source === 'ai_db_cache') return 'cached AI map';
  if (source === 'ai_mapped') return 'AI mapped';
  if (source === 'selectors_fallback') return 'selectors fallback';
  return 'autofilled';
}

async function loadWorkspace() {
  const res = await sendMessage({ type: 'LOAD_WORKSPACE' });
  if (!res.ok) {
    setStatus(res.error || 'Load failed.', 'error');
    return;
  }

  cachedPlatforms = res.platforms || [];
  cachedStaged = res.staged || null;

  renderSelectOptions(projectSelect, res.projects || [], 'id', 'title');
  renderSelectOptions(platformSelect, cachedPlatforms, 'slug', 'name');

  if (cachedStaged && cachedStaged.fields) {
    stagedTitle.textContent = `${cachedStaged.fields.title} · ${cachedStaged.platformName}`;
    stagedCard.classList.remove('hidden');
  } else {
    stagedCard.classList.add('hidden');
  }

  const tab = await getActiveTab();
  if (tab && tab.id) {
    chrome.tabs.sendMessage(tab.id, { type: 'DETECT_PLATFORM' }, (detect) => {
      if (chrome.runtime.lastError || !detect || !detect.platform) {
        siteBar.textContent = 'Open a supported job portal.';
      } else {
        siteBar.textContent = `Detected: ${detect.platform.name}`;
        platformSelect.value = detect.platform.slug;
      }
    });
  }
}

async function boot() {
  const res = await sendMessage({ type: 'GET_STATE' });
  const state = res.state || {};
  apiBaseInput.value = state.apiBase || 'http://localhost:3000';

  if (state.token && state.user) {
    loginView.classList.add('hidden');
    appView.classList.remove('hidden');
    logoutBtn.classList.remove('hidden');
    await loadWorkspace();
  } else {
    loginView.classList.remove('hidden');
    appView.classList.add('hidden');
    logoutBtn.classList.add('hidden');
  }
}

loginBtn.addEventListener('click', async () => {
  const apiBase = apiBaseInput.value.trim() || 'http://localhost:3000';
  const email = emailInput.value.trim();
  const password = passwordInput.value;
  if (!email || !password) {
    setStatus('Enter email and password.', 'error');
    return;
  }
  loginBtn.disabled = true;
  setStatus('Signing in...');
  const res = await sendMessage({ type: 'LOGIN', apiBase, email, password });
  loginBtn.disabled = false;
  if (!res.ok) {
    setStatus(res.error || 'Sign in failed.', 'error');
    return;
  }
  statusMsg.classList.add('hidden');
  await boot();
});

logoutBtn.addEventListener('click', async () => {
  await sendMessage({ type: 'LOGOUT' });
  hideDuplicateCard();
  statusMsg.classList.add('hidden');
  await boot();
});

autofillStagedBtn.addEventListener('click', async () => {
  if (!cachedStaged) return;
  await runAutofillOnActiveTab(cachedStaged, false);
});

autofillBtn.addEventListener('click', async () => {
  const projectId = projectSelect.value;
  const platformSlug = platformSelect.value;
  if (!projectId || !platformSlug) {
    setStatus('Choose project and platform.', 'error');
    return;
  }
  autofillBtn.disabled = true;
  const res = await sendMessage({
    type: 'PREPARE_PROJECT_PLATFORM',
    projectId,
    platformSlug,
  });
  autofillBtn.disabled = false;
  if (!res.ok) {
    setStatus(res.error || 'Failed to load copy.', 'error');
    return;
  }
  await runAutofillOnActiveTab(res.payload, false);
});

dupUpdateBtn.addEventListener('click', async () => {
  if (!pendingDuplicate) return;
  const { payload, existingMatch, confidence } = pendingDuplicate;
  const tab = await getActiveTab();
  if (!tab || !tab.id) return;
  dupUpdateBtn.disabled = true;
  chrome.tabs.sendMessage(
    tab.id,
    {
      type: 'OPEN_AND_AUTOFILL_EXISTING',
      payload,
      existingMatch,
      confidence,
    },
    (res) => {
      dupUpdateBtn.disabled = false;
      hideDuplicateCard();
      if (res && res.ok) {
        const sourceLabel = formatSourceLabel(res.source);
        setStatus(`Opened & filled (${sourceLabel}). Submit manually.`, 'success');
      } else {
        setStatus(res?.error || 'Could not open edit form.', 'error');
      }
    }
  );
});

dupCreateBtn.addEventListener('click', async () => {
  if (!pendingDuplicate) return;
  const { payload } = pendingDuplicate;
  hideDuplicateCard();
  await runAutofillOnActiveTab(payload, true);
});

dupSkipBtn.addEventListener('click', async () => {
  if (!pendingDuplicate) return;
  const { payload } = pendingDuplicate;
  const res = await sendMessage({
    type: 'SKIP_SYNC',
    projectId: payload.projectId,
    platformSlug: payload.platformSlug,
  });
  hideDuplicateCard();
  if (res.ok) setStatus('Marked as Skipped.', 'success');
  else setStatus(res.error || 'Failed to skip.', 'error');
});

importPlatformBtn.addEventListener('click', async () => {
  const tab = await getActiveTab();
  if (!tab || !tab.id) {
    setStatus('No active tab.', 'error');
    return;
  }
  importPlatformBtn.disabled = true;
  chrome.tabs.sendMessage(tab.id, { type: 'READ_PLATFORM_PROJECTS' }, async (scan) => {
    if (chrome.runtime.lastError || !scan || !scan.ok) {
      importPlatformBtn.disabled = false;
      setStatus(scan?.error || 'Open a supported projects page first.', 'error');
      return;
    }
    if (!scan.items || scan.items.length === 0) {
      importPlatformBtn.disabled = false;
      setStatus('No project cards found. Check listSelectors in selectors.js.', 'error');
      return;
    }
    const pushRes = await sendMessage({
      type: 'PUSH_IMPORT_SUGGESTIONS',
      platformSlug: scan.platformSlug,
      items: scan.items,
    });
    importPlatformBtn.disabled = false;
    if (pushRes.ok) {
      setStatus(
        `Sent ${pushRes.created.length} suggestion(s) to dashboard for review.`,
        'success'
      );
    } else {
      setStatus(pushRes.error || 'Failed to send suggestions.', 'error');
    }
  });
});

openBtn.addEventListener('click', () => {
  const slug = platformSelect.value;
  const match = cachedPlatforms.find((p) => p.slug === slug);
  if (match && match.editUrl) {
    chrome.tabs.create({ url: match.editUrl });
  }
});

markUpdatedBtn.addEventListener('click', async () => {
  const projectId = projectSelect.value;
  const platformSlug = platformSelect.value;
  if (!projectId || !platformSlug) return;
  markUpdatedBtn.disabled = true;
  const res = await sendMessage({ type: 'MARK_UPDATED', projectId, platformSlug });
  markUpdatedBtn.disabled = false;
  if (res.ok) setStatus('Marked Updated.', 'success');
  else setStatus(res.error || 'Update failed.', 'error');
});

boot();
