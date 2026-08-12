/* ============================================================
   RedirectRules — Popup Logic
   ============================================================ */

const STORAGE_KEY = 'redirectRules';
let rules = [];
let editingIndex = -1; // -1 = new rule, >=0 = editing

// DOM refs
const rulesList = document.getElementById('rulesList');
const emptyState = document.getElementById('emptyState');
const editModal = document.getElementById('editModal');
const ioModal = document.getElementById('ioModal');
const ruleForm = document.getElementById('ruleForm');
const testUrlInput = document.getElementById('testUrl');
const testResult = document.getElementById('testResult');
const statusText = document.getElementById('statusText');
const modalTitle = document.getElementById('modalTitle');

// Form fields
const fName = document.getElementById('ruleName');
const fMatchType = document.getElementById('matchType');
const fPriority = document.getElementById('priority');
const fPattern = document.getElementById('pattern');
const fDestination = document.getElementById('destination');
const fDescription = document.getElementById('description');
const fRegexSub = document.getElementById('useRegexSubstitution');
const fRegexSubGroup = document.getElementById('regexSubGroup');
const patternHint = document.getElementById('patternHint');

// ---- Init ----
document.addEventListener('DOMContentLoaded', () => {
  loadRules();
  bindEvents();
});

function bindEvents() {
  document.getElementById('addRule').addEventListener('click', () => openEditor(-1));
  document.getElementById('cancelBtn').addEventListener('click', closeEditor);
  document.getElementById('toggleAll').addEventListener('click', toggleAllRules);
  document.getElementById('importExport').addEventListener('click', openIO);
  document.getElementById('closeIO').addEventListener('click', closeIO);
  document.getElementById('testBtn').addEventListener('click', testUrl);

  // Modal backdrop close
  editModal.querySelector('.modal-backdrop').addEventListener('click', closeEditor);
  ioModal.querySelector('.modal-backdrop').addEventListener('click', closeIO);

  // Form submit
  ruleForm.addEventListener('submit', saveRule);

  // Match type hint
  fMatchType.addEventListener('change', updateHint);

  // IO tabs
  document.querySelectorAll('.io-tab').forEach(tab => {
    tab.addEventListener('click', () => switchIOTab(tab.dataset.tab));
  });

  // Copy export
  document.getElementById('copyExport').addEventListener('click', () => {
    document.getElementById('exportData').select();
    document.execCommand('copy');
    document.getElementById('copyExport').textContent = 'Copied!';
    setTimeout(() => {
      document.getElementById('copyExport').textContent = 'Copy to Clipboard';
    }, 1500);
  });

  // Import
  document.getElementById('doImport').addEventListener('click', importRules);

  // Enter to test
  testUrlInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') testUrl();
  });
}

// ---- Data ----
function loadRules() {
  chrome.storage.local.get(STORAGE_KEY, (result) => {
    rules = result[STORAGE_KEY] || [];
    renderRules();
    updateStatus();
  });
}

function saveRules() {
  chrome.storage.local.set({ [STORAGE_KEY]: rules }, () => {
    chrome.runtime.sendMessage({ type: 'UPDATE_RULES', rules }, () => {
      renderRules();
      updateStatus();
    });
  });
}

// ---- Rendering ----
function renderRules() {
  // Remove existing rule cards
  rulesList.querySelectorAll('.rule-card').forEach(el => el.remove());

  if (rules.length === 0) {
    emptyState.classList.remove('hidden');
    return;
  }
  emptyState.classList.add('hidden');

  rules.forEach((rule, index) => {
    const card = document.createElement('div');
    card.className = `rule-card${rule.enabled ? '' : ' disabled'}`;
    card.innerHTML = `
      <svg class="drag-handle" width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
        <circle cx="9" cy="6" r="1.5"/><circle cx="15" cy="6" r="1.5"/>
        <circle cx="9" cy="12" r="1.5"/><circle cx="15" cy="12" r="1.5"/>
        <circle cx="9" cy="18" r="1.5"/><circle cx="15" cy="18" r="1.5"/>
      </svg>
      <label class="rule-toggle">
        <input type="checkbox" ${rule.enabled ? 'checked' : ''} data-index="${index}">
        <span class="slider"></span>
      </label>
      <div class="rule-info">
        <div class="rule-name">${escapeHtml(rule.name)}</div>
        <div class="rule-pattern">
          <span class="rule-badge badge-${rule.matchType}">${rule.matchType}</span>
          ${escapeHtml(rule.pattern)} → ${escapeHtml(truncate(rule.destination, 30))}
        </div>
      </div>
      <div class="rule-actions">
        <button class="btn-rule-action edit" data-index="${index}" title="Edit">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
        </button>
        <button class="btn-rule-action duplicate" data-index="${index}" title="Duplicate">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
        </button>
        <button class="btn-rule-action delete" data-index="${index}" title="Delete">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
        </button>
      </div>
    `;

    // Bind toggle
    card.querySelector('input[type="checkbox"]').addEventListener('change', (e) => {
      rules[index].enabled = e.target.checked;
      saveRules();
    });

    // Bind edit
    card.querySelector('.edit').addEventListener('click', () => openEditor(index));

    // Bind duplicate
    card.querySelector('.duplicate').addEventListener('click', () => duplicateRule(index));

    // Bind delete
    card.querySelector('.delete').addEventListener('click', () => deleteRule(index));

    rulesList.appendChild(card);
  });
}

// ---- Editor ----
function openEditor(index) {
  editingIndex = index;

  if (index >= 0) {
    modalTitle.textContent = 'Edit Redirect Rule';
    const rule = rules[index];
    fName.value = rule.name;
    fMatchType.value = rule.matchType;
    fPriority.value = rule.priority || 1;
    fPattern.value = rule.pattern;
    fDestination.value = rule.destination;
    fDescription.value = rule.description || '';
    fRegexSub.checked = rule.useRegexSubstitution || false;
  } else {
    modalTitle.textContent = 'Add Redirect Rule';
    ruleForm.reset();
    fPriority.value = 1;
  }

  updateHint();
  editModal.classList.remove('hidden');
  fName.focus();
}

function closeEditor() {
  editModal.classList.add('hidden');
  editingIndex = -1;
}

function saveRule(e) {
  e.preventDefault();

  const rule = {
    name: fName.value.trim(),
    matchType: fMatchType.value,
    priority: parseInt(fPriority.value) || 1,
    pattern: fPattern.value.trim(),
    destination: fDestination.value.trim(),
    description: fDescription.value.trim(),
    useRegexSubstitution: fRegexSub.checked,
    enabled: true,
    createdAt: Date.now()
  };

  if (editingIndex >= 0) {
    rule.enabled = rules[editingIndex].enabled;
    rule.createdAt = rules[editingIndex].createdAt || Date.now();
    rules[editingIndex] = rule;
  } else {
    rules.push(rule);
  }

  saveRules();
  closeEditor();
}

function deleteRule(index) {
  rules.splice(index, 1);
  saveRules();
}

function duplicateRule(index) {
  const clone = { ...rules[index], name: rules[index].name + ' (copy)', createdAt: Date.now() };
  rules.splice(index + 1, 0, clone);
  saveRules();
}

function toggleAllRules() {
  const allEnabled = rules.every(r => r.enabled);
  rules.forEach(r => r.enabled = !allEnabled);
  saveRules();
}

// ---- URL Tester ----
function testUrl() {
  const url = testUrlInput.value.trim();
  if (!url) return;

  testResult.classList.remove('hidden', 'match', 'no-match');

  chrome.runtime.sendMessage({ type: 'TEST_URL', url, rules }, (response) => {
    if (response && response.matched) {
      testResult.className = 'test-result match';
      testResult.innerHTML = `
        <strong>✓ Match:</strong> "${escapeHtml(response.ruleName)}"<br>
        <span style="font-family:monospace;font-size:11px">→ ${escapeHtml(response.redirectTo)}</span>
      `;
    } else {
      testResult.className = 'test-result no-match';
      testResult.textContent = 'No matching rules for this URL';
    }
  });
}

// ---- Import/Export ----
function openIO() {
  ioModal.classList.remove('hidden');
  document.getElementById('exportData').value = JSON.stringify(rules, null, 2);
  switchIOTab('export');
}

function closeIO() {
  ioModal.classList.add('hidden');
}

function switchIOTab(tab) {
  document.querySelectorAll('.io-tab').forEach(t => t.classList.toggle('active', t.dataset.tab === tab));
  document.getElementById('exportPanel').classList.toggle('hidden', tab !== 'export');
  document.getElementById('importPanel').classList.toggle('hidden', tab !== 'import');
}

function importRules() {
  const data = document.getElementById('importData').value.trim();
  try {
    const imported = JSON.parse(data);
    if (!Array.isArray(imported)) throw new Error('Expected an array');
    rules = [...rules, ...imported];
    saveRules();
    closeIO();
  } catch (e) {
    alert('Invalid JSON: ' + e.message);
  }
}

// ---- Hint updater ----
function updateHint() {
  const type = fMatchType.value;
  if (type === 'contains') {
    patternHint.textContent = 'Matches any URL containing this text';
    fRegexSubGroup.style.display = 'none';
  } else if (type === 'wildcard') {
    patternHint.textContent = 'Use * for any characters, ? for a single character';
    fRegexSubGroup.style.display = 'none';
  } else {
    patternHint.textContent = 'JavaScript-compatible regular expression';
    fRegexSubGroup.style.display = '';
  }
}

// ---- Status ----
function updateStatus() {
  const active = rules.filter(r => r.enabled).length;
  statusText.textContent = `${active} rule${active !== 1 ? 's' : ''} active`;
}

// ---- Helpers ----
function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function truncate(str, len) {
  return str.length > len ? str.slice(0, len) + '…' : str;
}
