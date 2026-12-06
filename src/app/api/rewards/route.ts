import { NextResponse } from 'next/server';
import { d1DbService } from '../../lib/d1-service';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  try {
    const rewardConfig = await d1DbService.getRewardConfig();
    return NextResponse.json(rewardConfig, {
      headers: { 'Cache-Control': 'no-store, max-age=0' },
    });
  } catch (error) {
    return NextResponse.json(
      { error: 'Failed to fetch reward settings', details: String(error) },
      { status: 500 }
    );
  }
}
