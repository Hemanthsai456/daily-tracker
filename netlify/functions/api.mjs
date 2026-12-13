import serverless from 'serverless-http';
import { app } from '../../server/index.js';

const baseHandler = serverless(app);

export const handler = async (event, context) => {
  // Netlify redirects /api/* -> /.netlify/functions/api/*, so normalize path back to /api/*
  if (event.path && event.path.startsWith('/.netlify/functions/api')) {
    event.path = event.path.replace(/^\/\.netlify\/functions\/api/, '/api');
  }
  if (event.rawUrl) {
    event.rawUrl = event.rawUrl.replace('/.netlify/functions/api', '/api');
  }
  return baseHandler(event, context);
};
