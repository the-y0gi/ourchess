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
    const result = handler(asSafePayload(payload), ...rest);
    if (result && typeof result.catch === 'function') {
      result.catch((error) => {
        console.error('[Socket Async Handler Error]:', error);
      });
    }
    return result;
  } catch (error) {
    console.error('[Socket Handler Error]:', error);
    return undefined;
  }
};
