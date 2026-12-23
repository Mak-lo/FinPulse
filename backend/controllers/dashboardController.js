
const pool = require('../db');

// Get the user's financial summary
const getDashboardSummary = async (req, res) => {
    try {
        const userId = req.session.userId;

        const result = await pool.query(
            `SELECT
                COALESCE(SUM(CASE
                    WHEN transaction_type = 'income' THEN amount
                    ELSE 0
                END), 0) AS total_income,

                COALESCE(SUM(CASE
                    WHEN transaction_type = 'expense' THEN amount
                    ELSE 0
                END), 0) AS total_expenses,

                (
                    SELECT COALESCE(SUM(c.amount), 0)
                    FROM savings_contributions c
                    JOIN savings_goals g
                        ON c.goal_id = g.goal_id
                    WHERE g.user_id = $1
                ) AS total_savings

             FROM transactions
             WHERE user_id = $1`,
            [userId]
        );

        const summary = result.rows[0];

        // Calculate the balance after savings contributions
        summary.total_balance =
            Number(summary.total_income) -
            Number(summary.total_expenses) -
            Number(summary.total_savings);

        return res.status(200).json({
            message: 'Dashboard summary retrieved successfully.',
            summary
        });

    } catch (error) {
        console.log(error.message);

        return res.status(500).json({
            message: 'Failed to retrieve dashboard summary.'
        });
    }
};

module.exports = {
    getDashboardSummary
};
