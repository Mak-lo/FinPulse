
const express = require('express');
const router = express.Router();

// Import savings controller functions
const {
    createGoal,
    getGoals,
    addContribution,
    getGoalProgress
} = require('../controllers/savingsController');

// Import session authentication middleware
const verifySession = require('../middleware/authMiddleware');

// Create a savings goal
router.post('/', verifySession, createGoal);

// Retrieve all savings goals
router.get('/', verifySession, getGoals);

// Add a contribution to a goal
router.post('/:goalId/contributions', verifySession, addContribution);

// Retrieve savings goal progress
router.get('/:goalId/progress', verifySession, getGoalProgress);

module.exports = router;
