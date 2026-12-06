import crypto from 'crypto';
import { RewardConfig, USD_TO_INR } from '../types';

const TOKEN_SECRET = process.env.JWT_SECRET || 'bella_ciao_user_loyalty_secret_v1';

export const DEFAULT_REWARD_CONFIG: RewardConfig = {
  enabled: true,
  orderInterval: 5,
  title: '5th Order Loyalty Reward',
  description: 'Congratulations! As a thank-you for your 5th order, you unlocked 15% OFF on catch items.',
  discountType: 'percentage',
  discountValue: 15,
  offerBadge: '15% OFF • 5th Order Reward',
  updatedAt: new Date().toISOString(),
};

export function normalizePhone(rawPhone: string): string {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  return digits;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

export function createUserSessionToken(userId: string, phone: string): string {
  const payload = Buffer.from(JSON.stringify({ userId, phone, iat: Date.now() })).toString('base64url');
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyUserSessionToken(token?: string | null): { userId: string; phone: string } | null {
  if (!token || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (parsed && typeof parsed.userId === 'string' && typeof parsed.phone === 'string') {
      return { userId: parsed.userId, phone: parsed.phone };
    }
  } catch {
    return null;
  }
  return null;
}

export function computeRewardForOrder(
  orderNumber: number,
  itemsTotalUSD: number,
  rewardConfig: RewardConfig
): {
  rewardApplied: boolean;
  rewardTitle?: string;
  rewardDetails?: string;
  rewardDiscountInr: number;
  rewardDiscountUsd: number;
} {
  const interval = rewardConfig.orderInterval > 0 ? rewardConfig.orderInterval : 5;
  if (!rewardConfig.enabled || orderNumber <= 0 || orderNumber % interval !== 0) {
    return { rewardApplied: false, rewardDiscountInr: 0, rewardDiscountUsd: 0 };
  }

  const itemsTotalInr = Math.round((itemsTotalUSD || 0) * USD_TO_INR);
  let discountInr = 0;

  if (rewardConfig.discountType === 'percentage') {
    discountInr = Math.round((itemsTotalInr * Math.max(0, rewardConfig.discountValue)) / 100);
  } else if (rewardConfig.discountType === 'flat') {
    discountInr = Math.min(itemsTotalInr, Math.round(Math.max(0, rewardConfig.discountValue)));
  }

  return {
    rewardApplied: true,
    rewardTitle: rewardConfig.title,
    rewardDetails: rewardConfig.description,
    rewardDiscountInr: discountInr,
    rewardDiscountUsd: discountInr / USD_TO_INR,
  };
}
