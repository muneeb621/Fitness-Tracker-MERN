const express = require('express');
const router = express.Router();
const {
  getProgress,
  getSummary,
  createProgress,
  updateProgress,
  deleteProgress,
  addPhotos,
  deletePhoto,
} = require('../controllers/progressController');
const { protect } = require('../middleware/authMiddleware');
const upload = require('../middleware/uploadMiddleware');

router.use(protect);

router.route('/').get(getProgress).post(createProgress);
router.get('/summary', getSummary);
router.post('/:id/photos', upload.array('photos', 4), addPhotos);
router.delete('/:id/photos', deletePhoto);
router.route('/:id').put(updateProgress).delete(deleteProgress);

module.exports = router;
