export const DEFAULT_SITE_URL = 'https://ourchess.vercel.app';

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || DEFAULT_SITE_URL).replace(/\/+$/, '');

export const SITE_NAME = 'Our Chess';
export const SITE_LEGAL_NAME = 'Our Chess';
export const SITE_TAGLINE = 'Play Free Online Chess with Live Voice Chat & 3D Showdowns';

export const SITE_DESCRIPTION =
  'Play free online chess with friends or live opponents right in your browser on Our Chess. Create a private room in one click, talk live during matches with built-in voice chat, watch 0.16x slow-motion 3D capture battles, solve chess puzzles, and review games with Stockfish 19.';

export const SEO_KEYWORDS = [
  'ourchess',
  'our chess',
  'play chess online',
  'online chess game',
  'free online chess',
  'multiplayer chess online',
  'play chess with friends',
  'chess with voice chat',
  'live voice chess',
  '3d chess online',
  '3d capture chess',
  'bullet chess online',
  'blitz chess online',
  'rapid chess online',
  'free chess game no download',
  'stockfish 19 chess analyzer',
  'hard chess puzzles online',
  'chess openings guide',
  'watch live chess online',
  'browser chess game',
];

export const SEO_LAST_MODIFIED = new Date('2026-12-18T00:00:00.000Z');
export const LEGAL_LAST_UPDATED = 'December 21, 2026';
export const LEGAL_LAST_MODIFIED = new Date('2026-12-21T00:00:00.000Z');

export interface FaqEntry {
  question: string;
  answer: string;
}

export const HOME_FAQS: FaqEntry[] = [
  {
    question: 'What is Our Chess and is it free to play?',
    answer:
      'Our Chess is a free online chess arena where you can play 1v1 matches with friends or live opponents right in your browser. Choose Bullet (1 min), Blitz (3 min, 5 min), or Rapid (10 min, 15 min | 10s) with built-in live voice chat, 3D capture battles, spectator links, and Stockfish 19 game reviews at zero cost.',
  },
  {
    question: 'Can I play online chess with friends without downloading an app or signing up?',
    answer:
      'Yes. You can pick any nickname and create a private chess room in one click on phone or desktop—no app download or signup needed. Share your room code or invite link on WhatsApp, Instagram, or Discord to start playing right away, or sign in with Google to save ratings, game history, and streaks.',
  },
  {
    question: 'How does live voice chat work during a chess match?',
    answer:
      'Every match room includes built-in live voice chat right next to the board. Tap the mic button to talk with your opponent while playing, react to big sacrifices or blunders in real time, and mute or unmute anytime—no Discord or extra call app needed.',
  },
  {
    question: 'What are 3D Capture Battles and slow-motion showdowns?',
    answer:
      'Whenever a piece gets captured or checkmate lands on Our Chess, the board launches a 0.16x slow-motion 3D showdown between the pieces. You can enjoy the 3D action on every capture or switch it off in one click whenever you want ultra-fast speed.',
  },
  {
    question: 'Can friends watch my live chess match?',
    answer:
      'Yes. Share your room’s spectator link or let friends find your match on the Watch Live feed. Friends can follow every move and ticking clock in real time, see how many people are watching, chat, and send animated king reactions.',
  },
  {
    question: 'Does Our Chess include chess puzzles and Stockfish game analysis?',
    answer:
      'Yes. After your game (or on our free Analyzer page), Stockfish 19 reviews your moves to show your accuracy, spot blunders, name the opening played, and highlight better moves. You can also train tactics anytime with Mate-in-2, Mate-in-3, and 4–5 move chess puzzles.',
  },
];

export interface PlayModeGuide {
  slug: 'bullet' | 'blitz' | 'rapid' | 'friends' | 'voice' | '3d';
  title: string;
  headline: string;
  metaTitle: string;
  metaDescription: string;
  summary: string;
  presetKey: 'BULLET_1' | 'BLITZ_3' | 'BLITZ_5' | 'RAPID_10' | 'RAPID_15';
  tab: 'matchmaking' | 'create';
  badge: string;
  clockLabel: string;
  highlights: string[];
  tips: string[];
  faqs: FaqEntry[];
}

export const PLAY_MODE_GUIDES: PlayModeGuide[] = [
  {
    slug: 'bullet',
    title: 'Bullet Chess (1 min)',
    headline: 'Play 1-Minute Bullet Chess Online Free',
    metaTitle: 'Play Bullet Chess Online Free (1 Min)',
    metaDescription:
      'Jump into fast 1-minute Bullet chess online on Our Chess. Instant 1v1 matchmaking, high-contrast pieces, optional 3D captures, and zero downloads.',
    summary:
      '1-minute Bullet chess puts your speed, instincts, and clock management to the ultimate test. Find a live 1v1 opponent in seconds or challenge a friend directly in your browser.',
    presetKey: 'BULLET_1',
    tab: 'matchmaking',
    badge: '1 MIN · NO INCREMENT',
    clockLabel: '1 min Bullet',
    highlights: [
      'Instant 1-click matchmaking or private room invite',
      'Clean, high-contrast pieces built for split-second moves',
      'Dedicated Bullet rating starting at 300 ELO',
      'Turn 3D capture effects on or off anytime for pure speed',
    ],
    tips: [
      'Bring your knights and bishops toward the center within the first 5 seconds.',
      'Castle your King early so you stay safe from fast checkmate traps.',
      'With under 10 seconds left on your clock, keep moves simple and guard your pieces.',
    ],
    faqs: [
      {
        question: 'How fast is Bullet chess on Our Chess?',
        answer: 'Bullet games give each player 1 minute (60 seconds) total for the entire match with no extra time added per move.',
      },
      {
        question: 'Should I turn off 3D captures during 1-minute Bullet?',
        answer: 'If you want maximum speed during tight time scrambles, you can switch 3D captures off in one tap right inside the game room.',
      },
    ],
  },
  {
    slug: 'blitz',
    title: 'Blitz Chess (3 min & 5 min)',
    headline: 'Play 3-Min & 5-Min Blitz Chess Online',
    metaTitle: 'Play Blitz Chess Online Free (3 & 5 Min)',
    metaDescription:
      'Play 3-minute and 5-minute Blitz chess online with friends or live opponents. Built-in live voice chat, spectators, and free Stockfish 19 game reviews.',
    summary:
      'Blitz chess (3 min and 5 min) hits the sweet spot between smart tactics and fast-paced clock pressure. Play quick matches online or host a private voice-chat room with a friend.',
    presetKey: 'BLITZ_5',
    tab: 'matchmaking',
    badge: '3 MIN & 5 MIN · BLITZ',
    clockLabel: '3 min & 5 min Blitz',
    highlights: [
      'Pick 3-minute rapid-fire Blitz or classic 5-minute Blitz clocks',
      'Separate Blitz rating tracking wins, streaks, and your peak score',
      'Built-in live voice chat and match chat right beside the board',
      'Free Stockfish 19 accuracy & blunder review after finished games',
    ],
    tips: [
      'Take 15–20 seconds on big tactical moments instead of rushing into a fork or pin.',
      'Learn common openings like the Italian Game, Sicilian Defense, and London System to save time early.',
      'Review your finished Blitz matches with our free coach to catch repeated mistakes.',
    ],
    faqs: [
      {
        question: 'Do both 3-minute and 5-minute games count toward Blitz rating?',
        answer: 'Yes. Both 3 min and 5 min rated matches update your Blitz ELO rating when signed in with Google.',
      },
      {
        question: 'Can I play an instant rematch after a Blitz game?',
        answer: 'Yes. Click Rematch right after checkmate or resignation to swap colors and start a fresh game immediately.',
      },
    ],
  },
  {
    slug: 'rapid',
    title: 'Rapid Chess (10 min & 15m | 10s)',
    headline: 'Play Rapid Chess Online (10 Min & 15|10)',
    metaTitle: 'Play Rapid Chess Online Free (10 Min & 15|10)',
    metaDescription:
      'Play thoughtful 10-minute and 15+10 Rapid chess online on Our Chess. Talk live with friends, invite spectators, and review every move with Stockfish 19.',
    summary:
      'Rapid chess (10 min and 15 min + 10s per move) gives you room to plan deep combinations, talk through wild lines with friends on live voice chat, and enjoy every 3D capture duel.',
    presetKey: 'RAPID_10',
    tab: 'matchmaking',
    badge: '10 MIN & 15M | 10S · RAPID',
    clockLabel: '10 min & 15|10 Rapid',
    highlights: [
      'Play 10-minute games or 15-minute games with +10 seconds added per move',
      'Pause unfinished friendly matches and pick them up later',
      'Best pace for enjoying 0.16x slow-motion 3D capture showdowns',
      'Separate Rapid ELO rating plus full game replay and accuracy insights',
    ],
    tips: [
      'Before moving, always scan for checks, captures, and threats on both sides.',
      'Use the +10s bonus time in 15|10 Rapid to win endgames calmly without flagging.',
      'Check your game report afterward to turn missed tactics into your next strengths.',
    ],
    faqs: [
      {
        question: 'Is there a chess mode with extra seconds added per move?',
        answer: 'Yes. Choosing 15 min | 10s Rapid adds 10 extra seconds to your clock after every move you make.',
      },
      {
        question: 'Can friends pause a Rapid game and finish it another day?',
        answer: 'Yes. Signed-in friends can offer a game pause and resume right where they left off from their Friends or History page.',
      },
    ],
  },
  {
    slug: 'friends',
    title: 'Play Chess with Friends',
    headline: 'Play Chess Online with Friends — No App Download',
    metaTitle: 'Play Chess Online with Friends (1-Click Invite)',
    metaDescription:
      'Create a private chess room in 1 click and play with friends online. Share on WhatsApp, Instagram, or copy link — includes live voice chat, spectators, and instant guest play.',
    summary:
      'Skip annoying signups and downloads. Start a private chess room in one click, drop the invite link on WhatsApp or Instagram, and jump onto the board with live voice chat and friends watching.',
    presetKey: 'RAPID_10',
    tab: 'create',
    badge: 'PRIVATE ROOM · 1-CLICK LINK',
    clockLabel: 'Private Friend Match',
    highlights: [
      'Play right away as a Guest or sign in with Google to save your Friends list',
      '1-tap sharing to WhatsApp, Instagram, Facebook, or copy invite link',
      'See which friends are online or in a match and challenge them in 1 click',
      'Pause and resume friendly matches anytime without losing your board',
    ],
    tips: [
      'Tap "Create Room", pick your game clock, and send the room link from the Share popup.',
      'Extra friends can open the Watch Live link to cheer, chat, and react in real time.',
      'Sign in with Google once to add regular opponents as friends for instant rematches.',
    ],
    faqs: [
      {
        question: 'Do my friends need to create an account to play with me?',
        answer: 'No. Anyone can open your room link and play immediately as a guest—no signup or download required.',
      },
      {
        question: 'Can other friends watch while two people play?',
        answer: 'Yes. Once both seats are taken, extra friends joining the watch link enter live Spectator mode with real-time moves, chat, and king emotes.',
      },
    ],
  },
  {
    slug: 'voice',
    title: 'Voice Chess Arena',
    headline: 'Online Chess with Built-In Live Voice Chat',
    metaTitle: 'Play Online Chess with Live Voice Chat',
    metaDescription:
      'Talk live with your opponent while playing chess in your browser. Built-in voice chat with 1-click mute, live speaking indicator, and zero extra apps needed.',
    summary:
      'Our Chess puts live voice chat right inside your chess match. Hear your friend gasp on a sneaky fork, discuss openings together, and mute or unmute in one tap without opening Discord or another call app.',
    presetKey: 'RAPID_10',
    tab: 'create',
    badge: 'BUILT-IN LIVE VOICE',
    clockLabel: 'Live Voice Match',
    highlights: [
      'Talk directly with your opponent inside the same browser tab',
      'Animated sound wave shows clearly whenever someone is speaking',
      '1-click mic mute/unmute and speaker volume controls beside the board',
      'Works smoothly on desktop and mobile browsers with zero extra apps',
    ],
    tips: [
      'Allow mic access in your browser when you choose to turn on voice chat.',
      'Use earphones on phone or laptop for crisp, echo-free banter.',
      'Pair Voice Chess with Spectator mode so friends watching can enjoy every reaction.',
    ],
    faqs: [
      {
        question: 'Is voice chat always on when I start a match?',
        answer: 'No. Your microphone stays off unless you tap the mic button inside the room, and you can mute again anytime.',
      },
      {
        question: 'Do I need Discord or Zoom to talk during a match?',
        answer: 'No. Built-in live voice chat runs right inside your browser match room so you never need a separate calling app.',
      },
    ],
  },
  {
    slug: '3d',
    title: '3D Capture Chess',
    headline: 'Play 3D Capture Chess Online in Your Browser',
    metaTitle: '3D Capture Chess Online Free — Slow-Mo Battles',
    metaDescription:
      'Experience 0.16x slow-motion 3D chess capture showdowns and custom sculpted pieces right in your browser. Play free 1v1 multiplayer chess on Our Chess.',
    summary:
      'Our Chess pairs a super-clear 2D board for accurate moves with dramatic 0.16x slow-motion 3D capture and checkmate showdowns whenever pieces clash.',
    presetKey: 'RAPID_10',
    tab: 'matchmaking',
    badge: '0.16X 3D CAPTURE BATTLES',
    clockLabel: '3D Capture Match',
    highlights: [
      'Dramatic 0.16x slow-motion 3D battles on every capture and checkmate',
      'Custom sculpted Spiral & Neo piece sets built for crisp readability',
      'Personal 3D toggle so each player chooses drama or pure speed',
      'Satisfying move, capture, check, and victory sound effects',
    ],
    tips: [
      'Test out the interactive 5-move 3D pin-trap showdown right on our homepage.',
      'Pick 10-minute Rapid or 5-minute Blitz to enjoy every 3D battle without clock rush.',
      'Keep sound effects turned on for the full arena experience.',
    ],
    faqs: [
      {
        question: 'Do I need to install anything for 3D Capture Chess?',
        answer: 'No. 3D capture battles play right inside modern phone and desktop browsers with zero downloads or extra plugins.',
      },
      {
        question: 'Can I turn 3D capture animations off whenever I want?',
        answer: 'Yes. Every game room has a quick 3D Capture switch so you can turn it off or back on anytime.',
      },
    ],
  },
];

export const COMPARISON_ROWS = [
  {
    feature: 'Built-in Live Voice Chat',
    ourChess: 'Included free inside every match room',
    traditional: 'Requires Discord or separate voice call',
  },
  {
    feature: '0.16x 3D Capture & Checkmate Showdowns',
    ourChess: 'Slow-motion 3D piece battles (toggleable)',
    traditional: 'Flat 2D capture animations only',
  },
  {
    feature: 'Play Friends with Zero Signup',
    ourChess: '1-click invite link & instant guest play',
    traditional: 'Often asks for login or app install',
  },
  {
    feature: 'Stockfish 19 Game Review & Coach',
    ourChess: '100% free game & position analyzer',
    traditional: 'Often limited behind paid plans',
  },
  {
    feature: 'Live Spectators & King Reactions',
    ourChess: '1-click Watch Live link + live feed',
    traditional: 'Basic follow-only viewing',
  },
];

export function buildHomeSchemaGraph() {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${SITE_URL}/#organization`,
        name: SITE_NAME,
        url: SITE_URL,
        logo: {
          '@type': 'ImageObject',
          url: `${SITE_URL}/our-chess-logo.png`,
        },
        description: SITE_DESCRIPTION,
      },
      {
        '@type': 'WebSite',
        '@id': `${SITE_URL}/#website`,
        url: SITE_URL,
        name: SITE_NAME,
        description: SITE_DESCRIPTION,
        publisher: { '@id': `${SITE_URL}/#organization` },
        inLanguage: 'en-US',
      },
      {
        '@type': ['VideoGame', 'WebApplication'],
        '@id': `${SITE_URL}/#game`,
        name: SITE_NAME,
        alternateName: ['Our Chess.', 'ourchess'],
        url: SITE_URL,
        description: SITE_DESCRIPTION,
        applicationCategory: 'GameApplication',
        operatingSystem: 'Any (Web Browser, Windows, macOS, Android, iOS)',
        gamePlatform: ['Web Browser', 'Installable Web App'],
        playMode: ['MultiPlayer', 'SinglePlayer', 'CoOp'],
        genre: ['Chess', 'Strategy Game', 'Board Game', 'Online Multiplayer Game'],
        numberOfPlayers: {
          '@type': 'QuantitativeValue',
          minValue: 1,
          maxValue: 2,
        },
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
          availability: 'https://schema.org/InStock',
        },
        featureList: [
          'Built-in real-time live voice chat inside match rooms',
          '0.16x slow-motion 3D capture and checkmate showdowns',
          'Bullet (1 min), Blitz (3 min, 5 min), and Rapid (10 min, 15m|10s) matchmaking',
          '1-click private rooms with WhatsApp, Instagram, and invite link sharing',
          'Live spectator rooms with viewer counts and king reactions',
          'Free Stockfish 19 match analysis and opening detection',
          'Multi-move tactical chess puzzles',
        ],
        screenshot: `${SITE_URL}/opengraph-image`,
        publisher: { '@id': `${SITE_URL}/#organization` },
      },
      {
        '@type': 'FAQPage',
        '@id': `${SITE_URL}/#faq`,
        mainEntity: HOME_FAQS.map((faq) => ({
          '@type': 'Question',
          name: faq.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: faq.answer,
          },
        })),
      },
    ],
  };
}

export function buildBreadcrumbSchema(items: { name: string; url: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: item.url.startsWith('http') ? item.url : `${SITE_URL}${item.url}`,
    })),
  };
}

export function buildFaqSchema(faqs: FaqEntry[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
  };
}
