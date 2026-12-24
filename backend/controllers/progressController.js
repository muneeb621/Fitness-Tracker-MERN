const Progress = require('../models/Progress');
const asyncHandler = require('../utils/asyncHandler');
const notify = require('../utils/notify');
const { syncAchievements } = require('../utils/achievements');
const fs = require('fs');
const path = require('path');
const { uploadsDir } = require('../config/paths');

// Resolve a stored /uploads/<file> URL to a path inside the uploads directory.
const photoFilePath = (url) =>
  path.join(uploadsDir, path.basename(String(url || '').split('?')[0]));

// @desc List progress entries
// @route GET /api/progress
const getProgress = asyncHandler(async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 60, 200);
  const entries = await Progress.find({ user: req.user._id }).sort({ date: -1 }).limit(limit);
  res.json(entries);
});

// @desc Progress summary + chart data
// @route GET /api/progress/summary
const getSummary = asyncHandler(async (req, res) => {
  const entries = await Progress.find({ user: req.user._id }).sort({ date: 1 });

  const latest = entries[entries.length - 1] || null;
  const first = entries[0] || null;
  const change = (key) => {
    if (!latest || !first || latest[key] == null || first[key] == null) return null;
    return Number((latest[key] - first[key]).toFixed(1));
  };

  const chart = entries
    .filter((e) => e.weight != null && e.date instanceof Date)
    .map((e) => ({
      date: e.date.toISOString().slice(0, 10),
      weight: e.weight,
      bodyFat: e.bodyFat ?? null,
      runTime5k: e.runTime5k ?? null,
      benchPress: e.benchPress ?? null,
    }));

  res.json({
    latest,
    first,
    totalEntries: entries.length,
    change: {
      weight: change('weight'),
      bodyFat: change('bodyFat'),
      waist: change('waist'),
      chest: change('chest'),
      arms: change('arms'),
      restingHeartRate: change('restingHeartRate'),
      vo2Max: change('vo2Max'),
      runTime5k: change('runTime5k'),
      benchPress: change('benchPress'),
      squat: change('squat'),
      deadlift: change('deadlift'),
    },
    performance: latest
      ? {
          restingHeartRate: latest.restingHeartRate ?? null,
          vo2Max: latest.vo2Max ?? null,
          runTime5k: latest.runTime5k ?? null,
          benchPress: latest.benchPress ?? null,
          squat: latest.squat ?? null,
          deadlift: latest.deadlift ?? null,
        }
      : null,
    chart,
  });
});

// @desc Create progress entry
// @route POST /api/progress
const createProgress = asyncHandler(async (req, res) => {
  const {
    date,
    weight,
    bodyFat,
    muscleMass,
    chest,
    waist,
    hips,
    arms,
    thighs,
    restingHeartRate,
    vo2Max,
    runTime5k,
    benchPress,
    squat,
    deadlift,
    notes,
    photos,
  } = req.body;

  const hasMeasurement = [
    weight,
    bodyFat,
    waist,
    chest,
    restingHeartRate,
    vo2Max,
    runTime5k,
    benchPress,
    squat,
    deadlift,
  ].some((value) => value != null && value !== '');

  if (!hasMeasurement) {
    res.status(400);
    throw new Error('Add at least one body measurement or performance metric');
  }

  const photoUrls = Array.isArray(photos) ? photos : [];

  const entry = await Progress.create({
    user: req.user._id,
    date: date || Date.now(),
    weight,
    bodyFat,
    muscleMass,
    chest,
    waist,
    hips,
    arms,
    thighs,
    restingHeartRate,
    vo2Max,
    runTime5k,
    benchPress,
    squat,
    deadlift,
    notes,
    photos: photoUrls,
  });

  await notify(req.user._id, {
    title: 'Progress logged',
    message: `New check-in recorded${weight ? ` at ${weight} kg` : ''}. Small steps, big results.`,
    type: 'progress',
    link: '/progress',
  });

  await syncAchievements(req.user._id);

  res.status(201).json(entry);
});

// @desc Update progress entry
// @route PUT /api/progress/:id
const updateProgress = asyncHandler(async (req, res) => {
  const entry = await Progress.findOne({ _id: req.params.id, user: req.user._id });
  if (!entry) {
    res.status(404);
    throw new Error('Progress entry not found');
  }
  [
    'date',
    'weight',
    'bodyFat',
    'muscleMass',
    'chest',
    'waist',
    'hips',
    'arms',
    'thighs',
    'restingHeartRate',
    'vo2Max',
    'runTime5k',
    'benchPress',
    'squat',
    'deadlift',
    'notes',
  ].forEach((f) => {
    if (req.body[f] !== undefined) entry[f] = req.body[f];
  });
  await entry.save();
  res.json(entry);
});

// @desc Delete progress entry
// @route DELETE /api/progress/:id
const deleteProgress = asyncHandler(async (req, res) => {
  const entry = await Progress.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!entry) {
    res.status(404);
    throw new Error('Progress entry not found');
  }

  // Remove any uploaded progress photos from disk
  (entry.photos || []).forEach((url) => {
    try {
      fs.unlinkSync(photoFilePath(url));
    } catch {
      /* file already gone */
    }
  });

  res.json({ message: 'Progress entry deleted', id: req.params.id });
});

// @desc Add progress photos
// @route POST /api/progress/:id/photos
const addPhotos = asyncHandler(async (req, res) => {
  const entry = await Progress.findOne({ _id: req.params.id, user: req.user._id });
  if (!entry) {
    res.status(404);
    throw new Error('Progress entry not found');
  }

  const urls = (req.files || []).map((file) => `/uploads/${file.filename}`);
  if (urls.length === 0) {
    res.status(400);
    throw new Error('Choose at least one image to upload');
  }

  entry.photos = [...(entry.photos || []), ...urls].slice(-12);
  await entry.save();
  res.json(entry);
});

// @desc Remove a progress photo
// @route DELETE /api/progress/:id/photos
const deletePhoto = asyncHandler(async (req, res) => {
  const entry = await Progress.findOne({ _id: req.params.id, user: req.user._id });
  if (!entry) {
    res.status(404);
    throw new Error('Progress entry not found');
  }

  const { url } = req.body;
  if (!url) {
    res.status(400);
    throw new Error('Photo url is required');
  }

  entry.photos = (entry.photos || []).filter((photo) => photo !== url);
  await entry.save();

  try {
    fs.unlinkSync(photoFilePath(url));
  } catch {
    /* file already gone */
  }

  res.json(entry);
});

module.exports = {
  getProgress,
  getSummary,
  createProgress,
  updateProgress,
  deleteProgress,
  addPhotos,
  deletePhoto,
};
