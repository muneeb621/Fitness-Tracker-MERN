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

// Prefer HTTPS email APIs (required on hosts that block outbound SMTP, e.g. Railway Hobby)
const mailProvider = () => {
  if (process.env.BREVO_API_KEY) {
    return { name: 'brevo', apiKey: process.env.BREVO_API_KEY };
  }
  if (process.env.RESEND_API_KEY) {
    return { name: 'resend', apiKey: process.env.RESEND_API_KEY };
  }
  const smtp = smtpConfig();
  return smtp ? { name: 'smtp', config: smtp } : null;
};

const isMailConfigured = () => Boolean(mailProvider());

const getTransporter = () => {
  const config = smtpConfig();
  if (!config) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      ...config,
      connectionTimeout: 15000,
      greetingTimeout: 15000,
      socketTimeout: 20000,
    });
  }
  return transporter;
};

const mailFrom = () =>
  process.env.MAIL_FROM ||
  `"FITTRACK" <${process.env.SMTP_USER || process.env.MAIL_FROM_EMAIL || 'no-reply@fittrack.app'}>`;

const parseFrom = () => {
  const raw = mailFrom();
  const match = raw.match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/);
  if (match) {
    return { name: match[1].trim() || 'FITTRACK', email: match[2].trim() };
  }
  return { name: 'FITTRACK', email: raw.trim() };
};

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

const readJson = async (res) => {
  try {
    return await res.json();
  } catch {
    return {};
  }
};

const sendMail = async ({ to, subject, text, html }) => {
  const provider = mailProvider();
  if (!provider) throw new Error('No email provider configured');

  if (provider.name === 'brevo') {
    const sender = parseFrom();
    const url = process.env.BREVO_API_URL || 'https://api.brevo.com/v3/smtp/email';
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'api-key': provider.apiKey,
        'content-type': 'application/json',
        accept: 'application/json',
      },
      body: JSON.stringify({
        sender: { name: sender.name, email: sender.email },
        to: [{ email: to }],
        subject,
        htmlContent: html,
        textContent: text,
      }),
      signal: AbortSignal.timeout(15000),
    });
    const data = await readJson(res);
    if (!res.ok) {
      throw new Error(`Brevo API ${res.status}: ${data.message || data.code || res.statusText}`);
    }
    return { messageId: data.messageId || data.messageIds?.[0] || '' };
  }

  if (provider.name === 'resend') {
    const url = process.env.RESEND_API_URL || 'https://api.resend.com/emails';
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${provider.apiKey}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ from: mailFrom(), to: [to], subject, text, html }),
      signal: AbortSignal.timeout(15000),
    });
    const data = await readJson(res);
    if (!res.ok) {
      throw new Error(`Resend API ${res.status}: ${data.message || res.statusText}`);
    }
    return { messageId: data.id || '' };
  }

  const transport = getTransporter();
  const info = await transport.sendMail({ from: mailFrom(), to, subject, text, html });
  return { messageId: info.messageId };
};

/**
 * Sends a verification code. Returns { delivered: boolean }.
 * When no email provider is configured in development the code is logged to the
 * server console so the flow stays testable without credentials.
 */
const sendOtpEmail = async ({ to, name, code, expiresInMinutes }) => {
  if (!isMailConfigured()) {
    if (process.env.NODE_ENV === 'production') {
      const err = new Error(
        'Email delivery is not configured. Set BREVO_API_KEY (or RESEND_API_KEY / SMTP_HOST, SMTP_USER and SMTP_PASS).'
      );
      err.statusCode = 503;
      err.appCode = 'MAIL_NOT_CONFIGURED';
      throw err;
    }

    if (process.env.NODE_ENV !== 'test') {
      console.log(
        `\n[FITTRACK] Email not configured — verification code for ${to}: ${code} (expires in ${expiresInMinutes} min)\n`
      );
    }
    return { delivered: false };
  }

  const { subject, text, html } = buildOtpEmail({ name, code, expiresInMinutes });

  try {
    const info = await sendMail({ to, subject, text, html });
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
 * Silently does nothing when email delivery is not configured.
 */
const sendNotificationEmail = async ({ to, title, message, link }) => {
  if (!isMailConfigured() || !to) return { delivered: false };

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
    const info = await sendMail({ to, subject: title, text, html });
    return { delivered: true, messageId: info.messageId };
  } catch (error) {
    console.error('Failed to send notification email:', error.message);
    return { delivered: false };
  }
};

module.exports = { sendOtpEmail, sendNotificationEmail, isMailConfigured };
