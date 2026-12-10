
const express = require('express');
const router = express.Router();

// Import the income controller
const { addIncome, addExpense, getTransactions} = require('../controllers/transactionController');

// Import session authentication middleware
const verifySession = require('../middleware/authMiddleware');

// Protect the income endpoint
router.post('/income', verifySession, addIncome);

//protect the expense endpoint 
router.post('/expense',verifySession,addExpense);

// Retrieve the logged-in user's transaction history
router.get('/', verifySession, getTransactions);

module.exports = router;
