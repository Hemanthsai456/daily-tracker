let cachedHandler = null;

exports.handler = async (event, context) => {
  if (!cachedHandler) {
    const [{ default: serverless }, { app }] = await Promise.all([
      import('serverless-http'),
      import('../../server/index.js'),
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
