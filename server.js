// Local runner. On Vercel, public/ and api/ are served directly.
import http from 'node:http';
import { readFile } from 'node:fs/promises';

try { process.loadEnvFile('.env'); } catch {}
const { default: analyze } = await import('./api/analyze.js');
const port = process.env.PORT || 3000;

http.createServer(async (req, res) => {
  const url = req.url.split('?')[0];
  if (url === '/analyze') {
    const chunks = [];
    let size = 0;
    for await (const c of req) {
      if ((size += c.length) > 4_500_000) { res.statusCode = 413; return res.end(); }
      chunks.push(c);
    }
    try { req.body = JSON.parse(Buffer.concat(chunks)); } catch { req.body = null; }
    return analyze(req, res);
  }
  if (url === '/') {
    res.setHeader('content-type', 'text/html; charset=utf-8');
    return res.end(await readFile('public/index.html'));
  }
  res.statusCode = 404;
  res.end('Not found');
}).listen(port, () => console.log(`http://localhost:${port}`));
