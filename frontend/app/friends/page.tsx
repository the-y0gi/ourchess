import type { Metadata } from 'next';
import FriendsClient from './FriendsClient';

export const metadata: Metadata = {
  title: 'Friends & Direct Challenges',
  description: 'Manage your Our Chess friends list, challenge players directly, and resume paused matches.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function FriendsPage() {
  return <FriendsClient />;
}
