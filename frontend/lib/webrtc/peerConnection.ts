const DEFAULT_STUN_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
];

const parseConfiguredIceServers = (): RTCIceServer[] => {
  const servers: RTCIceServer[] = [...DEFAULT_STUN_SERVERS];

  const jsonConfig = process.env.NEXT_PUBLIC_ICE_SERVERS;
  if (jsonConfig) {
    try {
      const parsed = JSON.parse(jsonConfig) as RTCIceServer[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return [...servers, ...parsed];
      }
    } catch {
      // Fallback to individual TURN env variables or default STUN list
    }
  }

  const turnUrl = process.env.NEXT_PUBLIC_TURN_URL;
  if (turnUrl) {
    servers.push({
      urls: turnUrl,
      username: process.env.NEXT_PUBLIC_TURN_USERNAME || undefined,
      credential: process.env.NEXT_PUBLIC_TURN_CREDENTIAL || undefined,
    });
  }

  return servers;
};

export const RTC_CONFIG: RTCConfiguration = {
  iceServers: parseConfiguredIceServers(),
  iceCandidatePoolSize: 10,
};
