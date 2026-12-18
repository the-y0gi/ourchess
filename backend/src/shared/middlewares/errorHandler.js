export const errorHandler = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  const isProd = process.env.NODE_ENV === 'production';

  if (err?.type === 'entity.too.large' || err?.status === 413) {
    return res.status(413).json({
      success: false,
      message: 'Request payload is too large',
    });
  }

  if (err?.type === 'entity.parse.failed' || (err instanceof SyntaxError && err?.status === 400)) {
    return res.status(400).json({
      success: false,
      message: 'Malformed JSON request body',
    });
  }

  console.error('[Error Middleware]:', isProd ? err?.message || 'Error' : err?.stack || err);
  const status = err?.statusCode || err?.status || 500;
  return res.status(status).json({
    success: false,
    message: status >= 500 && isProd ? 'Internal Server Error' : err?.message || 'Internal Server Error',
    error: !isProd && err ? err.stack : undefined,
  });
};
