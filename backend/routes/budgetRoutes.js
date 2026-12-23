
const express = require('express');
const router = express.Router();

// Import budget controller functions
const {
    createBudget,
    getBudgets,
    getBudgetProgress,
    updateBudget,
    deleteBudget
} = require('../controllers/budgetController');

// Import authentication middleware
const verifySession = require('../middleware/authMiddleware');

// Create a monthly budget
router.post('/', verifySession, createBudget);

// Retrieve all monthly budgets
router.get('/', verifySession, getBudgets);

// Retrieve progress for a specific budget
router.get('/progress/:budgetId', verifySession, getBudgetProgress);

// Update a monthly budget
router.put('/:budgetId', verifySession, updateBudget);

// Delete a monthly budget
router.delete('/:budgetId', verifySession, deleteBudget);

module.exports = router;
