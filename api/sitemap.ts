import fs from 'fs';
import path from 'path';

const FALLBACK_SITEMAP = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>https://devsparksoft.com.bd/</loc></url>
  <url><loc>https://devsparksoft.com.bd/kits</loc></url>
  <url><loc>https://devsparksoft.com.bd/rental</loc></url>
  <url><loc>https://devsparksoft.com.bd/top-up-starlink</loc></url>
  <url><loc>https://devsparksoft.com.bd/roaming-packages</loc></url>
  <url><loc>https://devsparksoft.com.bd/worldwide-delivery</loc></url>
  <url><loc>https://devsparksoft.com.bd/warranty</loc></url>
  <url><loc>https://devsparksoft.com.bd/retailer</loc></url>
  <url><loc>https://devsparksoft.com.bd/legal</loc></url>
</urlset>`;

export default function handler(_req: any, res: any) {
  let content = FALLBACK_SITEMAP;
  try {
    const distSitemap = path.join(process.cwd(), 'dist', 'sitemap.xml');
    if (fs.existsSync(distSitemap)) {
      content = fs.readFileSync(distSitemap, 'utf-8');
    }
  } catch {
    // Use canonical fallback
  }
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=3600, must-revalidate');
  res.status(200).send(content);
}
