const mongoose = require('mongoose');

const nutritionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: [true, 'Meal name is required'], trim: true, maxlength: 80 },
    mealType: {
      type: String,
      enum: ['breakfast', 'lunch', 'dinner', 'snack'],
      default: 'snack',
    },
    date: { type: Date, required: true, default: Date.now },
    servings: { type: Number, min: 0.1, max: 20, default: 1 },
    calories: { type: Number, required: true, min: 0, max: 10000 },
    protein: { type: Number, min: 0, max: 1000, default: 0 },
    carbs: { type: Number, min: 0, max: 2000, default: 0 },
    fats: { type: Number, min: 0, max: 1000, default: 0 },
    notes: { type: String, maxlength: 300, default: '' },
  },
  { timestamps: true }
);

nutritionSchema.index({ user: 1, date: -1 });

module.exports = mongoose.model('Nutrition', nutritionSchema);
