import { NextResponse } from 'next/server';
import { connection } from 'next/server';
import { isGoogleOAuthConfigured } from '@/lib/auth/authOptions';

export async function GET() {
  await connection();
  return NextResponse.json(
    { googleConfigured: isGoogleOAuthConfigured() },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
