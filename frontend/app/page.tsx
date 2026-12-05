'use client';

import { useState, useEffect, useRef, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import { useSocket } from '@/hooks/useSocket';
import { SOCKET_EVENTS } from '@/lib/constants/events';
import { getClientPlayerIdentity } from '@/lib/utils/playerIdentity';
import { Navbar } from '@/components/landing/Navbar';
import { HeroSection } from '@/components/landing/HeroSection';
import { AcidStatementShowcase } from '@/components/landing/AcidStatementShowcase';
import { StaggeredStages } from '@/components/landing/StaggeredStages';
import { SpiralPieceGallery } from '@/components/landing/SpiralPieceGallery';
import { Footer } from '@/components/landing/Footer';
import { PwaInstallBanner } from '@/components/pwa/PwaSupport';

const USERNAME_STORAGE_KEY = 'chess_username';
const USERNAME_EVENT = 'chess-username-change';

const subscribeUsername = (callback: () => void) => {
  window.addEventListener('storage', callback);
  window.addEventListener(USERNAME_EVENT, callback);
  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener(USERNAME_EVENT, callback);
  };
};

const getUsernameSnapshot = () => localStorage.getItem(USERNAME_STORAGE_KEY) ?? 'Player';
const getUsernameServerSnapshot = () => 'Player';

export default function HomePage() {
  const router = useRouter();
  const { socket, isConnected } = useSocket();
  const [selectedTimeControl, setSelectedTimeControl] = useState('RAPID_10');
  const [isCreatingRoom, setIsCreatingRoom] = useState(false);
  const [isSearchingMatch, setIsSearchingMatch] = useState(false);
  const isSearchingRef = useRef(false);

  const username = useSyncExternalStore(
    subscribeUsername,
    getUsernameSnapshot,
    getUsernameServerSnapshot
  );

  const handleUsernameChange = (newName: string) => {
    localStorage.setItem(USERNAME_STORAGE_KEY, newName);
    window.dispatchEvent(new Event(USERNAME_EVENT));
  };

  // Handle Matchmaking Found Listener & clean leave if user unmounts while searching
  useEffect(() => {
    if (!socket) return;

    const handleMatchFound = ({ roomId }: { roomId: string }) => {
      isSearchingRef.current = false;
      setIsSearchingMatch(false);
      router.push(`/game/${roomId}`);
    };

    socket.on(SOCKET_EVENTS.MATCHMAKING_FOUND, handleMatchFound);
    return () => {
      socket.off(SOCKET_EVENTS.MATCHMAKING_FOUND, handleMatchFound);
      if (isSearchingRef.current) {
        isSearchingRef.current = false;
        socket.emit(SOCKET_EVENTS.MATCHMAKING_LEAVE, {});
      }
    };
  }, [socket, router]);

  // Create Private Room
  const handleCreateRoom = () => {
    if (!socket || !isConnected) return;
    setIsCreatingRoom(true);

    const user = getClientPlayerIdentity(username);

    socket.emit(SOCKET_EVENTS.ROOM_CREATE, {
      timeControlKey: selectedTimeControl,
      user,
    });

    socket.once(SOCKET_EVENTS.ROOM_JOINED, ({ roomId }) => {
      setIsCreatingRoom(false);
      router.push(`/game/${roomId}`);
    });
  };

  // Start Quick Matchmaking
  const handleStartMatchmaking = () => {
    if (!socket || !isConnected) return;
    isSearchingRef.current = true;
    setIsSearchingMatch(true);

    socket.emit(SOCKET_EVENTS.MATCHMAKING_JOIN, {
      timeControlKey: selectedTimeControl,
      user: getClientPlayerIdentity(username),
    });
  };

  // Cancel Quick Matchmaking
  const handleCancelMatchmaking = () => {
    if (!socket) return;
    isSearchingRef.current = false;
    socket.emit(SOCKET_EVENTS.MATCHMAKING_LEAVE, {
      timeControlKey: selectedTimeControl,
    });
    setIsSearchingMatch(false);
  };

  // Join Existing Room / Spectate
  const handleJoinRoom = (roomId: string) => {
    router.push(`/game/${roomId}`);
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)] flex flex-col selection:bg-[#d4ff00] selection:text-zinc-950 font-sans transition-colors duration-200">
      <Navbar
        isConnected={isConnected}
        username={username}
        onUsernameChange={handleUsernameChange}
      />

      <main className="flex-1 flex flex-col w-full">
        <HeroSection
          username={username}
          isConnected={isConnected}
          selectedTimeControl={selectedTimeControl}
          onSelectTimeControl={setSelectedTimeControl}
          isCreatingRoom={isCreatingRoom}
          isSearchingMatch={isSearchingMatch}
          onCreateRoom={handleCreateRoom}
          onStartMatchmaking={handleStartMatchmaking}
          onCancelMatchmaking={handleCancelMatchmaking}
          onJoinRoom={handleJoinRoom}
        />

        <AcidStatementShowcase />

        <StaggeredStages />

        <SpiralPieceGallery />
      </main>

      <Footer />
      <PwaInstallBanner />
    </div>
  );
}
