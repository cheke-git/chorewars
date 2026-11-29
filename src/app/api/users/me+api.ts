import { and, eq, inArray, isNull, ne } from 'drizzle-orm';
import { z } from 'zod';

import { fortMemberships, forts, getDb, users } from '@/db';
import { HttpError, handleApiError, hashSecret, requireAuth, verifySecret } from '@/server/auth';
import { sendAccountDeletedFeedbackEmail } from '@/server/email';
import { buildSessionPayload } from '@/server/fortState';

const updateMeSchema = z.object({
  name: z.string().trim().min(1, 'Name cannot be empty.').max(40).optional(),
  avatarKey: z.string().min(1).optional(),
  isAdult: z.boolean().optional(),
  currentPin: z
    .string()
    .regex(/^\d{4}$/, 'Current PIN must be 4 digits.')
    .optional(),
  guardianPin: z
    .string()
    .regex(/^\d{4}$/, 'PIN must be exactly 4 digits.')
    .optional(),
});

const deleteMeSchema = z.object({
  password: z.string().min(1, 'Enter your password to confirm account deletion.'),
  reasons: z
    .array(z.enum(['poor_engagement', 'confusing_or_issues', 'other']))
    .max(3)
    .optional()
    .default([]),
  comments: z.string().trim().max(600).optional(),
});

const ROLE_PRIORITY: Record<string, number> = {
  coch: 0,
  reviewer: 1,
  recruit: 2,
};

export async function PATCH(request: Request) {
  try {
    const auth = await requireAuth(request);
    const body = await request.json();
    const parsed = updateMeSchema.safeParse(body);
    if (!parsed.success) {
      throw new HttpError(parsed.error.issues[0]?.message ?? 'Invalid profile update.', 400);
    }

    const db = getDb();
    const updates: Partial<typeof users.$inferInsert> = {};
    if (parsed.data.name !== undefined) updates.name = parsed.data.name;
    if (parsed.data.avatarKey !== undefined) updates.avatarKey = parsed.data.avatarKey;
    if (parsed.data.isAdult !== undefined) updates.isAdult = parsed.data.isAdult;

    if (parsed.data.guardianPin !== undefined) {
      const [existing] = await db.select().from(users).where(eq(users.id, auth.userId)).limit(1);
      if (existing?.guardianPinHash) {
        if (
          !parsed.data.currentPin ||
          !verifySecret(parsed.data.currentPin, existing.guardianPinHash)
        ) {
          throw new HttpError('Current Guardian PIN is required to change your PIN.', 403);
        }
      }
      updates.guardianPinHash = hashSecret(parsed.data.guardianPin);
    }

    if (Object.keys(updates).length > 0) {
      await db.update(users).set(updates).where(eq(users.id, auth.userId));
    }

    const session = await buildSessionPayload(auth.userId);
    return Response.json(session);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const auth = await requireAuth(request);
    const body = await request.json().catch(() => ({}));
    const parsed = deleteMeSchema.safeParse(body);
    if (!parsed.success) {
      throw new HttpError(
        parsed.error.issues[0]?.message ?? 'Enter your password to delete your account.',
        400
      );
    }

    const db = getDb();
    const [existing] = await db.select().from(users).where(eq(users.id, auth.userId)).limit(1);
    if (!existing) {
      throw new HttpError('Account not found.', 404);
    }
    if (!existing.passwordHash || !verifySecret(parsed.data.password, existing.passwordHash)) {
      throw new HttpError('Incorrect password. Please try again.', 403);
    }

    // Before deleting this user, transfer ownership of any shared Forts they created
    // so other full-account members do not lose their Fort via ON DELETE CASCADE.
    const ownedForts = await db
      .select({ id: forts.id })
      .from(forts)
      .where(eq(forts.createdByUserId, auth.userId));

    for (const fort of ownedForts) {
      const otherMemberships = await db
        .select({
          membershipId: fortMemberships.id,
          userId: fortMemberships.userId,
          role: fortMemberships.role,
        })
        .from(fortMemberships)
        .where(
          and(
            eq(fortMemberships.fortId, fort.id),
            ne(fortMemberships.userId, auth.userId),
            isNull(fortMemberships.leftAt)
          )
        );

      if (otherMemberships.length === 0) {
        continue;
      }

      const candidateUsers = await db
        .select({ id: users.id, guardianUserId: users.guardianUserId })
        .from(users)
        .where(
          inArray(
            users.id,
            otherMemberships.map((m) => m.userId)
          )
        );

      const fullAccountIds = new Set(
        candidateUsers.filter((u) => !u.guardianUserId).map((u) => u.id)
      );

      const fullMemberships = otherMemberships
        .filter((m) => fullAccountIds.has(m.userId))
        .sort((a, b) => (ROLE_PRIORITY[a.role] ?? 9) - (ROLE_PRIORITY[b.role] ?? 9));

      const successor = fullMemberships[0];
      if (successor) {
        await db
          .update(forts)
          .set({ createdByUserId: successor.userId })
          .where(eq(forts.id, fort.id));

        const hasOtherCoch = fullMemberships.some((m) => m.role === 'coch');
        if (!hasOtherCoch) {
          await db
            .update(fortMemberships)
            .set({ role: 'coch' })
            .where(eq(fortMemberships.id, successor.membershipId));
        }
      }
    }

    // Gather anonymized stats before cascading delete for optional admin exit feedback.
    const [activeFortRows, supervisedRows] = await Promise.all([
      db
        .select({ id: fortMemberships.id })
        .from(fortMemberships)
        .where(and(eq(fortMemberships.userId, auth.userId), isNull(fortMemberships.leftAt))),
      db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.guardianUserId, auth.userId)),
    ]);
    const accountAgeDays = Math.max(
      0,
      Math.floor((Date.now() - existing.createdAt.getTime()) / (24 * 60 * 60 * 1000))
    );

    // Cascades supervised profiles, memberships, task runs, email codes, and solo Forts.
    await db.delete(users).where(eq(users.id, auth.userId));

    // Best-effort exit survey notification to ADMIN_EMAIL (never fail deletion).
    try {
      await sendAccountDeletedFeedbackEmail({
        reasons: parsed.data.reasons,
        comments: parsed.data.comments ?? null,
        accountAgeDays,
        careerXp: existing.careerXp,
        fortCount: activeFortRows.length,
        supervisedCount: supervisedRows.length,
      });
    } catch (emailError) {
      console.error('[DeleteAccount] Failed to send admin exit feedback email:', emailError);
    }

    return Response.json({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
