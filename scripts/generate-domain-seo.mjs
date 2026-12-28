import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';
import * as esbuild from 'esbuild';

const rootDir = process.cwd();
const distDir = path.resolve(rootDir, 'dist');
const publicDir = path.resolve(rootDir, 'public');
const indexPath = path.join(distDir, 'index.html');

if (!fs.existsSync(indexPath)) {
  console.error('[generate-domain-seo] dist/index.html not found. Run vite build first.');
  process.exit(1);
}

const baseHtml = fs.readFileSync(indexPath, 'utf-8');

// Bundle src/lib/domainConfig.ts + src/lib/localeRouting.ts so static generation uses the exact same single source of truth as SSR.
const tmpBundlePath = path.join(distDir, '.seo-generator-bundle.mjs');
esbuild.buildSync({
  stdin: {
    contents: `
      export {
        PRIMARY_CANONICAL_DOMAIN,
        buildDomainHtmlDocument,
        generateRobotsTxt,
        generateSitemapXml,
        getIndexableSitemapBasePages,
      } from './src/lib/domainConfig.ts';
      export {
        PUBLISHED_SEO_LOCALES,
        buildLocalePath,
      } from './src/lib/localeRouting.ts';
    `,
    resolveDir: rootDir,
    loader: 'ts',
  },
  bundle: true,
  platform: 'node',
  format: 'esm',
  outfile: tmpBundlePath,
});

try {
  const mod = await import(`${pathToFileURL(tmpBundlePath).href}?t=${Date.now()}`);
  const {
    PRIMARY_CANONICAL_DOMAIN,
    buildDomainHtmlDocument,
    generateRobotsTxt,
    generateSitemapXml,
    getIndexableSitemapBasePages,
    PUBLISHED_SEO_LOCALES,
    buildLocalePath,
  } = mod;

  const primaryDomain = PRIMARY_CANONICAL_DOMAIN || 'devsparksoft.com.bd';
  const staticVisitorCountry = { countryCode: null, source: 'static_fallback' };

  // 1. Primary canonical root entry HTML (https://devsparksoft.com.bd/)
  const primaryRootHtml = buildDomainHtmlDocument(
    baseHtml,
    primaryDomain,
    '/',
    staticVisitorCountry
  );
  fs.writeFileSync(indexPath, primaryRootHtml, 'utf-8');

  // 2. Prerender public /retailer static HTML as dist/retailer.html (served cleanly at /retailer with cleanUrls: true,
  //    avoiding directory trailing-slash redirects and keeping /retailer/login & /retailer/portal routed cleanly via SPA fallback)
  const retailerPublicHtml = buildDomainHtmlDocument(
    baseHtml,
    primaryDomain,
    '/retailer',
    staticVisitorCountry
  );
  fs.writeFileSync(path.join(distDir, 'retailer.html'), retailerPublicHtml, 'utf-8');

  // 3. Prerender static localized HTML for every published locale route under primary canonical domain
  const basePages = getIndexableSitemapBasePages(primaryDomain);
  const seenLocalizedPaths = new Set(['/', '/retailer']);
  let prerenderedCount = 1; // includes dist/retailer.html

  for (const page of basePages) {
    for (const loc of PUBLISHED_SEO_LOCALES) {
      const localizedPath = buildLocalePath(page.path, loc.code);
      if (seenLocalizedPaths.has(localizedPath)) continue;
      seenLocalizedPaths.add(localizedPath);

      const cleanRel = localizedPath.replace(/^\/+/, '');
      const targetDir = path.join(distDir, cleanRel);
      fs.mkdirSync(targetDir, { recursive: true });

      const html = buildDomainHtmlDocument(
        baseHtml,
        primaryDomain,
        localizedPath,
        staticVisitorCountry
      );
      fs.writeFileSync(path.join(targetDir, 'index.html'), html, 'utf-8');
      prerenderedCount++;
    }
  }

  // 4. Write unified canonical sitemap.xml and robots.txt (primary domain https://devsparksoft.com.bd only)
  const canonicalSitemap = generateSitemapXml(primaryDomain);
  const canonicalRobots = generateRobotsTxt(primaryDomain);

  for (const targetDir of [distDir, publicDir]) {
    if (!fs.existsSync(targetDir)) continue;
    fs.writeFileSync(path.join(targetDir, 'sitemap.xml'), canonicalSitemap, 'utf-8');
    fs.writeFileSync(path.join(targetDir, 'robots.txt'), canonicalRobots, 'utf-8');
    fs.writeFileSync(path.join(targetDir, 'sitemap-devsparksoft.xml'), canonicalSitemap, 'utf-8');
    fs.writeFileSync(path.join(targetDir, 'robots-devsparksoft.txt'), canonicalRobots, 'utf-8');
  }

  console.log(
    `[generate-domain-seo] Generated canonical ${primaryDomain} root, retailer.html, ${prerenderedCount} prerendered SEO HTML pages, sitemap.xml, and robots.txt.`
  );
} finally {
  if (fs.existsSync(tmpBundlePath)) {
    fs.unlinkSync(tmpBundlePath);
  }
}
