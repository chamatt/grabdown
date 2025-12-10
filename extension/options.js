// Default system prompt for AI refinement
const DEFAULT_SYSTEM_PROMPT = `You are an expert at cleaning and formatting markdown content. Your task is to take raw markdown converted from HTML and improve it while preserving all meaningful content.

Rules:
1. Remove navigation elements, advertisements, and boilerplate content that was captured
2. Fix formatting issues (extra whitespace, broken lists, malformed tables)
3. Preserve all meaningful content, links, and images
4. Maintain the document structure and hierarchy
5. Clean up any HTML artifacts or escaped characters
6. Keep code blocks properly formatted
7. Ensure tables are properly formatted in GFM style
8. Do not add any commentary - only output the cleaned markdown

Output ONLY the cleaned markdown, nothing else.`;

// Default settings
const DEFAULT_SETTINGS = {
  apiUrl: 'https://api.openai.com/v1/chat/completions',
  apiKey: '',
  modelName: 'gpt-4o-mini',
  maxTokens: 4096,
  systemPrompt: DEFAULT_SYSTEM_PROMPT,
  defaultIncludeImages: true,
  defaultIncludeLinks: true,
  defaultIncludeTables: true,
  defaultGenerateCitations: false,
  defaultUseAI: false,
  removeSelectors: 'nav, footer, header, aside, .sidebar, .ads, .advertisement, .cookie-banner, [role="navigation"], [role="banner"], [role="contentinfo"], .social-share, .comments, #comments'
};

// DOM Elements
const elements = {
  apiUrl: document.getElementById('apiUrl'),
  apiKey: document.getElementById('apiKey'),
  modelName: document.getElementById('modelName'),
  maxTokens: document.getElementById('maxTokens'),
  systemPrompt: document.getElementById('systemPrompt'),
  toggleKey: document.getElementById('toggleKey'),
  testConnection: document.getElementById('testConnection'),
  testResult: document.getElementById('testResult'),
  resetPrompt: document.getElementById('resetPrompt'),
  defaultIncludeImages: document.getElementById('defaultIncludeImages'),
  defaultIncludeLinks: document.getElementById('defaultIncludeLinks'),
  defaultIncludeTables: document.getElementById('defaultIncludeTables'),
  defaultGenerateCitations: document.getElementById('defaultGenerateCitations'),
  defaultUseAI: document.getElementById('defaultUseAI'),
  removeSelectors: document.getElementById('removeSelectors'),
  settingsForm: document.getElementById('settingsForm'),
  exportSettings: document.getElementById('exportSettings'),
  importSettings: document.getElementById('importSettings'),
  importFile: document.getElementById('importFile'),
  toast: document.getElementById('toast')
};

// Load settings from storage
async function loadSettings() {
  const result = await chrome.storage.local.get('settings');
  const settings = { ...DEFAULT_SETTINGS, ...result.settings };

  elements.apiUrl.value = settings.apiUrl;
  elements.apiKey.value = settings.apiKey;
  elements.modelName.value = settings.modelName;
  elements.maxTokens.value = settings.maxTokens;
  elements.systemPrompt.value = settings.systemPrompt;
  elements.defaultIncludeImages.checked = settings.defaultIncludeImages;
  elements.defaultIncludeLinks.checked = settings.defaultIncludeLinks;
  elements.defaultIncludeTables.checked = settings.defaultIncludeTables;
  elements.defaultGenerateCitations.checked = settings.defaultGenerateCitations;
  elements.defaultUseAI.checked = settings.defaultUseAI;
  elements.removeSelectors.value = settings.removeSelectors;
}

// Save settings to storage
async function saveSettings() {
  const settings = {
    apiUrl: elements.apiUrl.value.trim(),
    apiKey: elements.apiKey.value.trim(),
    modelName: elements.modelName.value.trim(),
    maxTokens: parseInt(elements.maxTokens.value) || 4096,
    systemPrompt: elements.systemPrompt.value,
    defaultIncludeImages: elements.defaultIncludeImages.checked,
    defaultIncludeLinks: elements.defaultIncludeLinks.checked,
    defaultIncludeTables: elements.defaultIncludeTables.checked,
    defaultGenerateCitations: elements.defaultGenerateCitations.checked,
    defaultUseAI: elements.defaultUseAI.checked,
    removeSelectors: elements.removeSelectors.value
  };

  await chrome.storage.local.set({ settings });
  showToast('Settings saved successfully', 'success');
}

// Toggle API key visibility
function toggleKeyVisibility() {
  const isPassword = elements.apiKey.type === 'password';
  elements.apiKey.type = isPassword ? 'text' : 'password';
  elements.toggleKey.textContent = isPassword ? 'Hide' : 'Show';
}

// Test API connection
async function testConnection() {
  const apiUrl = elements.apiUrl.value.trim();
  const apiKey = elements.apiKey.value.trim();
  const modelName = elements.modelName.value.trim();

  if (!apiUrl || !apiKey) {
    showTestResult('Please enter API URL and API Key', 'error');
    return;
  }

  showTestResult('Testing connection...', 'loading');

  try {
    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: modelName || 'gpt-4o-mini',
        messages: [
          { role: 'user', content: 'Say "Connection successful" in exactly those words.' }
        ],
        temperature: 0.7
      })
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.error?.message || `HTTP ${response.status}: ${response.statusText}`);
    }

    const data = await response.json();
    const reply = data.choices?.[0]?.message?.content || 'No response';
    showTestResult(`Connection successful! Model responded: "${reply.substring(0, 50)}"`, 'success');
  } catch (error) {
    showTestResult(`Connection failed: ${error.message}`, 'error');
  }
}

// Show test result
function showTestResult(message, type) {
  elements.testResult.textContent = message;
  elements.testResult.className = `test-result ${type}`;
}

// Reset prompt to default
function resetPrompt() {
  elements.systemPrompt.value = DEFAULT_SYSTEM_PROMPT;
  showToast('Prompt reset to default', 'success');
}

// Export settings
function exportSettings() {
  const settings = {
    apiUrl: elements.apiUrl.value,
    modelName: elements.modelName.value,
    maxTokens: parseInt(elements.maxTokens.value),
    systemPrompt: elements.systemPrompt.value,
    defaultIncludeImages: elements.defaultIncludeImages.checked,
    defaultIncludeLinks: elements.defaultIncludeLinks.checked,
    defaultIncludeTables: elements.defaultIncludeTables.checked,
    defaultGenerateCitations: elements.defaultGenerateCitations.checked,
    defaultUseAI: elements.defaultUseAI.checked,
    removeSelectors: elements.removeSelectors.value
    // Note: API key is not exported for security
  };

  const blob = new Blob([JSON.stringify(settings, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'grabdown-settings.json';
  a.click();
  URL.revokeObjectURL(url);
  showToast('Settings exported (API key excluded)', 'success');
}

// Import settings
function importSettings(file) {
  const reader = new FileReader();
  reader.onload = async (e) => {
    try {
      const settings = JSON.parse(e.target.result);

      if (settings.apiUrl) elements.apiUrl.value = settings.apiUrl;
      if (settings.modelName) elements.modelName.value = settings.modelName;
      if (settings.maxTokens) elements.maxTokens.value = settings.maxTokens;
      if (settings.systemPrompt) elements.systemPrompt.value = settings.systemPrompt;
      if (typeof settings.defaultIncludeImages === 'boolean') elements.defaultIncludeImages.checked = settings.defaultIncludeImages;
      if (typeof settings.defaultIncludeLinks === 'boolean') elements.defaultIncludeLinks.checked = settings.defaultIncludeLinks;
      if (typeof settings.defaultIncludeTables === 'boolean') elements.defaultIncludeTables.checked = settings.defaultIncludeTables;
      if (typeof settings.defaultGenerateCitations === 'boolean') elements.defaultGenerateCitations.checked = settings.defaultGenerateCitations;
      if (typeof settings.defaultUseAI === 'boolean') elements.defaultUseAI.checked = settings.defaultUseAI;
      if (settings.removeSelectors) elements.removeSelectors.value = settings.removeSelectors;

      showToast('Settings imported successfully', 'success');
    } catch (error) {
      showToast('Failed to import settings: Invalid file', 'error');
    }
  };
  reader.readAsText(file);
}

// Show toast notification
function showToast(message, type = 'success') {
  elements.toast.textContent = message;
  elements.toast.className = `toast ${type}`;
  elements.toast.style.display = 'block';

  setTimeout(() => {
    elements.toast.style.display = 'none';
  }, 3000);
}

// Event Listeners
elements.toggleKey.addEventListener('click', toggleKeyVisibility);
elements.testConnection.addEventListener('click', testConnection);
elements.resetPrompt.addEventListener('click', resetPrompt);
elements.exportSettings.addEventListener('click', exportSettings);

elements.importSettings.addEventListener('click', () => {
  elements.importFile.click();
});

elements.importFile.addEventListener('change', (e) => {
  if (e.target.files[0]) {
    importSettings(e.target.files[0]);
    e.target.value = '';
  }
});

elements.settingsForm.addEventListener('submit', (e) => {
  e.preventDefault();
  saveSettings();
});

// Initialize
loadSettings();
