/**
 * Content Script for GrabDown
 * Extracts HTML content from the current page
 */

// Listen for messages from the popup or background script
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'getPageContent') {
    try {
      const content = extractPageContent(request.options || {});
      sendResponse({ success: true, data: content });
    } catch (error) {
      sendResponse({ success: false, error: error.message });
    }
    return true; // Keep message channel open for async response
  }

  if (request.action === 'getSelectedContent') {
    try {
      const selection = window.getSelection();
      if (selection && selection.rangeCount > 0) {
        const range = selection.getRangeAt(0);
        const container = document.createElement('div');
        container.appendChild(range.cloneContents());
        sendResponse({
          success: true,
          data: {
            html: container.innerHTML,
            text: selection.toString(),
            url: window.location.href,
            title: document.title
          }
        });
      } else {
        sendResponse({ success: false, error: 'No selection' });
      }
    } catch (error) {
      sendResponse({ success: false, error: error.message });
    }
    return true;
  }
});

/**
 * Extract page content with metadata
 */
function extractPageContent(options = {}) {
  const { selector } = options;

  // Get the target element
  let targetElement;
  if (selector) {
    targetElement = document.querySelector(selector);
    if (!targetElement) {
      throw new Error(`No element found matching selector: ${selector}`);
    }
  } else {
    // Try to find main content area
    targetElement = findMainContent() || document.body;
  }

  // Clone the element to avoid modifying the actual page
  const clone = targetElement.cloneNode(true);

  // Extract metadata
  const metadata = extractMetadata();

  return {
    html: clone.outerHTML,
    url: window.location.href,
    title: document.title,
    metadata
  };
}

/**
 * Find the main content area of the page
 */
function findMainContent() {
  // Priority list of content selectors
  const selectors = [
    'main',
    'article',
    '[role="main"]',
    '.main-content',
    '.content',
    '.post-content',
    '.article-content',
    '.entry-content',
    '.page-content',
    '#content',
    '#main',
    '#article',
    '.post',
    '.article'
  ];

  for (const selector of selectors) {
    const element = document.querySelector(selector);
    if (element && isContentRich(element)) {
      return element;
    }
  }

  // If no specific content area found, return body
  return null;
}

/**
 * Check if an element has substantial content
 */
function isContentRich(element) {
  const text = element.textContent || '';
  const wordCount = text.trim().split(/\s+/).length;
  return wordCount > 100; // At least 100 words
}

/**
 * Extract page metadata
 */
function extractMetadata() {
  const metadata = {
    title: document.title,
    description: '',
    author: '',
    publishedDate: '',
    modifiedDate: '',
    siteName: '',
    image: '',
    keywords: [],
    language: document.documentElement.lang || ''
  };

  // Get meta tags
  const metaTags = document.querySelectorAll('meta');
  metaTags.forEach(meta => {
    const name = meta.getAttribute('name') || meta.getAttribute('property') || '';
    const content = meta.getAttribute('content') || '';

    if (!content) return;

    const nameLower = name.toLowerCase();

    // Standard meta tags
    if (nameLower === 'description') {
      metadata.description = content;
    } else if (nameLower === 'author') {
      metadata.author = content;
    } else if (nameLower === 'keywords') {
      metadata.keywords = content.split(',').map(k => k.trim());
    }

    // Open Graph tags
    if (name === 'og:title' && !metadata.title) {
      metadata.title = content;
    } else if (name === 'og:description' && !metadata.description) {
      metadata.description = content;
    } else if (name === 'og:site_name') {
      metadata.siteName = content;
    } else if (name === 'og:image') {
      metadata.image = content;
    }

    // Article metadata
    if (name === 'article:published_time') {
      metadata.publishedDate = content;
    } else if (name === 'article:modified_time') {
      metadata.modifiedDate = content;
    } else if (name === 'article:author') {
      metadata.author = content;
    }

    // Twitter metadata
    if (name === 'twitter:title' && !metadata.title) {
      metadata.title = content;
    } else if (name === 'twitter:description' && !metadata.description) {
      metadata.description = content;
    }
  });

  // Try to get author from JSON-LD
  const jsonLdScripts = document.querySelectorAll('script[type="application/ld+json"]');
  jsonLdScripts.forEach(script => {
    try {
      const data = JSON.parse(script.textContent);
      if (data.author) {
        if (typeof data.author === 'string') {
          metadata.author = data.author;
        } else if (data.author.name) {
          metadata.author = data.author.name;
        }
      }
      if (data.datePublished) {
        metadata.publishedDate = data.datePublished;
      }
      if (data.dateModified) {
        metadata.modifiedDate = data.dateModified;
      }
    } catch (e) {
      // Invalid JSON, ignore
    }
  });

  return metadata;
}
