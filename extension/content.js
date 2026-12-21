/**
 * ProjectSync Content Script
 *
 * - AI-Assisted Autofill extracts ONLY form structure (labels, input types,
 *   placeholders, names/ids). Never sends full HTML or pre-filled personal data.
 *   Reuses cached mapping per platform; re-calls AI only if a mapped field is
 *   missing or autofill fails. Falls back to selectors.js if AI fails.
 * - Reads ONLY titles of existing projects on the platform page for Fuse.js fuzzy matching
 *   (threshold ~0.3) against dashboard projects, surfacing a suggestion popup:
 *   "Looks like <title> already exists here. Update existing / Create new / Skip"
 * - "Update existing" clicks that entry's Edit button and autofills the edit form.
 * - "Import existing projects from platform" reads titles + descriptions for user review.
 * - Never stores portal passwords, never bypasses captchas, never auto-submits.
 */

(function () {
  if (window.__PROJECTSYNC_LOADED__) return;
  window.__PROJECTSYNC_LOADED__ = true;

  let promptBannerEl = null;

  function detectPlatform() {
    const registry = globalThis.PROJECTSYNC_SELECTORS || {};
    const host = window.location.hostname.toLowerCase();
    for (const [slug, config] of Object.entries(registry)) {
      if ((config.hostPatterns || []).some((pattern) => host.includes(pattern))) {
        return { slug, config };
      }
    }
    return null;
  }

  function isVisible(el) {
    if (!el) return false;
    const style = window.getComputedStyle(el);
    return style.display !== 'none' && style.visibility !== 'hidden' && el.offsetParent !== null;
  }

  function queryFirstWithin(root, selectorList) {
    if (!Array.isArray(selectorList)) return null;
    for (const sel of selectorList) {
      try {
        const el = root.querySelector(sel);
        if (el) return el;
      } catch {
        // Ignore invalid selector
      }
    }
    return null;
  }

  function queryAllCards(selectorList) {
    if (!Array.isArray(selectorList)) return [];
    for (const sel of selectorList) {
      try {
        const nodes = Array.from(document.querySelectorAll(sel));
        if (nodes.length > 0) return nodes;
      } catch {
        // Ignore invalid selector
      }
    }
    return [];
  }

  function findFirstInput(selectorList) {
    if (!Array.isArray(selectorList)) return null;
    for (const sel of selectorList) {
      try {
        const candidates = document.querySelectorAll(sel);
        for (const el of candidates) {
          if (isVisible(el) && !el.disabled && !el.readOnly) {
            return el;
          }
        }
      } catch {
        // Ignore invalid selector
      }
    }
    return null;
  }

  function setNativeValue(element, value) {
    const text = String(value ?? '');
    const proto =
      element.tagName === 'TEXTAREA'
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype;
    const descriptor = Object.getOwnPropertyDescriptor(proto, 'value');
    if (descriptor && descriptor.set) {
      descriptor.set.call(element, text);
    } else {
      element.value = text;
    }
    element.dispatchEvent(new Event('input', { bubbles: true }));
    element.dispatchEvent(new Event('change', { bubbles: true }));
    element.dispatchEvent(new Event('blur', { bubbles: true }));
  }

  function setCheckboxValue(element, checked) {
    const desired = Boolean(checked);
    if (element.checked !== desired) {
      element.click();
      element.checked = desired;
      element.dispatchEvent(new Event('input', { bubbles: true }));
      element.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }

  function sendRuntimeMessage(message) {
    return new Promise((resolve) => {
      try {
        chrome.runtime.sendMessage(message, (response) => {
          if (chrome.runtime.lastError) {
            resolve({ ok: false, error: chrome.runtime.lastError.message });
          } else {
            resolve(response || { ok: false, error: 'No response from background worker.' });
          }
        });
      } catch (err) {
        resolve({ ok: false, error: err instanceof Error ? err.message : String(err) });
      }
    });
  }

  function cleanLabelText(raw) {
    return String(raw || '')
      .replace(/\s+/g, ' ')
      .replace(/[*:\u00a0]+$/g, '')
      .trim()
      .slice(0, 160);
  }

  function getStaticTextWithoutControls(el) {
    if (!el) return '';
    const clone = el.cloneNode(true);
    clone.querySelectorAll('input, textarea, select, option, script, style').forEach((n) => n.remove());
    return cleanLabelText(clone.textContent || '');
  }

  function findLabelForElement(el) {
    if (el.id) {
      try {
        const linked = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
        if (linked) {
          const text = getStaticTextWithoutControls(linked);
          if (text) return text;
        }
      } catch {
        // Ignore invalid CSS.escape
      }
    }
    const parentLabel = el.closest('label');
    if (parentLabel) {
      const text = getStaticTextWithoutControls(parentLabel);
      if (text) return text;
    }
    const labelledBy = el.getAttribute('aria-labelledby');
    if (labelledBy) {
      const parts = labelledBy
        .split(/\s+/)
        .map((id) => getStaticTextWithoutControls(document.getElementById(id)))
        .filter(Boolean);
      if (parts.length > 0) return parts.join(' ').slice(0, 160);
    }
    return '';
  }

  function slugifyMeta(text) {
    return String(text || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 60);
  }

  /**
   * Privacy-safe extractor: gathers ONLY form structure metadata
   * (labels, input types, placeholders, names, ids, aria-labels).
   * NEVER reads or returns element values, defaultValues, option values, or HTML.
   */
  function extractFormStructure() {
    const blockedTypes = new Set([
      'password',
      'hidden',
      'file',
      'submit',
      'button',
      'reset',
      'image',
      'radio',
    ]);
    const sensitivePattern = /password|passwd|otp|captcha|cvv|ssn|card.?num|credit.?card|secret/i;

    const candidates = document.querySelectorAll('input, textarea, select');
    const fields = [];
    const elementMap = new Map();
    const seenIds = new Set();
    let idxCounter = 0;

    for (const el of candidates) {
      if (fields.length >= 60) break;
      if (!isVisible(el) || el.disabled || el.readOnly) continue;

      const tag = el.tagName.toLowerCase();
      const type = (el.getAttribute('type') || (tag === 'input' ? 'text' : tag)).toLowerCase();
      if (blockedTypes.has(type)) continue;

      const rawId = (el.getAttribute('id') || '').trim().slice(0, 120);
      const rawName = (el.getAttribute('name') || '').trim().slice(0, 120);
      const rawPlaceholder = (el.getAttribute('placeholder') || '').trim().slice(0, 160);
      const rawAria = (el.getAttribute('aria-label') || '').trim().slice(0, 160);
      const rawLabel = findLabelForElement(el);

      if (
        sensitivePattern.test(rawId) ||
        sensitivePattern.test(rawName) ||
        sensitivePattern.test(rawLabel) ||
        sensitivePattern.test(rawAria)
      ) {
        continue;
      }

      let baseIdentifier = '';
      if (rawId) baseIdentifier = `id:${rawId}`;
      else if (rawName) baseIdentifier = `name:${rawName}`;
      else if (rawAria) baseIdentifier = `aria:${slugifyMeta(rawAria)}`;
      else if (rawLabel) baseIdentifier = `label:${slugifyMeta(rawLabel)}`;
      else if (rawPlaceholder) baseIdentifier = `ph:${slugifyMeta(rawPlaceholder)}`;
      else baseIdentifier = `idx:${tag}:${type}:${idxCounter}`;

      let identifier = baseIdentifier;
      if (seenIds.has(identifier)) {
        identifier = `${baseIdentifier}_${idxCounter}`;
      }
      idxCounter += 1;
      seenIds.add(identifier);

      elementMap.set(identifier, el);

      const entry = { identifier, tag, type };
      if (rawName) entry.name = rawName;
      if (rawId) entry.id = rawId;
      if (rawPlaceholder) entry.placeholder = rawPlaceholder;
      if (rawLabel) entry.label = rawLabel;
      if (rawAria) entry.ariaLabel = rawAria;

      fields.push(entry);
    }

    return { fields, elementMap };
  }

  function formatProjectValue(fieldName, fieldsObj) {
    if (!fieldsObj) return '';
    if (fieldName === 'keyAchievements') {
      const list = Array.isArray(fieldsObj.keyAchievements) ? fieldsObj.keyAchievements : [];
      return list.filter(Boolean).join('\n• ');
    }
    if (fieldName === 'isOngoing') {
      return Boolean(fieldsObj.isOngoing);
    }
    return fieldsObj[fieldName] ?? '';
  }

  function fillWithMapping(mapping, payload) {
    const { elementMap } = extractFormStructure();
    const filled = [];
    const missingSelectors = [];

    for (const [fieldIdentifier, projectFieldName] of Object.entries(mapping || {})) {
      const el = elementMap.get(fieldIdentifier);
      if (!el) {
        missingSelectors.push(fieldIdentifier);
        continue;
      }

      const value = formatProjectValue(projectFieldName, payload.fields);
      if (el.tagName === 'INPUT' && (el.getAttribute('type') || '').toLowerCase() === 'checkbox') {
        setCheckboxValue(el, Boolean(value));
        filled.push(projectFieldName);
        continue;
      }

      if (value === undefined || value === null || value === '') {
        continue;
      }

      setNativeValue(el, value);
      filled.push(projectFieldName);
    }

    return { filled, missingSelectors };
  }

  async function runSmartAutofill(slug, config, payload) {
    let shouldForceRefresh = false;
    let aiError = '';

    // 1. Reuse cached mapping per platform (chrome.storage.local -> DB cache).
    const cachedRes = await sendRuntimeMessage({ type: 'GET_AI_FIELD_MAP', platformSlug: slug });
    if (
      cachedRes &&
      cachedRes.ok &&
      cachedRes.mapping &&
      Object.keys(cachedRes.mapping).length > 0
    ) {
      const attempt = fillWithMapping(cachedRes.mapping, payload);
      if (attempt.filled.length > 0 && attempt.missingSelectors.length === 0) {
        return {
          ok: true,
          platform: config.name,
          source: cachedRes.source === 'chrome-storage' ? 'ai_cache' : 'ai_db_cache',
          filled: attempt.filled,
          missed: [],
        };
      }
      // Re-call AI only if autofill failed or a mapped field was not found.
      shouldForceRefresh = true;
    }

    // 2. Extract ONLY form structure (no HTML, no values) and request AI field mapping.
    const { fields } = extractFormStructure();
    if (fields.length > 0) {
      const aiRes = await sendRuntimeMessage({
        type: 'REQUEST_AI_FIELD_MAP',
        platformSlug: slug,
        fields,
        forceRefresh: shouldForceRefresh,
      });

      if (aiRes && aiRes.ok && aiRes.mapping && Object.keys(aiRes.mapping).length > 0) {
        const attempt = fillWithMapping(aiRes.mapping, payload);
        if (attempt.filled.length > 0) {
          return {
            ok: true,
            platform: config.name,
            source: aiRes.cached ? 'ai_db_cache' : 'ai_mapped',
            filled: attempt.filled,
            missed: attempt.missingSelectors,
          };
        }
        aiError = 'AI mapping found no fillable inputs.';
      } else {
        aiError = aiRes?.error || 'AI mapping unavailable.';
      }
    } else {
      aiError = 'No form inputs detected.';
    }

    // 3. Fallback to selectors.js when AI mapping fails or produces no matches.
    const fallback = fillFormFields(config, payload);
    return {
      ok: true,
      platform: config.name,
      source: 'selectors_fallback',
      aiError,
      filled: fallback.filled,
      missed: fallback.missed,
    };
  }

  /**
   * Reads ONLY project titles (plus card index & optional URL for edit routing).
   */
  function readExistingTitles(config) {
    const listCfg = config.listSelectors || {};
    const cards = queryAllCards(listCfg.cards);
    const items = [];
    const seen = new Set();

    cards.forEach((card, index) => {
      const titleEl = queryFirstWithin(card, listCfg.title);
      const title = (titleEl?.textContent || '').replace(/\s+/g, ' ').trim();
      if (!title || title.length < 2) return;
      const key = title.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);

      const linkEl = queryFirstWithin(card, listCfg.link);
      const url = linkEl && linkEl.href && /^https?:\/\//i.test(linkEl.href) ? linkEl.href : '';
      items.push({ index, title, url });
    });

    return items;
  }

  /**
   * Reads titles + descriptions + optional links for user-reviewed platform import.
   */
  function readPlatformProjects(config) {
    const listCfg = config.listSelectors || {};
    const cards = queryAllCards(listCfg.cards);
    const items = [];
    const seen = new Set();

    cards.forEach((card) => {
      const titleEl = queryFirstWithin(card, listCfg.title);
      const title = (titleEl?.textContent || '').replace(/\s+/g, ' ').trim();
      if (!title || title.length < 2) return;
      const key = title.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);

      const descEl = queryFirstWithin(card, listCfg.description);
      const description = (descEl?.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 3500);
      const linkEl = queryFirstWithin(card, listCfg.link);
      const platformProjectUrl =
        linkEl && linkEl.href && /^https?:\/\//i.test(linkEl.href) ? linkEl.href : '';

      items.push({ title, description, platformProjectUrl });
    });

    return items;
  }

  function fuzzyMatchExisting(targetTitle, existingItems) {
    if (!targetTitle || !existingItems.length || typeof globalThis.Fuse !== 'function') {
      return null;
    }
    const fuse = new globalThis.Fuse(existingItems, {
      keys: ['title'],
      includeScore: true,
      threshold: 0.3,
      ignoreLocation: true,
    });
    const hits = fuse.search(targetTitle.trim());
    if (!hits.length) return null;
    const best = hits[0];
    const confidence = Math.max(0, Math.min(1, Number((1 - (best.score ?? 1)).toFixed(2))));
    return {
      match: best.item,
      confidence,
    };
  }

  function fillFormFields(config, payload) {
    const filled = [];
    const missed = [];

    for (const [fieldKey, selectorList] of Object.entries(config.fields || {})) {
      const value = payload.fields[fieldKey];
      if (value === undefined || value === null || value === '') continue;
      const input = findFirstInput(selectorList);
      if (input) {
        setNativeValue(input, value);
        filled.push(fieldKey);
      } else {
        missed.push(fieldKey);
      }
    }

    return { filled, missed };
  }

  function waitForFormInputs(config, timeoutMs = 5500) {
    const allSelectors = Object.values(config.fields || {}).flat();
    return new Promise((resolve) => {
      if (findFirstInput(allSelectors)) {
        resolve(true);
        return;
      }
      const start = Date.now();
      const timer = setInterval(() => {
        if (findFirstInput(allSelectors)) {
          clearInterval(timer);
          resolve(true);
        } else if (Date.now() - start > timeoutMs) {
          clearInterval(timer);
          resolve(false);
        }
      }, 200);
    });
  }

  async function openEditAndAutofill(slug, config, payload, existingMatch, confidence) {
    const listCfg = config.listSelectors || {};
    const cards = queryAllCards(listCfg.cards);
    const card =
      cards[existingMatch.index] ||
      cards.find((c) => {
        const t = queryFirstWithin(c, listCfg.title)?.textContent?.trim().toLowerCase();
        return t === existingMatch.title.toLowerCase();
      });

    if (card) {
      const editBtn = queryFirstWithin(card, listCfg.editButton);
      if (editBtn) {
        editBtn.click();
      }
    }

    const ready = await waitForFormInputs(config, 5500);
    if (!ready) {
      return {
        ok: false,
        error: `Could not detect edit form after clicking edit for "${existingMatch.title}". Open the edit modal manually and try again.`,
      };
    }

    const result = await runSmartAutofill(slug, config, payload);
    const meta = {
      platformProjectTitle: existingMatch.title,
      platformProjectUrl: existingMatch.url || '',
      matchConfidence: confidence,
    };
    chrome.runtime.sendMessage({
      type: 'LINK_EXISTING_SYNC',
      projectId: payload.projectId,
      platformSlug: payload.platformSlug,
      ...meta,
    });
    attachSubmitWatcher(config, payload, meta);
    return { ...result, mode: 'updated_existing' };
  }

  function removeBanner() {
    if (promptBannerEl && promptBannerEl.parentNode) {
      promptBannerEl.parentNode.removeChild(promptBannerEl);
      promptBannerEl = null;
    }
  }

  function createBannerShell() {
    removeBanner();
    const banner = document.createElement('div');
    banner.style.position = 'fixed';
    banner.style.bottom = '20px';
    banner.style.right = '20px';
    banner.style.zIndex = '2147483647';
    banner.style.background = '#151518';
    banner.style.color = '#F4F4F5';
    banner.style.border = '1px solid #34343C';
    banner.style.borderRadius = '10px';
    banner.style.padding = '14px 16px';
    banner.style.boxShadow = '0 12px 32px rgba(0,0,0,0.5)';
    banner.style.fontFamily = 'system-ui, -apple-system, sans-serif';
    banner.style.fontSize = '13px';
    banner.style.maxWidth = '340px';
    return banner;
  }

  function styleButton(btn, variant) {
    btn.style.padding = '6px 10px';
    btn.style.borderRadius = '6px';
    btn.style.fontSize = '12px';
    btn.style.fontWeight = '600';
    btn.style.cursor = 'pointer';
    if (variant === 'primary') {
      btn.style.border = 'none';
      btn.style.background = '#F4F4F5';
      btn.style.color = '#0E0E10';
    } else if (variant === 'ghost') {
      btn.style.border = '1px solid #34343C';
      btn.style.background = 'transparent';
      btn.style.color = '#D4D4D8';
    } else {
      btn.style.border = '1px solid #26262B';
      btn.style.background = '#1C1C20';
      btn.style.color = '#A1A1AA';
    }
  }

  function showDuplicateBanner(slug, config, payload, existingMatch, confidence) {
    const banner = createBannerShell();

    const title = document.createElement('div');
    title.style.fontWeight = '600';
    title.style.marginBottom = '4px';
    title.textContent = `Looks like "${existingMatch.title}" already exists here.`;

    const meta = document.createElement('div');
    meta.style.color = '#A1A1AA';
    meta.style.fontSize = '12px';
    meta.style.marginBottom = '12px';
    meta.textContent = `Match: ${Math.round(confidence * 100)}% · ${config.name}`;

    const row = document.createElement('div');
    row.style.display = 'flex';
    row.style.gap = '6px';
    row.style.flexWrap = 'wrap';

    const updateBtn = document.createElement('button');
    updateBtn.textContent = 'Update existing';
    styleButton(updateBtn, 'primary');
    updateBtn.addEventListener('click', async () => {
      updateBtn.disabled = true;
      updateBtn.textContent = 'Opening...';
      await openEditAndAutofill(slug, config, payload, existingMatch, confidence);
      removeBanner();
    });

    const createBtn = document.createElement('button');
    createBtn.textContent = 'Create new';
    styleButton(createBtn, 'ghost');
    createBtn.addEventListener('click', async () => {
      createBtn.disabled = true;
      createBtn.textContent = 'Filling...';
      await runSmartAutofill(slug, config, payload);
      attachSubmitWatcher(config, payload, null);
      removeBanner();
    });

    const skipBtn = document.createElement('button');
    skipBtn.textContent = 'Skip';
    styleButton(skipBtn, 'muted');
    skipBtn.addEventListener('click', () => {
      chrome.runtime.sendMessage({
        type: 'SKIP_SYNC',
        projectId: payload.projectId,
        platformSlug: payload.platformSlug,
      });
      removeBanner();
    });

    row.appendChild(updateBtn);
    row.appendChild(createBtn);
    row.appendChild(skipBtn);
    banner.appendChild(title);
    banner.appendChild(meta);
    banner.appendChild(row);
    document.body.appendChild(banner);
    promptBannerEl = banner;
  }

  function showMarkUpdatedPrompt(payload, meta) {
    const banner = createBannerShell();

    const title = document.createElement('div');
    title.style.fontWeight = '600';
    title.style.marginBottom = '4px';
    title.textContent = 'Mark as updated?';

    const desc = document.createElement('div');
    desc.style.color = '#A1A1AA';
    desc.style.marginBottom = '10px';
    desc.textContent = `${payload.fields.title} · ${payload.platformName}`;

    const row = document.createElement('div');
    row.style.display = 'flex';
    row.style.gap = '8px';
    row.style.justifyContent = 'flex-end';

    const dismissBtn = document.createElement('button');
    dismissBtn.textContent = 'Dismiss';
    styleButton(dismissBtn, 'ghost');
    dismissBtn.addEventListener('click', removeBanner);

    const confirmBtn = document.createElement('button');
    confirmBtn.textContent = 'Mark updated';
    styleButton(confirmBtn, 'primary');
    confirmBtn.addEventListener('click', () => {
      confirmBtn.disabled = true;
      confirmBtn.textContent = 'Saving...';
      chrome.runtime.sendMessage(
        {
          type: 'MARK_UPDATED',
          projectId: payload.projectId,
          platformSlug: payload.platformSlug,
          ...(meta || {}),
        },
        (resp) => {
          if (resp && resp.ok) {
            confirmBtn.textContent = 'Updated';
            setTimeout(removeBanner, 900);
          } else {
            confirmBtn.disabled = false;
            confirmBtn.textContent = 'Retry';
          }
        }
      );
    });

    row.appendChild(dismissBtn);
    row.appendChild(confirmBtn);
    banner.appendChild(title);
    banner.appendChild(desc);
    banner.appendChild(row);
    document.body.appendChild(banner);
    promptBannerEl = banner;
  }

  function attachSubmitWatcher(config, payload, meta) {
    const selectors = config.submitSelectors || ['button[type="submit"]'];
    const handleManualClick = () => {
      setTimeout(() => showMarkUpdatedPrompt(payload, meta), 600);
    };

    for (const sel of selectors) {
      try {
        const buttons = document.querySelectorAll(sel);
        for (const btn of buttons) {
          if (!btn.dataset.projectsyncWatched) {
            btn.dataset.projectsyncWatched = '1';
            btn.addEventListener('click', handleManualClick, { once: true });
          }
        }
      } catch {
        // Ignore invalid selector
      }
    }
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    const detected = detectPlatform();

    if (message.type === 'DETECT_PLATFORM') {
      sendResponse({
        ok: true,
        platform: detected ? { slug: detected.slug, name: detected.config.name } : null,
      });
      return;
    }

    if (message.type === 'READ_EXISTING_TITLES') {
      if (!detected) {
        sendResponse({ ok: false, error: 'Unsupported site.' });
        return;
      }
      const existing = readExistingTitles(detected.config);
      const bestMatch = message.targetTitle
        ? fuzzyMatchExisting(message.targetTitle, existing)
        : null;
      sendResponse({
        ok: true,
        platform: detected.config.name,
        platformSlug: detected.slug,
        titles: existing,
        bestMatch,
      });
      return;
    }

    if (message.type === 'READ_PLATFORM_PROJECTS') {
      if (!detected) {
        sendResponse({ ok: false, error: 'Unsupported site.' });
        return;
      }
      const items = readPlatformProjects(detected.config);
      sendResponse({
        ok: true,
        platform: detected.config.name,
        platformSlug: detected.slug,
        items,
      });
      return;
    }

    if (message.type === 'OPEN_AND_AUTOFILL_EXISTING') {
      if (!detected) {
        sendResponse({ ok: false, error: 'Unsupported site.' });
        return;
      }
      openEditAndAutofill(
        detected.slug,
        detected.config,
        message.payload,
        message.existingMatch,
        message.confidence
      ).then(sendResponse);
      return true;
    }

    if (message.type === 'AUTOFILL_PROJECT') {
      if (!detected) {
        sendResponse({ ok: false, error: 'Current site is not in selectors.js.' });
        return;
      }
      const payload = message.payload;
      if (!payload || !payload.fields) {
        sendResponse({ ok: false, error: 'No project payload provided.' });
        return;
      }

      // Check existing project titles on the page with Fuse.js before filling (unless user chose Create new).
      if (!message.skipDuplicateCheck) {
        const existing = readExistingTitles(detected.config);
        const dup = fuzzyMatchExisting(payload.fields.title, existing);
        if (dup) {
          showDuplicateBanner(detected.slug, detected.config, payload, dup.match, dup.confidence);
          sendResponse({
            ok: true,
            duplicateFound: true,
            platform: detected.config.name,
            existingMatch: dup.match,
            confidence: dup.confidence,
          });
          return;
        }
      }

      runSmartAutofill(detected.slug, detected.config, payload).then((result) => {
        attachSubmitWatcher(detected.config, payload, null);
        sendResponse({
          ...result,
          duplicateFound: false,
        });
      });
      return true;
    }
  });
})();
