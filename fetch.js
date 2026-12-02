// Vercel Serverless Function: /api/fetch?url=<news link>
const UA = [
  'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36',
  'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
  'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'
];

const decode = s => (s || '')
  .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'")
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).trim();

function meta(html, names) {
  for (const n of names) {
    const a = new RegExp(`<meta[^>]+(?:property|name)=["']${n}["'][^>]*content=["']([^"']*)["']`, 'i').exec(html);
    const b = new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${n}["']`, 'i').exec(html);
    const v = (a && a[1]) || (b && b[1]);
    if (v) return decode(v);
  }
  return '';
}

function isPrivate(host) {
  return /^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|0\.|\[?::1)/i.test(host);
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 's-maxage=600');
  const url = req.query.url;
  let u;
  try { u = new URL(url); } catch (e) { return res.status(400).json({ error: 'bad url' }); }
  if (!/^https?:$/.test(u.protocol) || isPrivate(u.hostname)) return res.status(400).json({ error: 'bad url' });

  for (const ua of UA) {
    try {
      const r = await fetch(u.href, {
        headers: { 'User-Agent': ua, 'Accept': 'text/html,*/*', 'Accept-Language': 'bn,en;q=0.8' },
        redirect: 'follow',
        signal: AbortSignal.timeout(9000)
      });
      if (!r.ok) continue;
      const html = (await r.text()).slice(0, 600000);
      const title = meta(html, ['og:title', 'twitter:title']) || decode((/<title[^>]*>([^<]*)<\/title>/i.exec(html) || [])[1]);
      let image = meta(html, ['og:image', 'og:image:url', 'twitter:image', 'twitter:image:src']);
      const site = meta(html, ['og:site_name']) || u.hostname.replace(/^www\./, '');
      if (image) { try { image = new URL(image, r.url || u.href).href; } catch (e) {} }
      if (title || image) return res.status(200).json({ title, image, site });
    } catch (e) {}
  }
  return res.status(502).json({ error: 'fetch failed' });
}
