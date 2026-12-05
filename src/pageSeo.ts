import type { Guide, ResearchSource } from './growth';
import { label, networkMeta, type Language } from './network';
import { paymentRfpPath, rfpTitle } from './paymentRfp';
import mozambique from '../shared/mozambique.json';

export function pageSeo(
  pathname: string,
  language: Language | 'pt',
  { origin, articles, sources }: { origin: string; articles: Guide[]; sources: ResearchSource[] },
) {
  const path = pathname.replace(/\/+$/, '') || '/';
  const baseLanguage = language === 'pt' ? 'en' : language;
  const metadata = networkMeta(path, baseLanguage);
  const portuguese = path === mozambique.path && language === 'pt';
  const article = articles.find((guide) => path === '/knowledge/' + guide.slug);
  const articleTitle = article && label({ en: article.title, ru: article.titleRu }, baseLanguage);
  const title = portuguese
    ? `${mozambique.title.pt} — VlaDDoS Network`
    : articleTitle
      ? `${articleTitle} — VlaDDoS Network`
      : metadata.title;
  const description = portuguese
    ? mozambique.description.pt
    : article
      ? label({ en: article.summary, ru: article.summaryRu }, baseLanguage)
      : metadata.description;
  const indexable = Boolean(article) || !metadata.noindex;
  const type = article ? 'article' : 'website';
  const rfp = path === paymentRfpPath;
  const base = { title, description, type, indexable };
  if (!origin || !indexable) return { ...base, public: undefined };

  const english = origin + path;
  const russian = english + '?lang=ru';
  const ptUrl = path === mozambique.path ? english + '?lang=pt' : undefined;
  const canonical = portuguese ? ptUrl! : language === 'ru' ? russian : english;
  const locale = portuguese ? 'pt_MZ' : language === 'ru' ? 'ru_RU' : 'en_US';
  const image =
    origin +
    (article || rfp || path === '/knowledge'
      ? '/assets/editorial/field-notebook-960.webp'
      : '/assets/editorial/hero.webp');
  const organization = { '@id': origin + '/#organization' };
  const website = { '@id': origin + '/#website' };
  const webpage = { '@id': canonical + '#page' };
  const graph: Record<string, unknown>[] = [
    {
      '@type': 'Organization',
      ...organization,
      name: 'VlaDDoS Network',
      url: origin,
      logo: origin + '/favicon.svg',
    },
    {
      '@type': 'WebSite',
      ...website,
      name: 'VlaDDoS Network',
      url: origin,
      inLanguage: ['en', 'ru', 'pt-MZ'],
      publisher: organization,
    },
    {
      '@type': 'WebPage',
      ...webpage,
      name: title,
      description,
      url: canonical,
      inLanguage: language,
      isPartOf: website,
    },
  ];
  if (article) {
    graph.push({
      '@type': 'Article',
      headline: articleTitle,
      description,
      image,
      mainEntityOfPage: webpage,
      inLanguage: language,
      ...(article.publishedAt ? { datePublished: article.publishedAt } : {}),
      ...(article.updatedAt ? { dateModified: article.updatedAt } : {}),
      author: { '@type': 'Organization', name: article.author },
      publisher: organization,
      citation: sources.filter((source) => article.sourceIds.includes(source.id)).map((s) => s.url),
    });
  }
  if (article || rfp || metadata.countryName) {
    const parent = article || rfp ? '/knowledge' : '/markets';
    const parentLabel =
      article || rfp
        ? label({ en: 'Payment guides', ru: 'Гайды по платежам' }, baseLanguage)
        : label({ en: 'Markets', ru: 'Рынки' }, baseLanguage);
    const trail = [
      { name: 'VlaDDoS Network', item: origin + '/' },
      { name: parentLabel, item: origin + parent },
    ];
    graph.push({
      '@type': 'BreadcrumbList',
      itemListElement: [
        ...trail.map(({ name, item }) => ({
          name,
          item: item + (language === 'ru' ? '?lang=ru' : ''),
        })),
        {
          name:
            articleTitle ||
            (rfp
              ? label(rfpTitle, baseLanguage)
              : portuguese
                ? 'Moçambique'
                : metadata.countryName),
          item: canonical,
        },
      ].map((item, index) => ({ '@type': 'ListItem', position: index + 1, ...item })),
    });
  }
  return {
    ...base,
    public: {
      canonical,
      alternates: {
        en: english,
        ru: russian,
        ...(ptUrl ? { 'pt-MZ': ptUrl } : {}),
        'x-default': english,
      },
      image,
      locale,
      structuredData: { '@context': 'https://schema.org', '@graph': graph },
    },
  };
}
