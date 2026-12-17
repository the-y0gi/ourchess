export const SOCKET_EVENTS = {
  // Room Lifecycle
  ROOM_CREATE: 'room:create',
  ROOM_JOIN: 'room:join',
  ROOM_LEAVE: 'room:leave',
  ROOM_JOINED: 'room:joined',
  ROOM_ERROR: 'room:error',
  ROOM_USER_JOINED: 'room:user_joined',
  ROOM_USER_LEFT: 'room:user_left',

  // Game Gameplay
  GAME_START: 'game:start',
  GAME_MOVE: 'game:move',
  GAME_MOVE_MADE: 'game:move_made',
  GAME_STATE_UPDATE: 'game:state_update',
  GAME_OVER: 'game:over',
  RESIGN: 'game:resign',
  DRAW_OFFER: 'game:draw_offer',
  DRAW_ACCEPT: 'game:draw_accept',
  DRAW_DECLINE: 'game:draw_decline',
  REMATCH_OFFER: 'game:rematch_offer',
  REMATCH_ACCEPT: 'game:rematch_accept',
  PAUSE_OFFER: 'game:pause_offer',
  PAUSE_ACCEPT: 'game:pause_accept',
  PAUSE_DECLINE: 'game:pause_decline',
  GAME_PAUSED: 'game:paused',
  PAUSED_GAMES_UPDATED: 'game:paused_updated',

  // Clocks / Timers
  TIMER_TICK: 'timer:tick',
  TIMER_RESUME: 'timer:resume',
  TIMER_TIMEOUT: 'timer:timeout',

  //WebRTC Voice Communication
  WEBRTC_OFFER: 'webrtc:offer',
  WEBRTC_ANSWER: 'webrtc:answer',
  WEBRTC_ICE_CANDIDATE: 'webrtc:ice_candidate',
  WEBRTC_ICE_SERVERS: 'webrtc:ice_servers',
  VOICE_STATUS: 'voice:status',

  //Spectator Channel
  SPECTATOR_JOIN: 'spectator:join',
  SPECTATOR_LEAVE: 'spectator:leave',
  SPECTATOR_COUNT: 'spectator:count',
  LIVE_ROOMS_SUBSCRIBE: 'rooms:live_subscribe',
  LIVE_ROOMS_UNSUBSCRIBE: 'rooms:live_unsubscribe',
  LIVE_ROOMS_UPDATE: 'rooms:live_update',

  //Matchmaking Queue
  MATCHMAKING_JOIN: 'matchmaking:join',
  MATCHMAKING_LEAVE: 'matchmaking:leave',
  MATCHMAKING_FOUND: 'matchmaking:found',

  // Account / Stats Live Sync
  USER_STATS_UPDATED: 'user:stats_updated',

  // Verified Friends & Direct Match Challenges
  FRIEND_REQUEST_RECEIVED: 'friend:request_received',
  FRIEND_REQUEST_ACCEPTED: 'friend:request_accepted',
  FRIEND_LIST_UPDATED: 'friend:list_updated',
  FRIEND_PRESENCE: 'friend:presence',
  FRIEND_CHALLENGE_SEND: 'friend:challenge_send',
  FRIEND_CHALLENGE_RECEIVED: 'friend:challenge_received',
  FRIEND_CHALLENGE_RESPOND: 'friend:challenge_respond',
  FRIEND_CHALLENGE_ACCEPTED: 'friend:challenge_accepted',
  FRIEND_CHALLENGE_DECLINED: 'friend:challenge_declined',
  FRIEND_RESUME_SEND: 'friend:resume_send',
  FRIEND_RESUME_RECEIVED: 'friend:resume_received',
  FRIEND_RESUME_RESPOND: 'friend:resume_respond',
  FRIEND_RESUME_ACCEPTED: 'friend:resume_accepted',
  FRIEND_RESUME_DECLINED: 'friend:resume_declined',

  // Chat & Emotes
  CHAT_MESSAGE: 'chat:message',
  CHAT_EMOTE: 'chat:emote',
} as const;

export type SocketEventName = (typeof SOCKET_EVENTS)[keyof typeof SOCKET_EVENTS];
