// ─── Default settings ───
const DEFAULTS = {
  enabled: false,
  intensity: 2,
  lineSpacing: 1.8,
  dimEnabled: true
};

const intensityLabels = { 1: 'Light', 2: 'Medium', 3: 'Heavy' };

// ─── Elements ───
const toggleBionic = document.getElementById('toggleBionic');
const intensitySlider = document.getElementById('intensitySlider');
const intensityValue = document.getElementById('intensityValue');
const spacingSlider = document.getElementById('spacingSlider');
const spacingValue = document.getElementById('spacingValue');
const toggleDim = document.getElementById('toggleDim');
const presetBtns = document.querySelectorAll('.preset-btn');

// ─── Load saved settings ───
chrome.storage.sync.get(DEFAULTS, (settings) => {
  toggleBionic.checked = settings.enabled;
  intensitySlider.value = settings.intensity;
  intensityValue.textContent = intensityLabels[settings.intensity];
  spacingSlider.value = settings.lineSpacing;
  spacingValue.textContent = settings.lineSpacing.toFixed(1) + '×';
  toggleDim.checked = settings.dimEnabled;
  updatePresetButtons(settings.intensity);
});

// ─── Save and send settings ───
function saveAndApply() {
  const settings = {
    enabled: toggleBionic.checked,
    intensity: parseInt(intensitySlider.value),
    lineSpacing: parseFloat(spacingSlider.value),
    dimEnabled: toggleDim.checked
  };

  chrome.storage.sync.set(settings);

  // Send to active tab
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (tabs[0]) {
      chrome.tabs.sendMessage(tabs[0].id, {
        action: 'updateSettings',
        settings: settings
      });
    }
  });
}

// ─── Event listeners ───
toggleBionic.addEventListener('change', saveAndApply);
toggleDim.addEventListener('change', saveAndApply);

intensitySlider.addEventListener('input', () => {
  const val = parseInt(intensitySlider.value);
  intensityValue.textContent = intensityLabels[val];
  updatePresetButtons(val);
  saveAndApply();
});

spacingSlider.addEventListener('input', () => {
  spacingValue.textContent = parseFloat(spacingSlider.value).toFixed(1) + '×';
  saveAndApply();
});

presetBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    const val = parseInt(btn.dataset.val);
    intensitySlider.value = val;
    intensityValue.textContent = intensityLabels[val];
    updatePresetButtons(val);
    saveAndApply();
  });
});

function updatePresetButtons(val) {
  presetBtns.forEach(btn => {
    btn.classList.toggle('active', parseInt(btn.dataset.val) === val);
  });
}
