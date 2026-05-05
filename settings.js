// ============================================================
// settings.js - Settings Modal Management
// ============================================================

const DEFAULTS = {
  apifyKey: '',
  evoUrl: '',
  evoInstance: '',
  evoKey: '',
  gmailFrom: '',
  gmailPass: '',
  smtpRelay: '',
  gmailClientId: '',
  gmailSecret: '',
};

function loadSettings() {
  const saved = JSON.parse(localStorage.getItem('apify_settings') || '{}');
  return Object.assign({}, DEFAULTS, saved);
}

function saveSettings() {
  const settings = {
    apifyKey: document.getElementById('s_apifyKey').value.trim() || DEFAULTS.apifyKey,
    evoUrl: document.getElementById('s_evoUrl').value.trim(),
    evoInstance: document.getElementById('s_evoInstance').value.trim(),
    evoKey: document.getElementById('s_evoKey').value.trim(),
    gmailFrom: document.getElementById('s_gmailFrom').value.trim(),
    gmailPass: document.getElementById('s_gmailPass').value.trim(),
    smtpRelay: document.getElementById('s_smtpRelay').value.trim(),
    gmailClientId: document.getElementById('s_gmailClientId').value.trim() || DEFAULTS.gmailClientId,
    gmailSecret: document.getElementById('s_gmailSecret').value.trim() || DEFAULTS.gmailSecret,
  };
  localStorage.setItem('apify_settings', JSON.stringify(settings));
  closeSettingsModal();
  showToast('✅ تم حفظ الإعدادات', 'success');
  // Update API_KEY global
  if (typeof window !== 'undefined') window.API_KEY = settings.apifyKey;
}

function openSettingsModal() {
  const s = loadSettings();
  document.getElementById('s_apifyKey').value = s.apifyKey || '';
  document.getElementById('s_evoUrl').value = s.evoUrl || '';
  document.getElementById('s_evoInstance').value = s.evoInstance || '';
  document.getElementById('s_evoKey').value = s.evoKey || '';
  document.getElementById('s_gmailFrom').value = s.gmailFrom || '';
  document.getElementById('s_gmailPass').value = s.gmailPass || '';
  document.getElementById('s_smtpRelay').value = s.smtpRelay || '';
  document.getElementById('s_gmailClientId').value = s.gmailClientId || '';
  document.getElementById('s_gmailSecret').value = s.gmailSecret || '';
  document.getElementById('settingsModal').style.display = 'flex';
}

function closeSettingsModal() {
  document.getElementById('settingsModal').style.display = 'none';
}

function togglePass(id) {
  const el = document.getElementById(id);
  el.type = el.type === 'password' ? 'text' : 'password';
}

// Initialize settings on load
document.addEventListener('DOMContentLoaded', () => {
  const s = loadSettings();
  window.API_KEY = s.apifyKey;
});
