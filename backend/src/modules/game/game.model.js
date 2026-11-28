import mongoose from 'mongoose';

const GameSchema = new mongoose.Schema(
  {
    roomId: { type: String, required: true },
    whitePlayer: {
      userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      username: { type: String, required: true },
      isGuest: { type: Boolean, default: false },
    },
    blackPlayer: {
      userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      username: { type: String, required: true },
      isGuest: { type: Boolean, default: false },
    },
    timeControl: {
      id: String,
      label: String,
      timeInSeconds: Number,
      increment: Number,
    },
    status: {
      type: String,
      enum: ['CHECKMATE', 'DRAW', 'STALEMATE', 'RESIGNED', 'TIMEOUT', 'ABANDONED'],
      required: true,
    },
    winner: { type: String, enum: ['w', 'b', 'draw'] },
    pgn: { type: String, default: '' },
    fen: { type: String, default: '' },
    moves: [
      {
        from: String,
        to: String,
        san: String,
        piece: String,
        color: String,
        timestamp: Date,
      },
    ],
  },
  { timestamps: true }
);

export const Game = mongoose.models.Game || mongoose.model('Game', GameSchema);
