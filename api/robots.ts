import { PRIMARY_CANONICAL_DOMAIN, generateRobotsTxt } from '../src/lib/domainConfig';

export default function handler(_req: any, res: any) {
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=3600, must-revalidate');
  res.status(200).send(generateRobotsTxt(PRIMARY_CANONICAL_DOMAIN));
}
