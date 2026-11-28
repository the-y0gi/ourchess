'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  Swords,
  Mic,
  Eye,
  Bot,
  Zap,
  Clock,
  Sparkles,
  Trophy,
  ArrowRight,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { useSocket } from '@/hooks/useSocket';
import { SOCKET_EVENTS } from '@/lib/constants/events';

const TIME_PRESETS = [
  { key: 'BULLET_1', label: '1 min', sub: 'Bullet', icon: '⚡' },
  { key: 'BLITZ_3', label: '3 min', sub: 'Blitz', icon: '🔥' },
  { key: 'BLITZ_5', label: '5 min', sub: 'Blitz', icon: '⏱️' },
  { key: 'RAPID_10', label: '10 min', sub: 'Rapid', icon: '🏆' },
  { key: 'RAPID_15', label: '15 min', sub: 'Rapid', icon: '⏳' },
];

export default function HomePage() {
  const router = useRouter();
  const { socket, isConnected } = useSocket();
  const [selectedTimeControl, setSelectedTimeControl] = useState('RAPID_10');
  const [isCreatingRoom, setIsCreatingRoom] = useState(false);
  const [joinRoomId, setJoinRoomId] = useState('');
  const [username, setUsername] = useState('Grandmaster');

  // Handle Create Private Room
  const handleCreateRoom = () => {
    if (!socket || !isConnected) return;
    setIsCreatingRoom(true);

    const user = {
      username: username || 'GuestPlayer',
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

  // Handle Join by ID
  const handleJoinRoom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinRoomId.trim()) return;
    router.push(`/game/${joinRoomId.trim()}`);
  };

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-100 flex flex-col selection:bg-amber-500 selection:text-slate-950">
      {/* Top Navigation */}
      <nav className="w-full border-b border-slate-800/80 bg-slate-950/60 backdrop-blur-md sticky top-0 z-40 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-amber-500 to-amber-300 flex items-center justify-center text-slate-950 shadow-lg shadow-amber-500/20">
            <Swords className="w-5 h-5 font-black" />
          </div>
          <span className="font-extrabold text-lg tracking-tight text-white">
            CHESS<span className="text-amber-400">PULSE</span>
          </span>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 text-xs font-medium px-3 py-1.5 rounded-full bg-slate-800/80 border border-slate-700/60">
            <span
              className={`w-2 h-2 rounded-full ${
                isConnected ? 'bg-emerald-400 animate-pulse' : 'bg-rose-500'
              }`}
            />
            <span className="text-slate-300">{isConnected ? 'Server Online' : 'Connecting...'}</span>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Your Name"
              className="px-3 py-1.5 text-xs bg-slate-900 border border-slate-800 rounded-xl focus:border-amber-500 focus:outline-none text-slate-200"
            />
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <main className="flex-1 flex flex-col items-center justify-center px-4 py-16 max-w-6xl mx-auto w-full">
        {/* Glow pill */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-2 px-4 py-1.5 rounded-full bg-gradient-to-r from-amber-500/10 via-purple-500/10 to-indigo-500/10 border border-amber-500/30 text-amber-300 text-xs font-semibold mb-6 shadow-lg shadow-amber-500/5"
        >
          <Sparkles className="w-3.5 h-3.5 text-amber-400" />
          <span>Real-Time WebRTC Voice Talk + 3D Capture Battles</span>
        </motion.div>

        {/* Main Title */}
        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="text-4xl md:text-6xl lg:text-7xl font-black text-center tracking-tight leading-[1.1] max-w-4xl text-slate-100"
        >
          Master Every Move. <br />
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-400 via-amber-200 to-amber-500">
            Hear Every Reaction.
          </span>
        </motion.h1>

        {/* Subhead */}
        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="mt-6 text-base md:text-lg text-slate-400 text-center max-w-2xl leading-relaxed"
        >
          Lag-free competitive chess with peer-to-peer real-time voice chat, dynamic 3D piece showdowns on
          every capture, live spectator streaming, and deep Stockfish review.
        </motion.p>

        {/* Time Control Selector Card */}
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.3 }}
          className="mt-10 p-6 bg-slate-900/80 border border-slate-800 rounded-3xl backdrop-blur-xl shadow-2xl shadow-black/80 max-w-xl w-full"
        >
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-amber-400" /> Select Match Clock
            </span>
            <span className="text-xs text-amber-400 font-semibold">Authoritative Server Timer</span>
          </div>

          <div className="grid grid-cols-5 gap-2 mb-6">
            {TIME_PRESETS.map((t) => (
              <button
                key={t.key}
                onClick={() => setSelectedTimeControl(t.key)}
                className={`flex flex-col items-center justify-center py-3 px-2 rounded-2xl border transition-all ${
                  selectedTimeControl === t.key
                    ? 'bg-amber-500/20 border-amber-500 text-amber-300 shadow-lg shadow-amber-500/10 scale-105'
                    : 'bg-slate-800/60 border-slate-700/60 text-slate-400 hover:border-slate-600 hover:text-slate-200'
                }`}
              >
                <span className="text-xl mb-0.5">{t.icon}</span>
                <span className="text-xs font-bold">{t.label}</span>
                <span className="text-[10px] text-slate-500">{t.sub}</span>
              </button>
            ))}
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row items-center gap-3">
            <button
              onClick={handleCreateRoom}
              disabled={isCreatingRoom || !isConnected}
              className="w-full flex items-center justify-center gap-2.5 py-3.5 px-6 rounded-2xl bg-gradient-to-r from-amber-500 via-amber-400 to-amber-500 text-slate-950 font-extrabold text-sm hover:opacity-95 shadow-xl shadow-amber-500/20 transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
            >
              <Swords className="w-4 h-4" />
              {isCreatingRoom ? 'Creating Room...' : 'Create Private Game Room'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {/* Join Room Form */}
          <form onSubmit={handleJoinRoom} className="mt-4 pt-4 border-t border-slate-800 flex gap-2">
            <input
              type="text"
              value={joinRoomId}
              onChange={(e) => setJoinRoomId(e.target.value)}
              placeholder="Have a Room ID? Enter here..."
              className="flex-1 px-4 py-2 text-xs bg-slate-950 border border-slate-800 rounded-xl focus:border-amber-500 focus:outline-none text-slate-200 placeholder-slate-600"
            />
            <button
              type="submit"
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold rounded-xl transition-colors"
            >
              Join Room
            </button>
          </form>
        </motion.div>

        {/* Feature Highlights Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mt-16 w-full max-w-5xl">
          {/* Card 1: WebRTC Voice */}
          <div className="p-6 rounded-3xl bg-slate-900/60 border border-slate-800/80 hover:border-amber-500/40 transition-colors flex flex-col">
            <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-400 mb-4">
              <Mic className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-base text-slate-100 mb-2">P2P Voice Communication</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Direct WebRTC audio link between players. Talk in real-time, react instantly, and banter with
              ultra-low latency without loading the server.
            </p>
          </div>

          {/* Card 2: 3D Capture Showdown */}
          <div className="p-6 rounded-3xl bg-slate-900/60 border border-slate-800/80 hover:border-amber-500/40 transition-colors flex flex-col">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 mb-4">
              <Swords className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-base text-slate-100 mb-2">Cinematic 3D Captures</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              When a piece falls, the 3D capture battle triggers with Three.js particle impacts, knocking out
              the defending piece before settling into the tray.
            </p>
          </div>

          {/* Card 3: Spectator Mode */}
          <div className="p-6 rounded-3xl bg-slate-900/60 border border-slate-800/80 hover:border-amber-500/40 transition-colors flex flex-col">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 mb-4">
              <Eye className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-base text-slate-100 mb-2">Live Spectator Broadcast</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Share your room link with friends! Spectators can watch the live board stream, view timers, and
              cheer via chat & animated emotes in real time.
            </p>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="w-full border-t border-slate-800/80 py-6 px-6 text-center text-xs text-slate-500">
        ChessPulse Modular Monolith Architecture • Built with Next.js, Node.js, Socket.io, Three.js & WebRTC.
      </footer>
    </div>
  );
}
