import fs from 'fs';
import path from 'path';

const FALLBACK_ROBOTS = [
  'User-agent: *',
  'Allow: /',
  'Disallow: /admin',
  'Disallow: /api/',
  'Disallow: /cart',
  'Disallow: /checkout',
  'Disallow: /pay/',
  'Sitemap: https://devsparksoft.com.bd/sitemap.xml',
  '',
].join('\n');

export default function handler(_req: any, res: any) {
  let content = FALLBACK_ROBOTS;
  try {
    const distRobots = path.join(process.cwd(), 'dist', 'robots.txt');
    if (fs.existsSync(distRobots)) {
      content = fs.readFileSync(distRobots, 'utf-8');
    }
  } catch {
    // Use canonical fallback
  }
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=3600, must-revalidate');
  res.status(200).send(content);
}
