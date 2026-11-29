import { eq } from 'drizzle-orm';

import { getDb, users } from '@/db';
import { HttpError, handleApiError, requireAuth } from '@/server/auth';
import { assertEmailCodeCooldown, createAndSendVerificationCode } from '@/server/email';

export async function POST(request: Request) {
  try {
    const auth = await requireAuth(request);
    const db = getDb();

    const [user] = await db
      .select({
        id: users.id,
        email: users.email,
        name: users.name,
        emailVerifiedAt: users.emailVerifiedAt,
      })
      .from(users)
      .where(eq(users.id, auth.userId))
      .limit(1);

    if (!user || !user.email) {
      throw new HttpError('Account email not found.', 404);
    }

    if (user.emailVerifiedAt) {
      return Response.json({ ok: true, alreadyVerified: true });
    }

    await assertEmailCodeCooldown(user.id, 'verify_email');

    const delivery = await createAndSendVerificationCode({
      userId: user.id,
      email: user.email,
      userName: user.name,
    });

    if (!delivery.sent && !delivery.skipped) {
      throw new HttpError(
        delivery.error ?? 'Could not send verification email right now. Please try again.',
        502
      );
    }

    return Response.json({
      ok: true,
      sent: delivery.sent,
      skipped: Boolean(delivery.skipped),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
