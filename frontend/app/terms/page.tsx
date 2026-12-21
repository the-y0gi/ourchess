import type { Metadata } from 'next';
import {
  LegalDocumentPage,
  type LegalHighlight,
  type LegalSection,
} from '@/components/seo/LegalDocumentPage';
import { LEGAL_LAST_UPDATED, SITE_NAME, SITE_URL } from '@/lib/seo/siteConfig';

const TERMS_DESCRIPTION =
  'Read the Terms & Conditions for Our Chess, covering guest and Google accounts, anti-cheat fair play rules, live voice chat conduct, ratings, Stockfish 19 analysis, and service availability.';

export const metadata: Metadata = {
  title: 'Terms & Conditions',
  description: TERMS_DESCRIPTION,
  alternates: {
    canonical: `${SITE_URL}/terms`,
  },
  openGraph: {
    title: `Terms & Conditions | ${SITE_NAME}`,
    description: TERMS_DESCRIPTION,
    url: `${SITE_URL}/terms`,
    images: ['/opengraph-image'],
  },
  twitter: {
    card: 'summary_large_image',
    title: `Terms & Conditions | ${SITE_NAME}`,
    description: TERMS_DESCRIPTION,
    images: ['/twitter-image'],
  },
};

const HIGHLIGHTS: LegalHighlight[] = [
  {
    icon: 'scale',
    title: '100% Free Arena',
    body: 'Play 1v1 matches, friend rooms, live voice chat, 3D capture battles, puzzles, openings, and Stockfish 19 analysis free of charge.',
    accent: false,
  },
  {
    icon: 'shieldCheck',
    title: 'Fair Play Always',
    body: 'Using chess engines, bots, scripts, or outside assistance during live human games is strictly prohibited.',
    accent: true,
  },
  {
    icon: 'users',
    title: 'Respectful Voice & Chat',
    body: 'Keep handles, match chat, reactions, and live voice audio respectful—harassment, hate speech, and spam are not allowed.',
    accent: false,
  },
  {
    icon: 'globe',
    title: 'Browser-First Service',
    body: 'Provided as-is across modern desktop and mobile browsers; live matches depend on active network and server connectivity.',
    accent: true,
  },
];

const SECTIONS: LegalSection[] = [
  {
    id: 'acceptance',
    num: '01',
    title: 'Acceptance of Terms',
    paragraphs: [
      `By accessing or using ${SITE_NAME} at ${SITE_URL}—whether as a Guest player, a Google-signed-in member, or a spectator—you agree to comply with these Terms & Conditions and our Privacy Policy.`,
      'If you do not agree with these terms, please do not use the platform.',
    ],
  },
  {
    id: 'accounts',
    num: '02',
    title: 'Accounts, Guests & Chess Handles',
    bullets: [
      {
        label: 'Guest Play vs. Google Sign-In',
        text: 'You may play immediately in Guest mode without registration, or sign in with Google to persist Bullet/Blitz/Rapid ratings, streaks, friends, paused friend games, and match history.',
      },
      {
        label: 'Handle Standards',
        text: 'Display handles must be 2–24 characters using permitted characters and must not impersonate other players, contain hate speech, slurs, or sexually explicit language, or mislead users.',
      },
      {
        label: 'Account Responsibility',
        text: 'You are responsible for activity under your signed-in session and for keeping your Google account credentials secure.',
      },
    ],
  },
  {
    id: 'fair-play',
    num: '03',
    title: 'Fair Play & Anti-Cheating Policy',
    paragraphs: [
      'Competitive integrity makes chess enjoyable for everyone. Every move you play in a live human match must come solely from your own thinking.',
    ],
    bullets: [
      {
        label: 'No Live Engine Assistance',
        text: 'Using chess engines (including Stockfish, browser extensions, solver scripts, or external opening/endgame databases) to pick moves during an active multiplayer match is prohibited.',
      },
      {
        label: 'Approved Use of Stockfish 19',
        text: 'Our built-in Stockfish 19 Analyzer (/analyze) and post-game coach are strictly for reviewing completed games, studying openings, and analyzing custom positions outside live matches.',
      },
      {
        label: 'No Rating Manipulation or Abuse',
        text: 'Intentionally losing to lower ratings (sandbagging), boosting ratings across multiple accounts, abusing matchmaking, or deliberately stalling clocks/disconnecting to frustrate opponents is prohibited.',
      },
    ],
    note: 'Enforcement: We reserve the right to void suspicious matches, reset or adjust ratings, disconnect abusive sessions, or restrict access for fair-play violations.',
  },
  {
    id: 'conduct',
    num: '04',
    title: 'Live Voice Chat, Room Chat & Community Conduct',
    bullets: [
      {
        label: 'Respectful Communication',
        text: 'When using built-in WebRTC voice chat, room text chat, or spectator reactions, you agree not to transmit threats, harassment, hate speech, spam, unsolicited promotions, or unlawful audio/text.',
      },
      {
        label: 'Opt-In Audio Control',
        text: 'Voice chat requires explicit user activation and browser microphone permission. Always respect your opponent and mute or disconnect if audio issues or discomfort arise.',
      },
      {
        label: 'Shared Invites & Spectators',
        text: 'Live rooms and shared spectator links display board play and room chat to joined viewers. Only share private room links with people you intend to invite.',
      },
    ],
  },
  {
    id: 'gameplay-rules',
    num: '05',
    title: 'Matches, Time Controls & Ratings',
    bullets: [
      {
        label: 'Standard Chess Rules',
        text: 'Matches follow standard chess rules including checkmate, stalemate, threefold repetition, insufficient material, resignation, timeout, and disconnection/abandonment handling.',
      },
      {
        label: 'Rating Categories',
        text: 'Bullet (1 min), Blitz (3 min, 5 min), and Rapid (10 min, 15 min | 10s) maintain separate ELO ratings starting at 300, 500, and 800 respectively for eligible rated games between registered accounts.',
      },
      {
        label: 'Paused Friend Matches',
        text: 'Eligible friend matches may be paused and resumed later from Friends or History, subject to server availability and standard match limits.',
      },
    ],
  },
  {
    id: 'intellectual-property',
    num: '06',
    title: 'Intellectual Property & Open-Source Components',
    paragraphs: [
      'The Our Chess name, visual design, 3D capture showdown presentation, custom UI components, and original educational guides belong to Our Chess and its respective contributors.',
      'Client-side game analysis runs on Stockfish (an open-source chess engine) alongside standard chess validation libraries. By playing matches on the platform, you allow Our Chess to store and display game moves, PGNs, ratings, and live spectator views as part of normal gameplay.',
    ],
  },
  {
    id: 'availability',
    num: '07',
    title: 'Availability, Third-Party Services & Disclaimers',
    paragraphs: [
      'Our Chess is provided free of charge on an "AS IS" and "AS AVAILABLE" basis without warranties of any kind, express or implied, including merchantability, fitness for a particular purpose, or uninterrupted uptime.',
      'Real-time chess clocks, matchmaking, voice chat, and authentication depend on your internet connection, browser capabilities, WebSocket servers, STUN/TURN relays, database hosting, and Google OAuth. Temporary disconnects, latency spikes, or maintenance downtime may occur.',
    ],
  },
  {
    id: 'liability-and-changes',
    num: '08',
    title: 'Limitation of Liability & Changes to Terms',
    bullets: [
      {
        label: 'Limitation of Liability',
        text: 'To the maximum extent permitted by applicable law, Our Chess and its maintainers are not liable for any indirect, incidental, special, or consequential damages, or loss of game records, ratings, or connectivity.',
      },
      {
        label: 'Platform Changes',
        text: 'We may modify, pause, or discontinue any game mode, feature, or rating rule at any time to improve performance, security, or fairness.',
      },
      {
        label: 'Revisions',
        text: 'We may update these Terms & Conditions periodically. Continued use of Our Chess after the updated date constitutes acceptance of the revised terms.',
      },
    ],
  },
];

export default function TermsAndConditionsPage() {
  return (
    <LegalDocumentPage
      badge="Platform Rules & Terms"
      titleStart="Terms &"
      titleHighlight="Conditions."
      summary="The rules for playing free online chess, joining friend rooms, using live voice chat, upholding fair play, and accessing Our Chess tools."
      lastUpdated={LEGAL_LAST_UPDATED}
      canonicalPath="/terms"
      breadcrumbLabel="Terms & Conditions"
      siblingLink={{ href: '/privacy', label: 'Read Privacy Policy' }}
      highlights={HIGHLIGHTS}
      sections={SECTIONS}
      closingCard={{
        icon: 'fileText',
        title: 'How Your Data Is Handled',
        body: 'Want full transparency on Google Sign-In, guest storage, WebRTC peer-to-peer voice audio, and local Stockfish 19 analysis? Read our Privacy Policy.',
      }}
    />
  );
}
