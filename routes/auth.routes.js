const express = require('express');
const { register } = require('../controllers/auth/register.controller.js');
const { login } = require('../controllers/auth/login.controller.js')
const router = express.Router();
router.post('/register', register);
router.post('/login', login);

module.exports = router;
