/**
 * Popup Script for GrabDown
 * Main UI logic for the extension popup
 */

// DOM Elements
const elements = {
  includeImages: document.getElementById('includeImages'),
  includeLinks: document.getElementById('includeLinks'),
  includeTables: document.getElementById('includeTables'),
  generateCitations: document.getElementById('generateCitations'),
  contentSelector: document.getElementById('contentSelector'),
  useAI: document.getElementById('useAI'),
  aiStatus: document.getElementById('aiStatus'),
  convertBtn: document.getElementById('convertBtn'),
  copyBtn: document.getElementById('copyBtn'),
  markdownOutput: document.getElementById('markdownOutput'),
  charCount: document.getElementById('charCount'),
  settingsLink: document.getElementById('settingsLink')
};

// State
let currentMarkdown = '';
let settings = {};

/**
 * Initialize the popup
 */
async function init() {
  // Load settings
  await loadSettings();

  // Update AI status
  updateAIStatus();

  // Apply default options from settings
  applyDefaultOptions();

  // Set up event listeners
  setupEventListeners();
}

/**
 * Load settings from storage
 */
async function loadSettings() {
  const result = await chrome.storage.local.get('settings');
  settings = result.settings || {};
}

/**
 * Apply default options from settings
 */
function applyDefaultOptions() {
  if (typeof settings.defaultIncludeImages === 'boolean') {
    elements.includeImages.checked = settings.defaultIncludeImages;
  }
  if (typeof settings.defaultIncludeLinks === 'boolean') {
    elements.includeLinks.checked = settings.defaultIncludeLinks;
  }
  if (typeof settings.defaultIncludeTables === 'boolean') {
    elements.includeTables.checked = settings.defaultIncludeTables;
  }
  if (typeof settings.defaultGenerateCitations === 'boolean') {
    elements.generateCitations.checked = settings.defaultGenerateCitations;
  }
  if (typeof settings.defaultUseAI === 'boolean') {
    elements.useAI.checked = settings.defaultUseAI;
  }
}

/**
 * Update AI status display
 */
function updateAIStatus() {
  if (settings.apiUrl && settings.apiKey) {
    elements.aiStatus.textContent = `Configured: ${settings.modelName || 'gpt-4o-mini'}`;
    elements.aiStatus.className = 'ai-status configured';
  } else {
    elements.aiStatus.textContent = 'Not configured - click Settings to set up';
    elements.aiStatus.className = 'ai-status not-configured';
  }
}

/**
 * Set up event listeners
 */
function setupEventListeners() {
  // Convert button
  elements.convertBtn.addEventListener('click', handleConvert);

  // Copy button
  elements.copyBtn.addEventListener('click', handleCopy);

  // Settings link
  elements.settingsLink.addEventListener('click', (e) => {
    e.preventDefault();
    chrome.runtime.openOptionsPage();
  });

  // Enable copy button when output has content
  elements.markdownOutput.addEventListener('input', () => {
    elements.copyBtn.disabled = !elements.markdownOutput.value;
    updateCharCount();
  });
}

/**
 * Handle convert button click
 */
async function handleConvert() {
  const btn = elements.convertBtn;
  btn.classList.add('loading');
  btn.disabled = true;

  try {
    // Get the active tab
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (!tab) {
      throw new Error('No active tab found');
    }

    // First, try to inject the content script if needed
    try {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ['content.js']
      });
    } catch (e) {
      // Script might already be injected, continue
    }

    // Get page content from content script
    const response = await chrome.tabs.sendMessage(tab.id, {
      action: 'getPageContent',
      options: {
        selector: elements.contentSelector.value.trim() || null
      }
    });

    if (!response.success) {
      throw new Error(response.error || 'Failed to get page content');
    }

    const { html, url, title, metadata } = response.data;

    // Convert HTML to Markdown
    const converter = new HTML2Markdown({
      baseUrl: url,
      includeImages: elements.includeImages.checked,
      includeLinks: elements.includeLinks.checked,
      includeTables: elements.includeTables.checked,
      generateCitations: elements.generateCitations.checked,
      removeSelectors: settings.removeSelectors || ''
    });

    const result = converter.convert(html);
    let markdown = result.fullMarkdown;

    // Add metadata header if available
    const header = generateHeader(title, url, metadata);
    markdown = header + markdown;

    // Optionally refine with AI
    if (elements.useAI.checked && settings.apiUrl && settings.apiKey) {
      try {
        const refined = await refineWithAI(markdown);
        markdown = refined;
      } catch (aiError) {
        showToast(`AI refinement failed: ${aiError.message}`, 'error');
        // Continue with unrefined markdown
      }
    }

    // Display result
    currentMarkdown = markdown;
    elements.markdownOutput.value = markdown;
    elements.copyBtn.disabled = false;
    updateCharCount();

    showToast('Converted successfully!');

  } catch (error) {
    console.error('Conversion error:', error);
    showToast(`Error: ${error.message}`, 'error');
  } finally {
    btn.classList.remove('loading');
    btn.disabled = false;
  }
}

/**
 * Generate header with metadata
 */
function generateHeader(title, url, metadata = {}) {
  let header = '';

  if (title) {
    header += `# ${title}\n\n`;
  }

  // Add source URL
  header += `> Source: ${url}\n`;

  // Add other metadata
  if (metadata.author) {
    header += `> Author: ${metadata.author}\n`;
  }
  if (metadata.publishedDate) {
    const date = new Date(metadata.publishedDate);
    if (!isNaN(date)) {
      header += `> Published: ${date.toLocaleDateString()}\n`;
    }
  }

  header += '\n---\n\n';

  return header;
}

/**
 * Refine markdown with AI
 */
async function refineWithAI(markdown) {
  const response = await chrome.runtime.sendMessage({
    action: 'refineWithAI',
    markdown,
    settings
  });

  if (!response.success) {
    throw new Error(response.error);
  }

  return response.data;
}

/**
 * Handle copy button click
 */
async function handleCopy() {
  const text = elements.markdownOutput.value;

  if (!text) return;

  try {
    await navigator.clipboard.writeText(text);
    showToast('Copied to clipboard!');
  } catch (error) {
    // Fallback for older browsers
    elements.markdownOutput.select();
    document.execCommand('copy');
    showToast('Copied to clipboard!');
  }
}

/**
 * Update character count
 */
function updateCharCount() {
  const text = elements.markdownOutput.value;
  const chars = text.length;
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  elements.charCount.textContent = `${words} words, ${chars} chars`;
}

/**
 * Show toast notification
 */
function showToast(message, type = 'success') {
  // Remove existing toast
  const existing = document.querySelector('.toast');
  if (existing) existing.remove();

  // Create new toast
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  document.body.appendChild(toast);

  // Remove after animation
  setTimeout(() => toast.remove(), 2000);
}

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', init);
