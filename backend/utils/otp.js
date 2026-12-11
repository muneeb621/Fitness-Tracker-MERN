const crypto = require('crypto');

const OTP_LENGTH = 6;
const OTP_TTL_MINUTES = Math.max(1, Number(process.env.OTP_TTL_MINUTES) || 10);
const OTP_MAX_ATTEMPTS = Math.max(1, Number(process.env.OTP_MAX_ATTEMPTS) || 5);
const OTP_RESEND_COOLDOWN_SECONDS = Math.max(
  0,
  Number(process.env.OTP_RESEND_COOLDOWN_SECONDS) || 60
);

// Cryptographically secure numeric code, zero-padded (e.g. "004281").
const generateOtp = () =>
  crypto
    .randomInt(0, 10 ** OTP_LENGTH)
    .toString()
    .padStart(OTP_LENGTH, '0');

// Store only a keyed hash so a database leak does not expose usable codes.
const hashOtp = (code, email) =>
  crypto
    .createHmac('sha256', process.env.OTP_SECRET || process.env.JWT_SECRET || 'fittrack-dev-otp-secret')
    .update(`${String(email).toLowerCase()}:${code}`)
    .digest('hex');

const otpMatches = (code, email, storedHash) => {
  if (!storedHash) return false;
  const candidate = Buffer.from(hashOtp(code, email), 'hex');
  const stored = Buffer.from(storedHash, 'hex');
  return candidate.length === stored.length && crypto.timingSafeEqual(candidate, stored);
};

const otpExpiry = () => new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000);

const cooldownRemaining = (lastSentAt) => {
  if (!lastSentAt) return 0;
  const elapsed = (Date.now() - new Date(lastSentAt).getTime()) / 1000;
  return Math.max(0, Math.ceil(OTP_RESEND_COOLDOWN_SECONDS - elapsed));
};

module.exports = {
  OTP_LENGTH,
  OTP_TTL_MINUTES,
  OTP_MAX_ATTEMPTS,
  OTP_RESEND_COOLDOWN_SECONDS,
  generateOtp,
  hashOtp,
  otpMatches,
  otpExpiry,
  cooldownRemaining,
};
