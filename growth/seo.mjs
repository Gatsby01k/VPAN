import { escapeHtml, localizedUrl, scriptJson } from './engine.mjs';

export function renderHead(
  html,
  { origin, pathname, language, metadata, article, bootstrap, noindex = false },
) {
  const title = article
    ? (language === 'ru' ? article.titleRu : article.title) + ' — VlaDDoS Network'
    : metadata.title;
  const description = article
    ? language === 'ru'
      ? article.summaryRu
      : article.summary
    : metadata.description;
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
    );
  html = html.replace(
    /(<meta property="og:type" content=")[^"]*("\s*\/?>)/,
    `$1${article ? 'article' : 'website'}$2`,
  );
  const indexable = !(noindex || metadata.noindex);
  let tags = indexable ? '' : '<meta name="robots" content="noindex, nofollow" />';
  if (origin && indexable) {
    const canonical = localizedUrl(origin, pathname, language);
    const english = localizedUrl(origin, pathname, 'en');
    const russian = localizedUrl(origin, pathname, 'ru');
    const image =
      origin +
      (article || pathname === '/knowledge'
        ? '/assets/editorial/field-notebook-960.webp'
        : '/assets/editorial/hero.webp');
    tags += `<link rel="canonical" href="${escapeHtml(canonical)}"/><link rel="alternate" hreflang="en" href="${escapeHtml(english)}"/><link rel="alternate" hreflang="ru" href="${escapeHtml(russian)}"/><link rel="alternate" hreflang="x-default" href="${escapeHtml(english)}"/><meta property="og:url" content="${escapeHtml(canonical)}"/><meta property="og:image" content="${escapeHtml(image)}"/>`;
    tags += `<meta property="og:locale" content="${language === 'ru' ? 'ru_RU' : 'en_US'}"/><meta name="twitter:card" content="summary_large_image"/><meta name="twitter:title" content="${escapeHtml(title)}"/><meta name="twitter:description" content="${escapeHtml(description)}"/>`;
    const graph = [
      {
        '@type': 'Organization',
        '@id': origin + '/#organization',
        name: 'VlaDDoS Network',
        url: origin,
        logo: origin + '/favicon.svg',
      },
      {
        '@type': 'WebSite',
        '@id': origin + '/#website',
        url: origin,
        name: 'VlaDDoS Network',
        inLanguage: ['en', 'ru'],
        publisher: { '@id': origin + '/#organization' },
      },
    ];
    graph.push({
      '@type': 'WebPage',
      '@id': canonical + '#page',
      name: title,
      description,
      url: canonical,
      inLanguage: language,
      isPartOf: { '@id': origin + '/#website' },
    });
    if (article) {
      graph.push({
        '@type': 'Article',
        headline: title.replace(/ — VlaDDoS Network$/, ''),
        description,
        image,
        mainEntityOfPage: { '@id': canonical + '#page' },
        inLanguage: language,
        ...(article.publishedAt ? { datePublished: article.publishedAt } : {}),
        ...(article.updatedAt ? { dateModified: article.updatedAt } : {}),
        author: { '@type': 'Organization', name: article.author },
        publisher: { '@id': origin + '/#organization' },
        citation: bootstrap.sources
          .filter((s) => article.sourceIds.includes(s.id))
          .map((s) => s.url),
      });
      graph.push({
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'VlaDDoS Network',
            item: localizedUrl(origin, '/', language),
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: language === 'ru' ? 'База знаний' : 'Knowledge',
            item: localizedUrl(origin, '/knowledge', language),
          },
          {
            '@type': 'ListItem',
            position: 3,
            name: title.replace(/ — VlaDDoS Network$/, ''),
            item: canonical,
          },
        ],
      });
    }
    tags += `<script type="application/ld+json">${scriptJson({ '@context': 'https://schema.org', '@graph': graph })}</script>`;
  }
  tags += `<script id="vladdos-bootstrap" type="application/json">${scriptJson({ ...bootstrap, language })}</script>`;
  return html.replace('</head>', () => tags + '</head>');
}
