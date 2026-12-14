
const express = require('express');
const router = express.Router();

// Import the income controller
const { addIncome, addExpense, getTransactions, updateTransaction, deleteTransaction} = require('../controllers/transactionController');

// Import session authentication middleware
const verifySession = require('../middleware/authMiddleware');


// Protect the income endpoint
router.post('/income', verifySession, addIncome);

//protect the expense endpoint 
router.post('/expense',verifySession,addExpense);

// Retrieve the logged-in user's transaction history
router.get('/', verifySession, getTransactions);

//update existing transaction router
router.put('/:transactionId', verifySession, updateTransaction);
// Delete an existing transaction
router.delete('/:transactionId', verifySession, deleteTransaction);

module.exports = router;
