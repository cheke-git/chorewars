import { and, desc, eq, isNull } from 'drizzle-orm';

import { emailCodes, getDb } from '@/db';
import { DEFAULT_TROOPER_NAME, type MembershipRole } from '@/shared/types';

import { HttpError, generateNumericCode, hashSecret } from './auth';

export type EmailCodePurpose = 'verify_email' | 'reset_password';

const CODE_TTL_MS = 15 * 60 * 1000; // 15 minutes
const RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds

const DEFAULT_FROM = 'Chore Troopers <noreply@choretroopers.com>';
const DEFAULT_APP_URL = 'https://choretroopers.com';

export interface SendEmailResult {
  sent: boolean;
  skipped?: boolean;
  error?: string;
}

function getAppUrl(): string {
  const raw = process.env.APP_URL?.trim();
  if (!raw) return DEFAULT_APP_URL;
  return raw.replace(/\/+$/, '');
}

function getFromAddress(): string {
  return process.env.EMAIL_FROM?.trim() || DEFAULT_FROM;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatRoleLabel(role: MembershipRole): string {
  switch (role) {
    case 'coch':
      return 'Commander in Chief (CoCh)';
    case 'reviewer':
      return 'Reviewer';
    default:
      return 'Trooper';
  }
}

function renderBrandedEmail(params: {
  preheader: string;
  heading: string;
  greeting: string;
  bodyHtml: string;
  footerNote?: string;
}): string {
  const appUrl = escapeHtml(getAppUrl());
  const logoUrl = `${appUrl}/icons/ct-logo-full.png`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(params.heading)}</title>
</head>
<body style="margin:0;padding:0;background-color:#000033;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#FFFFFF;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(params.preheader)}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#000033;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background-color:#0D1245;border:1px solid #262E6B;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="background-color:#080B32;padding:20px 24px;border-bottom:2px solid #FF5A00;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td width="84" valign="middle" style="padding-right:16px;">
                    <img src="${logoUrl}" alt="Chore Troopers" width="72" height="72" style="display:block;width:72px;height:72px;border:0;" />
                  </td>
                  <td valign="middle">
                    <div style="font-size:11px;letter-spacing:2px;font-weight:800;color:#FF5A00;text-transform:uppercase;">CHORE TROOPERS HQ</div>
                    <h1 style="margin:6px 0 0 0;font-size:21px;line-height:26px;font-weight:800;color:#FFFFFF;">${escapeHtml(params.heading)}</h1>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <p style="margin:0 0 16px 0;font-size:15px;line-height:22px;color:#E2E8F0;">${escapeHtml(params.greeting)}</p>
              ${params.bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="padding:18px 28px;background-color:#080B32;border-top:1px solid #1E2659;font-size:12px;line-height:18px;color:#94A3B8;">
              ${params.footerNote ? `<p style="margin:0 0 8px 0;">${escapeHtml(params.footerNote)}</p>` : ''}
              <p style="margin:0;">Sent by <a href="${appUrl}" style="color:#FF5A00;text-decoration:none;font-weight:700;">Chore Troopers</a> (${appUrl})</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function sendEmail(params: {
  to: string;
  subject: string;
  html: string;
  text: string;
  devLogCode?: string;
}): Promise<SendEmailResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    console.log(
      `[Email:DEV] RESEND_API_KEY not set. Skipping send to=${params.to} subject="${params.subject}"${
        params.devLogCode ? ` code=${params.devLogCode}` : ''
      }`
    );
    return { sent: false, skipped: true };
  }

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: getFromAddress(),
        to: [params.to],
        subject: params.subject,
        html: params.html,
        text: params.text,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      console.error(`[Email] Resend API error (${response.status}):`, errorText);
      return {
        sent: false,
        error: `Email delivery failed (${response.status}).`,
      };
    }

    return { sent: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown email error';
    console.error('[Email] Failed to reach Resend:', message);
    return { sent: false, error: message };
  }
}

export async function assertEmailCodeCooldown(
  userId: string,
  purpose: EmailCodePurpose
): Promise<void> {
  const db = getDb();
  const [latest] = await db
    .select({ createdAt: emailCodes.createdAt })
    .from(emailCodes)
    .where(and(eq(emailCodes.userId, userId), eq(emailCodes.purpose, purpose)))
    .orderBy(desc(emailCodes.createdAt))
    .limit(1);

  if (latest) {
    const elapsedMs = Date.now() - latest.createdAt.getTime();
    if (elapsedMs < RESEND_COOLDOWN_MS) {
      const waitSeconds = Math.ceil((RESEND_COOLDOWN_MS - elapsedMs) / 1000);
      throw new HttpError(
        `Please wait ${waitSeconds}s before requesting another code.`,
        429
      );
    }
  }
}

async function issueEmailCode(params: {
  userId: string;
  email: string;
  purpose: EmailCodePurpose;
}): Promise<string> {
  const db = getDb();
  const now = new Date();
  const code = generateNumericCode(6);
  const expiresAt = new Date(now.getTime() + CODE_TTL_MS);

  // Invalidate any prior unused codes for this user + purpose so only the newest code works.
  await db
    .update(emailCodes)
    .set({ usedAt: now })
    .where(
      and(
        eq(emailCodes.userId, params.userId),
        eq(emailCodes.purpose, params.purpose),
        isNull(emailCodes.usedAt)
      )
    );

  await db.insert(emailCodes).values({
    userId: params.userId,
    email: params.email.toLowerCase(),
    purpose: params.purpose,
    codeHash: hashSecret(code),
    expiresAt,
  });

  return code;
}

export async function createAndSendVerificationCode(params: {
  userId: string;
  email: string;
  userName: string;
}): Promise<SendEmailResult> {
  const code = await issueEmailCode({
    userId: params.userId,
    email: params.email,
    purpose: 'verify_email',
  });

  const hasCustomName =
    Boolean(params.userName.trim()) && params.userName.trim() !== DEFAULT_TROOPER_NAME;
  const greeting = hasCustomName
    ? `Welcome to Chore Troopers, ${params.userName}!`
    : 'Welcome to Chore Troopers!';

  const html = renderBrandedEmail({
    preheader: `Your Chore Troopers verification code is ${code}`,
    heading: 'Verify your email',
    greeting,
    bodyHtml: `
      <p style="margin:0 0 20px 0;font-size:15px;line-height:22px;color:#CBD5E1;">
        Enter this 6-digit verification code in the app to confirm your email address:
      </p>
      <div style="text-align:center;margin:24px 0;">
        <div style="display:inline-block;padding:16px 32px;background-color:#000033;border:2px solid #FF5A00;border-radius:12px;font-size:32px;font-weight:800;letter-spacing:8px;color:#FFFFFF;font-family:'Courier New',Courier,monospace;">
          ${code}
        </div>
      </div>
      <p style="margin:0;font-size:13px;line-height:20px;color:#94A3B8;">
        This code expires in 15 minutes.
      </p>
    `,
    footerNote: 'If you did not create a Chore Troopers account, you can safely ignore this email.',
  });

  const text = [
    greeting,
    '',
    `Your 6-digit email verification code is: ${code}`,
    '',
    'Enter this code in the Chore Troopers app. It expires in 15 minutes.',
  ].join('\n');

  return sendEmail({
    to: params.email,
    subject: `${code} is your Chore Troopers verification code`,
    html,
    text,
    devLogCode: code,
  });
}

export async function createAndSendPasswordResetCode(params: {
  userId: string;
  email: string;
  userName: string;
}): Promise<SendEmailResult> {
  const code = await issueEmailCode({
    userId: params.userId,
    email: params.email,
    purpose: 'reset_password',
  });

  const hasCustomName =
    Boolean(params.userName.trim()) && params.userName.trim() !== DEFAULT_TROOPER_NAME;
  const greeting = hasCustomName ? `Hi ${params.userName},` : 'Hi there,';

  const html = renderBrandedEmail({
    preheader: `Your Chore Troopers password reset code is ${code}`,
    heading: 'Reset your password',
    greeting,
    bodyHtml: `
      <p style="margin:0 0 20px 0;font-size:15px;line-height:22px;color:#CBD5E1;">
        We received a request to reset your Chore Troopers password. Enter this 6-digit code in the app to choose a new password:
      </p>
      <div style="text-align:center;margin:24px 0;">
        <div style="display:inline-block;padding:16px 32px;background-color:#000033;border:2px solid #FF5A00;border-radius:12px;font-size:32px;font-weight:800;letter-spacing:8px;color:#FFFFFF;font-family:'Courier New',Courier,monospace;">
          ${code}
        </div>
      </div>
      <p style="margin:0;font-size:13px;line-height:20px;color:#94A3B8;">
        This code expires in 15 minutes. If you didn't request a reset, your password has not changed.
      </p>
    `,
    footerNote: 'Never share your reset code with anyone.',
  });

  const text = [
    greeting,
    '',
    `Your Chore Troopers password reset code is: ${code}`,
    '',
    'Enter this code in the app to choose a new password. It expires in 15 minutes.',
    "If you didn't request this, you can safely ignore this email.",
  ].join('\n');

  return sendEmail({
    to: params.email,
    subject: `${code} is your Chore Troopers password reset code`,
    html,
    text,
    devLogCode: code,
  });
}

export async function sendFortInvitationEmail(params: {
  to: string;
  fortName: string;
  invitedByName: string;
  invitedByEmail?: string | null;
  role: MembershipRole;
  note?: string | null;
  inviteCode: string;
}): Promise<SendEmailResult> {
  const appUrl = getAppUrl();
  const roleLabel = formatRoleLabel(params.role);
  const safeFortName = escapeHtml(params.fortName);
  const safeInviter = escapeHtml(params.invitedByName);
  const cleanInviterEmail = params.invitedByEmail?.trim() || null;
  const safeInviterEmail = cleanInviterEmail ? escapeHtml(cleanInviterEmail) : null;
  const inviterText = cleanInviterEmail
    ? `${params.invitedByName} (${cleanInviterEmail})`
    : params.invitedByName;
  const inviterHtml = safeInviterEmail
    ? `<strong style="color:#FFFFFF;">${safeInviter}</strong> <span style="color:#94A3B8;">(${safeInviterEmail})</span>`
    : `<strong style="color:#FFFFFF;">${safeInviter}</strong>`;
  const safeRole = escapeHtml(roleLabel);
  const safeCode = escapeHtml(params.inviteCode);
  const safeNote = params.note?.trim() ? escapeHtml(params.note.trim()) : null;

  const html = renderBrandedEmail({
    preheader: `${inviterText} invited you to join ${params.fortName} on Chore Troopers`,
    heading: `You're invited to ${params.fortName}!`,
    greeting: `Hey there!`,
    bodyHtml: `
      <p style="margin:0 0 16px 0;font-size:15px;line-height:22px;color:#CBD5E1;">
        ${inviterHtml} invited you to join
        <strong style="color:#FFFFFF;">${safeFortName}</strong> on Chore Troopers as a
        <strong style="color:#FF5A00;">${safeRole}</strong>.
      </p>
      ${
        safeNote
          ? `<div style="margin:0 0 20px 0;padding:12px 16px;background-color:#080B32;border-left:3px solid #FF5A00;border-radius:6px;font-size:14px;line-height:20px;color:#E2E8F0;font-style:italic;">"${safeNote}"</div>`
          : ''
      }
      <p style="margin:0 0 14px 0;font-size:14px;line-height:20px;color:#CBD5E1;">
        Sign in or create your account with <strong style="color:#FFFFFF;">${escapeHtml(params.to)}</strong> to accept the invite automatically — or join anytime with this Fort Code:
      </p>
      <div style="text-align:center;margin:20px 0;">
        <div style="display:inline-block;padding:14px 28px;background-color:#000033;border:2px solid #FF5A00;border-radius:12px;font-size:26px;font-weight:800;letter-spacing:6px;color:#FFFFFF;font-family:'Courier New',Courier,monospace;">
          ${safeCode}
        </div>
      </div>
      <div style="text-align:center;margin:24px 0 8px 0;">
        <a href="${escapeHtml(appUrl)}" style="display:inline-block;padding:14px 28px;background-color:#FF5A00;color:#FFFFFF;text-decoration:none;font-size:15px;font-weight:800;border-radius:10px;">
          Open Chore Troopers
        </a>
      </div>
    `,
    footerNote: `If you weren't expecting an invitation from ${inviterText}, you can safely ignore this email.`,
  });

  const text = [
    `${inviterText} invited you to join ${params.fortName} on Chore Troopers as a ${roleLabel}!`,
    ...(params.note?.trim() ? ['', `Note: "${params.note.trim()}"`] : []),
    '',
    `Sign in or create your account with ${params.to} at ${appUrl} to accept the invite automatically,`,
    `or enter Fort Code: ${params.inviteCode}`,
  ].join('\n');

  return sendEmail({
    to: params.to,
    subject: `${params.invitedByName} invited you to ${params.fortName} on Chore Troopers`,
    html,
    text,
    devLogCode: params.inviteCode,
  });
}

export const EXIT_SURVEY_REASON_LABELS: Record<string, string> = {
  poor_engagement: 'Poor engagement',
  confusing_or_issues: 'Confusing usage or too many issues',
  other: 'Other',
};

export async function sendAccountDeletedFeedbackEmail(params: {
  reasons: string[];
  comments?: string | null;
  accountAgeDays: number;
  careerXp: number;
  fortCount: number;
  supervisedCount: number;
}): Promise<SendEmailResult> {
  const adminEmail = process.env.ADMIN_EMAIL?.trim();
  if (!adminEmail) {
    console.log(
      `[Email:DEV] ADMIN_EMAIL not set. Account deleted feedback: reasons=[${params.reasons.join(', ')}] comments="${params.comments ?? ''}"`
    );
    return { sent: false, skipped: true };
  }

  const mappedReasons = params.reasons.map(
    (key) => EXIT_SURVEY_REASON_LABELS[key] ?? key
  );
  const cleanComments = params.comments?.trim() || null;

  const reasonsHtml =
    mappedReasons.length > 0
      ? `<ul style="margin:0 0 18px 0;padding-left:20px;color:#FFFFFF;font-size:15px;line-height:24px;">
          ${mappedReasons.map((r) => `<li><strong>${escapeHtml(r)}</strong></li>`).join('')}
        </ul>`
      : `<p style="margin:0 0 18px 0;font-size:14px;color:#94A3B8;font-style:italic;">No reasons selected.</p>`;

  const commentsHtml = cleanComments
    ? `<div style="margin:0 0 20px 0;padding:14px 16px;background-color:#080B32;border-left:3px solid #FF5A00;border-radius:6px;font-size:14px;line-height:21px;color:#E2E8F0;white-space:pre-wrap;">${escapeHtml(cleanComments)}</div>`
    : `<p style="margin:0 0 20px 0;font-size:14px;color:#94A3B8;font-style:italic;">No additional comments left.</p>`;

  const html = renderBrandedEmail({
    preheader:
      mappedReasons.length > 0
        ? `Account deleted: ${mappedReasons.join(', ')}`
        : 'A Chore Troopers user deleted their account',
    heading: 'Account Deleted Feedback',
    greeting: 'A user just deleted their Chore Troopers account.',
    bodyHtml: `
      <p style="margin:0 0 8px 0;font-size:13px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:#FF5A00;">What could we improve?</p>
      ${reasonsHtml}
      <p style="margin:0 0 8px 0;font-size:13px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:#FF5A00;">Additional Comments</p>
      ${commentsHtml}
      <div style="padding:14px 16px;background-color:#080B32;border:1px solid #1E2659;border-radius:10px;font-size:13px;line-height:20px;color:#CBD5E1;">
        <strong style="color:#FFFFFF;">Anonymized Account Context:</strong><br />
        Account age: <strong>${params.accountAgeDays} day${params.accountAgeDays === 1 ? '' : 's'}</strong> &bull;
        Career XP: <strong>${params.careerXp}</strong> &bull;
        Forts: <strong>${params.fortCount}</strong> &bull;
        Supervised profiles: <strong>${params.supervisedCount}</strong>
      </div>
    `,
    footerNote:
      'Sent automatically when a user deletes their account. Personal identifiers are omitted to respect deletion privacy.',
  });

  const text = [
    'A user just deleted their Chore Troopers account.',
    '',
    `Reasons: ${mappedReasons.length > 0 ? mappedReasons.join(', ') : '(none selected)'}`,
    `Comments: ${cleanComments ?? '(none)'}`,
    '',
    `Context: ${params.accountAgeDays}d old | ${params.careerXp} Career XP | ${params.fortCount} Forts | ${params.supervisedCount} supervised profiles`,
  ].join('\n');

  return sendEmail({
    to: adminEmail,
    subject:
      mappedReasons.length > 0
        ? `[Chore Troopers Exit] ${mappedReasons[0]}`
        : '[Chore Troopers Exit] Account deleted',
    html,
    text,
  });
}
