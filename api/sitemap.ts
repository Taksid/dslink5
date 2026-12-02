import { PRIMARY_CANONICAL_DOMAIN, generateSitemapXml } from '../src/lib/domainConfig';

export default function handler(_req: any, res: any) {
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=3600, must-revalidate');
  res.status(200).send(generateSitemapXml(PRIMARY_CANONICAL_DOMAIN));
}
