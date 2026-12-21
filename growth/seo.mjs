import { escapeHtml, scriptJson } from './engine.mjs';

export function renderHead(html, { language, seo, bootstrap, styles = [], scripts = [] }) {
  const { title, description, type, indexable, public: page } = seo;
  // Keep the font preloads of the page's language: Russian headings use another face.
  const fonts = language === 'ru' ? 'ru' : 'en';
  html = html
    .replace(/<link\b[^>]*\bdata-font-lang="(\w+)"[^>]*>\s*/g, (tag, owner) =>
      owner === fonts ? tag.replace(/\s*data-font-lang="\w+"/, '') : '',
    )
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
  // A page whose code loads on demand links its own stylesheets, so it arrives styled, and names
  // its scripts, which wait behind the words and the cover like the entry does.
  for (const href of styles)
    tags += `<link rel="stylesheet" crossorigin href="${escapeHtml(href)}">`;
  for (const href of scripts)
    tags += `<link rel="modulepreload" crossorigin fetchpriority="low" href="${escapeHtml(href)}">`;
  if (page) {
    tags += `<link rel="canonical" href="${escapeHtml(page.canonical)}"/>`;
    for (const [language, href] of Object.entries(page.alternates))
      tags += `<link rel="alternate" hreflang="${language}" href="${escapeHtml(href)}"/>`;
    tags += `<meta property="og:url" content="${escapeHtml(page.canonical)}"/><meta property="og:image" content="${escapeHtml(page.image)}"/>${page.imageSize ? `<meta property="og:image:width" content="${page.imageSize[0]}"/><meta property="og:image:height" content="${page.imageSize[1]}"/>` : ''}${page.imageAlt ? `<meta property="og:image:alt" content="${escapeHtml(page.imageAlt)}"/>` : ''}<meta property="og:locale" content="${page.locale}"/><meta name="twitter:card" content="summary_large_image"/><meta name="twitter:title" content="${escapeHtml(title)}"/><meta name="twitter:description" content="${escapeHtml(description)}"/><meta name="twitter:image" content="${escapeHtml(page.image)}"/>${page.imageAlt ? `<meta name="twitter:image:alt" content="${escapeHtml(page.imageAlt)}"/>` : ''}`;
    tags += `<script type="application/ld+json" id="vladdos-page-schema">${scriptJson(page.structuredData)}</script>`;
  }
  tags += `<script id="vladdos-bootstrap" type="application/json">${scriptJson({ ...bootstrap, language })}</script>`;
  return html.replace('</head>', () => tags + '</head>');
}
