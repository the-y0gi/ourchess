import type { Metadata, Viewport } from 'next';
import { Urbanist, Cinzel_Decorative } from 'next/font/google';
import './globals.css';
import { ThemeProvider } from '@/context/ThemeContext';
import { AppAuthProvider } from '@/context/AuthContext';
import { PwaServiceWorker } from '@/components/pwa/PwaSupport';

const urbanist = Urbanist({
  subsets: ['latin'],
  variable: '--font-urbanist',
  weight: ['300', '400', '500', '600', '700', '800', '900'],
  display: 'swap',
});

const cinzelDecorative = Cinzel_Decorative({
  subsets: ['latin'],
  variable: '--font-cinzel',
  weight: ['700', '900'],
  display: 'swap',
});

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f4f4f6' },
    { media: '(prefers-color-scheme: dark)', color: '#08080a' },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://ourchess.vercel.app'),
  applicationName: 'Our Chess',
  title: 'Our Chess. — Real-Time Voice Chess & 3D Showdowns',
  description:
    'Our Chess. is a high-contrast modern chess arena with Urbanist typography, Acid-Lime aesthetics, WebRTC real-time voice banter, and 3D spiral piece showdowns.',
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    title: 'Our Chess',
    statusBarStyle: 'black-translucent',
  },
  formatDetection: {
    telephone: false,
  },
  openGraph: {
    title: 'Our Chess. — Real-Time Voice Chess & 3D Showdowns',
    description:
      'Play bold chess with friends, talk live over WebRTC voice chat, and witness every capture in 0.16x 3D slow-motion.',
    images: ['/our-chess-logo.png'],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      className={`${urbanist.variable} ${cinzelDecorative.variable} dark antialiased`}
    >
      <body
        suppressHydrationWarning
        className="min-h-full flex flex-col font-sans transition-colors duration-200"
      >
        <ThemeProvider>
          <AppAuthProvider>
            {children}
            <PwaServiceWorker />
          </AppAuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
