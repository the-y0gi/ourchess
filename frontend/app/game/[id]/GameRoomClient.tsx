'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import confetti from 'canvas-confetti';
import { Share2, Users, ArrowLeft, Trophy, Check } from 'lucide-react';
import { useSocket } from '@/hooks/useSocket';
import { useChessGame } from '@/hooks/useChessGame';
import { useWebRTC } from '@/hooks/useWebRTC';
import { useSoundEffects } from '@/hooks/useSoundEffects';
import { SOCKET_EVENTS } from '@/lib/constants/events';
import { getClientPlayerIdentity } from '@/lib/utils/playerIdentity';
import { ChessBoardContainer } from '@/components/board/ChessBoardContainer';
import { PlayerCard } from '@/components/board/PlayerCard';
import { CapturedPiecesTray } from '@/components/board/CapturedPiecesTray';
import { GameControls } from '@/components/board/GameControls';
import { VoiceChatBar } from '@/components/voice/VoiceChatBar';
import { EmotePicker, LatestEmoteBanner, getEmoteById } from '@/components/chat/EmotePicker';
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

  // Quick Emoji Reactions
  const [floatingEmote, setFloatingEmote] = useState<LatestEmoteBanner | null>(null);
  const [lastEmote, setLastEmote] = useState<LatestEmoteBanner | null>(null);

  // Game Over & Room Status Notice
  const [gameOverResult, setGameOverResult] = useState<GameOverResult | null>(null);
  const [roomError, setRoomError] = useState<string | null>(null);

  // Draw Offer notification
  const [incomingDrawOffer, setIncomingDrawOffer] = useState(false);

  // Stable refs prevent socket listeners & ROOM_JOIN from re-running on timer ticks or sound toggles
  const roleRef = useRef<'w' | 'b' | 'spectator'>(role);
  const gameStatusRef = useRef<string>(gameStatus);
  const soundsRef = useRef(sounds);
  const lastConfirmedFenRef = useRef<string>('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');

  useEffect(() => {
    roleRef.current = role;
  }, [role]);

  useEffect(() => {
    gameStatusRef.current = gameStatus;
  }, [gameStatus]);

  useEffect(() => {
    soundsRef.current = sounds;
  }, [sounds]);

  // Local Chess Game State Hook
  const handleMoveAttempt = useCallback(
    ({ from, to, promotion }: { from: string; to: string; promotion?: string }) => {
      soundsRef.current.unlockAudio();
      if (!socket) return;
      if (gameStatusRef.current !== 'IN_PROGRESS') {
        setRoomError('Match has not started yet — share the invite link with your opponent.');
        setTimeout(() => setRoomError(null), 3500);
        return;
      }
      socket.emit(SOCKET_EVENTS.GAME_MOVE, {
        roomId,
        from,
        to,
        promotion,
      });
    },
    [socket, roomId]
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
    isGameActive: gameStatus === 'IN_PROGRESS',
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

  // Socket Event Listeners (runs once per socket/roomId — never re-emits ROOM_JOIN on timer ticks)
  useEffect(() => {
    if (!socket || !roomId) return;

    const identity = getClientPlayerIdentity();

    const emitJoinRoom = () => {
      socket.emit(SOCKET_EVENTS.ROOM_JOIN, {
        roomId,
        user: identity,
      });
    };

    const handleRoomJoined = ({
      role: assignedRole,
      room,
    }: {
      role: 'w' | 'b' | 'spectator';
      room: RoomPayload;
    }) => {
      roleRef.current = assignedRole;
      gameStatusRef.current = room.status;
      lastConfirmedFenRef.current = room.fen;

      setRole(assignedRole);
      setWhitePlayer(room.white);
      setBlackPlayer(room.black);
      setSpectatorCount(room.spectatorCount || 0);
      setGameStatus(room.status);
      setWhiteTime(room.timers?.whiteTime ?? 600);
      setBlackTime(room.timers?.blackTime ?? 600);
      setActivePlayerColor(room.timers?.activePlayer || 'w');
      setCapturedPieces(room.capturedPieces || { w: [], b: [] });
      syncFen(room.fen);
    };

    const handleUserJoined = ({
      role: joinedRole,
      user,
      room,
    }: {
      role: 'w' | 'b' | 'spectator';
      user: RoomPlayer;
      room: RoomPayload;
    }) => {
      if (joinedRole === 'w') setWhitePlayer(room.white || user);
      if (joinedRole === 'b') setBlackPlayer(room.black || user);
      if (typeof room.spectatorCount === 'number') setSpectatorCount(room.spectatorCount);
      gameStatusRef.current = room.status;
      setGameStatus(room.status);
    };

    const handleGameStart = ({ room }: { room: RoomPayload }) => {
      gameStatusRef.current = 'IN_PROGRESS';
      lastConfirmedFenRef.current = room.fen;
      setGameStatus('IN_PROGRESS');
      setWhitePlayer(room.white);
      setBlackPlayer(room.black);
      setRoomError(null);
      syncFen(room.fen);
      soundsRef.current.playMove();
    };

    const handleMoveMade = ({
      move,
      fen: newFen,
      isCheck: checkNow,
      captureInfo,
      capturedPieces: newCaptured,
      timers,
    }: {
      move?: { piece?: string; san?: string };
      fen: string;
      isCheck?: boolean;
      captureInfo?: CaptureEvent | null;
      capturedPieces?: { w: CapturedPieceItem[]; b: CapturedPieceItem[] };
      timers?: RoomTimers;
    }) => {
      lastConfirmedFenRef.current = newFen;
      syncFen(newFen);
      if (timers) {
        setWhiteTime(timers.whiteTime);
        setBlackTime(timers.blackTime);
        setActivePlayerColor(timers.activePlayer);
      }
      if (newCaptured) {
        setCapturedPieces(newCaptured);
      }

      if (captureInfo) {
        soundsRef.current.playShatter();
      } else if (checkNow) {
        soundsRef.current.playCheck();
      } else {
        soundsRef.current.playMove();
      }

      if (captureInfo) {
        setActiveCapture({
          ...captureInfo,
          attackerPiece: captureInfo.attackerPiece || move?.piece || 'q',
          san: captureInfo.san || move?.san,
          fenAfter: newFen,
        });
      }
    };

    const handleTimerTick = ({ whiteTime: wt, blackTime: bt, activePlayer }: RoomTimers) => {
      setWhiteTime(wt);
      setBlackTime(bt);
      setActivePlayerColor(activePlayer);

      if (roleRef.current === activePlayer && (activePlayer === 'w' ? wt : bt) <= 10) {
        soundsRef.current.playTick();
      }
    };

    const handleGameOver = (result: GameOverResult) => {
      gameStatusRef.current = result.status;
      setGameStatus(result.status);
      setGameOverResult(result);
      soundsRef.current.playCheckmate();

      if (result.winner === roleRef.current) {
        confetti({
          particleCount: 120,
          spread: 70,
          origin: { y: 0.6 },
        });
      }
    };

    const handleDrawOffer = () => {
      setIncomingDrawOffer(true);
    };

    const handleSpectatorCount = ({ count }: { count: number }) => {
      setSpectatorCount(count);
    };

    const handleChatEmote = ({ emoteId, sender }: { emoteId: string; sender?: string }) => {
      const emote = getEmoteById(emoteId);
      const reaction: LatestEmoteBanner = {
        id: Date.now(),
        emoji: emote.emoji,
        sender: sender || 'Player',
      };
      setLastEmote(reaction);
      setFloatingEmote(reaction);
      setTimeout(() => {
        setFloatingEmote((current) => (current?.id === reaction.id ? null : current));
      }, 2200);
    };

    const handleRoomError = ({ message }: { message?: string }) => {
      syncFen(lastConfirmedFenRef.current);
      if (message) {
        setRoomError(message);
        setTimeout(() => setRoomError(null), 4000);
      }
    };

    socket.on('connect', emitJoinRoom);
    socket.on(SOCKET_EVENTS.ROOM_JOINED, handleRoomJoined);
    socket.on(SOCKET_EVENTS.ROOM_USER_JOINED, handleUserJoined);
    socket.on(SOCKET_EVENTS.GAME_START, handleGameStart);
    socket.on(SOCKET_EVENTS.GAME_MOVE_MADE, handleMoveMade);
    socket.on(SOCKET_EVENTS.TIMER_TICK, handleTimerTick);
    socket.on(SOCKET_EVENTS.GAME_OVER, handleGameOver);
    socket.on(SOCKET_EVENTS.DRAW_OFFER, handleDrawOffer);
    socket.on(SOCKET_EVENTS.SPECTATOR_COUNT, handleSpectatorCount);
    socket.on(SOCKET_EVENTS.CHAT_EMOTE, handleChatEmote);
    socket.on(SOCKET_EVENTS.ROOM_ERROR, handleRoomError);

    emitJoinRoom();

    return () => {
      socket.off('connect', emitJoinRoom);
      socket.off(SOCKET_EVENTS.ROOM_JOINED, handleRoomJoined);
      socket.off(SOCKET_EVENTS.ROOM_USER_JOINED, handleUserJoined);
      socket.off(SOCKET_EVENTS.GAME_START, handleGameStart);
      socket.off(SOCKET_EVENTS.GAME_MOVE_MADE, handleMoveMade);
      socket.off(SOCKET_EVENTS.TIMER_TICK, handleTimerTick);
      socket.off(SOCKET_EVENTS.GAME_OVER, handleGameOver);
      socket.off(SOCKET_EVENTS.DRAW_OFFER, handleDrawOffer);
      socket.off(SOCKET_EVENTS.SPECTATOR_COUNT, handleSpectatorCount);
      socket.off(SOCKET_EVENTS.CHAT_EMOTE, handleChatEmote);
      socket.off(SOCKET_EVENTS.ROOM_ERROR, handleRoomError);
    };
  }, [socket, roomId, syncFen]);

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

  const sideBlockWidth = 'w-full max-w-[480px] lg:max-w-none mx-auto';

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)] flex flex-col font-sans transition-colors duration-200">
      {/* 3D Studio Capture Showdown Overlay */}
      <CaptureShowdown capture={activeCapture} onComplete={() => setActiveCapture(null)} />

      {/* Floating Animated Emote Reaction */}
      {floatingEmote && (
        <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 pointer-events-none flex flex-col items-center gap-1.5 animate-bounce">
          <span className="text-6xl sm:text-7xl drop-shadow-2xl">{floatingEmote.emoji}</span>
          <span className="px-3 py-0.5 rounded-full bg-zinc-950/90 border border-[#d4ff00]/60 text-[#d4ff00] text-xs font-extrabold shadow-lg">
            {floatingEmote.sender}
          </span>
        </div>
      )}

      {/* Header Bar */}
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--surface)]/90 backdrop-blur-md">
        <div className="max-w-[1160px] w-full mx-auto px-2.5 sm:px-5 py-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => router.push('/')}
              className="p-1.5 sm:p-2 rounded-xl bg-[var(--surface-hover)] hover:border-[var(--lime-btn-border)] text-[var(--text-muted)] hover:text-[var(--text)] border border-[var(--border)] transition-colors cursor-pointer shrink-0"
              title="Back to Home"
              aria-label="Back to Home"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <OurChessMark className="w-6 h-6 sm:w-8 sm:h-8 shrink-0" />
            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
              <span className="font-extrabold text-xs sm:text-sm tracking-tight truncate">
                #{roomId}
              </span>
              <span className="text-[10px] sm:text-xs font-extrabold px-2 sm:px-2.5 py-0.5 rounded-full bg-[var(--lime-dim)] text-[var(--lime-text)] border border-[var(--lime-btn-border)]/40 shrink-0">
                {role === 'spectator' ? (
                  'Spectator'
                ) : (
                  <>
                    <span className="hidden sm:inline">Playing as </span>
                    {role === 'w' ? 'White' : 'Black'}
                  </>
                )}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div
              title={`${spectatorCount} Spectators`}
              className="flex items-center gap-1.5 text-xs text-[var(--text-muted)] bg-[var(--surface-hover)] px-2 sm:px-2.5 py-1.5 rounded-xl border border-[var(--border)] font-semibold"
            >
              <Users className="w-3.5 h-3.5 text-[var(--lime-text)]" />
              <span className="tabular-nums">{spectatorCount}</span>
              <span className="hidden md:inline">Spectators</span>
            </div>

            <button
              type="button"
              onClick={handleCopyLink}
              className="flex items-center gap-1.5 text-xs font-bold px-2 sm:px-3 py-1.5 rounded-xl bg-[var(--surface-hover)] hover:bg-[#d4ff00] hover:text-zinc-950 text-[var(--text)] border border-[var(--border)] hover:border-[var(--lime-btn-border)] transition-all shadow-sm cursor-pointer"
              title="Copy room invite link"
            >
              {copiedLink ? (
                <Check className="w-3.5 h-3.5 text-[var(--lime-text)]" />
              ) : (
                <Share2 className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">{copiedLink ? 'Copied!' : 'Share Link'}</span>
            </button>

            <SoundToggle />
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Main Game Stage: Mobile single-column stack -> Laptop 2-col hero board + right HUD rail */}
      <main className="flex-1 w-full max-w-[1160px] mx-auto px-2.5 sm:px-5 py-2 sm:py-3 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_350px] xl:grid-cols-[minmax(0,1fr)_380px] gap-2 lg:gap-6 items-center">
        {/* Hero Chessboard */}
        <div className="order-2 lg:order-1 lg:col-start-1 flex items-center justify-center w-full">
          <ChessBoardContainer
            fen={fen}
            playerColor={role}
            isCheck={isCheck}
            isGameActive={gameStatus === 'IN_PROGRESS'}
            turn={turn}
            possibleMoves={possibleMoves}
            selectedSquare={selectedSquare}
            onPieceDrop={onPieceDrop}
            onSquareClick={onSquareClick}
          />
        </div>

        {/* HUD Rail: contents on mobile so board stays between cards; flex column on laptop */}
        <div className="contents lg:flex lg:flex-col lg:gap-2.5 lg:order-2 lg:col-start-2 lg:w-full">
          {/* Status / Error Banner */}
          {(roomError || gameStatus === 'WAITING') && (
            <div className={`order-1 lg:order-1 ${sideBlockWidth}`}>
              {roomError ? (
                <div className="px-3 py-1.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-500 text-xs font-bold text-center">
                  {roomError}
                </div>
              ) : (
                <div className="px-3 py-1.5 rounded-xl bg-[var(--lime-dim)] border border-[var(--lime-btn-border)]/40 text-[var(--lime-text)] text-xs font-bold text-center">
                  Waiting for opponent — share invite link to start
                </div>
              )}
            </div>
          )}

          {/* Opponent PlayerCard + Captured Pieces */}
          <div className={`order-1 lg:order-2 ${sideBlockWidth}`}>
            <PlayerCard
              username={topPlayer?.username || (role === 'w' ? 'Waiting for opponent...' : 'White')}
              isTurn={activePlayerColor === topColor}
              color={topColor}
              timeInSeconds={topTime}
            />
            <div className="px-1 pt-1">
              <CapturedPiecesTray
                captured={capturedPieces[topColor]}
                color={topColor}
                opponentCaptured={capturedPieces[bottomColor]}
              />
            </div>
          </div>

          {/* Realtime WebRTC Voice + Quick Emoji Reactions */}
          <div className={`order-5 lg:order-3 ${sideBlockWidth} flex flex-col gap-2`}>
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
            <EmotePicker onSelectEmote={handleSendEmote} lastEmote={lastEmote} />
          </div>

          {/* Game Action Controls */}
          <div className={`order-4 lg:order-4 ${sideBlockWidth}`}>
            <GameControls
              onResign={handleResign}
              onOfferDraw={handleOfferDraw}
              onRematch={handleRematch}
              isGameOver={
                gameStatus === 'CHECKMATE' ||
                gameStatus === 'DRAW' ||
                gameStatus === 'TIMEOUT' ||
                gameStatus === 'RESIGNED'
              }
              isSpectator={role === 'spectator'}
            />
          </div>

          {/* Your PlayerCard + Captured Pieces */}
          <div className={`order-3 lg:order-5 ${sideBlockWidth}`}>
            <div className="px-1 pb-1">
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
        </div>
      </main>

      {/* Incoming Draw Offer Modal */}
      {incomingDrawOffer && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div
            className="bg-[var(--surface)] border border-[var(--border)] p-6 rounded-2xl max-w-sm w-full text-center"
            style={{ boxShadow: 'var(--card-shadow)' }}
          >
            <h3 className="text-lg font-extrabold text-[var(--text)] mb-2">Draw Offered!</h3>
            <p className="text-xs text-[var(--text-muted)] mb-5">
              Your opponent has proposed a mutual draw. Do you accept?
            </p>
            <div className="flex gap-2.5 justify-center">
              <button
                type="button"
                onClick={handleAcceptDraw}
                className="px-4 py-2 bg-[#d4ff00] hover:bg-[#c5ee00] text-zinc-950 border border-[var(--lime-btn-border)] font-extrabold text-xs rounded-xl cursor-pointer transition-colors"
              >
                Accept Draw
              </button>
              <button
                type="button"
                onClick={handleDeclineDraw}
                className="px-4 py-2 bg-[var(--surface-hover)] hover:bg-[var(--border)] text-[var(--text)] border border-[var(--border)] font-bold text-xs rounded-xl cursor-pointer transition-colors"
              >
                Decline
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Game Over Modal */}
      {gameOverResult && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div
            className="bg-[var(--surface)] border border-[var(--border)] p-7 sm:p-8 rounded-3xl max-w-md w-full text-center"
            style={{ boxShadow: 'var(--card-shadow)' }}
          >
            <div className="w-16 h-16 rounded-2xl bg-[var(--lime-dim)] border border-[var(--lime-btn-border)]/40 flex items-center justify-center text-[var(--lime-text)] mx-auto mb-4">
              <Trophy className="w-8 h-8" />
            </div>
            <h2 className="text-2xl font-black text-[var(--text)] mb-1">Game Over</h2>
            <p className="text-sm font-bold text-[var(--lime-text)] mb-4">
              {gameOverResult.reason}
            </p>

            <div className="flex flex-col gap-2.5 mt-6">
              <button
                type="button"
                onClick={handleRematch}
                className="w-full py-3 rounded-xl bg-[#d4ff00] hover:bg-[#c5ee00] text-zinc-950 border border-[var(--lime-btn-border)] font-extrabold text-sm shadow-sm cursor-pointer transition-colors"
              >
                Request Rematch
              </button>
              <button
                type="button"
                onClick={() => router.push('/')}
                className="w-full py-2.5 rounded-xl bg-[var(--surface-hover)] hover:bg-[var(--border)] text-[var(--text)] font-semibold text-xs border border-[var(--border)] cursor-pointer transition-colors"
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
