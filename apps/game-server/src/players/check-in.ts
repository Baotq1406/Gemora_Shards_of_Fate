import type { Prisma } from '../generated/prisma/client.js';
import { checkInRewards } from '@gemora/game-core/economy';

export const checkInCode = 'CHECKIN_7D_V1';
const dayMs = 86_400_000;
const dateInVietnam = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit',
});

// Prisma transports a PostgreSQL DATE as midnight UTC, independent of the server timezone.
export function gameDate(now: Date) {
  return new Date(dateInVietnam.format(now) + 'T00:00:00Z');
}

export async function checkInStatus(tx: Prisma.TransactionClient, profileId: string, now = new Date()) {
  const today = gameDate(now);
  const last = await tx.dailyClaim.findFirst({
    where: { profileId, rewardCode: checkInCode, gameDate: { lte: today } },
    orderBy: { gameDate: 'desc' }, select: { gameDate: true, cycleDay: true },
  });
  const age = last ? (today.getTime() - last.gameDate.getTime()) / dayMs : Infinity;
  const streak = last?.cycleDay ?? 0;
  // Day seven remains visible on claim day. A gap or a completed cycle starts at zero.
  const claimedDays = age === 0 || (age === 1 && streak < 7) ? streak : 0;
  return {
    gameDate: today.toISOString().slice(0, 10),
    serverTime: now.toISOString(),
    nextResetAt: new Date(today.getTime() + dayMs - 7 * 3_600_000).toISOString(),
    claimedDays, canClaim: age !== 0, rewards: checkInRewards,
  };
}
