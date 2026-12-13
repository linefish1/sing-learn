/**
 * 静态服务器 —— 为本机 + 局域网设备预览 sing-player/demo.html
 *
 * 关键：手机浏览器用 http://<局域网IP> 打开属于「非安全上下文」，
 *       navigator.mediaDevices 会是 undefined，麦克风（跟唱核心）不可用。
 *       所以优先用 cert/ 下的自签名证书起 HTTPS，手机 Chrome 里允许该证书后
 *       https://<IP> 即成为安全上下文，getUserMedia 才能拿到麦克风。
 *
 * 用法： node serve.cjs [port]
 */
const fs = require('fs');
const path = require('path');
const os = require('os');

const PORT = Number(process.argv[2] || 8321);
const ROOT = __dirname;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

const CERT_DIR = path.join(ROOT, 'cert');
const keyPath = path.join(CERT_DIR, 'key.pem');
const certPath = path.join(CERT_DIR, 'cert.pem');

const handler = (req, res) => {
  let rel = decodeURIComponent(req.url.split('?')[0]);
  if (rel === '/' || rel === '') rel = '/demo.html';

  const abs = path.join(ROOT, rel);
  if (!abs.startsWith(ROOT)) {
    res.writeHead(403).end('403');
    return;
  }

  fs.readFile(abs, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('404 ' + rel);
      return;
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(abs).toLowerCase()] || 'application/octet-stream' });
    res.end(data);
  });
};

function lanAddrs(){
  const addrs = [];
  for (const infos of Object.values(os.networkInterfaces())) {
    for (const info of infos || []) {
      if (info.family === 'IPv4' && !info.internal) addrs.push(info.address);
    }
  }
  return addrs;
}

const hasTLS = !process.argv.includes('--http') && fs.existsSync(keyPath) && fs.existsSync(certPath);

if (hasTLS) {
  const https = require('https');
  https.createServer({ key: fs.readFileSync(keyPath), cert: fs.readFileSync(certPath) }, handler)
    .listen(PORT, '0.0.0.0', () => {
      console.log('sing-player 已启动（HTTPS，安全上下文：麦克风可用）：');
      console.log('  本机  https://localhost:' + PORT + '/demo.html');
      for (const a of lanAddrs()) console.log('  手机  https://' + a + ':' + PORT + '/demo.html');
    });
} else {
  const http = require('http');
  http.createServer(handler).listen(PORT, '0.0.0.0', () => {
    console.log('sing-player 已启动（HTTP，手机端麦克风不可用 —— 缺少 cert/ 证书）：');
    console.log('  本机  http://localhost:' + PORT + '/demo.html');
    for (const a of lanAddrs()) console.log('  局域网 http://' + a + ':' + PORT + '/demo.html');
  });
}
