const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const generateToken = require('../utils/generateToken');
const notify = require('../utils/notify');
const { isMailConfigured, sendOtpEmail } = require('../utils/mailer');
const {
  OTP_TTL_MINUTES,
  OTP_MAX_ATTEMPTS,
  OTP_RESEND_COOLDOWN_SECONDS,
  generateOtp,
  hashOtp,
  otpMatches,
  otpExpiry,
  cooldownRemaining,
} = require('../utils/otp');

const emailRe = /^\S+@\S+\.\S+$/;

const fail = (res, status, message, appCode) => {
  res.status(status);
  const error = new Error(message);
  if (appCode) error.appCode = appCode;
  throw error;
};

// Only expose the code through the API when there is no way to email it.
const allowDevCode = () => process.env.NODE_ENV !== 'production' && !isMailConfigured();

const otpFields = (code, email) => ({
  otpHash: hashOtp(code, email),
  otpExpiresAt: otpExpiry(),
  otpAttempts: 0,
  otpLastSentAt: new Date(),
});

const verificationPayload = (user, devCode) => ({
  requiresVerification: true,
  email: user.email,
  message: `We sent a 6-digit verification code to ${user.email}.`,
  expiresInMinutes: OTP_TTL_MINUTES,
  resendAfterSeconds: OTP_RESEND_COOLDOWN_SECONDS,
  ...(devCode ? { devCode } : {}),
});

const deliverOtp = async (user, code) => {
  try {
    await sendOtpEmail({
      to: user.email,
      name: user.name,
      code,
      expiresInMinutes: OTP_TTL_MINUTES,
    });
  } catch (error) {
    // Let the user retry immediately after a delivery failure.
    await User.updateOne({ _id: user._id }, { $set: { otpLastSentAt: null } }).catch(() => {});
    throw error;
  }
};

// @desc Register user (sends an email verification code)
// @route POST /api/auth/register
const register = asyncHandler(async (req, res) => {
  const { name, username, email, password, goal, weight, height, age, consentGiven } = req.body;

  if (!name || !username || !email || !password) {
    fail(res, 400, 'Name, username, email and password are required');
  }
  if (!emailRe.test(email)) {
    fail(res, 400, 'Please provide a valid email');
  }
  if (password.length < 8) {
    fail(res, 400, 'Password must be at least 8 characters');
  }

  const normalizedUsername = String(username).trim().toLowerCase();
  if (!/^[a-z0-9_]{3,30}$/.test(normalizedUsername)) {
    fail(res, 400, 'Username must be 3-30 characters using letters, numbers and underscores');
  }

  // Informed consent is mandatory (GDPR)
  const consent = consentGiven === true || req.body.consent === true;
  if (!consent) {
    fail(res, 400, 'Informed consent is required to create an account');
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const [emailOwner, usernameOwner] = await Promise.all([
    User.findOne({ email: normalizedEmail }),
    User.findOne({ username: normalizedUsername }),
  ]);

  if (usernameOwner && (!emailOwner || usernameOwner._id.toString() !== emailOwner._id.toString())) {
    fail(res, 400, 'That username is already taken');
  }

  const exists = emailOwner;

  if (exists) {
    if (exists.emailVerified) {
      fail(res, 400, 'An account with that email already exists. Please sign in.');
    }

    // Unverified account: resend a fresh code instead of dead-ending the user.
    const wait = cooldownRemaining(exists.otpLastSentAt);
    if (wait > 0) {
      fail(res, 429, `Please wait ${wait}s before requesting another code.`);
    }

    const code = generateOtp();
    await User.updateOne(
      { _id: exists._id },
      { $set: { name, username: normalizedUsername, ...otpFields(code, exists.email) } }
    );
    await deliverOtp(exists, code);

    return res.status(200).json(verificationPayload(exists, allowDevCode() ? code : null));
  }

  const code = generateOtp();
  const user = await User.create({
    name,
    username: normalizedUsername,
    email: normalizedEmail,
    password,
    goal: goal || 'maintain',
    weight: weight || undefined,
    height: height || undefined,
    age: age || undefined,
    consentGiven: true,
    consentDate: new Date(),
    emailVerified: false,
    ...otpFields(code, normalizedEmail),
  });

  await deliverOtp(user, code);

  res.status(201).json(verificationPayload(user, allowDevCode() ? code : null));
});

// @desc Verify email with the OTP sent on registration
// @route POST /api/auth/verify-otp
const verifyOtp = asyncHandler(async (req, res) => {
  const { email, otp } = req.body;
  if (!email || !otp) {
    fail(res, 400, 'Email and verification code are required');
  }
  if (!emailRe.test(email)) {
    fail(res, 400, 'Please provide a valid email');
  }

  const code = String(otp).replace(/\s/g, '');
  if (!/^\d{6}$/.test(code)) {
    fail(res, 400, 'Enter the 6-digit code from your email', 'OTP_INVALID');
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail }).select('+otpHash');

  if (!user) {
    fail(res, 400, 'Invalid or expired verification code', 'OTP_INVALID');
  }
  if (user.emailVerified) {
    fail(res, 400, 'This email is already verified. Please sign in.', 'ALREADY_VERIFIED');
  }
  if (!user.otpHash || !user.otpExpiresAt || user.otpExpiresAt.getTime() < Date.now()) {
    fail(res, 400, 'This verification code has expired. Request a new one.', 'OTP_EXPIRED');
  }
  if (user.otpAttempts >= OTP_MAX_ATTEMPTS) {
    await User.updateOne(
      { _id: user._id },
      { $set: { otpHash: null, otpExpiresAt: null, otpAttempts: 0 } }
    );
    fail(res, 429, 'Too many incorrect attempts. Request a new code.', 'OTP_LOCKED');
  }

  if (!otpMatches(code, user.email, user.otpHash)) {
    const attempts = user.otpAttempts + 1;
    const remaining = Math.max(0, OTP_MAX_ATTEMPTS - attempts);

    if (remaining === 0) {
      await User.updateOne(
        { _id: user._id },
        { $set: { otpHash: null, otpExpiresAt: null, otpAttempts: 0 } }
      );
      fail(res, 429, 'Too many incorrect attempts. Request a new code.', 'OTP_LOCKED');
    }

    await User.updateOne({ _id: user._id }, { $set: { otpAttempts: attempts } });
    fail(
      res,
      400,
      `Incorrect code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`,
      'OTP_INVALID'
    );
  }

  const verified = await User.findByIdAndUpdate(
    user._id,
    {
      $set: { emailVerified: true, emailVerifiedAt: new Date(), otpAttempts: 0 },
      $unset: { otpHash: '', otpExpiresAt: '', otpLastSentAt: '' },
    },
    { returnDocument: 'after' }
  );

  await notify(verified._id, {
    title: 'Welcome to FITTRACK',
    message: 'Your journey starts now. Log your first workout and start building momentum.',
    type: 'system',
    link: '/workouts',
  });

  res.json({ token: generateToken(verified._id), user: verified.toPublic() });
});

// @desc Resend the email verification code
// @route POST /api/auth/resend-otp
const resendOtp = asyncHandler(async (req, res) => {
  const { email } = req.body;
  if (!email) {
    fail(res, 400, 'Email is required');
  }
  if (!emailRe.test(email)) {
    fail(res, 400, 'Please provide a valid email');
  }

  const user = await User.findOne({ email: String(email).trim().toLowerCase() });
  if (!user) {
    fail(res, 404, 'No account found with that email. Please register first.', 'ACCOUNT_NOT_FOUND');
  }
  if (user.emailVerified) {
    fail(res, 400, 'This email is already verified. Please sign in.', 'ALREADY_VERIFIED');
  }

  const wait = cooldownRemaining(user.otpLastSentAt);
  if (wait > 0) {
    fail(res, 429, `Please wait ${wait}s before requesting another code.`);
  }

  const code = generateOtp();
  await User.updateOne({ _id: user._id }, { $set: otpFields(code, user.email) });
  await deliverOtp(user, code);

  res.json(verificationPayload(user, allowDevCode() ? code : null));
});

// @desc Login user
// @route POST /api/auth/login
const login = asyncHandler(async (req, res) => {
  const { email, identifier, password } = req.body;
  const loginId = String(identifier || email || '').trim().toLowerCase();
  if (!loginId || !password) {
    res.status(400);
    throw new Error('Email/username and password are required');
  }

  // Emails always contain "@"; anything else is treated as a username.
  const query = loginId.includes('@') ? { email: loginId } : { username: loginId };
  const user = await User.findOne(query).select('+password');
  if (!user || !(await user.matchPassword(password))) {
    res.status(401);
    throw new Error('Invalid email/username or password');
  }

  if (!user.emailVerified) {
    fail(
      res,
      403,
      'Please verify your email address before signing in. Check your inbox for the code.',
      'EMAIL_NOT_VERIFIED'
    );
  }

  res.json({ token: generateToken(user._id), user: user.toPublic() });
});

// @desc Get current user
// @route GET /api/auth/me
const getMe = asyncHandler(async (req, res) => {
  res.json({ user: req.user.toPublic() });
});

// @desc Update profile
// @route PUT /api/auth/profile
const updateProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  const fields = ['name', 'age', 'gender', 'height', 'weight', 'goal', 'activityLevel'];

  fields.forEach((field) => {
    if (req.body[field] !== undefined && req.body[field] !== '') {
      user[field] = req.body[field];
    }
  });

  if (req.body.username !== undefined && req.body.username !== '') {
    const normalizedUsername = String(req.body.username).trim().toLowerCase();
    if (!/^[a-z0-9_]{3,30}$/.test(normalizedUsername)) {
      fail(res, 400, 'Username must be 3-30 characters using letters, numbers and underscores');
    }
    if (normalizedUsername !== user.username) {
      const taken = await User.findOne({ username: normalizedUsername, _id: { $ne: user._id } });
      if (taken) {
        fail(res, 400, 'That username is already taken');
      }
      user.username = normalizedUsername;
    }
  }

  // Changing the email requires proving ownership of the new address.
  let pendingEmail = null;
  let otpCode = null;

  if (req.body.email !== undefined && req.body.email !== '') {
    const normalizedEmail = String(req.body.email).trim().toLowerCase();
    if (normalizedEmail !== user.email) {
      const taken = await User.findOne({ email: normalizedEmail, _id: { $ne: user._id } });
      if (taken) {
        fail(res, 400, 'That email is already in use');
      }

      // Send before saving so a delivery failure leaves the profile untouched.
      otpCode = generateOtp();
      await sendOtpEmail({
        to: normalizedEmail,
        name: user.name,
        code: otpCode,
        expiresInMinutes: OTP_TTL_MINUTES,
      });

      user.email = normalizedEmail;
      user.emailVerified = false;
      user.emailVerifiedAt = null;
      Object.assign(user, otpFields(otpCode, normalizedEmail));
      pendingEmail = normalizedEmail;
    }
  }

  if (req.body.dailyGoals && typeof req.body.dailyGoals === 'object') {
    user.dailyGoals = { ...user.dailyGoals.toObject?.() ?? user.dailyGoals, ...req.body.dailyGoals };
  }

  await user.save();

  if (pendingEmail) {
    return res.json({
      user: user.toPublic(),
      requiresVerification: true,
      email: pendingEmail,
      message: `We sent a 6-digit verification code to ${pendingEmail}.`,
      expiresInMinutes: OTP_TTL_MINUTES,
      resendAfterSeconds: OTP_RESEND_COOLDOWN_SECONDS,
      ...(allowDevCode() ? { devCode: otpCode } : {}),
    });
  }

  res.json({ user: user.toPublic() });
});

// @desc Update preferences
// @route PUT /api/auth/preferences
const updatePreferences = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  user.preferences = { ...user.preferences.toObject?.() ?? user.preferences, ...req.body };
  await user.save();
  res.json({ user: user.toPublic() });
});

// @desc Change password
// @route PUT /api/auth/password
const updatePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword) {
    res.status(400);
    throw new Error('Current and new password are required');
  }
  if (newPassword.length < 8) {
    res.status(400);
    throw new Error('New password must be at least 8 characters');
  }

  const user = await User.findById(req.user._id).select('+password');
  if (!(await user.matchPassword(currentPassword))) {
    res.status(401);
    throw new Error('Current password is incorrect');
  }

  user.password = newPassword;
  await user.save();
  res.json({ message: 'Password updated successfully' });
});

// @desc Upload avatar
// @route POST /api/auth/avatar
const uploadAvatar = asyncHandler(async (req, res) => {
  if (!req.file) {
    res.status(400);
    throw new Error('Please upload an image');
  }
  const user = await User.findById(req.user._id);
  user.avatar = `/uploads/${req.file.filename}`;
  await user.save();
  res.json({ user: user.toPublic() });
});

module.exports = {
  register,
  verifyOtp,
  resendOtp,
  login,
  getMe,
  updateProfile,
  updatePreferences,
  updatePassword,
  uploadAvatar,
};
