import type { Guide, ResearchSource } from './growth';
import {
  brandTitle,
  label,
  networkMeta,
  paymentCostPath,
  providerFitPaths,
  type Language,
} from './network';
import { paymentRfpPath, rfpTitle } from './paymentRfp';
import mozambique from '../shared/mozambique.json';

/* A page with a drawn cover shares a card cut from that plate, signed on its paper like the home
   card. Previews crop to 1.91 : 1, so every card is 1200 × 630. */
const shareCards = {
  network: {
    en: 'a boy joins two gold clasps on a pink cord',
    ru: 'мальчик соединяет две золотые застёжки на розовом шнуре',
  },
  markets: {
    en: 'a boy turns a brass globe crossed by a pink cord',
    ru: 'мальчик крутит латунный глобус, через который натянут розовый шнур',
  },
  about: {
    en: 'a boy pins notes and photos to a board linked with pink thread',
    ru: 'мальчик прикалывает записки и фото к доске, связанные розовой нитью',
  },
  industries: {
    en: 'a boy with a spray can fixes blank badges of different shapes',
    ru: 'мальчик с баллончиком закрепляет пустые знаки разной формы',
  },
  knowledge: {
    en: 'a boy reads a ledger with a magnifying glass under a desk lamp',
    ru: 'мальчик читает журнал с лупой под настольной лампой',
  },
  'provider-fit': {
    en: 'a boy turns a key in a brass padlock marked V',
    ru: 'мальчик поворачивает ключ в латунном замке с буквой V',
  },
  fees: {
    en: 'a boy weighs coins against a note on brass scales',
    ru: 'мальчик взвешивает монеты и записку на латунных весах',
  },
  rfp: {
    en: 'a boy holds up two envelopes sealed with pink wax',
    ru: 'мальчик держит два конверта с розовыми сургучными печатями',
  },
};
function shareCard(path: string): keyof typeof shareCards | undefined {
  if (path === '/network' || path === '/about' || path === '/industries') {
    return path.slice(1) as 'network' | 'about' | 'industries';
  }
  if (path === '/markets' || path.startsWith('/markets/')) return 'markets';
  if (path === '/knowledge' || path.startsWith('/knowledge/')) return 'knowledge';
  if (providerFitPaths.includes(path)) return 'provider-fit';
  if (path === paymentCostPath) return 'fees';
  if (path === paymentRfpPath) return 'rfp';
}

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
    ? brandTitle(mozambique.title.pt)
    : articleTitle
      ? brandTitle(articleTitle)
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
  const card = shareCard(path);
  // The home card is the cover with its headline, so there is one in each language.
  const home = baseLanguage === 'ru' ? 'home-ru' : 'home';
  const image = `${origin}/assets/share/${card ?? home}.jpg`;
  const imageSize = [1200, 630];
  const imageAlt =
    'VlaDDoS Network: ' +
    label(
      card
        ? shareCards[card]
        : {
            en: '“Who would you like to meet?” A boy holds a pink cord that leads to a gold roulette wheel',
            ru: '«С кем вас познакомить?» Мальчик держит розовый шнур, ведущий к золотой рулетке',
          },
      baseLanguage,
    );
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
      imageSize,
      imageAlt,
      locale,
      structuredData: { '@context': 'https://schema.org', '@graph': graph },
    },
  };
}
