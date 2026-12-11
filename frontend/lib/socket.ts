import { io, Socket } from 'socket.io-client';

const normalizeUrl = (url: string) => url.trim().replace(/\/+$/, '');

export const BACKEND_URL = normalizeUrl(
  process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:5000'
);

let socketInstance: Socket | null = null;
let appliedAuthToken: string | null = null;

export const getSocket = (): Socket => {
  if (!socketInstance) {
    socketInstance = io(BACKEND_URL, {
      autoConnect: false,
      withCredentials: true,
      transports: ['websocket', 'polling'],
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      auth: {},
    });
  }
  return socketInstance;
};

export const setSocketAuthToken = (token: string | null): Socket => {
  const socket = getSocket();

  if (!token) {
    appliedAuthToken = null;
    socket.auth = {};
    if (socket.connected || socket.active) {
      socket.disconnect();
    }
    return socket;
  }

  if (appliedAuthToken !== token) {
    appliedAuthToken = token;
    socket.auth = { token };
    if (socket.connected) {
      socket.disconnect();
    }
    socket.connect();
  } else if (!socket.connected && !socket.active) {
    socket.connect();
  }

  return socket;
};
