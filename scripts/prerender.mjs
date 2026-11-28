import fs from 'node:fs';
import path from 'node:path';
import { renderPage, pageMeta } from '../dist-server/entry-server.mjs';
import { staticRoutes } from '../growth/catalog.mjs';
import { siteOrigin } from '../growth/engine.mjs';
import { renderHead } from '../growth/seo.mjs';
import { staticGuides, staticContent } from '../growth/static.mjs';
const root = path.resolve('dist');
const template = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
fs.writeFileSync(path.join(root, 'shell.html'), template);
const origin = siteOrigin(process.env.PUBLIC_SITE_URL || 'https://www.vladdos.com');
const editorialRoutes = staticGuides.map((guide) => '/knowledge/' + guide.slug);
for (const route of [...staticRoutes, ...editorialRoutes, '/admin', '/404']) {
  const bootstrap = staticContent(
    route.startsWith('/knowledge/') ? route.slice('/knowledge/'.length) : '',
    origin,
  );
  for (const language of ['en', 'ru']) {
    const url = route + (language === 'ru' ? '?lang=ru' : '');
    const html = renderHead(
      template.replace('<!--app-html-->', () => renderPage(url, { ...bootstrap, language })),
      {
        origin,
        pathname: route,
        language,
        metadata: pageMeta(route, language),
        article: bootstrap.articles.find((guide) => '/knowledge/' + guide.slug === route),
        bootstrap,
        noindex: route === '/admin' || route === '/404',
      },
    );
    // Keep public route paths absent from the filesystem so Vercel can evaluate
    // the language rewrite before serving a static file. Node uses shell.html for SSR.
    const directory = path.join(root, '__pages', language, route);
    fs.mkdirSync(directory, { recursive: true });
    fs.writeFileSync(path.join(directory, 'index.html'), html);
  }
}
// The Vite entry is now a rendering input; a root index would shadow language rewrites.
fs.unlinkSync(path.join(root, 'index.html'));
fs.mkdirSync(path.join(root, '404'), { recursive: true });
fs.copyFileSync(path.join(root, '__pages/en/404/index.html'), path.join(root, '404/index.html'));
fs.copyFileSync(path.join(root, '__pages/en/404/index.html'), path.join(root, '404.html'));
fs.writeFileSync(
  path.join(root, 'robots.txt'),
  'User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\nDisallow: /shell.html\nDisallow: /__pages/\nSitemap: ' +
    origin +
    '/sitemap.xml\n',
);
console.log(`Prerendered ${staticRoutes.length + editorialRoutes.length + 2} routes in EN and RU.`);
