(() => {
  const HIDDEN = 'akf-hidden';
  const CARD_SELECTORS = [
    'div[data-component-type="s-search-result"]',
    '[data-asin].s-result-item',
    '.s-result-item[data-asin]'
  ];
  const STOP_WORDS = new Set([
    'a','an','and','or','the','for','with','from','to','of','in','on','at','by',
    'new','used','genuine','original','replacement'
  ]);

  let enabled = true;
  let mode = 'all';
  let scheduled = false;
  let statusNode;
  let previousUrl = location.href;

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

  function keywords(query) {
    return normalize(query).split(/\s+/).filter(word => word.length > 1 && !STOP_WORDS.has(word));
  }

  function getTitle(card) {
    const el = card.querySelector('h2 a span, h2 span, h2, [data-cy="title-recipe-title"]');
    return el?.innerText || el?.textContent || '';
  }

  function getCards() {
    const found = new Set();
    for (const selector of CARD_SELECTORS) {
      document.querySelectorAll(selector).forEach(card => found.add(card));
    }
    return [...found].filter(card => getTitle(card).trim());
  }

  function ensureStatus() {
    if (!statusNode) {
      statusNode = document.createElement('div');
      statusNode.id = 'akf-status';
      statusNode.setAttribute('aria-live', 'polite');
      document.documentElement.appendChild(statusNode);
    }
    return statusNode;
  }

  function apply() {
    scheduled = false;
    const terms = keywords(getQuery());
    const cards = getCards();
    let hidden = 0;

    for (const card of cards) {
      const title = normalize(getTitle(card));
      const matches = !terms.length || (mode === 'any'
        ? terms.some(term => title.includes(term))
        : terms.every(term => title.includes(term)));
      const shouldHide = enabled && terms.length > 0 && !matches;
      card.classList.toggle(HIDDEN, shouldHide);
      if (shouldHide) hidden++;
    }

    const status = ensureStatus();
    status.textContent = enabled
      ? `Amazon Filter: скрыто ${hidden} из ${cards.length} · ${terms.length} ключ.`
      : 'Amazon Filter: выключен';
    status.style.display = cards.length ? 'block' : 'none';
  }

  function scheduleApply() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(apply);
  }

  chrome.storage.sync.get({ enabled: true, mode: 'all' }, settings => {
    enabled = settings.enabled;
    mode = settings.mode;
    apply();
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'sync') return;
    if (changes.enabled) enabled = changes.enabled.newValue;
    if (changes.mode) mode = changes.mode.newValue;
    scheduleApply();
  });

  const observer = new MutationObserver(scheduleApply);
  observer.observe(document.documentElement, { childList: true, subtree: true });

  // Amazon may update search results without a full page reload.
  setInterval(() => {
    if (location.href !== previousUrl) {
      previousUrl = location.href;
      scheduleApply();
    }
  }, 700);
})();
