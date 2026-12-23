//import the databsase 
const pool = require('../db');

// Check whether an expense has triggered a budget alert
const checkBudgetAlerts = async (userId, categoryId, transactionDate, expenseAmount) => {
    try {
        // Find the user's budget for the month of the expense
        const budgetResult = await pool.query(
            `SELECT budget_id, budget_month, total_limit
             FROM budgets
             WHERE user_id = $1
             AND budget_month >= DATE_TRUNC('month', $2::date)::date
             AND budget_month < (DATE_TRUNC('month', $2::date) + INTERVAL '1 month')::date`,
            [userId, transactionDate]
        );

        for (const budget of budgetResult.rows) {
            // Calculate total expenses for this budget month
            const spendingResult = await pool.query(
                `SELECT COALESCE(SUM(amount), 0) AS total_spent
                 FROM transactions
                 WHERE user_id = $1
                 AND transaction_type = 'expense'
                 AND transaction_date >= DATE_TRUNC('month', $2::date)::date
                 AND transaction_date < (DATE_TRUNC('month', $2::date) + INTERVAL '1 month')::date`,
                [userId, transactionDate]
            );

            const currentSpent = Number(spendingResult.rows[0].total_spent);
            const previousSpent = currentSpent - expenseAmount;
            const budgetLimit = Number(budget.total_limit);

            // Check whether the overall budget crossed a warning threshold
            let alertType = null;
            let message = null;

            if (previousSpent < budgetLimit && currentSpent >= budgetLimit) {
                alertType = 'budget_exceeded';
                message = 'You have reached or exceeded your monthly budget limit.';
            } else if (
                previousSpent < budgetLimit * 0.8 &&
                currentSpent >= budgetLimit * 0.8
            ) {
                alertType = 'budget_warning';
                message = 'You have used at least 80% of your monthly budget.';
            }

            if (alertType) {
                await pool.query(
                    `INSERT INTO alerts (user_id, alert_type, message)
                     VALUES ($1, $2, $3)`,
                    [userId, alertType, message]
                );
            }

            // Check whether this expense crossed its category budget limit
            const categoryBudgetResult = await pool.query(
                `SELECT cb.limit_amount, c.category_name
                 FROM category_budgets cb
                 INNER JOIN categories c
                    ON cb.category_id = c.category_id
                 WHERE cb.budget_id = $1
                 AND cb.category_id = $2`,
                [budget.budget_id, categoryId]
            );

            if (categoryBudgetResult.rows.length > 0) {
                const categoryBudget = categoryBudgetResult.rows[0];

                const categorySpendingResult = await pool.query(
                    `SELECT COALESCE(SUM(amount), 0) AS total_spent
                     FROM transactions
                     WHERE user_id = $1
                     AND category_id = $2
                     AND transaction_type = 'expense'
                     AND transaction_date >= DATE_TRUNC('month', $3::date)::date
                     AND transaction_date < (DATE_TRUNC('month', $3::date) + INTERVAL '1 month')::date`,
                    [userId, categoryId, transactionDate]
                );

                const categorySpent = Number(categorySpendingResult.rows[0].total_spent);
                const previousCategorySpent = categorySpent - expenseAmount;
                const categoryLimit = Number(categoryBudget.limit_amount);

                let categoryAlertType = null;
                let categoryMessage = null;

                if (
                    previousCategorySpent < categoryLimit &&
                    categorySpent >= categoryLimit
                ) {
                    categoryAlertType = 'budget_exceeded';
                    categoryMessage = `You have reached or exceeded your ${categoryBudget.category_name} budget limit.`;
                } else if (
                    previousCategorySpent < categoryLimit * 0.8 &&
                    categorySpent >= categoryLimit * 0.8
                ) {
                    categoryAlertType = 'budget_warning';
                    categoryMessage = `You have used at least 80% of your ${categoryBudget.category_name} budget.`;
                }

                if (categoryAlertType) {
                    await pool.query(
                        `INSERT INTO alerts (user_id, alert_type, message)
                         VALUES ($1, $2, $3)`,
                        [userId, categoryAlertType, categoryMessage]
                    );
                }
            }
        }
    } catch (error) {
        // Alert errors should not prevent a successfully saved expense
        console.log('Budget alert error:', error.message);
    }
};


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

                // Check whether this expense triggered any budget alerts
        await checkBudgetAlerts(
            userId,
            selectedCategoryId,
            transactionDate,
            expenseAmount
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
                transactions.category_id,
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

// Function to update an existing transaction
const updateTransaction = async (req, res) => {
    try {

        // Get the transaction ID from the URL
        const transactionId = Number(req.params.transactionId);

        // Get the updated details from the frontend
        const { amount, categoryId, description, transactionDate } = req.body;

        // Get the ID of the currently logged-in user
        const userId = req.session.userId;

        // Check that the transaction ID is valid
        if (!Number.isInteger(transactionId) || transactionId <= 0) {
            return res.status(400).json({
                message: 'Invalid transaction ID'
            });
        }

        // Check that all required information was provided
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
        const updatedAmount = Number(amount);
        const selectedCategoryId = Number(categoryId);

        // Validate the amount and category ID
        if (
            !Number.isFinite(updatedAmount) ||
            updatedAmount <= 0 ||
            !Number.isInteger(selectedCategoryId) ||
            selectedCategoryId <= 0
        ) {
            return res.status(400).json({
                message: 'Invalid amount or category'
            });
        }

        // Check that the date is a real date in YYYY-MM-DD format
        const dateParts = transactionDate.split('-');

        if (
            !/^\d{4}-\d{2}-\d{2}$/.test(transactionDate) ||
            dateParts.length !== 3 ||
            new Date(`${transactionDate}T00:00:00Z`).toISOString().slice(0, 10) !== transactionDate
        ) {
            return res.status(400).json({
                message: 'Please provide a valid transaction date'
            });
        }

        // Check that the description is text
        if (
            description !== undefined &&
            description !== null &&
            typeof description !== 'string'
        ) {
            return res.status(400).json({
                message: 'Invalid description'
            });
        }

        // Find the transaction and make sure it belongs to this user
        const transactionResult = await pool.query(
            `SELECT transaction_type
             FROM transactions
             WHERE transaction_id = $1
             AND user_id = $2`,
            [transactionId, userId]
        );

        // Stop if the transaction does not exist or belongs to another user
        if (transactionResult.rows.length === 0) {
            return res.status(404).json({
                message: 'Transaction not found'
            });
        }

        // Get the original transaction type
        const transactionType = transactionResult.rows[0].transaction_type;

        // Check that the selected category belongs to this user
        // and matches the original transaction type
        const categoryResult = await pool.query(
            `SELECT category_id
             FROM categories
             WHERE category_id = $1
             AND user_id = $2
             AND category_type = $3`,
            [selectedCategoryId, userId, transactionType]
        );

        if (categoryResult.rows.length === 0) {
            return res.status(400).json({
                message: 'Invalid transaction category'
            });
        }

        // Update the transaction in the database
        const result = await pool.query(
            `UPDATE transactions
             SET amount = $1,
                 category_id = $2,
                 description = $3,
                 transaction_date = $4
             WHERE transaction_id = $5
             AND user_id = $6
             RETURNING transaction_id, amount, category_id,
                       transaction_type, description, transaction_date`,
            [
                updatedAmount,
                selectedCategoryId,
                description && description.trim() !== '' ? description.trim() : null,
                transactionDate,
                transactionId,
                userId
            ]
        );

        // Return the updated transaction
        return res.status(200).json({
            message: 'Transaction updated successfully',
            transaction: result.rows[0]
        });

    } catch (error) {

        // Log the error for debugging
        console.log(error.message);

        return res.status(500).json({
            message: 'Failed to update transaction'
        });
    }
};

// Function to delete an existing transaction
const deleteTransaction = async (req, res) => {
    try {
        // Get the transaction ID from the URL
        const transactionId = Number(req.params.transactionId);

        // Get the currently logged-in user's ID
        const userId = req.session.userId;

        // Check that the transaction ID is valid
        if (!Number.isInteger(transactionId) || transactionId <= 0) {
            return res.status(400).json({
                message: 'Invalid transaction ID'
            });
        }

        // Delete the transaction only if it belongs to this user
        const result = await pool.query(
            `DELETE FROM transactions
             WHERE transaction_id = $1
             AND user_id = $2
             RETURNING transaction_id`,
            [transactionId, userId]
        );

        // Check whether a transaction was deleted
        if (result.rows.length === 0) {
            return res.status(404).json({
                message: 'Transaction not found'
            });
        }

        // Send a success response
        return res.status(200).json({
            message: 'Transaction deleted successfully'
        });

    } catch (error) {
        console.log(error.message);

        return res.status(500).json({
            message: 'Failed to delete transaction'
        });
    }
};
// Export the controller function so routes can use it
module.exports = {
    addIncome,
    addExpense,
    getTransactions,
    updateTransaction,
    deleteTransaction
};
