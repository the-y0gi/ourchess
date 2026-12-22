import type { Metadata } from 'next';
import {
  LegalDocumentPage,
  type LegalHighlight,
  type LegalSection,
} from '@/components/seo/LegalDocumentPage';
import { LEGAL_LAST_UPDATED, SITE_NAME, SITE_URL } from '@/lib/seo/siteConfig';

const PRIVACY_DESCRIPTION =
  'Read the Privacy Policy for Our Chess. Learn how guest sessions, Google Sign-In, match history, peer-to-peer WebRTC voice chat, browser storage, and local Stockfish 19 analysis work.';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: PRIVACY_DESCRIPTION,
  alternates: {
    canonical: `${SITE_URL}/privacy`,
  },
  openGraph: {
    title: `Privacy Policy | ${SITE_NAME}`,
    description: PRIVACY_DESCRIPTION,
    url: `${SITE_URL}/privacy`,
    images: ['/opengraph-image'],
  },
  twitter: {
    card: 'summary_large_image',
    title: `Privacy Policy | ${SITE_NAME}`,
    description: PRIVACY_DESCRIPTION,
    images: ['/twitter-image'],
  },
};

const HIGHLIGHTS: LegalHighlight[] = [
  {
    icon: 'shield',
    title: 'Zero Ad Trackers',
    body: 'Our Chess never sells your data or embeds third-party ad networks or cross-site ad retargeting pixels.',
    accent: false,
  },
  {
    icon: 'mic',
    title: 'Private Live Voice',
    body: 'Your mic stays off until you enable it. Voice audio streams peer-to-peer via WebRTC and is never recorded or stored.',
    accent: true,
  },
  {
    icon: 'userCheck',
    title: 'Guest or Google Choice',
    body: 'Play immediately as a temporary guest without signing up, or sign in with Google to save ratings, friends, and match history.',
    accent: false,
  },
  {
    icon: 'cpu',
    title: 'On-Device Stockfish 19',
    body: 'Position and PGN analysis in the free Analyzer runs locally inside your browser using WebAssembly.',
    accent: true,
  },
];

const SECTIONS: LegalSection[] = [
  {
    id: 'overview',
    num: '01',
    title: 'Scope & Overview',
    paragraphs: [
      `This Privacy Policy explains what information ${SITE_NAME} ("we", "our", or "the platform") collects and processes when you visit ${SITE_URL}, play online chess matches, solve puzzles, explore openings, spectate games, or use our Stockfish 19 analyzer.`,
      'We built Our Chess so you can jump onto a board with zero friction while keeping your data footprint minimal and transparent.',
    ],
  },
  {
    id: 'data-collected',
    num: '02',
    title: 'Information We Process',
    paragraphs: [
      'The data processed depends on whether you play as a temporary Guest, sign in with Google, or browse public training tools without signing in.',
    ],
    table: {
      headers: ['Mode / Feature', 'What Is Processed', 'Where & How Long It Lives'],
      rows: [
        [
          'Guest Play',
          'Temporary guest ID, optional display handle, and in-tab session token.',
          'Stored in your browser sessionStorage/localStorage; temporary session token is valid up to 7 days. Guest game history is not saved to an account profile.',
        ],
        [
          'Google Sign-In Account',
          'Verified Google ID, verified email address, Google display name, profile avatar URL, and your chosen chess handle (2–24 characters).',
          'Stored in our MongoDB database while your account remains active; session kept via an encrypted NextAuth JWT cookie for up to 30 days.',
        ],
        [
          'Ratings, Games & Friends',
          'Bullet/Blitz/Rapid ELO ratings, W/D/L counts, win & puzzle streaks, friend connections, match PGN/FEN/moves, pause state, and saved match analysis.',
          'Stored in MongoDB for signed-in accounts so you can review History, resume paused friend games, and challenge friends.',
        ],
      ],
    },
    bullets: [
      {
        label: 'Public Training Tools',
        text: 'Reading the Openings guide, solving hero/library puzzles without signing in, and analyzing PGN/FEN boards on /analyze do not require an account.',
      },
      {
        label: 'Technical & Security Logs',
        text: 'Standard server request metadata (such as IP address for rate limiting, CORS checks, and socket stability) may be processed transiently to protect the platform against spam and abuse.',
      },
    ],
  },
  {
    id: 'voice-and-chat',
    num: '03',
    title: 'Live Voice Chat (WebRTC) & Room Text Chat',
    bullets: [
      {
        label: 'Opt-In Microphone',
        text: 'Your microphone is off by default. Audio only captures when you explicitly activate voice chat and grant microphone permission in your browser, and you can mute or disconnect at any time.',
      },
      {
        label: 'Peer-to-Peer Audio',
        text: 'Voice audio streams peer-to-peer between the two seated players using WebRTC. Our Chess never records, transcribes, or stores your voice audio on any server.',
      },
      {
        label: 'Signaling & ICE Servers',
        text: 'WebRTC connection signals (SDP offers/answers, ICE candidates, and mute/speaking indicators) pass transiently over Socket.IO strictly between the two seated players and are never sent to spectators. Standard STUN servers (Google and Cloudflare) and, when configured, TURN relay servers help connect audio across firewalls.',
      },
      {
        label: 'In-Room Chat & Emotes',
        text: 'Text messages (up to 200 characters) and king/reaction emotes sent in match rooms are broadcast in real time to participants in that room and are not persisted in our database.',
      },
    ],
  },
  {
    id: 'storage-and-cookies',
    num: '04',
    title: 'Cookies, Browser Storage & Offline Cache',
    paragraphs: [
      'Our Chess uses essential session cookies, local browser storage, and aggregated Google Analytics traffic measurement—never advertising cookies or cross-site ad retargeting.',
    ],
    bullets: [
      {
        label: 'Authentication Cookie',
        text: 'When you sign in with Google, NextAuth sets an essential HTTP session cookie containing an encrypted JWT (valid up to 30 days) to keep you signed in.',
      },
      {
        label: 'Google Analytics (GA4)',
        text: 'When enabled, Google Analytics 4 uses first-party measurement cookies (such as _ga) to measure page views, visitor counts, and traffic trends so we can improve Our Chess.',
      },
      {
        label: 'localStorage & sessionStorage',
        text: 'Used locally on your device to remember your Light/Dark theme, sound mute toggle, 3D capture animation preference, chosen guest/player handle, recent puzzle IDs, PWA prompt dismissal, and current browser-tab guest session.',
      },
      {
        label: 'PWA Service Worker',
        text: 'Our service worker caches static UI assets and an offline fallback screen (/offline.html) for faster loads. It never caches /api/ or /socket.io requests.',
      },
    ],
  },
  {
    id: 'public-visibility',
    num: '05',
    title: 'Live Spectators & Shared Room Links',
    paragraphs: [
      'Active matches may appear in the Watch Live directory (/watch) or be viewable by anyone holding a room or spectator link. Spectators can see player handles, avatars, ratings, board moves, and live clocks, and participate in room text chat and reactions.',
      'If you create a private friend room, only share the invite or spectator link with people you trust to view the match.',
    ],
  },
  {
    id: 'how-we-use-data',
    num: '06',
    title: 'How We Use & Share Data',
    bullets: [
      {
        label: 'Core Gameplay',
        text: 'Pair players in Quick Match or private rooms, synchronize clocks and moves, update Bullet/Blitz/Rapid ratings, enable friend lists, and save game history for signed-in players.',
      },
      {
        label: 'Service Providers',
        text: 'We rely only on essential infrastructure and measurement providers—Google OAuth (when you choose Google Sign-In), Google Analytics 4 (aggregate traffic analytics), hosting/database infrastructure, and STUN/TURN connectivity for WebRTC audio.',
      },
      {
        label: 'No Data Selling',
        text: 'We never sell, rent, or trade your email address, profile details, or game data to third parties or advertisers.',
      },
    ],
  },
  {
    id: 'your-controls',
    num: '07',
    title: 'Retention & Your Controls',
    bullets: [
      {
        label: 'Browser Controls',
        text: 'You can clear localStorage, sessionStorage, cookies, and cached site data at any time through your browser settings, or revoke microphone access in your browser site permissions.',
      },
      {
        label: 'Account Controls',
        text: 'Signed-in users can sign out anytime (ending the active cookie session), update their public chess handle in the account menu, or revoke Our Chess access directly in their Google Account security settings.',
      },
      {
        label: 'Data Retention',
        text: 'Guest room state lives only in temporary server memory while a room is active. Registered profiles and completed match history remain stored while your account is active so your ratings and replays stay available.',
      },
    ],
  },
  {
    id: 'children-and-updates',
    num: '08',
    title: 'Children’s Privacy & Policy Updates',
    paragraphs: [
      'Our Chess is not knowingly directed to children under 13 (or the minimum age required for digital consent in your region) without parent or guardian supervision.',
      'We may update this Privacy Policy as features evolve. When we do, we will update the "Last Updated" date at the top of this page.',
    ],
  },
];

export default function PrivacyPolicyPage() {
  return (
    <LegalDocumentPage
      badge="Privacy & Data Protection"
      titleStart="Privacy"
      titleHighlight="Policy."
      summary="How Our Chess handles guest sessions, Google Sign-In, peer-to-peer WebRTC voice chat, match history, browser storage, and on-device Stockfish 19 analysis."
      lastUpdated={LEGAL_LAST_UPDATED}
      canonicalPath="/privacy"
      breadcrumbLabel="Privacy Policy"
      siblingLink={{ href: '/terms', label: 'Read Terms & Conditions' }}
      highlights={HIGHLIGHTS}
      sections={SECTIONS}
      closingCard={{
        icon: 'lock',
        title: 'Rules for Using Our Chess',
        body: 'Looking for fair play guidelines, account rules, and service terms for matches, voice chat, and puzzles? Review our Terms & Conditions.',
      }}
    />
  );
}
