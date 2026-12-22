import type { Express, Request, Response } from 'express';
import { escapeHtml } from '../../shared/sanitize.ts';

const PUBLIC_SITEMAP_ENTRIES = [
  { path: '/', changefreq: 'weekly', priority: '1.0' },
  { path: '/about', changefreq: 'monthly', priority: '0.8' },
  { path: '/pricing', changefreq: 'monthly', priority: '0.8' },
  { path: '/privacy', changefreq: 'yearly', priority: '0.5' },
  { path: '/terms', changefreq: 'yearly', priority: '0.5' },
  { path: '/medical-notes', changefreq: 'monthly', priority: '0.7' },
  { path: '/support', changefreq: 'monthly', priority: '0.6' },
] as const;

export function resolvePublicOrigin(req: Request): string {
  const configuredAppUrl = process.env.APP_URL?.trim();
  if (
    configuredAppUrl &&
    configuredAppUrl !== 'MY_APP_URL' &&
    /^https?:\/\//i.test(configuredAppUrl)
  ) {
    try {
      return new URL(configuredAppUrl).origin;
    } catch {
      // Fall back to request host headers
    }
  }

  const rawProto = req.headers['x-forwarded-proto'];
  const proto =
    typeof rawProto === 'string' && rawProto.trim()
      ? rawProto.split(',')[0].trim().toLowerCase() === 'https'
        ? 'https'
        : 'http'
      : req.secure
        ? 'https'
        : 'http';

  const rawHost = req.headers['x-forwarded-host'] ?? req.headers.host;
  const hostCandidate =
    typeof rawHost === 'string' ? rawHost.split(',')[0].trim() : '';

  // Reject CRLF/whitespace or invalid host characters cleanly
  const safeHost = /^[a-z0-9.-]+(:\d+)?$/i.test(hostCandidate)
    ? hostCandidate
    : 'localhost:3000';

  return `${proto}://${safeHost}`;
}

export function buildRobotsTxt(origin: string): string {
  return [
    'User-agent: *',
    'Allow: /',
    'Allow: /about',
    'Allow: /pricing',
    'Allow: /privacy',
    'Allow: /terms',
    'Allow: /medical-notes',
    'Allow: /support',
    'Disallow: /api/',
    '',
    `Sitemap: ${origin}/sitemap.xml`,
    '',
  ].join('\n');
}

export function buildSitemapXml(origin: string, lastmodDate: string): string {
  const safeLastmod = escapeHtml(lastmodDate);
  const urlBlocks = PUBLIC_SITEMAP_ENTRIES.map((entry) => {
    const loc = escapeHtml(`${origin}${entry.path}`);
    return [
      '  <url>',
      `    <loc>${loc}</loc>`,
      `    <lastmod>${safeLastmod}</lastmod>`,
      `    <changefreq>${entry.changefreq}</changefreq>`,
      `    <priority>${entry.priority}</priority>`,
      '  </url>',
    ].join('\n');
  }).join('\n');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    urlBlocks,
    '</urlset>',
    '',
  ].join('\n');
}

export function buildSiteManifestXml(origin: string, lastmodDate: string): string {
  const safeSitemapLoc = escapeHtml(`${origin}/sitemap.xml`);
  const safeLastmod = escapeHtml(lastmodDate);
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    '  <sitemap>',
    `    <loc>${safeSitemapLoc}</loc>`,
    `    <lastmod>${safeLastmod}</lastmod>`,
    '  </sitemap>',
    '</sitemapindex>',
    '',
  ].join('\n');
}

export function registerSeoRoutes(app: Express): void {
  app.get('/robots.txt', (req: Request, res: Response) => {
    const origin = resolvePublicOrigin(req);
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(buildRobotsTxt(origin));
  });

  app.get('/sitemap.xml', (req: Request, res: Response) => {
    const origin = resolvePublicOrigin(req);
    const today = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(buildSitemapXml(origin, today));
  });

  app.get('/manifest.xml', (req: Request, res: Response) => {
    const origin = resolvePublicOrigin(req);
    const today = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(buildSiteManifestXml(origin, today));
  });
}
