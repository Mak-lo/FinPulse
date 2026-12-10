const express = require('express');
const router = express.Router();

// Import the category controller
const { getCategories } = require('../controllers/categoryController');

// Import session authentication middleware
const verifySession = require('../middleware/authMiddleware');

// Retrieve categories for the logged-in user
router.get('/', verifySession, getCategories);

module.exports = router;