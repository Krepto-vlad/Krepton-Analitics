import { existsSync } from 'node:fs';
import { EMAIL_LOGO_ALT_TEXT, EMAIL_LOGO_CID, EMAIL_LOGO_FILE_NAME } from '../../../constants.js';
import {
  sendEmailVerificationLink,
  sendGoogleOnlySignInHint,
  sendPasswordResetLink,
} from '../../../services/emailService.js';

const mockSendMail = jest.fn().mockResolvedValue(undefined);

jest.mock('nodemailer', () => ({
  __esModule: true,
  default: {
    createTransport: () => ({
      sendMail: (...args: unknown[]) => mockSendMail(...args),
    }),
  },
}));

jest.mock('../../../config/env.js', () => ({
  env: {
    smtpHost: 'smtp.test',
    smtpPort: 587,
    smtpUser: 'mailer@test',
    smtpPassword: 'secret',
    smtpFrom: 'Krepton Analytics <noreply@test>',
    frontendUrl: 'https://www.kreptonanalytics.com',
  },
  isSmtpConfigured: true,
}));

describe('emailService', () => {
  beforeEach(() => {
    mockSendMail.mockClear();
  });

  it('embeds the logo in the verification email', async () => {
    await sendEmailVerificationLink('person@example.com', 'verify-token');

    expect(mockSendMail).toHaveBeenCalledTimes(1);
    const message = mockSendMail.mock.calls[0][0] as {
      html: string;
      attachments: { cid: string; filename: string; path: string }[];
    };

    expect(message.html).toContain(`cid:${EMAIL_LOGO_CID}`);
    expect(message.html).toContain(`alt="${EMAIL_LOGO_ALT_TEXT}"`);
    expect(message.html).toContain('Verify email');
    expect(message.attachments).toEqual([
      expect.objectContaining({
        cid: EMAIL_LOGO_CID,
        filename: EMAIL_LOGO_FILE_NAME,
        path: expect.stringContaining(EMAIL_LOGO_FILE_NAME),
      }),
    ]);
    expect(existsSync(message.attachments[0].path)).toBe(true);
  });

  it('embeds the same logo in the password reset and Google hint emails', async () => {
    await sendPasswordResetLink('person@example.com', 'reset-token');
    await sendGoogleOnlySignInHint('person@example.com');

    for (const call of mockSendMail.mock.calls) {
      const message = call[0] as { html: string };
      expect(message.html).toContain(`cid:${EMAIL_LOGO_CID}`);
    }
  });
});
