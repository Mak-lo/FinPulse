// Import the database connection
const pool = require('../db');

// Function to retrieve dashboard financial summaries
const getDashboardSummary = async (req, res) => {
    try {

        // Get the ID of the currently logged-in user
        const userId = req.session.userId;

        // Calculate total income and expenses for this user
const result = await pool.query(
    `SELECT
        COALESCE(SUM(CASE
            WHEN transaction_type = 'income' THEN amount
            ELSE 0
        END), 0) AS total_income,

        COALESCE(SUM(CASE
            WHEN transaction_type = 'expense' THEN amount
            ELSE 0
        END), 0) AS total_expenses

     FROM transactions
     WHERE user_id = $1`,
    [userId]
);
// Send the financial summary to the frontend
return res.status(200).json({
    message: 'Dashboard summary retrieved successfully',
    summary: result.rows[0]
});

// Send the financial summary to the frontend
return res.status(200).json({
    message: 'Dashboard summary retrieved successfully',
    summary: result.rows[0]
});

    } catch (error) {

        // Log the error for debugging
        console.log(error.message);

        return res.status(500).json({
            message: 'Failed to retrieve dashboard summary'
        });
    }
};

// Export the dashboard controller function
module.exports = {
    getDashboardSummary
};