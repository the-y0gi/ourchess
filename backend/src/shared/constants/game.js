export const TIME_CONTROLS = {
  BULLET_1: { id: 'bullet_1', label: '1 min', timeInSeconds: 60, increment: 0 },
  BLITZ_3: { id: 'blitz_3', label: '3 min', timeInSeconds: 180, increment: 0 },
  BLITZ_5: { id: 'blitz_5', label: '5 min', timeInSeconds: 300, increment: 0 },
  RAPID_10: { id: 'rapid_10', label: '10 min', timeInSeconds: 600, increment: 0 },
  RAPID_15: { id: 'rapid_15', label: '15 min', timeInSeconds: 900, increment: 10 },
};

export const GAME_STATUS = {
  WAITING: 'WAITING',
  IN_PROGRESS: 'IN_PROGRESS',
  CHECKMATE: 'CHECKMATE',
  DRAW: 'DRAW',
  STALEMATE: 'STALEMATE',
  RESIGNED: 'RESIGNED',
  TIMEOUT: 'TIMEOUT',
  ABANDONED: 'ABANDONED',
};

export const PLAYER_COLORS = {
  WHITE: 'w',
  BLACK: 'b',
};
