import mongoose from 'mongoose';

const PlayerSnapshotSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    participantKey: { type: String, default: '' },
    username: { type: String, required: true, trim: true, maxlength: 32 },
    avatar: { type: String, default: '' },
    eloRating: { type: Number, default: 800 },
    eloAfter: { type: Number, default: 800 },
    eloDelta: { type: Number, default: 0 },
    isGuest: { type: Boolean, default: false },
    isBot: { type: Boolean, default: false },
  },
  { _id: false }
);

const GameMoveSchema = new mongoose.Schema(
  {
    from: { type: String, required: true },
    to: { type: String, required: true },
    san: { type: String, required: true },
    piece: { type: String, default: '' },
    color: { type: String, enum: ['w', 'b'] },
    captured: { type: String, default: null },
    fen: { type: String, default: '' },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const GameSchema = new mongoose.Schema(
  {
    matchId: { type: String, required: true, unique: true, index: true },
    roomId: { type: String, required: true, index: true },
    // Registered MongoDB user IDs for single-index O(log N) lookup via { participantIds: 1, createdAt: -1 }
    participantIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    whitePlayer: { type: PlayerSnapshotSchema, required: true },
    blackPlayer: { type: PlayerSnapshotSchema, required: true },
    timeControl: {
      id: { type: String, default: 'rapid_10' },
      label: { type: String, default: '10 min' },
      timeInSeconds: { type: Number, default: 600 },
      increment: { type: Number, default: 0 },
      category: { type: String, enum: ['bullet', 'blitz', 'rapid'], default: 'rapid' },
    },
    category: {
      type: String,
      enum: ['bullet', 'blitz', 'rapid'],
      default: 'rapid',
    },
    matchType: {
      type: String,
      enum: ['quick', 'private'],
      default: 'quick',
    },
    casualReason: { type: String, default: '' },
    status: {
      type: String,
      enum: ['CHECKMATE', 'DRAW', 'STALEMATE', 'RESIGNED', 'TIMEOUT', 'ABANDONED'],
      required: true,
    },
    winner: { type: String, enum: ['w', 'b', 'draw'], required: true },
    reason: { type: String, default: '' },
    isRated: { type: Boolean, default: true },
    moveCount: { type: Number, default: 0 },
    durationSeconds: { type: Number, default: 0 },
    endedAt: { type: Date, default: Date.now },
    pgn: { type: String, default: '' },
    fen: { type: String, default: '' },
    moves: [GameMoveSchema],
  },
  { timestamps: true }
);

// Primary compound index: fetches a player's history sorted newest-first without in-memory sort
GameSchema.index({ participantIds: 1, createdAt: -1, _id: -1 });
GameSchema.index({ participantIds: 1, winner: 1, createdAt: -1, _id: -1 });
GameSchema.index({ participantIds: 1, category: 1, createdAt: -1, _id: -1 });

export const Game = mongoose.models.Game || mongoose.model('Game', GameSchema);
