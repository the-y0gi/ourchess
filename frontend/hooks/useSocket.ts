'use client';

import { useEffect, useRef, useState } from 'react';
import { Socket } from 'socket.io-client';
import { getSocket, setSocketAuthToken } from '@/lib/socket';
import { useAuth } from '@/context/AuthContext';

export const useSocket = () => {
  const { token, refreshAuthSession } = useAuth();
  const [socket] = useState<Socket | null>(() =>
    typeof window !== 'undefined' ? getSocket() : null
  );
  const [isConnected, setIsConnected] = useState<boolean>(() =>
    typeof window !== 'undefined' ? getSocket().connected : false
  );
  const refreshingRef = useRef(false);

  useEffect(() => {
    if (!socket) return;

    const onConnect = () => {
      refreshingRef.current = false;
      setIsConnected(true);
    };

    const onDisconnect = () => {
      setIsConnected(false);
    };

    const onConnectError = (err: Error) => {
      setIsConnected(false);
      if (err?.message === 'AUTH_REQUIRED' && !refreshingRef.current) {
        refreshingRef.current = true;
        void refreshAuthSession(true).finally(() => {
          refreshingRef.current = false;
        });
      }
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('connect_error', onConnectError);

    setSocketAuthToken(token);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('connect_error', onConnectError);
    };
  }, [socket, token, refreshAuthSession]);

  return { socket, isConnected };
};
