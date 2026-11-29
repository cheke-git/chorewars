import { and, desc, eq, isNull } from 'drizzle-orm';
import { z } from 'zod';

import { emailCodes, getDb, users } from '@/db';
import { HttpError, handleApiError, requireAuth, verifySecret } from '@/server/auth';
import { buildSessionPayload } from '@/server/fortState';

const verifyEmailSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Enter the 6-digit code from your email.'),
});

export async function POST(request: Request) {
  try {
    const auth = await requireAuth(request);
    const body = await request.json();
    const parsed = verifyEmailSchema.safeParse(body);
    if (!parsed.success) {
      throw new HttpError(parsed.error.issues[0]?.message ?? 'Invalid verification code.', 400);
    }

    const db = getDb();
    const [user] = await db
      .select({
        id: users.id,
        emailVerifiedAt: users.emailVerifiedAt,
      })
      .from(users)
      .where(eq(users.id, auth.userId))
      .limit(1);

    if (!user) {
      throw new HttpError('Account not found.', 404);
    }

    if (user.emailVerifiedAt) {
      const session = await buildSessionPayload(user.id);
      return Response.json({ session });
    }

    const [latestCode] = await db
      .select()
      .from(emailCodes)
      .where(
        and(
          eq(emailCodes.userId, user.id),
          eq(emailCodes.purpose, 'verify_email'),
          isNull(emailCodes.usedAt)
        )
      )
      .orderBy(desc(emailCodes.createdAt))
      .limit(1);

    const now = new Date();
    if (
      !latestCode ||
      latestCode.expiresAt <= now ||
      !verifySecret(parsed.data.code, latestCode.codeHash)
    ) {
      throw new HttpError('Invalid or expired verification code. Request a fresh one and try again.', 400);
    }

    await Promise.all([
      db.update(emailCodes).set({ usedAt: now }).where(eq(emailCodes.id, latestCode.id)),
      db.update(users).set({ emailVerifiedAt: now }).where(eq(users.id, user.id)),
    ]);

    const session = await buildSessionPayload(user.id);
    return Response.json({ session });
  } catch (error) {
    return handleApiError(error);
  }
}
