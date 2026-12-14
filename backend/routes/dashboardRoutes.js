const express = require('express');
const router = express.Router();

// Import the dashboard controller
const { getDashboardSummary } = require('../controllers/dashboardController');

// Import session authentication middleware
const verifySession = require('../middleware/authMiddleware');

// Protect the dashboard summary endpoint
router.get('/summary', verifySession, getDashboardSummary);

// Export the router
module.exports = router;