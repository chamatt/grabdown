/**
 * HTML to Markdown Converter
 * A robust HTML to Markdown converter for browser extensions
 */

class HTML2Markdown {
  constructor(options = {}) {
    this.options = {
      baseUrl: options.baseUrl || '',
      includeImages: options.includeImages !== false,
      includeLinks: options.includeLinks !== false,
      includeTables: options.includeTables !== false,
      generateCitations: options.generateCitations || false,
      codeBlockStyle: options.codeBlockStyle || 'fenced',
      headingStyle: options.headingStyle || 'atx',
      bulletListMarker: options.bulletListMarker || '-',
      emDelimiter: options.emDelimiter || '_',
      strongDelimiter: options.strongDelimiter || '**',
      removeSelectors: options.removeSelectors || [],
      ...options
    };

    this.linkMap = new Map();
    this.linkCounter = 1;
    this.urlCache = new Map();
  }

  /**
   * Convert HTML string to Markdown
   */
  convert(html, options = {}) {
    const mergedOptions = { ...this.options, ...options };

    // Reset state for new conversion
    this.linkMap.clear();
    this.linkCounter = 1;
    this.urlCache.clear();

    // Parse HTML
    const doc = new DOMParser().parseFromString(html, 'text/html');

    // Clean the document
    this.cleanDocument(doc, mergedOptions);

    // Find main content
    const content = this.findMainContent(doc);

    // Convert to markdown
    let markdown = this.processNode(content, mergedOptions);

    // Clean up the markdown
    markdown = this.cleanMarkdown(markdown);

    // Generate citations if enabled
    let references = '';
    if (mergedOptions.generateCitations && this.linkMap.size > 0) {
      references = this.generateReferences();
    }

    return {
      markdown,
      references,
      fullMarkdown: markdown + references
    };
  }

  /**
   * Clean the document by removing unwanted elements
   */
  cleanDocument(doc, options) {
    // Remove script, style, and other non-content elements
    const defaultRemove = [
      'script', 'style', 'noscript', 'iframe', 'object', 'embed',
      'svg', 'canvas', 'template', 'head'
    ];

    defaultRemove.forEach(tag => {
      doc.querySelectorAll(tag).forEach(el => el.remove());
    });

    // Remove elements by custom selectors
    if (options.removeSelectors && options.removeSelectors.length > 0) {
      const selectors = Array.isArray(options.removeSelectors)
        ? options.removeSelectors
        : options.removeSelectors.split(/[,\n]+/).map(s => s.trim()).filter(Boolean);

      selectors.forEach(selector => {
        try {
          doc.querySelectorAll(selector).forEach(el => el.remove());
        } catch (e) {
          console.warn(`Invalid selector: ${selector}`);
        }
      });
    }

    // Remove hidden elements
    doc.querySelectorAll('[hidden], [style*="display: none"], [style*="display:none"]')
      .forEach(el => el.remove());

    // Remove comments
    const walker = doc.createTreeWalker(doc, NodeFilter.SHOW_COMMENT);
    const comments = [];
    while (walker.nextNode()) comments.push(walker.currentNode);
    comments.forEach(c => c.remove());
  }

  /**
   * Find the main content area
   */
  findMainContent(doc) {
    // Try common content selectors
    const selectors = [
      'main',
      'article',
      '[role="main"]',
      '.main-content',
      '.content',
      '.post-content',
      '.article-content',
      '.entry-content',
      '#content',
      '#main'
    ];

    for (const selector of selectors) {
      const el = doc.querySelector(selector);
      if (el && el.textContent.trim().length > 200) {
        return el;
      }
    }

    // Fall back to body
    return doc.body || doc.documentElement;
  }

  /**
   * Process a DOM node and convert to markdown
   */
  processNode(node, options, depth = 0) {
    if (!node) return '';

    // Handle text nodes
    if (node.nodeType === Node.TEXT_NODE) {
      return this.escapeMarkdown(node.textContent);
    }

    // Handle element nodes
    if (node.nodeType !== Node.ELEMENT_NODE) {
      return '';
    }

    const tagName = node.tagName.toLowerCase();

    // Skip certain elements
    if (['script', 'style', 'noscript'].includes(tagName)) {
      return '';
    }

    // Get children content
    const getChildrenContent = () => {
      return Array.from(node.childNodes)
        .map(child => this.processNode(child, options, depth))
        .join('');
    };

    // Handle different elements
    switch (tagName) {
      // Headings
      case 'h1':
      case 'h2':
      case 'h3':
      case 'h4':
      case 'h5':
      case 'h6': {
        const level = parseInt(tagName[1]);
        const prefix = '#'.repeat(level);
        const content = getChildrenContent().trim();
        if (!content) return '';
        return `\n\n${prefix} ${content}\n\n`;
      }

      // Paragraphs
      case 'p': {
        const content = getChildrenContent().trim();
        if (!content) return '';
        return `\n\n${content}\n\n`;
      }

      // Line breaks
      case 'br':
        return '  \n';

      // Horizontal rule
      case 'hr':
        return '\n\n---\n\n';

      // Bold
      case 'strong':
      case 'b': {
        const content = getChildrenContent().trim();
        if (!content) return '';
        return `${this.options.strongDelimiter}${content}${this.options.strongDelimiter}`;
      }

      // Italic
      case 'em':
      case 'i': {
        const content = getChildrenContent().trim();
        if (!content) return '';
        return `${this.options.emDelimiter}${content}${this.options.emDelimiter}`;
      }

      // Strikethrough
      case 's':
      case 'strike':
      case 'del': {
        const content = getChildrenContent().trim();
        if (!content) return '';
        return `~~${content}~~`;
      }

      // Links
      case 'a': {
        if (!options.includeLinks) {
          return getChildrenContent();
        }
        const href = this.resolveUrl(node.getAttribute('href'), options.baseUrl);
        const text = getChildrenContent().trim() || href;
        const title = node.getAttribute('title');

        if (!href || href.startsWith('javascript:')) {
          return text;
        }

        if (options.generateCitations) {
          return this.addCitation(href, text, title);
        }

        if (title) {
          return `[${text}](${href} "${title}")`;
        }
        return `[${text}](${href})`;
      }

      // Images
      case 'img': {
        if (!options.includeImages) return '';
        const src = this.resolveUrl(node.getAttribute('src'), options.baseUrl);
        if (!src || src.startsWith('data:')) return '';

        const alt = node.getAttribute('alt') || '';
        const title = node.getAttribute('title');

        if (options.generateCitations) {
          const citationText = this.addCitation(src, alt || 'image', title, true);
          return `![${alt}]${citationText}`;
        }

        if (title) {
          return `![${alt}](${src} "${title}")`;
        }
        return `![${alt}](${src})`;
      }

      // Code (inline)
      case 'code': {
        // Check if inside pre (will be handled by pre)
        if (node.parentNode && node.parentNode.tagName.toLowerCase() === 'pre') {
          return node.textContent;
        }
        const content = node.textContent;
        if (!content) return '';
        // Use double backticks if content contains backticks
        if (content.includes('`')) {
          return `\`\` ${content} \`\``;
        }
        return `\`${content}\``;
      }

      // Code blocks
      case 'pre': {
        const codeEl = node.querySelector('code');
        const code = codeEl ? codeEl.textContent : node.textContent;
        const language = this.detectLanguage(node);
        return `\n\n\`\`\`${language}\n${code.trim()}\n\`\`\`\n\n`;
      }

      // Blockquote
      case 'blockquote': {
        const content = getChildrenContent().trim();
        if (!content) return '';
        const lines = content.split('\n').map(line => `> ${line}`).join('\n');
        return `\n\n${lines}\n\n`;
      }

      // Unordered lists
      case 'ul': {
        const items = Array.from(node.children)
          .filter(child => child.tagName.toLowerCase() === 'li')
          .map(li => {
            const content = this.processNode(li, options, depth + 1).trim();
            return `${this.options.bulletListMarker} ${content}`;
          })
          .join('\n');
        return `\n\n${items}\n\n`;
      }

      // Ordered lists
      case 'ol': {
        let index = parseInt(node.getAttribute('start')) || 1;
        const items = Array.from(node.children)
          .filter(child => child.tagName.toLowerCase() === 'li')
          .map(li => {
            const content = this.processNode(li, options, depth + 1).trim();
            return `${index++}. ${content}`;
          })
          .join('\n');
        return `\n\n${items}\n\n`;
      }

      // List items
      case 'li': {
        return getChildrenContent();
      }

      // Tables
      case 'table': {
        if (!options.includeTables) return '';
        return this.processTable(node, options);
      }

      // Definition lists
      case 'dl': {
        let result = '\n\n';
        Array.from(node.children).forEach(child => {
          if (child.tagName.toLowerCase() === 'dt') {
            result += `**${this.processNode(child, options).trim()}**\n`;
          } else if (child.tagName.toLowerCase() === 'dd') {
            result += `: ${this.processNode(child, options).trim()}\n\n`;
          }
        });
        return result;
      }

      // Divs and sections - just process children
      case 'div':
      case 'section':
      case 'article':
      case 'main':
      case 'aside':
      case 'header':
      case 'footer':
      case 'nav':
      case 'figure':
      case 'figcaption':
      case 'span':
        return getChildrenContent();

      // Details/Summary
      case 'details': {
        const summary = node.querySelector('summary');
        const summaryText = summary ? this.processNode(summary, options).trim() : 'Details';
        summary?.remove();
        const content = getChildrenContent().trim();
        return `\n\n<details>\n<summary>${summaryText}</summary>\n\n${content}\n\n</details>\n\n`;
      }

      case 'summary':
        return getChildrenContent();

      // Mark/highlight
      case 'mark': {
        const content = getChildrenContent().trim();
        return `==${content}==`;
      }

      // Subscript/Superscript (HTML passthrough)
      case 'sub':
        return `<sub>${getChildrenContent()}</sub>`;
      case 'sup':
        return `<sup>${getChildrenContent()}</sup>`;

      // Default: just process children
      default:
        return getChildrenContent();
    }
  }

  /**
   * Process table element
   */
  processTable(table, options) {
    const rows = Array.from(table.querySelectorAll('tr'));
    if (rows.length === 0) return '';

    let result = '\n\n';
    let headerProcessed = false;

    rows.forEach((row, rowIndex) => {
      const cells = Array.from(row.querySelectorAll('th, td'));
      const isHeader = cells.some(cell => cell.tagName.toLowerCase() === 'th') || rowIndex === 0;

      const cellContents = cells.map(cell => {
        const content = this.processNode(cell, options).trim();
        // Escape pipe characters in cell content
        return content.replace(/\|/g, '\\|').replace(/\n/g, ' ');
      });

      result += '| ' + cellContents.join(' | ') + ' |\n';

      // Add header separator after first row
      if ((isHeader || rowIndex === 0) && !headerProcessed) {
        result += '| ' + cells.map(() => '---').join(' | ') + ' |\n';
        headerProcessed = true;
      }
    });

    return result + '\n';
  }

  /**
   * Detect code language from element
   */
  detectLanguage(element) {
    // Check class names for language hints
    const classes = (element.className || '') + ' ' +
                   (element.querySelector('code')?.className || '');

    const match = classes.match(/(?:language-|lang-)(\w+)/);
    if (match) return match[1];

    // Check data attributes
    const dataLang = element.getAttribute('data-language') ||
                     element.getAttribute('data-lang');
    if (dataLang) return dataLang;

    return '';
  }

  /**
   * Add a citation and return the reference marker
   */
  addCitation(url, text, title, isImage = false) {
    const key = url;

    if (!this.linkMap.has(key)) {
      const num = this.linkCounter++;
      const desc = [];
      if (title) desc.push(title);
      if (text && text !== title) desc.push(text);

      this.linkMap.set(key, {
        num,
        desc: desc.length > 0 ? ': ' + desc.join(' - ') : ''
      });
    }

    const { num } = this.linkMap.get(key);

    if (isImage) {
      return `(${num})`;
    }
    return `${text}[${num}]`;
  }

  /**
   * Generate references section
   */
  generateReferences() {
    if (this.linkMap.size === 0) return '';

    let refs = '\n\n## References\n\n';

    const sortedLinks = Array.from(this.linkMap.entries())
      .sort((a, b) => a[1].num - b[1].num);

    for (const [url, { num, desc }] of sortedLinks) {
      refs += `[${num}] ${url}${desc}\n`;
    }

    return refs;
  }

  /**
   * Resolve relative URLs
   */
  resolveUrl(url, baseUrl) {
    if (!url) return '';
    url = url.trim();

    // Already absolute or special
    if (url.startsWith('http://') || url.startsWith('https://') ||
        url.startsWith('mailto:') || url.startsWith('//') ||
        url.startsWith('data:') || url.startsWith('#')) {
      return url;
    }

    // Check cache
    const cacheKey = `${baseUrl}|${url}`;
    if (this.urlCache.has(cacheKey)) {
      return this.urlCache.get(cacheKey);
    }

    // Resolve relative URL
    try {
      const resolved = new URL(url, baseUrl).href;
      this.urlCache.set(cacheKey, resolved);
      return resolved;
    } catch {
      return url;
    }
  }

  /**
   * Escape special markdown characters in text
   */
  escapeMarkdown(text) {
    if (!text) return '';

    // Don't escape too aggressively - only escape characters that would
    // create unintended markdown formatting
    return text
      .replace(/\\/g, '\\\\')
      .replace(/\[/g, '\\[')
      .replace(/\]/g, '\\]');
  }

  /**
   * Clean up the generated markdown
   */
  cleanMarkdown(markdown) {
    return markdown
      // Normalize line endings
      .replace(/\r\n/g, '\n')
      // Remove excessive blank lines
      .replace(/\n{3,}/g, '\n\n')
      // Remove leading/trailing whitespace from lines
      .split('\n')
      .map(line => line.trimEnd())
      .join('\n')
      // Remove leading/trailing whitespace
      .trim()
      // Ensure single newline at end
      + '\n';
  }
}

// Export for use in extension
if (typeof window !== 'undefined') {
  window.HTML2Markdown = HTML2Markdown;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = HTML2Markdown;
}
