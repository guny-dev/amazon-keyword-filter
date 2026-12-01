(() => {
  const HIDDEN = 'akf-hidden';
  const CARD_SELECTORS = [
    'div[data-component-type="s-search-result"]',
    '[data-asin].s-result-item',
    '.s-result-item[data-asin]'
  ];

  let enabled = true;
  let mode = 'standard';
  let revealAll = false;
  let scheduled = false;
  let statusNode;
  let previousUrl = location.href;
  let previousQuery = '';

  function getQuery() {
    const params = new URLSearchParams(location.search);
    let query = params.get('k') || params.get('keywords') || params.get('field-keywords') || '';
    if (!query) {
      const input = document.querySelector('#twotabsearchtextbox, input[name="field-keywords"]');
      query = input?.value || '';
    }
    return query.trim();
  }

  function normalize(value) {
    return String(value || '')
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLocaleLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim();
  }

  // Keep every token, including short words, numbers and part-number fragments.
  function keywords(query) {
    return normalize(query).split(/\s+/).filter(Boolean);
  }

  // Amazon may render the brand and product name in separate nodes.
  // Read both explicitly; do not let the first h2/span win over the actual title.
  function getSearchableText(card) {
    const parts = [];
    const brandNodes = card.querySelectorAll(
      '[data-cy="title-recipe"] .a-row.a-color-secondary, .s-title-instructions-style .a-row.a-color-secondary'
    );
    brandNodes.forEach(node => {
      const value = node.innerText || node.textContent || '';
      if (value.trim()) parts.push(value);
    });

    const titleNodes = card.querySelectorAll(
      '[data-cy="title-recipe"] a.a-link-normal.s-link-style, a.a-link-normal.s-line-clamp-3.s-link-style, h2 a, [data-cy="title-recipe-title"]'
    );
    titleNodes.forEach(node => {
      const value = node.innerText || node.textContent || '';
      if (value.trim()) parts.push(value);
    });

    // Fallback for alternate Amazon layouts and older markup.
    if (!parts.length) {
      const fallback = card.querySelector('h2, [data-cy="title-recipe-title"]');
      if (fallback) parts.push(fallback.innerText || fallback.textContent || '');
    }
    return [...new Set(parts)].join(' ');
  }

  function getCards() {
    const found = new Set();
    for (const selector of CARD_SELECTORS) {
      document.querySelectorAll(selector).forEach(card => found.add(card));
    }
    return [...found].filter(card => getSearchableText(card).trim());
  }

  function ensureStatus() {
    if (!statusNode) {
      statusNode = document.createElement('button');
      statusNode.id = 'akf-status';
      statusNode.type = 'button';
      statusNode.setAttribute('aria-live', 'polite');
      statusNode.addEventListener('click', () => {
        if (!enabled || !lastHiddenCount) return;
        revealAll = !revealAll;
        scheduleApply();
      });
      document.documentElement.appendChild(statusNode);
    }
    return statusNode;
  }

  let lastHiddenCount = 0;

  function apply() {
    scheduled = false;
    const query = getQuery();
    if (query !== previousQuery) {
      previousQuery = query;
      revealAll = false;
    }

    const terms = keywords(query);
    const cards = getCards();
    let hidden = 0;

    for (const card of cards) {
      const searchableText = normalize(getSearchableText(card));
      const matches = !terms.length || terms.every(term => {
        if (mode === 'strict') {
          return searchableText.split(/\s+/).includes(term);
        }
        return searchableText.includes(term);
      });
      const shouldHide = enabled && terms.length > 0 && !matches;
      card.classList.toggle(HIDDEN, shouldHide && !revealAll);
      if (shouldHide) hidden++;
    }

    lastHiddenCount = hidden;
    const status = ensureStatus();
    if (!enabled) {
      status.textContent = 'Amazon Filter: off';
    } else if (!terms.length) {
      status.textContent = 'Amazon Filter: enter a search query';
    } else if (revealAll) {
      status.textContent = `Showing all (${hidden} filtered) · click to hide`;
    } else {
      status.textContent = `Hidden ${hidden} of ${cards.length} · click to show all`;
    }
    status.disabled = !enabled || !terms.length || !hidden;
    status.style.display = cards.length ? 'block' : 'none';
  }

  function scheduleApply() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(apply);
  }

  chrome.storage.sync.get({ enabled: true, mode: 'standard' }, settings => {
    enabled = settings.enabled !== false;
    // Migrate the old modes to the current Standard behaviour.
    mode = settings.mode === 'strict' ? 'strict' : 'standard';
    if (settings.mode !== mode) chrome.storage.sync.set({ mode });
    apply();
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'sync') return;
    if (changes.enabled) enabled = changes.enabled.newValue !== false;
    if (changes.mode) mode = changes.mode.newValue === 'strict' ? 'strict' : 'standard';
    scheduleApply();
  });

  const observer = new MutationObserver(records => {
    const relevant = records.some(record => {
      if (statusNode && (record.target === statusNode || statusNode.contains(record.target))) return false;
      if (statusNode && [...record.addedNodes].some(node => node === statusNode || (node.nodeType === 1 && node.contains(statusNode)))) return false;
      return true;
    });
    if (relevant) scheduleApply();
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });

  // Amazon may update search results without a full page reload.
  setInterval(() => {
    if (location.href !== previousUrl) {
      previousUrl = location.href;
      scheduleApply();
    }
  }, 700);
})();
