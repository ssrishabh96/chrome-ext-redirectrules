# RedirectRules — URL Redirect Manager

A Chrome extension for managing URL redirect rules with pattern matching, wildcard, and regex support. Perfect for developers, QA engineers, and testers who need to redirect URLs during development.

## Features

- **Three matching modes**: Contains, Wildcard (`*`, `?`), and Regex
- **URL Tester**: Test any URL against your rules before activating
- **One-click toggle**: Enable/disable individual rules or all at once
- **Priority system**: Control which rule takes precedence
- **Regex substitution**: Use capture groups (`\1`, `\2`) in redirects
- **Import/Export**: Share rule sets as JSON between team members
- **Duplicate rules**: Quickly create variations of existing rules
- **Badge counter**: See how many rules are active at a glance
- **Dark theme**: Clean developer-tool aesthetic
- **Zero external dependencies**: No API keys, no cloud, no tracking

## Use Cases

- **Dev → Staging**: Redirect `localhost:3000` requests to `staging.example.com`
- **API mocking**: Redirect production API calls to local mock servers
- **A/B testing**: Route specific URL patterns to different test variants
- **Domain migration**: Test redirects before implementing them server-side
- **CDN bypass**: Temporarily route CDN URLs to origin during debugging
- **Environment switching**: Swap between dev/staging/production endpoints

## How It Works

RedirectRules uses Chrome's `declarativeNetRequest` API (MV3) for fast, efficient redirects that happen at the network level before the request is sent. This means:
- **No content scripts** needed on pages
- **Minimal performance impact** — redirects are handled by Chrome's native engine
- **Works on all page types** — including main frames, iframes, XHR, scripts, and media

## Installation

1. Download or clone this repository
2. Open Chrome and navigate to `chrome://extensions/`
3. Enable "Developer mode" (top right toggle)
4. Click "Load unpacked" and select the extension folder
5. The RedirectRules icon appears in your toolbar

## Privacy

- All rules are stored locally in Chrome's storage
- No data is sent to any server
- No analytics or tracking
- No external API calls

## Version

1.0.0 — Initial release

## License

MIT
