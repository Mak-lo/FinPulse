//import the databsase 
const pool = require('../db');

const addIncome = async(req,res)=>{
    try{
        const {amount,categoryId,description,transactionDate}=req.body;
        //get id of the correctly logged in user
        const userId = req.session.userId;

        //check that all the required info was provided
         if (
            amount === undefined ||
            categoryId === undefined ||
            !transactionDate
        ) {
            return res.status(400).json({
                message: 'Please provide the amount, category and date'
            });
        }

        // Convert amount and category ID into numbers
        const incomeAmount = Number(amount);
        const selectedCategoryId = Number(categoryId);

        // Validate the amount and category ID
        if (
            !Number.isFinite(incomeAmount) ||
            incomeAmount <= 0 ||
            !Number.isInteger(selectedCategoryId) ||
            selectedCategoryId <= 0
        ) {
            return res.status(400).json({
                message: 'Invalid amount or category'
            });
        }
          // Check that the selected category belongs to this user and is an income category
        const categoryResult = await pool.query(
            `SELECT category_id
             FROM categories
             WHERE category_id = $1
             AND user_id = $2
             AND category_type = 'income'`,
            [selectedCategoryId, userId]
        );

        if (categoryResult.rows.length === 0) {
            return res.status(400).json({
                message: 'Invalid income category'
            });
        }

        // Insert the income transaction into the database
        const result = await pool.query(
            `INSERT INTO transactions
             (user_id, category_id, amount, transaction_type, description, transaction_date)
             VALUES ($1, $2, $3, 'income', $4, $5)
             RETURNING transaction_id, user_id, category_id, amount,
                       transaction_type, description, transaction_date, created_at`,
            [
                userId,
                selectedCategoryId,
                incomeAmount,
                description && description.trim() !== '' ? description.trim() : null,
                transactionDate
            ]
        );

        // Send the created income transaction back to the frontend
        return res.status(201).json({
            message: 'Income added successfully',
            transaction: result.rows[0]
        });


    }catch(error){
        console.log(error.message);
        return res.status(500).json({
           message: 'Failed to add income'
        });
    }
};



// Function to add an expense
const addExpense = async (req, res) => {
    try {

        // Get the expense details sent by the frontend
        const { amount, categoryId, description, transactionDate } = req.body;

        // Get the ID of the currently logged-in user
        const userId = req.session.userId;

        // Check that all required information has been provided
        if (
            amount === undefined ||
            categoryId === undefined ||
            !transactionDate
        ) {
            return res.status(400).json({
                message: 'Please provide the amount, category and date'
            });
        }

        // Convert amount and category ID into numbers
        const expenseAmount = Number(amount);
        const selectedCategoryId = Number(categoryId);

        // Validate the amount and category ID
        if (
            !Number.isFinite(expenseAmount) ||
            expenseAmount <= 0 ||
            !Number.isInteger(selectedCategoryId) ||
            selectedCategoryId <= 0
        ) {
            return res.status(400).json({
                message: 'Invalid amount or category'
            });
        }

        // Check that the selected category belongs to this user
        // and is an expense category
        const categoryResult = await pool.query(
            `SELECT category_id
             FROM categories
             WHERE category_id = $1
             AND user_id = $2
             AND category_type = 'expense'`,
            [selectedCategoryId, userId]
        );

        // Stop if the category is invalid
        if (categoryResult.rows.length === 0) {
            return res.status(400).json({
                message: 'Invalid expense category'
            });
        }

        // Insert the expense transaction into the database
        const result = await pool.query(
            `INSERT INTO transactions
             (user_id, category_id, amount, transaction_type, description, transaction_date)
             VALUES ($1, $2, $3, 'expense', $4, $5)
             RETURNING transaction_id, user_id, category_id, amount,
                       transaction_type, description, transaction_date, created_at`,
            [
                userId,
                selectedCategoryId,
                expenseAmount,
                description && description.trim() !== '' ? description.trim() : null,
                transactionDate
            ]
        );

        // Send the newly created expense transaction back
        return res.status(201).json({
            message: 'Expense added successfully',
            transaction: result.rows[0]
        });

    } catch (error) {

        // Log the error for debugging
        console.log(error.message);

        return res.status(500).json({
            message: 'Failed to add expense'
        });
    }
};

// Function to retrieve the logged-in user's transactions
const getTransactions = async (req, res) => {
    try {

        // Get the ID of the currently logged-in user
        const userId = req.session.userId;

        // Retrieve the user's transactions and their category names
        const result = await pool.query(
            `SELECT
                transactions.transaction_id,
                transactions.amount,
                transactions.transaction_type,
                transactions.description,
                transactions.transaction_date,
                transactions.created_at,
                categories.category_name
             FROM transactions
             INNER JOIN categories
                ON transactions.category_id = categories.category_id
             WHERE transactions.user_id = $1
             ORDER BY transactions.transaction_date DESC,
                      transactions.created_at DESC`,
            [userId]
        );

        // Return the retrieved transactions
        return res.status(200).json({
            message: 'Transactions retrieved successfully',
            transactions: result.rows
        });

    } catch (error) {

        // Log the error for debugging
        console.log(error.message);

        return res.status(500).json({
            message: 'Failed to retrieve transactions'
        });
    }
};

// Export the controller function so routes can use it
module.exports = {
    addIncome,
    addExpense,
    getTransactions
};
