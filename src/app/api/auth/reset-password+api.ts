import { and, desc, eq, isNull } from 'drizzle-orm';
import { z } from 'zod';

import { emailCodes, getDb, users } from '@/db';
import {
  HttpError,
  handleApiError,
  hashSecret,
  signAuthToken,
  verifySecret,
} from '@/server/auth';
import { buildSessionPayload } from '@/server/fortState';

const resetPasswordSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Enter the 6-digit reset code from your email.'),
  newPassword: z.string().min(6, 'Password must be at least 6 characters.'),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = resetPasswordSchema.safeParse(body);
    if (!parsed.success) {
      throw new HttpError(parsed.error.issues[0]?.message ?? 'Invalid reset request.', 400);
    }

    const email = parsed.data.email.toLowerCase();
    const db = getDb();

    const [user] = await db
      .select({
        id: users.id,
        email: users.email,
        emailVerifiedAt: users.emailVerifiedAt,
      })
      .from(users)
      .where(and(eq(users.email, email), isNull(users.guardianUserId)))
      .limit(1);

    if (!user || !user.email) {
      throw new HttpError('Invalid or expired reset code.', 400);
    }

    const [latestCode] = await db
      .select()
      .from(emailCodes)
      .where(
        and(
          eq(emailCodes.userId, user.id),
          eq(emailCodes.purpose, 'reset_password'),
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
      throw new HttpError('Invalid or expired reset code.', 400);
    }

    await Promise.all([
      db.update(emailCodes).set({ usedAt: now }).where(eq(emailCodes.id, latestCode.id)),
      db
        .update(users)
        .set({
          passwordHash: hashSecret(parsed.data.newPassword),
          emailVerifiedAt: user.emailVerifiedAt ?? now,
        })
        .where(eq(users.id, user.id)),
    ]);

    const token = await signAuthToken({
      userId: user.id,
      email: user.email,
    });

    const session = await buildSessionPayload(user.id);
    return Response.json({ token, session });
  } catch (error) {
    return handleApiError(error);
  }
}
