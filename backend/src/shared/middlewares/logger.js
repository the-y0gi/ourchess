export const requestLogger = (req, res, next) => {
  console.log(`[HTTP] ${req.method} ${req.originalUrl} - ${new Date().toISOString()}`);
  next();
};
