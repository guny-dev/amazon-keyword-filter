const enabled = document.getElementById('enabled');
const radios = [...document.querySelectorAll('input[name="mode"]')];
const saved = document.getElementById('saved');

chrome.storage.sync.get({ enabled: true, mode: 'standard' }, settings => {
  enabled.checked = settings.enabled !== false;
  const mode = settings.mode === 'strict' ? 'strict' : 'standard';
  const selected = radios.find(radio => radio.value === mode);
  if (selected) selected.checked = true;
  if (settings.mode !== mode) chrome.storage.sync.set({ mode });
});

enabled.addEventListener('change', () => {
  chrome.storage.sync.set({ enabled: enabled.checked }, () => {
    saved.textContent = 'Settings saved';
  });
});

radios.forEach(radio => radio.addEventListener('change', () => {
  if (!radio.checked) return;
  chrome.storage.sync.set({ mode: radio.value }, () => {
    saved.textContent = 'Settings saved';
  });
}));
