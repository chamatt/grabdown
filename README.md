# GrabDown - HTML to Markdown Chrome Extension

A Chrome extension that converts web pages to clean, well-formatted Markdown. Includes optional AI-powered refinement using any OpenAI-compatible API.

## Features

- **One-click conversion**: Convert any web page to Markdown instantly
- **Smart content detection**: Automatically finds the main content area
- **Customizable CSS selectors**: Target specific page elements
- **Citation generation**: Convert links to numbered references
- **AI refinement**: Clean up and improve markdown using any OpenAI-compatible API
- **Configurable settings**: Control images, links, tables, and cleanup rules
- **Export/Import settings**: Share your configuration

## Installation

### From Source (Developer Mode)

1. Clone or download this repository
2. Open Chrome and go to `chrome://extensions/`
3. Enable "Developer mode" (toggle in top right)
4. Click "Load unpacked"
5. Select the `extension` folder

### Generate Proper Icons (Optional)

The extension comes with placeholder icons. For better-looking icons:

**Option 1: Browser-based**
1. Open `extension/generate-icons.html` in your browser
2. Click "Download All Icons"
3. Save the files to the `extension/icons/` folder

**Option 2: Node.js**
```bash
cd extension
npm install canvas
node create-icons.js
```

## Usage

1. Navigate to any web page you want to convert
2. Click the GrabDown extension icon
3. Configure options:
   - **Include images**: Keep image references in markdown
   - **Include links**: Keep hyperlinks
   - **Include tables**: Convert HTML tables to GFM tables
   - **Generate citations**: Convert links to numbered references
   - **CSS Selector**: Target specific elements (e.g., `article`, `.post-content`)
   - **Refine with AI**: Use AI to clean up the output
4. Click "Convert to Markdown"
5. Copy the result to your clipboard

## AI Configuration

To use AI-powered refinement:

1. Click "Settings" in the extension popup
2. Configure your AI provider:
   - **API URL**: The chat completions endpoint (e.g., `https://api.openai.com/v1/chat/completions`)
   - **API Key**: Your API key
   - **Model Name**: The model to use (e.g., `gpt-4o-mini`, `claude-3-haiku-20240307`)
   - **Max Tokens**: Maximum response length
3. Customize the system prompt if desired
4. Click "Test Connection" to verify
5. Save settings

### Compatible AI Providers

Any OpenAI-compatible chat completions API works, including:

- **OpenAI**: `https://api.openai.com/v1/chat/completions`
- **Anthropic** (via proxy): Various proxies available
- **Azure OpenAI**: `https://{resource}.openai.azure.com/openai/deployments/{model}/chat/completions?api-version=2024-02-15-preview`
- **Local models**: Ollama, LM Studio, etc.
- **Other providers**: Groq, Together AI, Anyscale, etc.

## Cleanup Rules

Configure elements to remove before conversion in Settings:

```
nav, footer, header, aside, .sidebar, .ads, .advertisement,
.cookie-banner, [role="navigation"], .social-share, .comments
```

Use CSS selectors, one per line or comma-separated.

## Project Structure

```
extension/
├── manifest.json          # Chrome extension manifest
├── popup.html             # Main popup UI
├── popup.css              # Popup styles
├── popup.js               # Popup logic
├── options.html           # Settings page
├── options.css            # Settings styles
├── options.js             # Settings logic
├── content.js             # Content script (extracts page HTML)
├── background.js          # Service worker (handles AI calls)
├── lib/
│   └── html2markdown.js   # HTML to Markdown converter
├── icons/
│   ├── icon16.png
│   ├── icon32.png
│   ├── icon48.png
│   └── icon128.png
├── create-icons.js        # Icon generation script
└── generate-icons.html    # Browser-based icon generator
```

## How It Works

1. **Content Extraction**: The content script extracts HTML from the active tab
2. **HTML Cleaning**: Removes scripts, styles, ads, navigation, and other non-content elements
3. **Markdown Conversion**: Custom converter transforms HTML to clean Markdown
4. **AI Refinement** (optional): Sends markdown to AI for further cleanup
5. **Output**: Clean markdown ready to copy

## Tips

- Use the CSS selector field to target specific content (e.g., `article` for blog posts)
- Enable citations for academic or reference materials
- Configure cleanup rules to remove site-specific noise
- Test your AI configuration before converting large pages

## Privacy

- All processing happens locally in your browser
- HTML content never leaves your browser unless AI refinement is enabled
- AI refinement sends only the converted markdown (not raw HTML) to your configured API
- API keys are stored locally in Chrome's extension storage

## License

MIT License
