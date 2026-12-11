const nodemailer = require('nodemailer');

let transporter = null;

const smtpConfig = () => {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  if (!host || !user || !pass) return null;

  const port = Number(process.env.SMTP_PORT) || 587;
  return {
    host,
    port,
    secure: process.env.SMTP_SECURE === 'true' || port === 465,
    auth: { user, pass },
  };
};

const isMailConfigured = () => Boolean(smtpConfig());

const getTransporter = () => {
  const config = smtpConfig();
  if (!config) return null;
  if (!transporter) transporter = nodemailer.createTransport(config);
  return transporter;
};

const mailFrom = () =>
  process.env.MAIL_FROM || `"FITTRACK" <${process.env.SMTP_USER || 'no-reply@fittrack.app'}>`;

const buildOtpEmail = ({ name, code, expiresInMinutes }) => {
  const firstName = String(name || 'athlete').split(' ')[0];
  const subject = `${code} is your FITTRACK verification code`;

  const text = [
    `Hi ${firstName},`,
    '',
    `Your FITTRACK verification code is ${code}.`,
    `It expires in ${expiresInMinutes} minutes.`,
    '',
    "If you didn't create a FITTRACK account, you can safely ignore this email.",
    '',
    'Train • Track • Transform',
  ].join('\n');

  const html = `<!DOCTYPE html>
<html lang="en">
  <body style="margin:0;padding:0;background:#0b0b0d;font-family:Inter,Arial,sans-serif;color:#f5f5f5;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0b0b0d;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#141518;border:1px solid rgba(212,163,89,0.25);border-radius:16px;padding:32px;">
            <tr>
              <td align="center" style="padding-bottom:8px;">
                <span style="font-size:20px;font-weight:800;letter-spacing:0.18em;color:#d4a359;">FITTRACK</span>
              </td>
            </tr>
            <tr>
              <td align="center" style="padding:8px 0 20px;font-size:13px;letter-spacing:0.18em;color:#a0a4ab;text-transform:uppercase;">
                Verify your email
              </td>
            </tr>
            <tr>
              <td style="font-size:15px;line-height:1.6;color:#f5f5f5;">
                Hi ${firstName},<br /><br />
                Use the code below to finish creating your FITTRACK account.
              </td>
            </tr>
            <tr>
              <td align="center" style="padding:24px 0;">
                <div style="display:inline-block;padding:14px 28px;border:1px solid rgba(212,163,89,0.45);border-radius:12px;background:rgba(212,163,89,0.08);font-size:32px;font-weight:700;letter-spacing:0.35em;color:#d4a359;">
                  ${code}
                </div>
              </td>
            </tr>
            <tr>
              <td style="font-size:13px;line-height:1.6;color:#a0a4ab;">
                This code expires in ${expiresInMinutes} minutes. If you didn't request it, you can safely ignore this email.
              </td>
            </tr>
            <tr>
              <td align="center" style="padding-top:28px;font-size:11px;letter-spacing:0.22em;color:#6f737a;text-transform:uppercase;">
                Train • Track • Transform
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subject, text, html };
};

/**
 * Sends a verification code. Returns { delivered: boolean }.
 * When SMTP is not configured in development the code is logged to the
 * server console so the flow stays testable without credentials.
 */
const sendOtpEmail = async ({ to, name, code, expiresInMinutes }) => {
  const transport = getTransporter();

  if (!transport) {
    if (process.env.NODE_ENV === 'production') {
      const err = new Error(
        'Email delivery is not configured. Set SMTP_HOST, SMTP_USER and SMTP_PASS.'
      );
      err.statusCode = 503;
      err.appCode = 'MAIL_NOT_CONFIGURED';
      throw err;
    }

    if (process.env.NODE_ENV !== 'test') {
      console.log(
        `\n[FITTRACK] SMTP not configured — verification code for ${to}: ${code} (expires in ${expiresInMinutes} min)\n`
      );
    }
    return { delivered: false };
  }

  const { subject, text, html } = buildOtpEmail({ name, code, expiresInMinutes });

  try {
    const info = await transport.sendMail({ from: mailFrom(), to, subject, text, html });
    return { delivered: true, messageId: info.messageId };
  } catch (error) {
    console.error('Failed to send verification email:', error.message);
    const err = new Error('We could not send the verification email. Please try again.');
    err.statusCode = 502;
    err.appCode = 'MAIL_SEND_FAILED';
    throw err;
  }
};

/**
 * Sends a plain notification email. Returns { delivered: boolean }.
 * Silently does nothing when SMTP is not configured.
 */
const sendNotificationEmail = async ({ to, title, message, link }) => {
  const transport = getTransporter();
  if (!transport || !to) return { delivered: false };

  const safeLink = link && link.startsWith('http') ? link : '';
  const text = [title, '', message, safeLink ? `\nOpen FITTRACK: ${safeLink}` : '', '', 'Train • Track • Transform'].join('\n');
  const html = `<!DOCTYPE html>
<html lang="en">
  <body style="margin:0;padding:0;background:#0b0b0d;font-family:Inter,Arial,sans-serif;color:#f5f5f5;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0b0b0d;padding:32px 16px;">
      <tr><td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#141518;border:1px solid rgba(212,163,89,0.25);border-radius:16px;padding:32px;">
          <tr><td align="center" style="padding-bottom:16px;font-size:18px;font-weight:800;letter-spacing:0.18em;color:#d4a359;">FITTRACK</td></tr>
          <tr><td style="font-size:16px;font-weight:600;color:#f5f5f5;padding-bottom:8px;">${title}</td></tr>
          <tr><td style="font-size:14px;line-height:1.6;color:#c9ccd1;">${message}</td></tr>
          ${safeLink ? `<tr><td style="padding-top:20px;"><a href="${safeLink}" style="color:#d4a359;">Open FITTRACK</a></td></tr>` : ''}
          <tr><td align="center" style="padding-top:28px;font-size:11px;letter-spacing:0.22em;color:#6f737a;text-transform:uppercase;">Train • Track • Transform</td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`;

  try {
    const info = await transport.sendMail({ from: mailFrom(), to, subject: title, text, html });
    return { delivered: true, messageId: info.messageId };
  } catch (error) {
    console.error('Failed to send notification email:', error.message);
    return { delivered: false };
  }
};

module.exports = { sendOtpEmail, sendNotificationEmail, isMailConfigured };
