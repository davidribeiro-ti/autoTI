import crypto from 'node:crypto';

/**
 * Adds lightweight OWASP security headers and a correlation Request-ID
 * without interfering with React Flow or hosted forms.
 */
export function securityHeaders(req, res, next) {
  const requestId = req.headers['x-request-id'] || `req_${crypto.randomBytes(6).toString('hex')}`;
  req.requestId = String(requestId);
  res.setHeader('X-Request-Id', req.requestId);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (!req.path.startsWith('/form/')) {
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  }
  next();
}

/**
 * Centralized Express error handler to prevent stack leaks and ensure JSON responses.
 */
export function errorHandler(err, req, res, _next) {
  const status = Number(err?.statusCode || err?.status) || 500;
  const message =
    status >= 500
      ? err?.message || 'Erro interno no servidor autoTI.'
      : err?.message || 'Requisição inválida.';

  if (status >= 500) {
    console.error(`[autoTI Error][${req.requestId || '-'}] ${req.method} ${req.originalUrl}:`, err);
  }

  if (res.headersSent) return;
  res.status(status).json({
    error: message,
    requestId: req.requestId || null,
  });
}
