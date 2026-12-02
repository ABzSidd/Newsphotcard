// Vercel Serverless Function: /api/img?url=<image url>  (CORS-safe image proxy)
export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  let u;
  try { u = new URL(req.query.url); } catch (e) { return res.status(400).end(); }
  if (!/^https?:$/.test(u.protocol) || /^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/i.test(u.hostname)) return res.status(400).end();
  try {
    const r = await fetch(u.href, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36', 'Referer': u.origin + '/' },
      signal: AbortSignal.timeout(9000)
    });
    const type = r.headers.get('content-type') || '';
    if (!r.ok || !type.startsWith('image/')) return res.status(502).end();
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length > 8e6) return res.status(413).end();
    res.setHeader('Content-Type', type);
    res.setHeader('Cache-Control', 's-maxage=86400');
    res.status(200).send(buf);
  } catch (e) { res.status(502).end(); }
}
