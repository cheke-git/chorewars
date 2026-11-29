import { eq } from 'drizzle-orm';
import { z } from 'zod';

import { fortInvitations, forts, getDb, users } from '@/db';
import { HttpError, extractRouteParam, handleApiError, requireAuth } from '@/server/auth';
import { sendFortInvitationEmail } from '@/server/email';
import { buildFortState, requireFortCoch } from '@/server/fortState';

const createInvitationSchema = z.object({
  targetEmail: z.string().trim().email('Enter a valid adult/guardian email address.'),
  role: z.enum(['coch', 'reviewer', 'recruit']).default('recruit'),
  note: z.string().trim().max(160).optional(),
});

export async function POST(request: Request, params?: Record<string, string>) {
  try {
    const auth = await requireAuth(request);
    const fortId = extractRouteParam(
      request,
      params,
      'id',
      /\/api\/forts\/([^/]+)\/invitations/
    );
    await requireFortCoch(fortId, auth.userId);

    const body = await request.json();
    const parsed = createInvitationSchema.safeParse(body);
    if (!parsed.success) {
      throw new HttpError(parsed.error.issues[0]?.message ?? 'Invalid invitation.', 400);
    }

    const db = getDb();
    const targetEmail = parsed.data.targetEmail.toLowerCase();
    const note = parsed.data.note?.trim() || null;

    await db.insert(fortInvitations).values({
      fortId,
      invitedByUserId: auth.userId,
      targetEmail,
      role: parsed.data.role,
      note,
      status: 'pending',
    });

    // Best-effort invite email; the in-app invitation record is already saved.
    try {
      const [[fortRow], [inviterRow]] = await Promise.all([
        db
          .select({ name: forts.name, inviteCode: forts.inviteCode })
          .from(forts)
          .where(eq(forts.id, fortId))
          .limit(1),
        db
          .select({ name: users.name, email: users.email })
          .from(users)
          .where(eq(users.id, auth.userId))
          .limit(1),
      ]);

      if (fortRow) {
        await sendFortInvitationEmail({
          to: targetEmail,
          fortName: fortRow.name,
          invitedByName: inviterRow?.name ?? 'Commander',
          invitedByEmail: inviterRow?.email ?? null,
          role: parsed.data.role,
          note,
          inviteCode: fortRow.inviteCode,
        });
      }
    } catch (emailError) {
      console.error('[Invitations] Failed to send Fort invitation email:', emailError);
    }

    const fortState = await buildFortState(fortId);
    return Response.json(fortState, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
