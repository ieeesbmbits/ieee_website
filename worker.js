// Cloudflare Worker entry point
// Routes /api/* requests to existing handlers in ./functions/api/
// Serves all static site files from ./dist via env.ASSETS

import {
  onRequestOptions as sendEmailOptions,
  onRequestPost as sendEmailPost
} from './functions/api/send-email.js';
import {
  onRequestOptions as faqsOptions,
  onRequestGet as faqsGet
} from './functions/api/faqs.js';
import {
  onRequestOptions as locationOptions,
  onRequestGet as locationGet
} from './functions/api/location.js';
import {
  onRequestOptions as siteContentOptions,
  onRequestGet as siteContentGet
} from './functions/api/site-content.js';
import {
  onRequestOptions as chatOptions,
  onRequestPost as chatPost
} from './functions/api/chat.js';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const { pathname } = url;
    const method = request.method.toUpperCase();
    const context = { request, env, ctx };

    if (pathname === '/api/send-email') {
      if (method === 'OPTIONS') return sendEmailOptions(context);
      if (method === 'POST') return sendEmailPost(context);
      return new Response(
        JSON.stringify({ success: false, error: 'Method not allowed' }),
        {
          status: 405,
          headers: { 'Content-Type': 'application/json; charset=utf-8' }
        }
      );
    }

    if (pathname === '/api/faqs') {
      if (method === 'OPTIONS') return faqsOptions(context);
      if (method === 'GET') return faqsGet(context);
    }

    if (pathname === '/api/location') {
      if (method === 'OPTIONS') return locationOptions(context);
      if (method === 'GET') return locationGet(context);
    }

    if (pathname === '/api/site-content') {
      if (method === 'OPTIONS') return siteContentOptions(context);
      if (method === 'GET') return siteContentGet(context);
    }

    if (pathname === '/api/chat') {
      if (method === 'OPTIONS') return chatOptions(context);
      if (method === 'POST') return chatPost(context);
      return new Response(
        JSON.stringify({ success: false, error: 'Method not allowed' }),
        {
          status: 405,
          headers: { 'Content-Type': 'application/json; charset=utf-8' }
        }
      );
    }

    return env.ASSETS.fetch(request);
  }
};
