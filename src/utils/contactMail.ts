import type { ContactSubmission } from '../types';

export const DEFAULT_PUBLISHER_EMAIL = 'bibookpresspublication@gmail.com';

export function buildContactMailtoUrl(
  recipientEmail: string,
  submission: Pick<ContactSubmission, 'referenceId' | 'fullName' | 'email' | 'subject' | 'message'>,
): string {
  const safeRecipient = recipientEmail.trim() || DEFAULT_PUBLISHER_EMAIL;
  const subject = `[BI Book Inquiry ${submission.referenceId}] ${submission.subject.trim()}`;
  const body = [
    `Reference: ${submission.referenceId}`,
    `From: ${submission.fullName.trim()} (${submission.email.trim()})`,
    '',
    submission.message.trim(),
  ].join('\n');

  const params = new URLSearchParams({ subject, body });
  // URLSearchParams encodes spaces as '+'; mailto clients handle '%20' reliably.
  const queryString = params.toString().replace(/\+/g, '%20');
  return `mailto:${encodeURIComponent(safeRecipient)}?${queryString}`;
}
