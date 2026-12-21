'use client';

import { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import confetti from 'canvas-confetti';
import toast from 'react-hot-toast';
import { ArrowLeft, ArrowUpDown, BarChart3, Eye, History, Loader2, PauseCircle, Share2, Users } from 'lucide-react';
import { useSocket } from '@/hooks/useSocket';
import { BACKEND_URL } from '@/lib/socket';
import { useAuth } from '@/context/AuthContext';
import { useFriends } from '@/context/FriendsContext';
import { useChessGame } from '@/hooks/useChessGame';
import { useWebRTC } from '@/hooks/useWebRTC';
import { useSoundEffects } from '@/hooks/useSoundEffects';
import { useCapture3DPreference } from '@/hooks/useCapture3DPreference';
import { PauseOfferToast } from '@/components/friends/FriendToasts';
import { PlayAccessModal } from '@/components/auth/PlayAccessModal';
import { SOCKET_EVENTS } from '@/lib/constants/events';
import { ChessBoardContainer } from '@/components/board/ChessBoardContainer';
import { PlayerCard } from '@/components/board/PlayerCard';
import { FriendActionPill } from '@/components/friends/FriendActionPill';
import { ShareInviteModal } from '@/components/board/ShareInviteModal';
import { PlayerReactionState } from '@/components/board/ReactionBubble';
import { CapturedPiecesTray } from '@/components/board/CapturedPiecesTray';
import { GameControls } from '@/components/board/GameControls';
import { MoveHistoryPanel } from '@/components/board/MoveHistoryPanel';
import { MoveNavToolbar } from '@/components/board/MoveReviewControls';
import { MobileMoveStrip } from '@/components/board/MobileMoveStrip';
import {
  STARTING_FEN,
  MoveTimelineEntry,
  RawRoomMove,
  buildTimelineFromMoves,
  inspectFenStatus,
} from '@/lib/chess/moveTimeline';
import { VoiceChatBar } from '@/components/voice/VoiceChatBar';
import {
  EmotePicker,
  LatestEmoteBanner,
  type ReactionTargetSide,
  getEmoteById,
} from '@/components/chat/EmotePicker';
import type { CaptureEvent, CheckmateShowcaseEvent } from '@/components/3d/CaptureShowdown';
import { Capture3DToggle } from '@/components/ui/Capture3DToggle';
import { MatchRoomLoader } from '@/components/ui/MatchRoomLoader';
import { SoundToggle } from '@/components/ui/SoundToggle';
import { OurChessMark } from '@/components/ui/OurChessLogo';
import {
  RATING_CATEGORY_META,
  RATING_DEFAULTS,
  type RatingCategory,
  getCategoryForTimeControl,
} from '@/lib/constants/ratings';

interface RoomPlayer {
  id?: string;
  username?: string;
  avatar?: string;
  eloRating?: number;
  isGuest?: boolean;
  canFriend?: boolean;
  connected?: boolean;
  socketId?: string;
}

interface CapturedPieceItem {
  type: string;
  color: string;
}

interface RoomTimers {
  whiteTime: number;
  blackTime: number;
  activePlayer: 'w' | 'b';
  isPaused?: boolean;
  moveCount?: number;
}

interface SpectatorViewer {
  id: string;
  username: string;
  avatar?: string;
  isGuest?: boolean;
}

interface RoomPayload {
  matchId?: string;
  white: RoomPlayer | null;
  black: RoomPlayer | null;
  status: string;
  fen: string;
  resumedFromPaused?: boolean;
  pauseOfferFrom?: 'w' | 'b' | null;
  spectatorCount?: number;
  spectators?: SpectatorViewer[];
  category?: RatingCategory;
  matchType?: 'quick' | 'private';
  isRated?: boolean;
  casualReason?: string | null;
  timeControl?: {
    id?: string;
    label?: string;
    timeInSeconds?: number;
    increment?: number;
    category?: RatingCategory;
  };
  moves?: RawRoomMove[];
  timers?: RoomTimers;
  capturedPieces?: {
    w: CapturedPieceItem[];
    b: CapturedPieceItem[];
  };
  voiceState?: {
    w: { hasVoice: boolean; isMuted: boolean };
    b: { hasVoice: boolean; isMuted: boolean };
  };
}

interface GameOverResult {
  matchId?: string | null;
  status: string;
  winner: string | null;
  reason: string;
  winnerUser?: RoomPlayer | null;
}

export function GameRoomClient({ roomId }: { roomId: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const watchOnly = searchParams?.get('watch') === '1';

  const {
    user,
    token,
    isAuthReady,
    isSessionResolved,
    isAuthenticated,
    hasConfirmedGuest,
    authError,
    clearAuthError,
    confirmGuestAccess,
    signInWithGoogle,
  } = useAuth();
  const canEnterRoom = isAuthenticated || hasConfirmedGuest;

  const { socket } = useSocket();
  const sounds = useSoundEffects();
  const { is3DCaptureEnabled } = useCapture3DPreference();

  //Room & Player State
  const [hasJoinedRoom, setHasJoinedRoom] = useState(false);
  const [selfJoinSeq, setSelfJoinSeq] = useState(0);
  const [opponentJoinSeq, setOpponentJoinSeq] = useState(0);
  const [role, setRole] = useState<'w' | 'b' | 'spectator'>('w');
  const [whitePlayer, setWhitePlayer] = useState<RoomPlayer | null>(null);
  const [blackPlayer, setBlackPlayer] = useState<RoomPlayer | null>(null);
  const [gameStatus, setGameStatus] = useState<string>('WAITING');
  const [spectatorCount, setSpectatorCount] = useState(0);
  const [spectators, setSpectators] = useState<SpectatorViewer[]>([]);
  const [showSpectatorsPopover, setShowSpectatorsPopover] = useState(false);
  const [spectatorFlipped, setSpectatorFlipped] = useState(false);
  const [reactionTarget, setReactionTarget] = useState<ReactionTargetSide>('both');
  const [showShareModal, setShowShareModal] = useState(false);
  const [roomRatingMeta, setRoomRatingMeta] = useState<{
    category: RatingCategory;
    timeLabel: string;
    matchType: 'quick' | 'private';
    isRated: boolean;
    casualReason: string | null;
  }>({
    category: 'blitz',
    timeLabel: '10 min',
    matchType: 'quick',
    isRated: true,
    casualReason: null,
  });
  const [copiedLink] = useState(false);
  const [roomMatchId, setRoomMatchId] = useState<string | null>(null);
  const [resolvingAnalysis, setResolvingAnalysis] = useState(false);

  //Timers
  const [whiteTime, setWhiteTime] = useState(600);
  const [blackTime, setBlackTime] = useState(600);
  const [activePlayerColor, setActivePlayerColor] = useState<'w' | 'b'>('w');
  const [isTimerPaused, setIsTimerPaused] = useState(false);

  //Captured Pieces
  const [capturedPieces, setCapturedPieces] = useState<{
    w: CapturedPieceItem[];
    b: CapturedPieceItem[];
  }>({ w: [], b: [] });

  // 3D Capture & Checkmate Showdowns
  const [activeCapture, setActiveCapture] = useState<CaptureEvent | null>(null);
  const [activeCheckmate, setActiveCheckmate] = useState<CheckmateShowcaseEvent | null>(null);

  // Move History Timeline & Interactive Board Review Index (null = synced to Live move)
  const [moveTimeline, setMoveTimeline] = useState<MoveTimelineEntry[]>([]);
  const [optimisticLastMove, setOptimisticLastMove] = useState<MoveTimelineEntry | null>(null);
  const [reviewMoveIndex, setReviewMoveIndex] = useState<number | null>(null);
  const moveHistory = useMemo(() => moveTimeline.map((m) => m.san), [moveTimeline]);

  // Quick Emoji Reactions (displayed right beside each player's name)
  const [playerReactions, setPlayerReactions] = useState<{
    w: PlayerReactionState | null;
    b: PlayerReactionState | null;
  }>({ w: null, b: null });
  const [lastEmote, setLastEmote] = useState<LatestEmoteBanner | null>(null);
  const [peerVoiceState, setPeerVoiceState] = useState<{
    w: { hasVoice: boolean; isMuted: boolean };
    b: { hasVoice: boolean; isMuted: boolean };
  }>({
    w: { hasVoice: false, isMuted: true },
    b: { hasVoice: false, isMuted: true },
  });

  // Game Over & Room Status Notice
  const [gameOverResult, setGameOverResult] = useState<GameOverResult | null>(null);
  const [showGameOverCard, setShowGameOverCard] = useState(false);
  const [isInspectingBoard, setIsInspectingBoard] = useState(false);
  const [rematchState, setRematchState] = useState<'idle' | 'sent' | 'received'>('idle');
  const [roomError, setRoomError] = useState<string | null>(null);

  const { canUseFriends, relationForUser } = useFriends();

  // Draw & Pause Offer notifications
  const [incomingDrawOffer, setIncomingDrawOffer] = useState(false);
  const [incomingPauseOffer, setIncomingPauseOffer] = useState<{ fromUsername?: string } | null>(
    null
  );
  const [pauseOfferSent, setPauseOfferSent] = useState(false);
  const [pausedSummary, setPausedSummary] = useState<{
    message?: string;
    moveCount?: number;
    whiteTime?: number;
    blackTime?: number;
  } | null>(null);

  // Stable refs prevent socket listeners & ROOM_JOIN from re-running on timer ticks or sound toggles
  const roleRef = useRef<'w' | 'b' | 'spectator'>(role);
  const gameStatusRef = useRef<string>(gameStatus);
  const soundsRef = useRef(sounds);
  const capture3DEnabledRef = useRef(is3DCaptureEnabled);
  const activePlayerColorRef = useRef<'w' | 'b'>(activePlayerColor);
  const captureMoveCountRef = useRef<number | null>(null);
  const resumeEmittedMoveRef = useRef<number | null>(null);
  const reactionSeqRef = useRef(0);
  const spectatorsMenuRef = useRef<HTMLDivElement | null>(null);
  const gameOverRevealTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastMoveRef = useRef<{
    from?: string;
    to?: string;
    attackerPiece?: string;
    captureInfo?: CaptureEvent | null;
  } | null>(null);
  const whitePlayerRef = useRef<RoomPlayer | null>(whitePlayer);
  const lastConfirmedFenRef = useRef<string>('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');

  const emitTimerResumeIfActive = useCallback(() => {
    if (!socket) return;
    if (roleRef.current === 'spectator' || roleRef.current !== activePlayerColorRef.current) return;

    const moveCount = captureMoveCountRef.current;
    if (moveCount !== null && resumeEmittedMoveRef.current === moveCount) return;
    if (moveCount !== null) resumeEmittedMoveRef.current = moveCount;

    setIsTimerPaused(false);
    socket.emit(SOCKET_EVENTS.TIMER_RESUME, { roomId, moveCount });
  }, [socket, roomId]);

  const emitTimerResumeRef = useRef(emitTimerResumeIfActive);

  useEffect(() => {
    whitePlayerRef.current = whitePlayer;
  }, [whitePlayer]);

  useEffect(() => {
    roleRef.current = role;
  }, [role]);

  useEffect(() => {
    gameStatusRef.current = gameStatus;
  }, [gameStatus]);

  useEffect(() => {
    soundsRef.current = sounds;
  }, [sounds]);

  useEffect(() => {
    capture3DEnabledRef.current = is3DCaptureEnabled;
  }, [is3DCaptureEnabled]);

  useEffect(() => {
    activePlayerColorRef.current = activePlayerColor;
  }, [activePlayerColor]);

  useEffect(() => {
    emitTimerResumeRef.current = emitTimerResumeIfActive;
  }, [emitTimerResumeIfActive]);

  useEffect(() => {
    if (!showSpectatorsPopover) return;
    const onPointerDown = (e: PointerEvent) => {
      if (spectatorsMenuRef.current && !spectatorsMenuRef.current.contains(e.target as Node)) {
        setShowSpectatorsPopover(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowSpectatorsPopover(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [showSpectatorsPopover]);

  //Local Chess Game State Hook
  const handleMoveAttempt = useCallback(
    ({
      from,
      to,
      promotion,
      san,
      fenAfter,
    }: {
      from: string;
      to: string;
      promotion?: string;
      san?: string;
      fenAfter?: string;
    }) => {
      soundsRef.current.unlockAudio();
      if (!socket) return;
      if (gameStatusRef.current !== 'IN_PROGRESS') {
        setRoomError('Match has not started yet — share the invite link with your opponent.');
        setTimeout(() => setRoomError(null), 3500);
        return;
      }
      if (san && fenAfter) {
        setOptimisticLastMove({ san, from, to, fen: fenAfter });
        setReviewMoveIndex(null);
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

  const opponentPlayer =
    role === 'w' ? blackPlayer : role === 'b' ? whitePlayer : null;
  const isOpponentConnected = Boolean(
    opponentPlayer && opponentPlayer.connected !== false
  );
  const opponentSocketId =
    isOpponentConnected && opponentPlayer?.socketId ? opponentPlayer.socketId : null;
  const isVoiceAllowed = gameStatus === 'WAITING' || gameStatus === 'IN_PROGRESS';

  // WebRTC Voice Chat Hook (isolated strictly to White/Black players once joined)
  const {
    isMuted,
    isPeerConnected,
    hasMicPermission,
    remoteAudioActive,
    isAudioBlocked,
    isVoiceFailed,
    isLocalSpeaking,
    localVoiceLevel,
    isRemoteSpeaking,
    remoteVoiceLevel,
    voiceError,
    remoteAudioRef,
    startVoice,
    stopVoice,
    retryVoice,
    resumeRemoteAudio,
    toggleMute,
  } = useWebRTC({
    socket,
    roomId,
    playerColor: role,
    isJoined: hasJoinedRoom,
    isVoiceEnabled: isVoiceAllowed,
    isOpponentConnected,
    opponentSocketId,
    opponentJoinSeq,
    selfJoinSeq,
  });

  // Socket Event Listeners (waits until player confirms Google login or Guest access before joining room)
  useEffect(() => {
    if (!socket || !roomId || !canEnterRoom || !isAuthReady) return;

    let joinedThisEffect = false;

    const emitJoinRoom = () => {
      socket.emit(
        watchOnly ? SOCKET_EVENTS.SPECTATOR_JOIN : SOCKET_EVENTS.ROOM_JOIN,
        { roomId }
      );
    };

    const syncRoomRatingMeta = (room: RoomPayload) => {
      setRoomRatingMeta({
        category: room.category || getCategoryForTimeControl(room.timeControl),
        timeLabel: room.timeControl?.label || '10 min',
        matchType: room.matchType === 'private' ? 'private' : 'quick',
        isRated: room.isRated !== false,
        casualReason: room.casualReason || null,
      });
    };

    const handleRoomJoined = ({
      role: assignedRole,
      room,
    }: {
      role: 'w' | 'b' | 'spectator';
      room: RoomPayload;
    }) => {
      joinedThisEffect = true;
      roleRef.current = assignedRole;
      gameStatusRef.current = room.status;
      setRoomMatchId(room.matchId || null);
      lastConfirmedFenRef.current = room.fen;
      activePlayerColorRef.current = room.timers?.activePlayer || 'w';
      captureMoveCountRef.current = room.timers?.moveCount ?? room.moves?.length ?? null;
      resumeEmittedMoveRef.current = null;

      setRole(assignedRole);
      setWhitePlayer(room.white);
      setBlackPlayer(room.black);
      setGameStatus(room.status);
      setSpectatorCount(room.spectatorCount ?? 0);
      setSpectators(Array.isArray(room.spectators) ? room.spectators : []);
      syncRoomRatingMeta(room);
      setWhiteTime(room.timers?.whiteTime ?? 600);
      setBlackTime(room.timers?.blackTime ?? 600);
      setActivePlayerColor(activePlayerColorRef.current);
      setIsTimerPaused(Boolean(room.timers?.isPaused));
      setCapturedPieces(room.capturedPieces || { w: [], b: [] });
      if (assignedRole === 'spectator') {
        setPeerVoiceState({
          w: { hasVoice: false, isMuted: true },
          b: { hasVoice: false, isMuted: true },
        });
      } else if (room.voiceState) {
        setPeerVoiceState(room.voiceState);
      }
      const initialTimeline = buildTimelineFromMoves(room.moves || []);
      setMoveTimeline(initialTimeline);
      setOptimisticLastMove(null);
      setReviewMoveIndex(null);
      const latestEntry = initialTimeline[initialTimeline.length - 1];
      lastMoveRef.current = latestEntry
        ? { from: latestEntry.from, to: latestEntry.to }
        : null;
      syncFen(room.fen);
      if (room.pauseOfferFrom && assignedRole !== 'spectator' && room.pauseOfferFrom !== assignedRole) {
        const fromSeat = room.pauseOfferFrom === 'w' ? room.white : room.black;
        setIncomingPauseOffer({ fromUsername: fromSeat?.username || 'Your friend' });
      } else {
        setIncomingPauseOffer(null);
      }
      if (room.status === 'PAUSED') {
        setPausedSummary({
          message: 'This match is paused and saved.',
          moveCount: room.moves?.length ?? 0,
          whiteTime: room.timers?.whiteTime,
          blackTime: room.timers?.blackTime,
        });
      }
      setHasJoinedRoom(true);
      setSelfJoinSeq((seq) => seq + 1);

      if (room.timers?.isPaused && !capture3DEnabledRef.current) {
        emitTimerResumeRef.current();
      }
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
      if (joinedRole === 'w') setWhitePlayer({ ...(room.white || user), connected: true });
      if (joinedRole === 'b') setBlackPlayer({ ...(room.black || user), connected: true });
      if ((joinedRole === 'w' || joinedRole === 'b') && joinedRole !== roleRef.current) {
        setOpponentJoinSeq((seq) => seq + 1);
      }
      if (room.voiceState && roleRef.current !== 'spectator') {
        setPeerVoiceState(room.voiceState);
      }
      if (typeof room.spectatorCount === 'number') {
        setSpectatorCount(room.spectatorCount);
      }
      if (Array.isArray(room.spectators)) {
        setSpectators(room.spectators);
      }
      gameStatusRef.current = room.status;
      setGameStatus(room.status);
      if (room.status === 'IN_PROGRESS') {
        setShowShareModal(false);
      }
      syncRoomRatingMeta(room);
    };

    const handleSpectatorCount = ({
      count,
      spectators: viewerList,
    }: {
      count?: number;
      spectators?: SpectatorViewer[];
    }) => {
      if (typeof count === 'number') {
        const safeCount = Math.max(0, count);
        setSpectatorCount(safeCount);
        if (safeCount === 0) {
          setShowSpectatorsPopover(false);
        }
      }
      if (Array.isArray(viewerList)) {
        setSpectators(viewerList);
      }
    };

    const handleUserLeft = ({ leftRole }: { leftRole?: 'w' | 'b' | 'spectator' }) => {
      if (leftRole === 'w') {
        setWhitePlayer((prev) => (prev ? { ...prev, connected: false } : prev));
        setPeerVoiceState((prev) => ({ ...prev, w: { hasVoice: false, isMuted: true } }));
      } else if (leftRole === 'b') {
        setBlackPlayer((prev) => (prev ? { ...prev, connected: false } : prev));
        setPeerVoiceState((prev) => ({ ...prev, b: { hasVoice: false, isMuted: true } }));
      }
    };

    const handleVoiceStatus = ({
      color,
      hasVoice,
      isMuted: remoteMuted,
    }: {
      color?: 'w' | 'b';
      hasVoice?: boolean;
      isMuted?: boolean;
    }) => {
      if (color === 'w' || color === 'b') {
        setPeerVoiceState((prev) => ({
          ...prev,
          [color]: { hasVoice: Boolean(hasVoice), isMuted: Boolean(remoteMuted) },
        }));
      }
    };

    const handleGameStart = ({ room }: { room: RoomPayload }) => {
      if (gameOverRevealTimerRef.current) {
        clearTimeout(gameOverRevealTimerRef.current);
        gameOverRevealTimerRef.current = null;
      }

      if (socket.id && room.white?.socketId === socket.id) {
        roleRef.current = 'w';
        setRole('w');
      } else if (socket.id && room.black?.socketId === socket.id) {
        roleRef.current = 'b';
        setRole('b');
      }

      gameStatusRef.current = 'IN_PROGRESS';
      setRoomMatchId(room.matchId || null);
      lastConfirmedFenRef.current = room.fen;
      activePlayerColorRef.current = room.timers?.activePlayer || 'w';
      captureMoveCountRef.current = null;
      resumeEmittedMoveRef.current = null;

      setGameStatus('IN_PROGRESS');
      setShowShareModal(false);
      setWhitePlayer(room.white);
      setBlackPlayer(room.black);
      if (room.voiceState && roleRef.current !== 'spectator') {
        setPeerVoiceState(room.voiceState);
      }
      if (typeof room.spectatorCount === 'number') {
        setSpectatorCount(room.spectatorCount);
      }
      if (Array.isArray(room.spectators)) {
        setSpectators(room.spectators);
      }
      syncRoomRatingMeta(room);
      if (room.timers) {
        setWhiteTime(room.timers.whiteTime);
        setBlackTime(room.timers.blackTime);
      }
      setActivePlayerColor(activePlayerColorRef.current);
      setIsTimerPaused(false);
      setActiveCapture(null);
      setActiveCheckmate(null);
      setCapturedPieces(room.capturedPieces || { w: [], b: [] });
      const hydratedTimeline = buildTimelineFromMoves(room.moves || []);
      setMoveTimeline(hydratedTimeline);
      const latestEntry = hydratedTimeline[hydratedTimeline.length - 1];
      lastMoveRef.current = latestEntry
        ? { from: latestEntry.from, to: latestEntry.to }
        : null;
      setOptimisticLastMove(null);
      setReviewMoveIndex(null);
      setGameOverResult(null);
      setShowGameOverCard(false);
      setIsInspectingBoard(false);
      setRematchState('idle');
      setIncomingPauseOffer(null);
      setPauseOfferSent(false);
      setPausedSummary(null);
      setRoomError(null);
      syncFen(room.fen);
      soundsRef.current.playMove();
      if (room.resumedFromPaused) {
        toast.success('Match resumed from exact position & clock!');
      }
    };

    const handleMoveMade = ({
      move,
      fen: newFen,
      isCheck: checkNow,
      captureInfo,
      capturedPieces: newCaptured,
      timers,
    }: {
      move?: { from?: string; to?: string; piece?: string; promotion?: string; san?: string };
      fen: string;
      isCheck?: boolean;
      captureInfo?: CaptureEvent | null;
      capturedPieces?: { w: CapturedPieceItem[]; b: CapturedPieceItem[] };
      timers?: RoomTimers;
    }) => {
      lastConfirmedFenRef.current = newFen;
      lastMoveRef.current = {
        from: move?.from,
        to: move?.to,
        attackerPiece: move?.promotion || move?.piece,
        captureInfo: captureInfo ?? null,
      };
      setOptimisticLastMove(null);
      if (move?.san && move?.from && move?.to) {
        setMoveTimeline((prev) => {
          const prevLast = prev[prev.length - 1];
          if (
            prevLast &&
            prevLast.fen === newFen &&
            prevLast.from === move.from &&
            prevLast.to === move.to
          ) {
            return prev;
          }
          return [
            ...prev,
            { san: move.san!, from: move.from!, to: move.to!, fen: newFen },
          ];
        });
      }
      if (gameStatusRef.current === 'IN_PROGRESS') {
        setReviewMoveIndex(null);
      }
      syncFen(newFen);
      if (timers) {
        activePlayerColorRef.current = timers.activePlayer;
        captureMoveCountRef.current = timers.moveCount ?? null;
        resumeEmittedMoveRef.current = null;

        setWhiteTime(timers.whiteTime);
        setBlackTime(timers.blackTime);
        setActivePlayerColor(timers.activePlayer);
        setIsTimerPaused(Boolean(timers.isPaused));
      }
      if (newCaptured) {
        setCapturedPieces(newCaptured);
      }

      if (captureInfo) {
        if (capture3DEnabledRef.current) {
          soundsRef.current.playShatter();
          setActiveCapture({
            ...captureInfo,
            attackerPiece: captureInfo.attackerPiece || move?.piece || 'q',
            san: captureInfo.san || move?.san,
            fenAfter: newFen,
          });
        } else {
          soundsRef.current.playCapture();
          setActiveCapture(null);
          if (timers?.isPaused) {
            emitTimerResumeRef.current();
          }
        }
      } else {
        if (checkNow) {
          soundsRef.current.playCheck();
        } else {
          soundsRef.current.playMove();
        }
        setActiveCapture(null);
      }
    };

    const handleTimerTick = ({
      whiteTime: wt,
      blackTime: bt,
      activePlayer,
      isPaused = false,
    }: RoomTimers) => {
      activePlayerColorRef.current = activePlayer;
      setWhiteTime(wt);
      setBlackTime(bt);
      setActivePlayerColor(activePlayer);
      setIsTimerPaused(Boolean(isPaused));

      if (!isPaused && roleRef.current === activePlayer && (activePlayer === 'w' ? wt : bt) <= 10) {
        soundsRef.current.playTick();
      }
    };

    const handleGameOver = (result: GameOverResult) => {
      gameStatusRef.current = result.status;
      if (result.matchId) {
        setRoomMatchId(result.matchId);
      }
      setActiveCapture(null);
      setIsTimerPaused(false);
      setIncomingPauseOffer(null);
      setPauseOfferSent(false);
      setPeerVoiceState({
        w: { hasVoice: false, isMuted: true },
        b: { hasVoice: false, isMuted: true },
      });
      setGameStatus(result.status);
      setGameOverResult(result);
      setIsInspectingBoard(false);
      setRematchState('idle');
      soundsRef.current.playCheckmate();

      if (gameOverRevealTimerRef.current) {
        clearTimeout(gameOverRevealTimerRef.current);
        gameOverRevealTimerRef.current = null;
      }

      if (result.status === 'CHECKMATE' && capture3DEnabledRef.current) {
        setShowGameOverCard(false);
        setActiveCheckmate({
          from: lastMoveRef.current?.from,
          to: lastMoveRef.current?.to,
          attackerPiece: lastMoveRef.current?.attackerPiece,
          fenAfter: lastConfirmedFenRef.current,
          capture: lastMoveRef.current?.captureInfo ?? null,
        });
      } else {
        setActiveCheckmate(null);
        const revealDelayMs = result.status === 'CHECKMATE' ? 900 : 250;
        setShowGameOverCard(false);
        gameOverRevealTimerRef.current = setTimeout(() => {
          setShowGameOverCard(true);
          gameOverRevealTimerRef.current = null;
        }, revealDelayMs);
      }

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

    const handleDrawDecline = () => {
      setRoomError('Draw offer declined.');
      setTimeout(() => setRoomError(null), 3000);
    };

    const handlePauseOffer = ({
      fromColor,
      fromUsername,
      roomId: offerRoomId,
    }: {
      fromColor?: 'w' | 'b';
      fromUsername?: string;
      roomId?: string;
    }) => {
      if (offerRoomId && offerRoomId !== roomId) return;
      if (roleRef.current === 'spectator') return;
      if (fromColor && fromColor === roleRef.current) return;

      const senderLabel = fromUsername || 'Your friend';
      setIncomingPauseOffer({ fromUsername: senderLabel });
      soundsRef.current.playReaction(false);

      const toastId = `pause-offer-${roomId}`;
      toast.custom(
        (t) => (
          <PauseOfferToast
            t={t}
            fromUsername={senderLabel}
            onAccept={() => {
              toast.dismiss(toastId);
              socket.emit(SOCKET_EVENTS.PAUSE_ACCEPT, { roomId });
              setIncomingPauseOffer(null);
            }}
            onDecline={() => {
              toast.dismiss(toastId);
              socket.emit(SOCKET_EVENTS.PAUSE_DECLINE, { roomId });
              setIncomingPauseOffer(null);
            }}
          />
        ),
        { id: toastId, duration: 30000 }
      );
    };

    const handlePauseDecline = ({ reason }: { reason?: string }) => {
      toast.dismiss(`pause-offer-${roomId}`);
      setPauseOfferSent(false);
      toast(reason || 'Pause request declined.');
    };

    const handleGamePaused = (payload: {
      message?: string;
      moveCount?: number;
      whiteTime?: number;
      blackTime?: number;
    }) => {
      toast.dismiss(`pause-offer-${roomId}`);
      gameStatusRef.current = 'PAUSED';
      setGameStatus('PAUSED');
      setIsTimerPaused(true);
      setPeerVoiceState({
        w: { hasVoice: false, isMuted: true },
        b: { hasVoice: false, isMuted: true },
      });
      if (typeof payload?.whiteTime === 'number') setWhiteTime(payload.whiteTime);
      if (typeof payload?.blackTime === 'number') setBlackTime(payload.blackTime);
      setIncomingPauseOffer(null);
      setIncomingDrawOffer(false);
      setPauseOfferSent(false);
      setPausedSummary({
        message: payload?.message || 'Match paused mutually and saved!',
        moveCount: payload?.moveCount,
        whiteTime: payload?.whiteTime,
        blackTime: payload?.blackTime,
      });
      toast.success('Match paused & saved!');
    };

    const handleRematchOffer = () => {
      setRematchState('received');
      setIsInspectingBoard(false);
      setShowGameOverCard(true);
    };

    const handleChatEmote = ({
      emoteId,
      sender,
      senderColor,
      targetColor,
    }: {
      emoteId: string;
      sender?: string;
      senderColor?: 'w' | 'b' | 'spectator';
      targetColor?: ReactionTargetSide;
    }) => {
      const emote = getEmoteById(emoteId);
      const seq = ++reactionSeqRef.current;
      const isFromSpectator = senderColor === 'spectator';
      const reaction: PlayerReactionState = {
        id: seq,
        emoteId: emote.id,
        emoji: emote.emoji,
        sender: sender || (isFromSpectator ? 'Spectator' : 'Player'),
        fromSpectator: isFromSpectator,
      };
      setLastEmote({ id: seq, emoji: emote.emoji, sender: reaction.sender });

      let targets: Array<'w' | 'b'> = [];
      if (senderColor === 'w' || senderColor === 'b') {
        targets = [senderColor];
      } else if (isFromSpectator) {
        targets =
          targetColor === 'w' ? ['w'] : targetColor === 'b' ? ['b'] : ['w', 'b'];
      } else if (sender && whitePlayerRef.current?.username === sender) {
        targets = ['w'];
      } else if (sender) {
        targets = ['b'];
      }

      if (targets.length > 0) {
        setPlayerReactions((prev) => {
          const next = { ...prev };
          for (const c of targets) {
            next[c] = reaction;
          }
          return next;
        });
        soundsRef.current.playReaction(
          roleRef.current === 'spectator' ? false : targets.includes(roleRef.current)
        );
        setTimeout(() => {
          setPlayerReactions((prev) => {
            const next = { ...prev };
            let changed = false;
            for (const c of targets) {
              if (next[c]?.id === seq) {
                next[c] = null;
                changed = true;
              }
            }
            return changed ? next : prev;
          });
        }, 3800);
      }
    };

    const handleRoomError = ({ message }: { message?: string }) => {
      setOptimisticLastMove(null);
      setPauseOfferSent(false);
      syncFen(lastConfirmedFenRef.current);
      if (message) {
        const isNotFound = message.toLowerCase().includes('not found');
        if (isNotFound) {
          setHasJoinedRoom(true);
        }
        setRoomError(message);
        toast.error(message);
        if (!isNotFound) {
          setTimeout(() => setRoomError(null), 4000);
        }
      }
    };

    socket.on('connect', emitJoinRoom);
    socket.on(SOCKET_EVENTS.ROOM_JOINED, handleRoomJoined);
    socket.on(SOCKET_EVENTS.ROOM_USER_JOINED, handleUserJoined);
    socket.on(SOCKET_EVENTS.ROOM_USER_LEFT, handleUserLeft);
    socket.on(SOCKET_EVENTS.GAME_START, handleGameStart);
    socket.on(SOCKET_EVENTS.GAME_MOVE_MADE, handleMoveMade);
    socket.on(SOCKET_EVENTS.TIMER_TICK, handleTimerTick);
    socket.on(SOCKET_EVENTS.GAME_OVER, handleGameOver);
    socket.on(SOCKET_EVENTS.DRAW_OFFER, handleDrawOffer);
    socket.on(SOCKET_EVENTS.DRAW_DECLINE, handleDrawDecline);
    socket.on(SOCKET_EVENTS.PAUSE_OFFER, handlePauseOffer);
    socket.on(SOCKET_EVENTS.PAUSE_DECLINE, handlePauseDecline);
    socket.on(SOCKET_EVENTS.GAME_PAUSED, handleGamePaused);
    socket.on(SOCKET_EVENTS.REMATCH_OFFER, handleRematchOffer);
    socket.on(SOCKET_EVENTS.VOICE_STATUS, handleVoiceStatus);
    socket.on(SOCKET_EVENTS.SPECTATOR_COUNT, handleSpectatorCount);
    socket.on(SOCKET_EVENTS.CHAT_EMOTE, handleChatEmote);
    socket.on(SOCKET_EVENTS.ROOM_ERROR, handleRoomError);

    if (socket.connected) {
      emitJoinRoom();
    }

    return () => {
      if (gameOverRevealTimerRef.current) {
        clearTimeout(gameOverRevealTimerRef.current);
        gameOverRevealTimerRef.current = null;
      }
      if (joinedThisEffect) {
        joinedThisEffect = false;
        socket.emit(
          roleRef.current === 'spectator'
            ? SOCKET_EVENTS.SPECTATOR_LEAVE
            : SOCKET_EVENTS.ROOM_LEAVE,
          { roomId }
        );
      }
      socket.off('connect', emitJoinRoom);
      socket.off(SOCKET_EVENTS.ROOM_JOINED, handleRoomJoined);
      socket.off(SOCKET_EVENTS.ROOM_USER_JOINED, handleUserJoined);
      socket.off(SOCKET_EVENTS.ROOM_USER_LEFT, handleUserLeft);
      socket.off(SOCKET_EVENTS.GAME_START, handleGameStart);
      socket.off(SOCKET_EVENTS.GAME_MOVE_MADE, handleMoveMade);
      socket.off(SOCKET_EVENTS.TIMER_TICK, handleTimerTick);
      socket.off(SOCKET_EVENTS.GAME_OVER, handleGameOver);
      socket.off(SOCKET_EVENTS.DRAW_OFFER, handleDrawOffer);
      socket.off(SOCKET_EVENTS.DRAW_DECLINE, handleDrawDecline);
      socket.off(SOCKET_EVENTS.PAUSE_OFFER, handlePauseOffer);
      socket.off(SOCKET_EVENTS.PAUSE_DECLINE, handlePauseDecline);
      socket.off(SOCKET_EVENTS.GAME_PAUSED, handleGamePaused);
      socket.off(SOCKET_EVENTS.REMATCH_OFFER, handleRematchOffer);
      socket.off(SOCKET_EVENTS.VOICE_STATUS, handleVoiceStatus);
      socket.off(SOCKET_EVENTS.SPECTATOR_COUNT, handleSpectatorCount);
      socket.off(SOCKET_EVENTS.CHAT_EMOTE, handleChatEmote);
      socket.off(SOCKET_EVENTS.ROOM_ERROR, handleRoomError);
    };
  }, [socket, roomId, watchOnly, syncFen, canEnterRoom, isAuthReady]);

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

  const handleOfferPause = () => {
    if (!socket || pauseOfferSent) return;
    if (!socket.connected) {
      toast.error('Reconnecting to server, please try again.');
      return;
    }

    setPauseOfferSent(true);
    let settled = false;
    const ackTimer = setTimeout(() => {
      if (settled) return;
      settled = true;
      setPauseOfferSent(false);
      toast.error('No server confirmation received. Please restart backend / refresh page and retry.');
    }, 4000);

    socket.emit(
      SOCKET_EVENTS.PAUSE_OFFER,
      { roomId },
      (ack?: { ok?: boolean; error?: string }) => {
        if (settled) return;
        settled = true;
        clearTimeout(ackTimer);
        if (ack && ack.ok === false) {
          setPauseOfferSent(false);
          if (ack.error) toast.error(ack.error);
          return;
        }
        toast.success('Pause request sent to your friend!');
      }
    );
  };

  const handleAcceptPause = () => {
    toast.dismiss(`pause-offer-${roomId}`);
    socket?.emit(SOCKET_EVENTS.PAUSE_ACCEPT, { roomId });
    setIncomingPauseOffer(null);
  };

  const handleDeclinePause = () => {
    toast.dismiss(`pause-offer-${roomId}`);
    socket?.emit(SOCKET_EVENTS.PAUSE_DECLINE, { roomId });
    setIncomingPauseOffer(null);
  };

  const handleRematch = () => {
    setRematchState('sent');
    socket?.emit(SOCKET_EVENTS.REMATCH_OFFER, { roomId });
  };

  const handleAcceptRematch = () => {
    socket?.emit(SOCKET_EVENTS.REMATCH_ACCEPT, { roomId });
  };

  const handleSendEmote = (emoteId: string) => {
    soundsRef.current.unlockAudio();
    const sender =
      role === 'w'
        ? whitePlayer?.username
        : role === 'b'
        ? blackPlayer?.username
        : user?.username || 'Spectator';
    socket?.emit(SOCKET_EVENTS.CHAT_EMOTE, {
      roomId,
      emoteId,
      sender,
      senderColor: role,
      targetColor: role === 'spectator' ? reactionTarget : role,
    });
  };

  const handleOpenShareModal = () => {
    setShowShareModal(true);
  };

  // Determine Opponent vs User for Board positioning (spectators can flip freely)
  const isUserWhite = role === 'spectator' ? !spectatorFlipped : role === 'w';
  const topPlayer = isUserWhite ? blackPlayer : whitePlayer;
  const bottomPlayer = isUserWhite ? whitePlayer : blackPlayer;
  const topColor = isUserWhite ? 'b' : 'w';
  const bottomColor = isUserWhite ? 'w' : 'b';
  const topTime = isUserWhite ? blackTime : whiteTime;
  const bottomTime = isUserWhite ? whiteTime : blackTime;
  const canPauseWithFriend =
    role !== 'spectator' &&
    gameStatus === 'IN_PROGRESS' &&
    canUseFriends &&
    Boolean(topPlayer?.canFriend && topPlayer?.id) &&
    relationForUser(topPlayer?.id).status === 'friends';

  const handleCaptureComplete = useCallback(() => {
    setActiveCapture(null);
    emitTimerResumeIfActive();
  }, [emitTimerResumeIfActive]);

  const handleCheckmateComplete = useCallback(() => {
    setActiveCheckmate(null);
    if (gameStatusRef.current === 'CHECKMATE') {
      setShowGameOverCard(true);
    }
  }, []);

  const handleToggle3DCapture = useCallback(
    (nextEnabled: boolean) => {
      capture3DEnabledRef.current = nextEnabled;
      if (!nextEnabled) {
        if (activeCapture) {
          setActiveCapture(null);
          emitTimerResumeIfActive();
        }
        if (activeCheckmate) {
          setActiveCheckmate(null);
          if (gameStatusRef.current === 'CHECKMATE') {
            setShowGameOverCard(true);
          }
        }
      }
    },
    [activeCapture, activeCheckmate, emitTimerResumeIfActive]
  );

  const handleOpenMatchAnalysis = useCallback(async () => {
    if (roomMatchId) {
      router.push(`/history/${encodeURIComponent(roomMatchId)}?analyze=1`);
      return;
    }
    if (!token) {
      router.push('/history');
      return;
    }

    setResolvingAnalysis(true);
    try {
      let foundId: string | null = null;
      for (let attempt = 0; attempt < 3; attempt += 1) {
        const res = await fetch(`${BACKEND_URL}/api/games/history?limit=5`, {
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store',
        });
        if (res.ok) {
          const json = (await res.json()) as {
            data?: { games?: Array<{ matchId?: string; roomId?: string }> };
          };
          const list = json?.data?.games || [];
          const matched = list.find((g) => g.roomId === roomId) || list[0];
          if (matched?.matchId) {
            foundId = matched.matchId;
            break;
          }
        }
        if (attempt < 2) {
          await new Promise((r) => setTimeout(r, 450));
        }
      }

      if (foundId) {
        setRoomMatchId(foundId);
        router.push(`/history/${encodeURIComponent(foundId)}?analyze=1`);
      } else {
        toast.error('Match is still syncing — opening your match history.');
        router.push('/history');
      }
    } catch {
      router.push('/history');
    } finally {
      setResolvingAnalysis(false);
    }
  }, [roomMatchId, token, roomId, router]);

  // Move History Review Navigation (Read-Only Scrubbing without altering live match)
  const isReviewing =
    moveTimeline.length > 0 && reviewMoveIndex !== null && reviewMoveIndex < moveTimeline.length - 1;

  const handleSelectMove = useCallback(
    (index: number) => {
      if (moveTimeline.length === 0) return;
      if (index >= moveTimeline.length - 1) {
        setReviewMoveIndex(null);
      } else {
        setReviewMoveIndex(Math.max(-1, index));
      }
    },
    [moveTimeline.length]
  );

  const handleStepFirst = useCallback(() => {
    if (moveTimeline.length === 0) return;
    setReviewMoveIndex(-1);
  }, [moveTimeline.length]);

  const handleStepBack = useCallback(() => {
    if (moveTimeline.length === 0) return;
    setReviewMoveIndex((curr) => {
      if (curr === null) {
        return moveTimeline.length >= 2 ? moveTimeline.length - 2 : -1;
      }
      return Math.max(-1, curr - 1);
    });
  }, [moveTimeline.length]);

  const handleStepForward = useCallback(() => {
    if (moveTimeline.length === 0) return;
    setReviewMoveIndex((curr) => {
      if (curr === null) return null;
      const next = curr + 1;
      return next >= moveTimeline.length - 1 ? null : next;
    });
  }, [moveTimeline.length]);

  const handleJumpToLive = useCallback(() => {
    setReviewMoveIndex(null);
  }, []);

  useEffect(() => {
    if (!hasJoinedRoom) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleStepBack();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleStepForward();
      } else if (e.key === 'Home') {
        e.preventDefault();
        handleStepFirst();
      } else if (e.key === 'End') {
        e.preventDefault();
        handleJumpToLive();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hasJoinedRoom, handleStepBack, handleStepForward, handleStepFirst, handleJumpToLive]);

  const liveLastMove = useMemo(() => {
    if (optimisticLastMove) {
      return { from: optimisticLastMove.from, to: optimisticLastMove.to };
    }
    const latest = moveTimeline[moveTimeline.length - 1];
    return latest ? { from: latest.from, to: latest.to } : null;
  }, [optimisticLastMove, moveTimeline]);

  const reviewedEntry =
    isReviewing && reviewMoveIndex !== null && reviewMoveIndex >= 0
      ? moveTimeline[reviewMoveIndex] || null
      : null;

  const displayedFen = !isReviewing
    ? fen
    : reviewMoveIndex === -1
      ? STARTING_FEN
      : reviewedEntry?.fen || fen;

  const displayedLastMove = !isReviewing
    ? liveLastMove
    : reviewMoveIndex === -1
      ? null
      : reviewedEntry
        ? { from: reviewedEntry.from, to: reviewedEntry.to }
        : null;

  const displayedBoardStatus = useMemo(
    () => (isReviewing ? inspectFenStatus(displayedFen) : { turn, isCheck }),
    [isReviewing, displayedFen, turn, isCheck]
  );

  const reviewLabel = !isReviewing
    ? undefined
    : reviewMoveIndex === -1
      ? 'Opening Board'
      : `Move ${reviewMoveIndex! + 1}/${moveTimeline.length}${reviewedEntry ? ` • ${reviewedEntry.san}` : ''}`;

  const cardAlignWidth = 'chess-hud-match-width px-2 sm:px-0 mx-auto';
  const dockInnerWidth = 'chess-hud-match-width mx-auto';

  if (!isSessionResolved) {
    return <MatchRoomLoader />;
  }

  if (!canEnterRoom) {
    return (
      <div className="min-h-[100dvh] chess-room-shell bg-[var(--bg)] bg-chess-grid text-[var(--text)] relative overflow-hidden">
        <MatchRoomLoader />
        <PlayAccessModal
          mode="invite"
          roomId={roomId}
          initialHandle={user?.username}
          authError={authError}
          onClearAuthError={clearAuthError}
          onChooseGoogle={() =>
            signInWithGoogle(
              typeof window !== 'undefined' ? window.location.href : undefined
            )
          }
          onChooseGuest={(guestHandle) => confirmGuestAccess(guestHandle)}
          onDismiss={() => router.push('/')}
        />
      </div>
    );
  }

  if (!hasJoinedRoom) {
    return <MatchRoomLoader />;
  }

  return (
    <div className="min-h-[100dvh] chess-room-shell bg-[var(--bg)] text-[var(--text)] flex flex-col font-sans transition-colors duration-200">
      {/* Header Bar */}
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--surface)]/90 backdrop-blur-md shrink-0">
        <div className="max-w-[1280px] w-full mx-auto px-2 sm:px-5 py-1 sm:py-2 flex items-center justify-between gap-1.5 sm:gap-2 relative">
          <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => router.push('/')}
              className="p-1.5 sm:p-2 rounded-lg sm:rounded-xl bg-[var(--surface-hover)] hover:border-[var(--lime-btn-border)] text-[var(--text-muted)] hover:text-[var(--text)] border border-[var(--border)] transition-colors cursor-pointer shrink-0"
              title="Back to Home"
              aria-label="Back to Home"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <OurChessMark className="w-6 h-6 sm:w-8 sm:h-8 shrink-0" />
            <div className="flex items-center gap-1 sm:gap-2 min-w-0">
              <span className="font-extrabold text-xs sm:text-sm tracking-tight truncate">
                #{roomId}
              </span>
              <span className="text-[10px] sm:text-xs font-extrabold px-2 sm:px-2.5 py-0.5 rounded-full bg-[var(--lime-dim)] text-[var(--lime-text)] border border-[var(--lime-btn-border)]/40 inline-flex items-center gap-1 shrink-0">
                {role === 'spectator' ? (
                  <>
                    <Eye className="w-3 h-3 shrink-0" />
                    <span>Watching</span>
                  </>
                ) : (
                  <>
                    <span className="hidden sm:inline">Playing as </span>
                    {role === 'w' ? 'White' : 'Black'}
                  </>
                )}
              </span>
              {spectatorCount > 0 && (
                <div ref={spectatorsMenuRef} className="sm:relative shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowSpectatorsPopover((prev) => !prev)}
                    aria-expanded={showSpectatorsPopover}
                    aria-label={`View ${spectatorCount} live ${spectatorCount === 1 ? 'viewer' : 'viewers'}`}
                    title="Click to see who is watching"
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full border inline-flex items-center gap-1 cursor-pointer transition-colors shrink-0 ${
                      showSpectatorsPopover
                        ? 'bg-[#d4ff00] text-zinc-950 border-[var(--lime-btn-border)]'
                        : 'bg-[var(--surface-hover)] hover:border-[var(--lime-btn-border)] border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]'
                    }`}
                  >
                    <Eye className="w-3 h-3 shrink-0 text-current" />
                    <span>{spectatorCount}</span>
                  </button>

                  {showSpectatorsPopover && (
                    <div
                      className="absolute top-full left-2 sm:left-0 mt-2 w-[min(calc(100vw-1rem),16rem)] sm:w-64 rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-2.5 z-50"
                      style={{ boxShadow: 'var(--card-shadow)' }}
                    >
                      <div className="flex items-center justify-between gap-2 px-1 pb-2 border-b border-[var(--border)]">
                        <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
                          <span
                            className="w-1.5 h-1.5 rounded-full animate-pulse"
                            style={{ backgroundColor: 'var(--dot-live)' }}
                          />
                          Watching Live
                        </span>
                        <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-md bg-[var(--lime-dim)] text-[var(--lime-text)]">
                          {spectatorCount}
                        </span>
                      </div>

                      <div className="mt-2 max-h-52 overflow-y-auto no-scrollbar space-y-1">
                        {spectators.length > 0 ? (
                          spectators.map((viewer) => {
                            const isSelf = Boolean(user?.id && viewer.id === user.id);
                            return (
                              <div
                                key={viewer.id}
                                className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-xl bg-[var(--bg)] border border-[var(--border)]"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  {viewer.avatar ? (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img
                                      src={viewer.avatar}
                                      alt={viewer.username}
                                      referrerPolicy="no-referrer"
                                      className="w-6 h-6 rounded-lg object-cover border border-[var(--border)] shrink-0"
                                    />
                                  ) : (
                                    <span className="w-6 h-6 rounded-lg bg-[#d4ff00] text-zinc-950 font-black text-[10px] flex items-center justify-center shrink-0">
                                      {(viewer.username || 'S').slice(0, 1).toUpperCase()}
                                    </span>
                                  )}
                                  <span className="text-xs font-bold text-[var(--text)] truncate">
                                    {viewer.username}
                                  </span>
                                </div>
                                {isSelf ? (
                                  <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded-md bg-[var(--lime-dim)] text-[var(--lime-text)] shrink-0">
                                    You
                                  </span>
                                ) : (
                                  <span className="text-[9px] font-semibold text-[var(--text-muted)] shrink-0">
                                    {viewer.isGuest ? 'Guest' : 'Player'}
                                  </span>
                                )}
                              </div>
                            );
                          })
                        ) : (
                          <p className="text-[11px] font-semibold text-[var(--text-muted)] text-center py-2">
                            {spectatorCount} {spectatorCount === 1 ? 'viewer' : 'viewers'} connected
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full border shrink-0 ${
                  roomRatingMeta.isRated
                    ? 'max-sm:hidden bg-[var(--surface-hover)] border-[var(--border)] text-[var(--text-muted)]'
                    : 'bg-amber-500/12 border-amber-500/35 text-amber-500'
                }`}
              >
                <span className="max-sm:hidden">
                  {RATING_CATEGORY_META[roomRatingMeta.category].label} ·{' '}
                </span>
                {roomRatingMeta.isRated ? 'Rated' : 'Casual'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={handleOpenShareModal}
              title="Share match invite link"
              aria-label="Share match invite link"
              className="p-1.5 sm:px-2.5 sm:py-1.5 rounded-xl bg-[var(--surface-hover)] hover:border-[var(--lime-btn-border)] border border-[var(--border)] text-[11px] font-bold text-[var(--text)] flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Share2 className="w-3.5 h-3.5 text-[var(--lime-text)]" />
              <span className="hidden sm:inline">Share</span>
            </button>
            {role === 'spectator' && (
              <button
                type="button"
                onClick={() => setSpectatorFlipped((prev) => !prev)}
                title="Flip spectator board view"
                aria-label="Flip spectator board view"
                className="p-1.5 sm:px-2.5 sm:py-1.5 rounded-xl bg-[var(--surface-hover)] hover:border-[var(--lime-btn-border)] border border-[var(--border)] text-[11px] font-bold text-[var(--text)] flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <ArrowUpDown className="w-3.5 h-3.5 text-[var(--lime-text)]" />
                <span className="hidden sm:inline">Flip</span>
              </button>
            )}
            <Capture3DToggle onToggle={handleToggle3DCapture} />
            <SoundToggle />
          </div>
        </div>
      </header>

      {/* Main Game Stage: Mobile/Tablet zero-scroll arena + Dock | 900px+ Height-Matched Studio Arena */}
      <main className="flex-1 min-h-0 w-full max-w-[1260px] mx-auto flex flex-col min-[900px]:grid min-[900px]:grid-cols-[auto_325px] lg:grid-cols-[auto_365px] xl:grid-cols-[auto_395px] min-[900px]:justify-center min-[900px]:items-center min-[900px]:gap-5 lg:gap-7 min-[900px]:px-5 min-[900px]:py-2">
        {/* Mobile Top Clickable Move Strip (Chess.com style compact ribbon) */}
        <MobileMoveStrip
          moves={moveHistory}
          activeMoveIndex={reviewMoveIndex}
          onSelectMove={handleSelectMove}
          onJumpToLive={handleJumpToLive}
        />

        {/* Hero Chessboard */}
        <div className="order-2 my-1 sm:my-1.5 min-[900px]:my-0 min-[900px]:order-1 min-[900px]:col-start-1 flex items-center justify-center shrink-0">
          <ChessBoardContainer
            fen={displayedFen}
            playerColor={role}
            boardOrientationOverride={
              role === 'spectator' ? (spectatorFlipped ? 'b' : 'w') : undefined
            }
            isCheck={displayedBoardStatus.isCheck}
            isGameActive={gameStatus === 'IN_PROGRESS'}
            turn={displayedBoardStatus.turn}
            lastMove={displayedLastMove}
            isReviewing={isReviewing}
            reviewLabel={reviewLabel}
            onJumpToLive={handleJumpToLive}
            possibleMoves={possibleMoves}
            selectedSquare={selectedSquare}
            onPieceDrop={onPieceDrop}
            onSquareClick={onSquareClick}
            activeCapture={activeCapture}
            activeCheckmate={activeCheckmate}
            enable3DCapture={is3DCaptureEnabled}
            onCaptureComplete={handleCaptureComplete}
            onCheckmateComplete={handleCheckmateComplete}
            gameOverResult={gameOverResult}
            showGameOverCard={showGameOverCard}
            isInspectingBoard={isInspectingBoard}
            onToggleInspectBoard={setIsInspectingBoard}
            rematchState={rematchState}
            onRequestRematch={handleRematch}
            onAcceptRematch={handleAcceptRematch}
            onBackHome={() => router.push('/')}
            isGuestSession={!isAuthenticated}
            onSignInToSave={() =>
              void signInWithGoogle(
                typeof window !== 'undefined' ? window.location.href : undefined
              )
            }
            gameOverExtraSlot={
              role !== 'spectator' &&
              ((isAuthenticated && user && !user.isGuest && moveHistory.length > 0) ||
                topPlayer?.canFriend) ? (
                <div className="flex flex-col items-center gap-1.5 w-full">
                  {isAuthenticated && user && !user.isGuest && moveHistory.length > 0 && (
                    <button
                      type="button"
                      disabled={resolvingAnalysis}
                      onClick={() => void handleOpenMatchAnalysis()}
                      className="w-full py-1.5 sm:py-2 px-3 rounded-xl bg-[var(--bg)] hover:border-[var(--lime-btn-border)] border border-[var(--border)] text-[11px] font-extrabold text-[var(--lime-text)] flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60"
                    >
                      {resolvingAnalysis ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                      ) : (
                        <BarChart3 className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span>{resolvingAnalysis ? 'Opening Analysis...' : 'Analyze Match'}</span>
                    </button>
                  )}
                  {topPlayer?.canFriend && (
                    <FriendActionPill
                      targetUserId={topPlayer.id}
                      targetUsername={topPlayer.username}
                      canFriend={topPlayer.canFriend}
                    />
                  )}
                </div>
              ) : null
            }
          />
        </div>

        {/* Mobile/Tablet: dissolves via contents | 900px+: One Unified Studio Card matching board height */}
        <div className="contents chess-studio-sidebar min-[900px]:flex min-[900px]:flex-col min-[900px]:order-2 min-[900px]:col-start-2 min-[900px]:bg-[var(--surface)] min-[900px]:border min-[900px]:border-[var(--border)] min-[900px]:rounded-2xl min-[900px]:overflow-hidden min-[900px]:shadow-md">
          {/* Opponent Slot */}
          <div
            className={`order-1 mt-auto min-[900px]:mt-0 min-[900px]:order-1 min-[900px]:border-b min-[900px]:border-[var(--border)] flex flex-col gap-1 shrink-0 ${cardAlignWidth}`}
          >
            {roomError && (
              <div className="px-3 py-1.5 min-[900px]:mx-3 min-[900px]:mt-2 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-500 text-xs font-bold flex items-center justify-between gap-2">
                <span className="truncate">{roomError}</span>
                {roomError.toLowerCase().includes('not found') && (
                  <button
                    type="button"
                    onClick={() => router.push('/')}
                    className="px-2 py-0.5 rounded-lg bg-rose-600 text-white text-[10px] font-extrabold shrink-0 cursor-pointer hover:bg-rose-500"
                  >
                    New Match
                  </button>
                )}
              </div>
            )}
            <PlayerCard
              username={topPlayer?.username || (role === 'w' ? 'Waiting for opponent...' : 'White')}
              eloRating={topPlayer?.eloRating ?? RATING_DEFAULTS[roomRatingMeta.category]}
              isTurn={gameStatus === 'IN_PROGRESS' && activePlayerColor === topColor}
              isTimerPaused={
                gameStatus === 'PAUSED' ||
                (gameStatus === 'IN_PROGRESS' && isTimerPaused && activePlayerColor === topColor)
              }
              isInCheck={isCheck && turn === topColor && gameStatus === 'IN_PROGRESS'}
              color={topColor}
              timeInSeconds={topTime}
              isSpectatorView={role === 'spectator'}
              hasVoice={
                role === 'spectator' ? false : isVoiceAllowed && peerVoiceState[topColor].hasVoice
              }
              isMuted={
                role === 'spectator' || !isVoiceAllowed ? true : peerVoiceState[topColor].isMuted
              }
              isSpeaking={
                role !== 'spectator' &&
                isVoiceAllowed &&
                peerVoiceState[topColor].hasVoice &&
                !peerVoiceState[topColor].isMuted &&
                isRemoteSpeaking
              }
              voiceLevel={
                role !== 'spectator' && !peerVoiceState[topColor].isMuted ? remoteVoiceLevel : 0
              }
              isWaiting={gameStatus === 'WAITING' && !topPlayer}
              copiedLink={copiedLink}
              onShareLink={handleOpenShareModal}
              captured={capturedPieces[topColor]}
              opponentCaptured={capturedPieces[bottomColor]}
              reaction={playerReactions[topColor]}
              headerAction={
                topPlayer && gameStatus !== 'WAITING' ? (
                  <FriendActionPill
                    targetUserId={topPlayer.id}
                    targetUsername={topPlayer.username}
                    canFriend={topPlayer.canFriend}
                    compact
                  />
                ) : null
              }
            />
            <div className="hidden min-[900px]:block min-[900px]:px-2.5 min-[900px]:empty:hidden">
              <CapturedPiecesTray
                captured={capturedPieces[topColor]}
                color={topColor}
                opponentCaptured={capturedPieces[bottomColor]}
              />
            </div>
          </div>

          {/* Live 2-Column Algebraic Move History (Laptop & Desktop) */}
          <div className="hidden min-[900px]:flex min-[900px]:flex-col min-[900px]:flex-1 min-[900px]:min-h-0 min-[900px]:order-2">
            <MoveHistoryPanel
              moves={moveHistory}
              gameStatus={gameStatus}
              activePlayerColor={activePlayerColor}
              userRole={role}
              activeMoveIndex={reviewMoveIndex}
              onSelectMove={handleSelectMove}
              onFirst={handleStepFirst}
              onBack={handleStepBack}
              onForward={handleStepForward}
              onLive={handleJumpToLive}
            />
          </div>

          {/* Voice + Quick Emoji Reactions + Resign/Draw + Mobile Back/Forward Deck */}
          <div className="order-4 min-[900px]:order-3 w-full bg-[var(--surface)]/95 min-[900px]:bg-[var(--bg)]/45 backdrop-blur-md min-[900px]:backdrop-blur-none border-t border-[var(--border)] px-2 py-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] sm:px-5 sm:py-2 min-[900px]:p-3 shrink-0">
            <div className={`flex flex-col gap-1.5 sm:gap-2 min-[900px]:gap-2.5 ${dockInnerWidth}`}>
              {role !== 'spectator' && isVoiceAllowed && (voiceError || isAudioBlocked) && (
                <div
                  className={`min-[900px]:hidden px-2.5 py-1 rounded-xl border text-[11px] font-bold flex items-center justify-between gap-2 ${
                    voiceError
                      ? 'bg-rose-500/12 border-rose-500/35 text-rose-500'
                      : 'bg-amber-400/15 border-amber-500/40 text-amber-500'
                  }`}
                >
                  <span className="truncate">
                    {voiceError || 'Opponent audio paused by browser — tap Hear'}
                  </span>
                </div>
              )}

              {/* Row 1 (Mobile): [Back | Live | Forward] + [Options Menu] + [Voice] | Desktop: Dissolves cleanly */}
              <div className="flex flex-row items-center gap-1.5 sm:gap-2 min-[900px]:contents">
                <div className="min-[900px]:hidden flex-1 min-w-0">
                  <MoveNavToolbar
                    totalMoves={moveHistory.length}
                    activeMoveIndex={reviewMoveIndex}
                    onFirst={handleStepFirst}
                    onBack={handleStepBack}
                    onForward={handleStepForward}
                    onLive={handleJumpToLive}
                    variant="mobile"
                  />
                </div>

                <div className="shrink-0 min-[900px]:w-full min-[900px]:order-3 flex">
                  <GameControls
                    onResign={handleResign}
                    onOfferDraw={handleOfferDraw}
                    canPause={canPauseWithFriend}
                    onOfferPause={handleOfferPause}
                    pauseOfferSent={pauseOfferSent}
                    onRematch={rematchState === 'received' ? handleAcceptRematch : handleRematch}
                    rematchState={rematchState}
                    isGameOver={[
                      'CHECKMATE',
                      'DRAW',
                      'STALEMATE',
                      'TIMEOUT',
                      'RESIGNED',
                      'ABANDONED',
                    ].includes(gameStatus)}
                    isSpectator={role === 'spectator'}
                  />
                </div>

                <div className="shrink-0 min-[900px]:w-full min-[900px]:order-1 flex">
                  <VoiceChatBar
                    isMuted={isMuted}
                    isPeerConnected={isPeerConnected}
                    hasMicPermission={hasMicPermission}
                    remoteAudioActive={remoteAudioActive}
                    isAudioBlocked={isAudioBlocked}
                    isVoiceFailed={isVoiceFailed}
                    isVoiceEnabled={isVoiceAllowed}
                    isOpponentConnected={isOpponentConnected}
                    isLocalSpeaking={isLocalSpeaking}
                    localVoiceLevel={localVoiceLevel}
                    isRemoteSpeaking={isRemoteSpeaking}
                    remoteVoiceLevel={remoteVoiceLevel}
                    voiceError={voiceError}
                    remoteAudioRef={remoteAudioRef}
                    onStartVoice={startVoice}
                    onStopVoice={() => stopVoice(true)}
                    onRetryVoice={retryVoice}
                    onResumeAudio={resumeRemoteAudio}
                    onToggleMute={toggleMute}
                    isSpectator={role === 'spectator'}
                  />
                </div>
              </div>

              {/* Row 2 (Mobile & Desktop): Full Quick Reactions Bar */}
              <div className="min-[900px]:order-2">
                <EmotePicker
                  onSelectEmote={handleSendEmote}
                  lastEmote={lastEmote}
                  isSpectator={role === 'spectator'}
                  reactionTarget={reactionTarget}
                  onChangeReactionTarget={setReactionTarget}
                  whiteLabel={whitePlayer?.username || 'White'}
                  blackLabel={blackPlayer?.username || 'Black'}
                />
              </div>
            </div>
          </div>

          {/* Your Slot */}
          <div
            className={`order-3 mb-auto min-[900px]:mb-0 min-[900px]:order-4 min-[900px]:border-t min-[900px]:border-[var(--border)] shrink-0 ${cardAlignWidth}`}
          >
            <div className="hidden min-[900px]:block min-[900px]:px-2.5 min-[900px]:empty:hidden">
              <CapturedPiecesTray
                captured={capturedPieces[bottomColor]}
                color={bottomColor}
                opponentCaptured={capturedPieces[topColor]}
              />
            </div>
            <PlayerCard
              username={bottomPlayer?.username || 'You'}
              eloRating={bottomPlayer?.eloRating ?? RATING_DEFAULTS[roomRatingMeta.category]}
              isTurn={gameStatus === 'IN_PROGRESS' && activePlayerColor === bottomColor}
              isTimerPaused={
                gameStatus === 'PAUSED' ||
                (gameStatus === 'IN_PROGRESS' && isTimerPaused && activePlayerColor === bottomColor)
              }
              isInCheck={isCheck && turn === bottomColor && gameStatus === 'IN_PROGRESS'}
              color={bottomColor}
              timeInSeconds={bottomTime}
              isSpectatorView={role === 'spectator'}
              hasVoice={role === 'spectator' ? false : isVoiceAllowed && hasMicPermission}
              isMuted={role === 'spectator' || !isVoiceAllowed ? true : isMuted}
              isSpeaking={
                role !== 'spectator' &&
                isVoiceAllowed &&
                hasMicPermission &&
                !isMuted &&
                isLocalSpeaking
              }
              voiceLevel={
                role !== 'spectator' && isVoiceAllowed && !isMuted ? localVoiceLevel : 0
              }
              captured={capturedPieces[bottomColor]}
              opponentCaptured={capturedPieces[topColor]}
              reaction={playerReactions[bottomColor]}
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

      {/* Incoming Pause Offer Modal */}
      {incomingPauseOffer && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div
            className="bg-[var(--surface)] border border-[var(--lime-btn-border)]/60 p-6 rounded-2xl max-w-sm w-full text-center"
            style={{ boxShadow: 'var(--card-shadow)' }}
          >
            <div className="w-11 h-11 rounded-2xl bg-[var(--lime-dim)] border border-[var(--lime-btn-border)]/50 text-[var(--lime-text)] flex items-center justify-center mx-auto mb-3">
              <PauseCircle className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-extrabold text-[var(--text)] mb-1.5">
              Pause &amp; Save Match?
            </h3>
            <p className="text-xs text-[var(--text-muted)] mb-5 leading-relaxed">
              <span className="font-bold text-[var(--text)]">
                {incomingPauseOffer.fromUsername || 'Your friend'}
              </span>{' '}
              wants to pause this match. Exact board position and remaining clocks will be saved to
              resume anytime later.
            </p>
            <div className="flex gap-2.5 justify-center">
              <button
                type="button"
                onClick={handleAcceptPause}
                className="px-4 py-2 bg-[#d4ff00] hover:bg-[#c5ee00] text-zinc-950 border border-[var(--lime-btn-border)] font-extrabold text-xs rounded-xl cursor-pointer transition-colors"
              >
                Accept &amp; Pause
              </button>
              <button
                type="button"
                onClick={handleDeclinePause}
                className="px-4 py-2 bg-[var(--surface-hover)] hover:bg-[var(--border)] text-[var(--text)] border border-[var(--border)] font-bold text-xs rounded-xl cursor-pointer transition-colors"
              >
                Keep Playing
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Match Paused & Saved Confirmation Overlay */}
      {gameStatus === 'PAUSED' && pausedSummary && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div
            className="bg-[var(--surface)] border border-[var(--lime-btn-border)]/60 p-6 rounded-3xl max-w-sm w-full text-center space-y-4"
            style={{ boxShadow: 'var(--card-shadow)' }}
          >
            <div className="w-12 h-12 rounded-2xl bg-[var(--lime-dim)] border border-[var(--lime-btn-border)]/50 text-[var(--lime-text)] flex items-center justify-center mx-auto">
              <PauseCircle className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-lg font-black text-[var(--text)]">Match Paused &amp; Saved</h3>
              <p className="text-xs font-medium text-[var(--text-muted)] leading-relaxed">
                {pausedSummary.message ||
                  'Exact position and clocks saved. Challenge your friend to resume anytime from Friends or History.'}
              </p>
            </div>
            {typeof pausedSummary.whiteTime === 'number' &&
              typeof pausedSummary.blackTime === 'number' && (
                <div className="flex items-center justify-center gap-2 rounded-2xl bg-[var(--bg)] border border-[var(--border)] px-3 py-2 text-[11px] font-bold text-[var(--text-muted)]">
                  <span>Move {pausedSummary.moveCount ?? 0}</span>
                  <span>·</span>
                  <span className="font-mono text-[var(--text)]">
                    W {Math.floor(pausedSummary.whiteTime / 60)}:
                    {(pausedSummary.whiteTime % 60).toString().padStart(2, '0')}
                  </span>
                  <span>/</span>
                  <span className="font-mono text-[var(--text)]">
                    B {Math.floor(pausedSummary.blackTime / 60)}:
                    {(pausedSummary.blackTime % 60).toString().padStart(2, '0')}
                  </span>
                </div>
              )}
            <div className="flex flex-col gap-2">
              {canUseFriends && (
                <Link
                  href="/friends"
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-[#d4ff00] hover:bg-[#c5ee00] text-zinc-950 border border-[var(--lime-btn-border)] font-black text-xs rounded-xl transition-colors"
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Go to Friends &amp; Resume</span>
                </Link>
              )}
              <div className="flex gap-2">
                {canUseFriends && (
                  <Link
                    href="/history"
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-[var(--bg)] hover:border-[var(--lime-btn-border)] text-[var(--text)] border border-[var(--border)] font-bold text-xs rounded-xl transition-colors"
                  >
                    <History className="w-3.5 h-3.5 text-[var(--lime-text)]" />
                    <span>History</span>
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => router.push('/')}
                  className="flex-1 px-3 py-2 bg-[var(--surface-hover)] hover:bg-[var(--border)] text-[var(--text)] border border-[var(--border)] font-bold text-xs rounded-xl cursor-pointer transition-colors"
                >
                  Home
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Social Share & Invite Link Modal */}
      <ShareInviteModal
        isOpen={showShareModal}
        roomId={roomId}
        matchLabel={`${RATING_CATEGORY_META[roomRatingMeta.category].label} · ${roomRatingMeta.timeLabel}`}
        isRated={roomRatingMeta.isRated}
        isWaiting={gameStatus === 'WAITING'}
        onClose={() => setShowShareModal(false)}
      />
    </div>
  );
}
