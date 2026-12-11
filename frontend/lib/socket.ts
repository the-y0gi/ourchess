import { io, Socket } from 'socket.io-client';

const normalizeUrl = (url: string) => url.trim().replace(/\/+$/, '');

export const BACKEND_URL = normalizeUrl(
  process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:5000'
);

let socketInstance: Socket | null = null;

export const getSocket = (): Socket => {
  if (!socketInstance) {
    socketInstance = io(BACKEND_URL, {
      autoConnect: false,
      withCredentials: true,
      transports: ['websocket', 'polling'],
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });
  }
  return socketInstance;
};
