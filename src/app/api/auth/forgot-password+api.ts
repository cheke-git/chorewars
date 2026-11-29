import { and, eq, isNull } from 'drizzle-orm';
import { z } from 'zod';

import { getDb, users } from '@/db';
import { HttpError, handleApiError } from '@/server/auth';
import { assertEmailCodeCooldown, createAndSendPasswordResetCode } from '@/server/email';

const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = forgotPasswordSchema.safeParse(body);
    if (!parsed.success) {
      throw new HttpError(parsed.error.issues[0]?.message ?? 'Enter a valid email address.', 400);
    }

    const email = parsed.data.email.toLowerCase();
    const db = getDb();

    const [user] = await db
      .select({
        id: users.id,
        email: users.email,
        name: users.name,
      })
      .from(users)
      .where(and(eq(users.email, email), isNull(users.guardianUserId)))
      .limit(1);

    if (user && user.email) {
      try {
        await assertEmailCodeCooldown(user.id, 'reset_password');
        await createAndSendPasswordResetCode({
          userId: user.id,
          email: user.email,
          userName: user.name,
        });
      } catch (err) {
        // Silently absorb cooldown / delivery errors here so we never leak account existence.
        if (!(err instanceof HttpError && err.status === 429)) {
          console.error('[ForgotPassword] Failed to send reset email:', err);
        }
      }
    }

    return Response.json({
      ok: true,
      message: 'If an account matches that email, a 6-digit reset code is on its way.',
    });
  } catch (error) {
    return handleApiError(error);
  }
}
