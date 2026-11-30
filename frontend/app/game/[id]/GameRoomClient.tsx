'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import confetti from 'canvas-confetti';
import { Share2, Users, ArrowLeft, Trophy, Check } from 'lucide-react';
import { useSocket } from '@/hooks/useSocket';
import { useChessGame } from '@/hooks/useChessGame';
import { useWebRTC } from '@/hooks/useWebRTC';
import { useSoundEffects } from '@/hooks/useSoundEffects';
import { SOCKET_EVENTS } from '@/lib/constants/events';
import { ChessBoardContainer } from '@/components/board/ChessBoardContainer';
import { PlayerCard } from '@/components/board/PlayerCard';
import { CapturedPiecesTray } from '@/components/board/CapturedPiecesTray';
import { GameControls } from '@/components/board/GameControls';
import { VoiceChatBar } from '@/components/voice/VoiceChatBar';
import { ChatBox, ChatMessage } from '@/components/chat/ChatBox';
import { CaptureShowdown, CaptureEvent } from '@/components/3d/CaptureShowdown';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { SoundToggle } from '@/components/ui/SoundToggle';
import { OurChessMark } from '@/components/ui/OurChessLogo';

interface RoomPlayer {
  username?: string;
  isGuest?: boolean;
}

interface CapturedPieceItem {
  type: string;
  color: string;
}

interface RoomTimers {
  whiteTime: number;
  blackTime: number;
  activePlayer: 'w' | 'b';
}

interface RoomPayload {
  white: RoomPlayer | null;
  black: RoomPlayer | null;
  spectatorCount?: number;
  status: string;
  fen: string;
  timers?: RoomTimers;
  capturedPieces?: {
    w: CapturedPieceItem[];
    b: CapturedPieceItem[];
  };
}

interface GameOverResult {
  status: string;
  winner: string | null;
  reason: string;
  winnerUser?: RoomPlayer | null;
}

export function GameRoomClient({ roomId }: { roomId: string }) {
  const router = useRouter();

  const { socket } = useSocket();
  const sounds = useSoundEffects();

  // Room & Player State
  const [role, setRole] = useState<'w' | 'b' | 'spectator'>('w');
  const [whitePlayer, setWhitePlayer] = useState<RoomPlayer | null>(null);
  const [blackPlayer, setBlackPlayer] = useState<RoomPlayer | null>(null);
  const [spectatorCount, setSpectatorCount] = useState(0);
  const [gameStatus, setGameStatus] = useState<string>('WAITING');
  const [copiedLink, setCopiedLink] = useState(false);

  // Timers
  const [whiteTime, setWhiteTime] = useState(600);
  const [blackTime, setBlackTime] = useState(600);
  const [activePlayerColor, setActivePlayerColor] = useState<'w' | 'b'>('w');

  // Captured Pieces
  const [capturedPieces, setCapturedPieces] = useState<{
    w: CapturedPieceItem[];
    b: CapturedPieceItem[];
  }>({ w: [], b: [] });

  // 3D Capture Showdown
  const [activeCapture, setActiveCapture] = useState<CaptureEvent | null>(null);

  // Chat & Emotes
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [floatingEmote, setFloatingEmote] = useState<{ emoji: string; id: number } | null>(null);

  // Game Over
  const [gameOverResult, setGameOverResult] = useState<GameOverResult | null>(null);

  // Draw Offer notification
  const [incomingDrawOffer, setIncomingDrawOffer] = useState(false);

  // Local Chess Game State Hook
  const handleMoveAttempt = useCallback(
    ({ from, to, promotion }: { from: string; to: string; promotion?: string }) => {
      if (!socket || gameStatus === 'WAITING' || gameStatus === 'CHECKMATE' || gameStatus === 'DRAW') return;
      socket.emit(SOCKET_EVENTS.GAME_MOVE, {
        roomId,
        from,
        to,
        promotion,
      });
    },
    [socket, roomId, gameStatus]
  );

  const {
    fen,
    turn,
    isCheck,
    selectedSquare,
    possibleMoves,
    syncFen,
    onSquareClick,
    onPieceDrop,
  } = useChessGame({
    playerColor: role,
    onMoveAttempt: handleMoveAttempt,
  });

  // WebRTC Voice Chat Hook
  const {
    isMuted,
    isPeerConnected,
    hasMicPermission,
    remoteAudioActive,
    remoteAudioRef,
    startVoice,
    toggleMute,
  } = useWebRTC({
    socket,
    roomId,
    isGameActive: gameStatus === 'IN_PROGRESS',
  });

  // Socket Event Listeners
  useEffect(() => {
    if (!socket || !roomId) return;

    // Join room when connected
    const storedUsername = typeof window !== 'undefined' ? localStorage.getItem('chess_username') : null;
    const username = storedUsername || `Player_${Math.floor(Math.random() * 900 + 100)}`;

    socket.emit(SOCKET_EVENTS.ROOM_JOIN, {
      roomId,
      user: { username, isGuest: true },
    });

    // Room joined callback
    const handleRoomJoined = ({
      role: assignedRole,
      room,
    }: {
      role: 'w' | 'b' | 'spectator';
      room: RoomPayload;
    }) => {
      setRole(assignedRole);
      setWhitePlayer(room.white);
      setBlackPlayer(room.black);
      setSpectatorCount(room.spectatorCount || 0);
      setGameStatus(room.status);
      setWhiteTime(room.timers?.whiteTime || 600);
      setBlackTime(room.timers?.blackTime || 600);
      setActivePlayerColor(room.timers?.activePlayer || 'w');
      setCapturedPieces(room.capturedPieces || { w: [], b: [] });
      syncFen(room.fen);
    };

    // User joined room notification
    const handleUserJoined = ({
      role: joinedRole,
      user,
      room,
    }: {
      role: 'w' | 'b' | 'spectator';
      user: RoomPlayer;
      room: RoomPayload;
    }) => {
      if (joinedRole === 'w') setWhitePlayer(user);
      if (joinedRole === 'b') setBlackPlayer(user);
      setGameStatus(room.status);
    };

    // Game Start
    const handleGameStart = ({ room }: { room: RoomPayload }) => {
      setGameStatus('IN_PROGRESS');
      setWhitePlayer(room.white);
      setBlackPlayer(room.black);
      syncFen(room.fen);
      sounds.playMove();
    };

    // Move Made
    const handleMoveMade = ({
      fen: newFen,
      isCheck: checkNow,
      captureInfo,
      capturedPieces: newCaptured,
      timers,
    }: {
      fen: string;
      isCheck?: boolean;
      captureInfo?: CaptureEvent | null;
      capturedPieces?: { w: CapturedPieceItem[]; b: CapturedPieceItem[] };
      timers?: RoomTimers;
    }) => {
      syncFen(newFen);
      if (timers) {
        setWhiteTime(timers.whiteTime);
        setBlackTime(timers.blackTime);
        setActivePlayerColor(timers.activePlayer);
      }
      if (newCaptured) {
        setCapturedPieces(newCaptured);
      }

      // Check / Capture / Move sounds
      if (checkNow) {
        sounds.playCheck();
      } else if (captureInfo) {
        sounds.playCapture();
      } else {
        sounds.playMove();
      }

      // Trigger 3D capture showdown if piece was captured!
      if (captureInfo) {
        setActiveCapture(captureInfo);
      }
    };

    // Timer Ticks
    const handleTimerTick = ({ whiteTime: wt, blackTime: bt, activePlayer }: RoomTimers) => {
      setWhiteTime(wt);
      setBlackTime(bt);
      setActivePlayerColor(activePlayer);

      // Low time tick sound if current player has < 10 seconds
      if (role === activePlayer && (activePlayer === 'w' ? wt : bt) <= 10) {
        sounds.playTick();
      }
    };

    // Game Over
    const handleGameOver = (result: GameOverResult) => {
      setGameStatus(result.status);
      setGameOverResult(result);
      sounds.playCheckmate();

      // Confetti blast if user won
      if (result.winner === role) {
        confetti({
          particleCount: 120,
          spread: 70,
          origin: { y: 0.6 },
        });
      }
    };

    // Draw Offer
    const handleDrawOffer = () => {
      setIncomingDrawOffer(true);
    };

    // Spectator Count
    const handleSpectatorCount = ({ count }: { count: number }) => {
      setSpectatorCount(count);
    };

    // Chat Message
    const handleChatMessage = (msg: ChatMessage) => {
      setMessages((prev) => [...prev, msg]);
    };

    // Emote
    const handleChatEmote = ({ emoteId }: { emoteId: string }) => {
      const emojiMap: Record<string, string> = {
        crying_king: '😭',
        fire: '🔥',
        gg: '🤝',
        mind_blown: '🤯',
        dead: '💀',
        king: '👑',
      };
      setFloatingEmote({ emoji: emojiMap[emoteId] || '🔥', id: Date.now() });
      setTimeout(() => setFloatingEmote(null), 2500);
    };

    socket.on(SOCKET_EVENTS.ROOM_JOINED, handleRoomJoined);
    socket.on(SOCKET_EVENTS.ROOM_USER_JOINED, handleUserJoined);
    socket.on(SOCKET_EVENTS.GAME_START, handleGameStart);
    socket.on(SOCKET_EVENTS.GAME_MOVE_MADE, handleMoveMade);
    socket.on(SOCKET_EVENTS.TIMER_TICK, handleTimerTick);
    socket.on(SOCKET_EVENTS.GAME_OVER, handleGameOver);
    socket.on(SOCKET_EVENTS.DRAW_OFFER, handleDrawOffer);
    socket.on(SOCKET_EVENTS.SPECTATOR_COUNT, handleSpectatorCount);
    socket.on(SOCKET_EVENTS.CHAT_MESSAGE, handleChatMessage);
    socket.on(SOCKET_EVENTS.CHAT_EMOTE, handleChatEmote);

    return () => {
      socket.off(SOCKET_EVENTS.ROOM_JOINED, handleRoomJoined);
      socket.off(SOCKET_EVENTS.ROOM_USER_JOINED, handleUserJoined);
      socket.off(SOCKET_EVENTS.GAME_START, handleGameStart);
      socket.off(SOCKET_EVENTS.GAME_MOVE_MADE, handleMoveMade);
      socket.off(SOCKET_EVENTS.TIMER_TICK, handleTimerTick);
      socket.off(SOCKET_EVENTS.GAME_OVER, handleGameOver);
      socket.off(SOCKET_EVENTS.DRAW_OFFER, handleDrawOffer);
      socket.off(SOCKET_EVENTS.SPECTATOR_COUNT, handleSpectatorCount);
      socket.off(SOCKET_EVENTS.CHAT_MESSAGE, handleChatMessage);
      socket.off(SOCKET_EVENTS.CHAT_EMOTE, handleChatEmote);
    };
  }, [socket, roomId, role, syncFen, sounds]);

  // Actions
  const handleResign = () => {
    socket?.emit(SOCKET_EVENTS.RESIGN, { roomId });
  };

  const handleOfferDraw = () => {
    socket?.emit(SOCKET_EVENTS.DRAW_OFFER, { roomId });
  };

  const handleAcceptDraw = () => {
    socket?.emit(SOCKET_EVENTS.DRAW_ACCEPT, { roomId });
    setIncomingDrawOffer(false);
  };

  const handleDeclineDraw = () => {
    socket?.emit(SOCKET_EVENTS.DRAW_DECLINE, { roomId });
    setIncomingDrawOffer(false);
  };

  const handleRematch = () => {
    socket?.emit(SOCKET_EVENTS.REMATCH_OFFER, { roomId });
  };

  const handleSendMessage = (text: string) => {
    const sender = role === 'w' ? whitePlayer?.username : role === 'b' ? blackPlayer?.username : 'Spectator';
    socket?.emit(SOCKET_EVENTS.CHAT_MESSAGE, { roomId, text, sender });
  };

  const handleSendEmote = (emoteId: string) => {
    const sender = role === 'w' ? whitePlayer?.username : role === 'b' ? blackPlayer?.username : 'Spectator';
    socket?.emit(SOCKET_EVENTS.CHAT_EMOTE, { roomId, emoteId, sender });
  };

  const handleCopyLink = () => {
    if (typeof window !== 'undefined') {
      navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  // Determine Opponent vs User for Board positioning
  const isUserWhite = role === 'w' || role === 'spectator';
  const topPlayer = isUserWhite ? blackPlayer : whitePlayer;
  const bottomPlayer = isUserWhite ? whitePlayer : blackPlayer;
  const topColor = isUserWhite ? 'b' : 'w';
  const bottomColor = isUserWhite ? 'w' : 'b';
  const topTime = isUserWhite ? blackTime : whiteTime;
  const bottomTime = isUserWhite ? whiteTime : blackTime;

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)] flex flex-col font-sans transition-colors duration-200">
      {/* 3D Capture Showdown Overlay */}
      <CaptureShowdown capture={activeCapture} onAnimationComplete={() => setActiveCapture(null)} />

      {/* Floating Animated Emote */}
      {floatingEmote && (
        <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 pointer-events-none text-7xl animate-bounce">
          {floatingEmote.emoji}
        </div>
      )}

      {/* Header Bar */}
      <header className="border-b border-[var(--border)] bg-[var(--surface)]/80 backdrop-blur-md px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2.5 sm:gap-3">
          <button
            onClick={() => router.push('/')}
            className="p-2 rounded-xl bg-[var(--surface-hover)] hover:bg-[#d4ff00]/10 text-[var(--text-muted)] hover:text-[#d4ff00] border border-[var(--border)] transition-colors"
            title="Back to Home"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <OurChessMark className="w-8 h-8 hidden sm:block shrink-0" />
          <div className="flex items-center gap-2">
            <span className="font-extrabold text-sm tracking-tight">Room: {roomId}</span>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#d4ff00]/15 text-[#d4ff00] border border-[#d4ff00]/30 font-bold">
              {role === 'spectator' ? 'Spectating' : `Playing as ${role === 'w' ? 'White' : 'Black'}`}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {/* Spectator count */}
          <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)] bg-[var(--surface-hover)] px-3 py-1.5 rounded-xl border border-[var(--border)] font-semibold">
            <Users className="w-3.5 h-3.5 text-[#d4ff00]" />
            <span>{spectatorCount} Spectators</span>
          </div>

          {/* Share room link */}
          <button
            onClick={handleCopyLink}
            className="flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-xl bg-[var(--surface-hover)] hover:bg-[#d4ff00] hover:text-slate-950 text-[var(--text)] border border-[var(--border)] transition-all shadow-sm"
          >
            {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Share2 className="w-3.5 h-3.5" />}
            {copiedLink ? 'Copied!' : 'Share Link'}
          </button>

          {/* Sound & Theme Toggles */}
          <SoundToggle />
          <ThemeToggle />
        </div>
      </header>

      {/* Main Game Stage */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Board Column (Cols 1-8) */}
        <div className="lg:col-span-8 flex flex-col items-center gap-3">
          {/* Top Opponent Card */}
          <div className="w-full max-w-[560px]">
            <PlayerCard
              username={topPlayer?.username || (role === 'w' ? 'Waiting for opponent...' : 'White')}
              isTurn={activePlayerColor === topColor}
              color={topColor}
              timeInSeconds={topTime}
            />
            {/* Captured Pieces for Opponent */}
            <div className="px-2 py-1">
              <CapturedPiecesTray
                captured={capturedPieces[topColor]}
                color={topColor}
                opponentCaptured={capturedPieces[bottomColor]}
              />
            </div>
          </div>

          {/* 2D Chessboard Container */}
          <ChessBoardContainer
            fen={fen}
            playerColor={role}
            isCheck={isCheck}
            turn={turn}
            possibleMoves={possibleMoves}
            selectedSquare={selectedSquare}
            onPieceDrop={onPieceDrop}
            onSquareClick={onSquareClick}
          />

          {/* Bottom User Card */}
          <div className="w-full max-w-[560px]">
            {/* Captured Pieces for User */}
            <div className="px-2 py-1">
              <CapturedPiecesTray
                captured={capturedPieces[bottomColor]}
                color={bottomColor}
                opponentCaptured={capturedPieces[topColor]}
              />
            </div>
            <PlayerCard
              username={bottomPlayer?.username || 'You'}
              isTurn={activePlayerColor === bottomColor}
              color={bottomColor}
              timeInSeconds={bottomTime}
              isMuted={isMuted}
            />
          </div>

          {/* Game Action Controls */}
          <div className="w-full max-w-[560px]">
            <GameControls
              onResign={handleResign}
              onOfferDraw={handleOfferDraw}
              onRematch={handleRematch}
              isGameOver={gameStatus === 'CHECKMATE' || gameStatus === 'DRAW' || gameStatus === 'TIMEOUT' || gameStatus === 'RESIGNED'}
              isSpectator={role === 'spectator'}
            />
          </div>
        </div>

        {/* Right Sidebar Column (Cols 9-12): Voice + Chat */}
        <div className="lg:col-span-4 flex flex-col gap-4 h-[650px] w-full">
          {/* WebRTC Voice Bar */}
          <VoiceChatBar
            isMuted={isMuted}
            isPeerConnected={isPeerConnected}
            hasMicPermission={hasMicPermission}
            remoteAudioActive={remoteAudioActive}
            remoteAudioRef={remoteAudioRef}
            onStartVoice={startVoice}
            onToggleMute={toggleMute}
            isSpectator={role === 'spectator'}
          />

          {/* Real-Time Chat & Emotes */}
          <div className="flex-1 min-h-0">
            <ChatBox
              messages={messages}
              onSendMessage={handleSendMessage}
              onSendEmote={handleSendEmote}
            />
          </div>
        </div>
      </main>

      {/* Incoming Draw Offer Modal */}
      {incomingDrawOffer && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-amber-500/50 p-6 rounded-2xl max-w-sm w-full text-center shadow-2xl">
            <h3 className="text-lg font-bold text-slate-100 mb-2">Draw Offered!</h3>
            <p className="text-xs text-slate-400 mb-5">Your opponent has proposed a mutual draw. Do you accept?</p>
            <div className="flex gap-3 justify-center">
              <button
                onClick={handleAcceptDraw}
                className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs rounded-xl"
              >
                Accept Draw
              </button>
              <button
                onClick={handleDeclineDraw}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs rounded-xl"
              >
                Decline
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Game Over Modal */}
      {gameOverResult && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 p-8 rounded-3xl max-w-md w-full text-center shadow-2xl">
            <div className="w-16 h-16 rounded-2xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 mx-auto mb-4">
              <Trophy className="w-8 h-8" />
            </div>
            <h2 className="text-2xl font-black text-slate-100 mb-1">Game Over</h2>
            <p className="text-sm font-semibold text-amber-400 mb-4">{gameOverResult.reason}</p>

            <div className="flex flex-col gap-3 mt-6">
              <button
                onClick={handleRematch}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 font-extrabold text-sm hover:from-amber-400 hover:to-amber-500 shadow-lg shadow-amber-500/20"
              >
                Request Rematch
              </button>
              <button
                onClick={() => router.push('/')}
                className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs border border-slate-700"
              >
                Back to Home
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
