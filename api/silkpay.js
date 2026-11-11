// Vercel Serverless Function Proxy for SilkPay API
// Bypasses browser CORS completely by running on server-side Node.js

export default async function handler(req, res) {
  // Set CORS headers so any client domain can call this endpoint
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,PATCH,DELETE,POST,PUT');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version, Authorization'
  );

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const apiKey = 'gw_2d95805008dfdc532b71f80f5cf2c66a20e9de366d5f61e9f3c2a70afc138194';
  
  // Extract path from query ?path= or URL
  let endpoint = req.query.path || req.query.endpoint || '';
  if (!endpoint) {
    const parsedUrl = req.url || '';
    const cleanUrl = parsedUrl.split('?')[0];
    endpoint = cleanUrl.replace(/^\/api\/silkpay\/?/, '');
  }
  
  if (!endpoint) {
    endpoint = 'merchant/api/payin/create';
  }
  if (!endpoint.startsWith('/')) {
    endpoint = '/' + endpoint;
  }

  const targetUrl = `https://api.silkpay.live${endpoint}`;

  try {
    const fetchOptions = {
      method: req.method,
      headers: {
        'Content-Type': 'application/json',
        Authorization: req.headers.authorization || `Bearer ${apiKey}`,
      },
    };

    if (req.method === 'POST' || req.method === 'PUT') {
      const bodyPayload = typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {});
      fetchOptions.body = bodyPayload;
    }

    const response = await fetch(targetUrl, fetchOptions);
    const data = await response.json().catch(() => ({}));

    return res.status(response.status || 200).json(data);
  } catch (error) {
    console.error('SilkPay proxy error:', error);
    return res.status(500).json({ code: -1, msg: error.message || 'Error communicating with SilkPay' });
  }
}
