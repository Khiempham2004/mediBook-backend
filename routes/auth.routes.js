const express = require('express');
const { register } = require('../controllers/auth/register.controller.js');
const { login } = require('../controllers/auth/login.controller.js')
const { refresh } = require('../controllers/auth/refresh.controller.js');
const router = express.Router();
router.post('/register', register);
router.post('/login', login);
router.post('/refresh', refresh);

module.exports = router;
