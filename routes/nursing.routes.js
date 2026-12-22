const express = require('express');
const { verifyToken, authorize } = require('../middleware/authorize.middleware');
const controller = require('../controllers/nursing/nursing.controller');
const router = express.Router();

router.use(verifyToken, authorize('nurse'));
router.get('/tasks', controller.getTasks);
router.post('/appointments/:appointmentId/care', controller.addCareNote);
module.exports = router;
