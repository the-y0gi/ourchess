/**
 * Normalize incoming socket event payload to a plain object so null/primitive
 * packets never throw TypeError on destructuring.
 */
export const asSafePayload = (payload) =>
  payload && typeof payload === 'object' && !Array.isArray(payload) ? payload : {};

/**
 * Wrap a Socket.io event handler with safe payload coercion and exception isolation
 * so malformed packets never crash the Node.js server process.
 */
export const safeSocketHandler = (handler) => (payload, ...rest) => {
  try {
    return handler(asSafePayload(payload), ...rest);
  } catch (error) {
    console.error('[Socket Handler Error]:', error);
    return undefined;
  }
};
