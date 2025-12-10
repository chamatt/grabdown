/**
 * Background Service Worker for GrabDown
 */

// Handle installation
chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    // Set default settings
    const defaultSettings = {
      apiUrl: 'https://api.openai.com/v1/chat/completions',
      apiKey: '',
      modelName: 'gpt-4o-mini',
      maxTokens: 4096,
      systemPrompt: getDefaultPrompt(),
      defaultIncludeImages: true,
      defaultIncludeLinks: true,
      defaultIncludeTables: true,
      defaultGenerateCitations: false,
      defaultUseAI: false,
      removeSelectors: 'nav, footer, header, aside, .sidebar, .ads, .advertisement, .cookie-banner, [role="navigation"], [role="banner"], [role="contentinfo"], .social-share, .comments, #comments'
    };

    chrome.storage.local.set({ settings: defaultSettings });
  }
});

// Handle messages from popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'refineWithAI') {
    handleAIRefinement(request.markdown, request.settings)
      .then(result => sendResponse({ success: true, data: result }))
      .catch(error => sendResponse({ success: false, error: error.message }));
    return true; // Keep message channel open
  }
});

/**
 * Handle AI-powered markdown refinement
 */
async function handleAIRefinement(markdown, settings) {
  const { apiUrl, apiKey, modelName, maxTokens, systemPrompt } = settings;

  if (!apiUrl || !apiKey) {
    throw new Error('AI not configured. Please set API URL and key in settings.');
  }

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
        { role: 'system', content: systemPrompt || getDefaultPrompt() },
        { role: 'user', content: `Clean and format the following markdown:\n\n${markdown}` }
      ],
      max_tokens: maxTokens || 4096,
      temperature: 0.3
    })
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error?.message || `API Error: ${response.status}`);
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content || markdown;
}

/**
 * Get default system prompt
 */
function getDefaultPrompt() {
  return `You are an expert at cleaning and formatting markdown content. Your task is to take raw markdown converted from HTML and improve it while preserving all meaningful content.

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
}
