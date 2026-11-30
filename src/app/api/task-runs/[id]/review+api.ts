import { and, eq, isNull, sql } from 'drizzle-orm';
import { z } from 'zod';

import { fortMemberships, getDb, taskRuns, tasks, users } from '@/db';
import { HttpError, extractRouteParam, handleApiError, requireAuth } from '@/server/auth';
import {
  assertActingUserAuthorized,
  buildFortState,
  buildSessionPayload,
  requireFortMembership,
} from '@/server/fortState';

const reviewSchema = z.object({
  decision: z.enum(['approve', 'reject']),
  actingUserId: z.string().uuid('Invalid reviewer user ID.').optional(),
  reviewNote: z.string().trim().max(240).optional(),
});

export async function POST(request: Request, params?: Record<string, string>) {
  try {
    const auth = await requireAuth(request);
    const runId = extractRouteParam(request, params, 'id', /\/api\/task-runs\/([^/]+)\/review/);

    const body = await request.json();
    const parsed = reviewSchema.safeParse(body);
    if (!parsed.success) {
      throw new HttpError(parsed.error.issues[0]?.message ?? 'Invalid review request.', 400);
    }

    const reviewerUserId = parsed.data.actingUserId ?? auth.userId;
    await assertActingUserAuthorized(auth.userId, reviewerUserId);

    const db = getDb();
    const [run] = await db.select().from(taskRuns).where(eq(taskRuns.id, runId)).limit(1);
    if (!run) {
      throw new HttpError('Mission submission not found.', 404);
    }

    if (run.status !== 'pending_review') {
      throw new HttpError('This mission submission has already been reviewed.', 409);
    }

    const reviewerMembership = await requireFortMembership(run.fortId, reviewerUserId);
    if (reviewerMembership.role !== 'coch' && reviewerMembership.role !== 'reviewer') {
      throw new HttpError('Only a Reviewer or Commander in Chief (CoCh) can verify missions.', 403);
    }

    const [task] = await db.select().from(tasks).where(eq(tasks.id, run.taskId)).limit(1);
    if (!task) {
      throw new HttpError('Mission not found.', 404);
    }

    const now = new Date();
    const reviewNote = parsed.data.reviewNote?.trim() || null;

    if (parsed.data.decision === 'approve') {
      await db
        .update(taskRuns)
        .set({
          status: 'approved',
          xpAwarded: task.xp,
          reviewedByUserId: reviewerUserId,
          reviewedAt: now,
          reviewNote,
        })
        .where(eq(taskRuns.id, run.id));

      await Promise.all([
        db
          .update(users)
          .set({ careerXp: sql`${users.careerXp} + ${task.xp}` })
          .where(eq(users.id, run.userId)),
        db
          .update(fortMemberships)
          .set({ fortXp: sql`${fortMemberships.fortXp} + ${task.xp}` })
          .where(
            and(
              eq(fortMemberships.fortId, run.fortId),
              eq(fortMemberships.userId, run.userId),
              isNull(fortMemberships.leftAt)
            )
          ),
      ]);
    } else {
      await db
        .update(taskRuns)
        .set({
          status: 'rejected',
          xpAwarded: 0,
          reviewedByUserId: reviewerUserId,
          reviewedAt: now,
          reviewNote,
        })
        .where(eq(taskRuns.id, run.id));
    }

    const [fortState, session] = await Promise.all([
      buildFortState(run.fortId),
      buildSessionPayload(auth.userId),
    ]);

    return Response.json({ fortState, session });
  } catch (error) {
    return handleApiError(error);
  }
}
