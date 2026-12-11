const WorkoutRoutine = require('../models/WorkoutRoutine');
const asyncHandler = require('../utils/asyncHandler');

const normalizeTags = (tags) => {
  const list = Array.isArray(tags) ? tags : String(tags || '').split(',');
  return [...new Set(list.map((tag) => String(tag).trim().toLowerCase()).filter(Boolean))].slice(0, 10);
};

const normalizeExercises = (exercises) =>
  (Array.isArray(exercises) ? exercises : [])
    .filter((exercise) => exercise && String(exercise.name || '').trim())
    .map((exercise) => ({
      name: String(exercise.name).trim(),
      sets: Number(exercise.sets) || 0,
      reps: Number(exercise.reps) || 0,
      weight: Number(exercise.weight) || 0,
      distance: Number(exercise.distance) || 0,
      duration: Number(exercise.duration) || 0,
    }));

// @desc List workout routines
// @route GET /api/routines
const getRoutines = asyncHandler(async (req, res) => {
  const routines = await WorkoutRoutine.find({ user: req.user._id }).sort({ createdAt: -1 });
  res.json(routines);
});

// @desc Create a workout routine
// @route POST /api/routines
const createRoutine = asyncHandler(async (req, res) => {
  const { name, type, notes, tags, exercises } = req.body;
  if (!name || !String(name).trim()) {
    res.status(400);
    throw new Error('Routine name is required');
  }

  const routine = await WorkoutRoutine.create({
    user: req.user._id,
    name: String(name).trim(),
    type,
    notes,
    tags: normalizeTags(tags),
    exercises: normalizeExercises(exercises),
  });

  res.status(201).json(routine);
});

// @desc Update a workout routine
// @route PUT /api/routines/:id
const updateRoutine = asyncHandler(async (req, res) => {
  const routine = await WorkoutRoutine.findOne({ _id: req.params.id, user: req.user._id });
  if (!routine) {
    res.status(404);
    throw new Error('Routine not found');
  }

  ['name', 'type', 'notes'].forEach((field) => {
    if (req.body[field] !== undefined) routine[field] = req.body[field];
  });
  if (req.body.tags !== undefined) routine.tags = normalizeTags(req.body.tags);
  if (req.body.exercises !== undefined) routine.exercises = normalizeExercises(req.body.exercises);

  await routine.save();
  res.json(routine);
});

// @desc Delete a workout routine
// @route DELETE /api/routines/:id
const deleteRoutine = asyncHandler(async (req, res) => {
  const routine = await WorkoutRoutine.findOneAndDelete({
    _id: req.params.id,
    user: req.user._id,
  });
  if (!routine) {
    res.status(404);
    throw new Error('Routine not found');
  }
  res.json({ message: 'Routine deleted', id: req.params.id });
});

module.exports = { getRoutines, createRoutine, updateRoutine, deleteRoutine };
