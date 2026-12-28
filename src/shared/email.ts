import { Resend } from 'resend';
import { logger } from './logger';

export interface TransactionalEmailInput {
  readonly to: string;
  readonly subject: string;
  readonly html: string;
  readonly text: string;
}

export interface EmailSendResult {
  readonly delivered: boolean;
  readonly provider: 'resend' | 'log';
  readonly messageId?: string;
}

let cachedResend: Resend | null = null;

export async function sendTransactionalEmail(
  input: TransactionalEmailInput,
): Promise<EmailSendResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM ?? 'orders@eshopier.local';

  if (!apiKey) {
    logger.info('Transactional email recorded (no RESEND_API_KEY)', {
      to: input.to,
      subject: input.subject,
    });
    return { delivered: true, provider: 'log' };
  }

  if (!cachedResend) {
    cachedResend = new Resend(apiKey);
  }

  const response = await cachedResend.emails.send({
    from,
    to: input.to,
    subject: input.subject,
    html: input.html,
    text: input.text,
  });

  if (response.error) {
    logger.error('Resend email failed', {
      to: input.to,
      subject: input.subject,
      error: response.error.message,
    });
    return { delivered: false, provider: 'resend' };
  }

  return {
    delivered: true,
    provider: 'resend',
    ...(response.data?.id ? { messageId: response.data.id } : {}),
  };
}
