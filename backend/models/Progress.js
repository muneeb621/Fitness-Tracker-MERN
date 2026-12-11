const mongoose = require('mongoose');

const progressSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    date: {
      type: Date,
      default: Date.now,
      index: true,
    },
    weight: {
      type: Number, // in kg (always stored metric)
      min: 20,
      max: 400,
    },
    bodyFat: {
      type: Number, // percentage
      min: 1,
      max: 70,
    },
    muscleMass: {
      type: Number, // in kg
      min: 5,
      max: 200,
    },
    chest: {
      type: Number, // in cm (always stored metric)
      min: 50,
      max: 260,
    },
    waist: {
      type: Number, // in cm (always stored metric)
      min: 50,
      max: 260,
    },
    hips: {
      type: Number, // in cm (always stored metric)
      min: 50,
      max: 260,
    },
    arms: {
      type: Number, // in cm (always stored metric)
      min: 15,
      max: 80,
    },
    thighs: {
      type: Number, // in cm (always stored metric)
      min: 50,
      max: 260,
    },
    restingHeartRate: {
      type: Number, // in bpm
      min: 30,
      max: 220,
    },
    vo2Max: {
      type: Number, // ml/kg/min
      min: 10,
      max: 90,
    },
    runTime5k: {
      type: Number, // in minutes
      min: 5,
      max: 180,
    },
    benchPress: {
      type: Number, // in kg
      min: 0,
      max: 500,
    },
    squat: {
      type: Number, // in kg
      min: 0,
      max: 700,
    },
    deadlift: {
      type: Number, // in kg
      min: 0,
      max: 700,
    },
    notes: {
      type: String,
      default: '',
    },
    photos: [
      {
        url: {
          type: String,
          required: true,
        },
        date: {
          type: Date,
          default: Date.now,
        },
      },
    ],
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Progress', progressSchema);
