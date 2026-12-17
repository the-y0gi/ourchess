import mongoose from 'mongoose';

export const buildFriendshipPairKey = (userIdA, userIdB) => {
  const [a, b] = [String(userIdA), String(userIdB)].sort();
  return `${a}_${b}`;
};

const FriendshipSchema = new mongoose.Schema(
  {
    pairKey: { type: String, required: true, unique: true, index: true },
    requester: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    recipient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    status: {
      type: String,
      enum: ['pending', 'accepted'],
      default: 'pending',
    },
  },
  { timestamps: true }
);

FriendshipSchema.index({ recipient: 1, status: 1, updatedAt: -1 });
FriendshipSchema.index({ requester: 1, status: 1, updatedAt: -1 });
FriendshipSchema.index({ pairKey: 1, status: 1 });

export const Friendship =
  mongoose.models.Friendship || mongoose.model('Friendship', FriendshipSchema);
