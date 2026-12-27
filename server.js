import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

const ALLOWED_PUBLIC_FILES = new Map([
  ['/', 'index.html'],
  ['/index.html', 'index.html'],
  ['/firebase-sync.js', 'firebase-sync.js'],
  ['/firebase-applet-config.json', 'firebase-applet-config.json'],
]);

app.get('*', (req, res, next) => {
  const mapped = ALLOWED_PUBLIC_FILES.get(req.path);
  if (mapped) {
    return res.sendFile(path.join(__dirname, mapped));
  }
  if (!path.extname(req.path)) {
    return res.sendFile(path.join(__dirname, 'index.html'));
  }
  next();
});

app.use((_req, res) => {
  res.status(404).send('Not found');
});

app.listen(PORT, HOST, () => {
  console.log(`Slovenčina Studio running at http://${HOST}:${PORT}`);
});
