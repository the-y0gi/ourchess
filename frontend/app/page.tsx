'use client';

import { useState, useEffect, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import { useSocket } from '@/hooks/useSocket';
import { SOCKET_EVENTS } from '@/lib/constants/events';
import { Navbar } from '@/components/landing/Navbar';
import { HeroSection } from '@/components/landing/HeroSection';
import { AcidStatementShowcase } from '@/components/landing/AcidStatementShowcase';
import { StaggeredStages } from '@/components/landing/StaggeredStages';
import { SpiralPieceGallery } from '@/components/landing/SpiralPieceGallery';
import { Footer } from '@/components/landing/Footer';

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

const getUsernameSnapshot = () => localStorage.getItem(USERNAME_STORAGE_KEY) ?? 'Grandmaster';
const getUsernameServerSnapshot = () => 'Grandmaster';

export default function HomePage() {
  const router = useRouter();
  const { socket, isConnected } = useSocket();
  const [selectedTimeControl, setSelectedTimeControl] = useState('RAPID_10');
  const [isCreatingRoom, setIsCreatingRoom] = useState(false);
  const [isSearchingMatch, setIsSearchingMatch] = useState(false);

  const username = useSyncExternalStore(
    subscribeUsername,
    getUsernameSnapshot,
    getUsernameServerSnapshot
  );

  const handleUsernameChange = (newName: string) => {
    localStorage.setItem(USERNAME_STORAGE_KEY, newName);
    window.dispatchEvent(new Event(USERNAME_EVENT));
  };

  // Handle Matchmaking Found Listener
  useEffect(() => {
    if (!socket) return;

    const handleMatchFound = ({ roomId }: { roomId: string }) => {
      setIsSearchingMatch(false);
      router.push(`/game/${roomId}`);
    };

    socket.on(SOCKET_EVENTS.MATCHMAKING_FOUND, handleMatchFound);
    return () => {
      socket.off(SOCKET_EVENTS.MATCHMAKING_FOUND, handleMatchFound);
    };
  }, [socket, router]);

  // Create Private Room
  const handleCreateRoom = () => {
    if (!socket || !isConnected) return;
    setIsCreatingRoom(true);

    const user = {
      username: username.trim() || 'GuestPlayer',
      isGuest: true,
    };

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
    setIsSearchingMatch(true);

    socket.emit(SOCKET_EVENTS.MATCHMAKING_JOIN, {
      timeControlKey: selectedTimeControl,
      user: {
        username: username.trim() || 'GuestPlayer',
        isGuest: true,
      },
    });
  };

  // Cancel Quick Matchmaking
  const handleCancelMatchmaking = () => {
    if (!socket) return;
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
    </div>
  );
}
