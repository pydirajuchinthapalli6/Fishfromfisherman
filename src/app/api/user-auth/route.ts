import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { d1DbService } from '../../lib/d1-service';
import { createUserSessionToken, verifyUserSessionToken } from '../../lib/userAuth';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const USER_COOKIE = 'bella_ciao_user_session';

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const authHeader = req.headers.get('authorization');
    const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
    const cookieStore = await cookies();
    const cookieToken = cookieStore.get(USER_COOKIE)?.value;
    const verified = verifyUserSessionToken(bearerToken || cookieToken);
    const phoneParam = searchParams.get('phone') || undefined;

    if (!verified && !phoneParam) {
      return NextResponse.json({ authenticated: false, user: null });
    }

    const user = await d1DbService.getUserByIdOrPhone(verified?.userId, verified?.phone || phoneParam);
    if (!user) {
      return NextResponse.json({ authenticated: false, user: null });
    }

    return NextResponse.json({ authenticated: true, user });
  } catch (error) {
    return NextResponse.json({ authenticated: false, error: String(error) }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { mode, phone, password, name, address } = body;

    if (!phone || !password) {
      return NextResponse.json({ error: 'Phone number and password are required.' }, { status: 400 });
    }

    const result =
      mode === 'signup'
        ? await d1DbService.registerUser(
            String(phone),
            String(password),
            name ? String(name) : undefined,
            typeof address === 'string' ? address : undefined
          )
        : await d1DbService.loginUser(
            String(phone),
            String(password),
            typeof address === 'string' ? address : undefined
          );

    if (result.error || !result.user) {
      const status = mode === 'signup' && result.error?.includes('already exists') ? 409 : mode === 'login' ? 401 : 400;
      return NextResponse.json({ error: result.error || 'Authentication failed.' }, { status });
    }

    const token = createUserSessionToken(result.user.id, result.user.phone);
    const cookieStore = await cookies();
    cookieStore.set(USER_COOKIE, token, {
      httpOnly: true,
      secure: false,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 30,
    });

    return NextResponse.json({
      success: true,
      user: result.user,
      token,
    });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to process request', details: String(error) }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const authHeader = req.headers.get('authorization');
    const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
    const cookieStore = await cookies();
    const cookieToken = cookieStore.get(USER_COOKIE)?.value;
    const verified = verifyUserSessionToken(bearerToken || cookieToken);

    const body = await req.json();
    const { userId, phone, name, address, newPassword } = body;

    const targetUserId = verified?.userId || (typeof userId === 'string' ? userId : undefined);
    const targetPhone = verified?.phone || (typeof phone === 'string' ? phone : undefined);

    if (!targetUserId && !targetPhone) {
      return NextResponse.json({ error: 'Please sign in to update your profile.' }, { status: 401 });
    }

    const result = await d1DbService.updateUserProfile(targetUserId, targetPhone, {
      ...(typeof name === 'string' ? { name } : {}),
      ...(typeof address === 'string' ? { address } : {}),
      ...(typeof newPassword === 'string' && newPassword.length > 0 ? { newPassword } : {}),
    });

    if (result.error || !result.user) {
      return NextResponse.json({ error: result.error || 'Failed to update profile.' }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      user: result.user,
    });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to update profile', details: String(error) }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    const cookieStore = await cookies();
    cookieStore.delete(USER_COOKIE);
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}
