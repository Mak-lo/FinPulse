const express = require('express');
const router = express.Router();

const {
    getAlerts,
    markAlertRead,
    markAllAlertsRead
} = require('../controllers/alertsController');

const verifySession = require('../middleware/authMiddleware');

// Get all alerts for the logged-in user
router.get('/', verifySession, getAlerts);

// Mark one alert as read
router.patch('/:alertId/read', verifySession, markAlertRead);

// Mark all alerts as read
router.patch('/read-all', verifySession, markAllAlertsRead);

module.exports = router;