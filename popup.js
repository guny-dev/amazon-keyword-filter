const enabled = document.getElementById('enabled');
const radios = [...document.querySelectorAll('input[name="mode"]')];
const saved = document.getElementById('saved');

chrome.storage.sync.get({ enabled: true, mode: 'all' }, settings => {
  enabled.checked = settings.enabled;
  const selected = radios.find(radio => radio.value === settings.mode);
  if (selected) selected.checked = true;
});

enabled.addEventListener('change', () => {
  chrome.storage.sync.set({ enabled: enabled.checked }, () => {
    saved.textContent = 'Настройки сохранены';
  });
});

radios.forEach(radio => radio.addEventListener('change', () => {
  if (!radio.checked) return;
  chrome.storage.sync.set({ mode: radio.value }, () => {
    saved.textContent = 'Настройки сохранены';
  });
}));
