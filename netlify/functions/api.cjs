const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

let cachedHandler = null;

function resolveServerPath() {
  const candidates = [
    path.resolve(process.cwd(), 'server/index.js'),
    path.resolve(__dirname, 'server/index.js'),
    path.resolve(__dirname, '../../server/index.js'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return pathToFileURL(p).href;
  }
  throw new Error(`Cannot locate server/index.js. Tried: ${candidates.join(', ')}`);
}

exports.handler = async (event, context) => {
  if (!cachedHandler) {
    const serverUrl = resolveServerPath();
    const [{ default: serverless }, { app }] = await Promise.all([
      import('serverless-http'),
      import(serverUrl),
    ]);
    cachedHandler = serverless(app);
  }

  if (event.path && event.path.startsWith('/.netlify/functions/api')) {
    event.path = event.path.replace(/^\/\.netlify\/functions\/api/, '/api');
  }
  if (event.rawUrl) {
    event.rawUrl = event.rawUrl.replace('/.netlify/functions/api', '/api');
  }

  return cachedHandler(event, context);
};
