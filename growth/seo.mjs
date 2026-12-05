import { escapeHtml, scriptJson } from './engine.mjs';

export function renderHead(html, { language, seo, bootstrap }) {
  const { title, description, type, indexable, public: page } = seo;
  html = html
    .replace(/<html lang="[^"]*"/, `<html lang="${language}"`)
    .replace(/<title>.*?<\/title>/, () => `<title>${escapeHtml(title)}</title>`)
    .replace(
      /(<meta\s+(?:name="description"|property="og:description")\s+content=")[^"]*("\s*\/?>)/g,
      (_, start, end) => start + escapeHtml(description) + end,
    )
    .replace(
      /(<meta\s+property="og:title"\s+content=")[^"]*("\s*\/?>)/,
      (_, start, end) => start + escapeHtml(title) + end,
    )
    .replace(/(<meta property="og:type" content=")[^"]*("\s*\/?>)/, `$1${type}$2`);
  let tags = indexable ? '' : '<meta name="robots" content="noindex, nofollow" />';
  if (page) {
    tags += `<link rel="canonical" href="${escapeHtml(page.canonical)}"/>`;
    for (const [language, href] of Object.entries(page.alternates))
      tags += `<link rel="alternate" hreflang="${language}" href="${escapeHtml(href)}"/>`;
    tags += `<meta property="og:url" content="${escapeHtml(page.canonical)}"/><meta property="og:image" content="${escapeHtml(page.image)}"/><meta property="og:locale" content="${page.locale}"/><meta name="twitter:card" content="summary_large_image"/><meta name="twitter:title" content="${escapeHtml(title)}"/><meta name="twitter:description" content="${escapeHtml(description)}"/>`;
    tags += `<script type="application/ld+json" id="vladdos-page-schema">${scriptJson(page.structuredData)}</script>`;
  }
  tags += `<script id="vladdos-bootstrap" type="application/json">${scriptJson({ ...bootstrap, language })}</script>`;
  return html.replace('</head>', () => tags + '</head>');
}
