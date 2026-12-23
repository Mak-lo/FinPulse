
// Import the database connection
const pool = require('../db');

// Create a monthly budget
const createBudget = async (req, res) => {
    try {
        const userId = req.session.userId;

        const { budget_month, total_limit, categories } = req.body;

        // Validate required information
        if (
            !budget_month ||
            total_limit === undefined ||
            total_limit === null ||
            !Array.isArray(categories) ||
            categories.length === 0
        ) {
            return res.status(400).json({
                message: 'Please provide a budget month, total limit and category allocations.'
            });
        }

        // Ensure the budget month is the first day of a valid month
        if (
            typeof budget_month !== 'string' ||
            !/^\d{4}-(0[1-9]|1[0-2])-01$/.test(budget_month)
        ) {
            return res.status(400).json({
                message: 'Budget month must use YYYY-MM-01 format.'
            });
        }

        // Validate the overall budget amount
        if (
            !Number.isFinite(Number(total_limit)) ||
            Number(total_limit) <= 0
        ) {
            return res.status(400).json({
                message: 'Budget amount must be greater than zero.'
            });
        }

        // Prevent duplicate category allocations
        const categoryIds = categories.map(category =>
            Number(category.category_id)
        );

        if (new Set(categoryIds).size !== categoryIds.length) {
            return res.status(400).json({
                message: 'A category can only be allocated once per budget.'
            });
        }

        // Validate category IDs and allocation amounts
        if (
            categories.some(category =>
                !Number.isInteger(Number(category.category_id)) ||
                Number(category.category_id) <= 0 ||
                !Number.isFinite(Number(category.limit_amount)) ||
                Number(category.limit_amount) <= 0
            )
        ) {
            return res.status(400).json({
                message: 'Invalid category allocations.'
            });
        }

        // Calculate total category allocations in cents
        const allocatedTotal = categories.reduce(
            (total, category) =>
                total + Math.round(Number(category.limit_amount) * 100),
            0
        );

        const budgetTotal = Math.round(Number(total_limit) * 100);

        if (allocatedTotal > budgetTotal) {
            return res.status(400).json({
                message: 'Category allocations cannot exceed the overall budget.'
            });
        }

        // Connect to the database
        const client = await pool.connect();

        try {
            // Start database transaction
            await client.query('BEGIN');

            // Create the monthly budget
            const budgetResult = await client.query(
                `INSERT INTO budgets (user_id, budget_month, total_limit)
                 VALUES ($1, $2, $3)
                 RETURNING *`,
                [userId, budget_month, total_limit]
            );

            const budgetId = budgetResult.rows[0].budget_id;

            // Add category allocations
            for (const category of categories) {
                const allocationResult = await client.query(
                    `INSERT INTO category_budgets
                     (budget_id, category_id, limit_amount)
                     SELECT $1, category_id, $3
                     FROM categories
                     WHERE category_id = $2
                     AND user_id = $4
                     AND category_type = 'expense'`,
                    [
                        budgetId,
                        category.category_id,
                        category.limit_amount,
                        userId
                    ]
                );

                // Ensure the category was actually added
                if (allocationResult.rowCount !== 1) {
                    throw new Error(
                        'Invalid category or category does not belong to this user.'
                    );
                }
            }

            // Save all changes
            await client.query('COMMIT');

            return res.status(201).json({
                message: 'Monthly budget created successfully',
                budget: budgetResult.rows[0]
            });

        } catch (error) {
            // Undo changes if anything fails
            await client.query('ROLLBACK');
            throw error;

        } finally {
            // Release the database connection
            client.release();
        }

    } catch (error) {
        console.log(error.message);

        // Handle duplicate monthly budgets
        if (
            error.code === '23505' &&
            error.constraint === 'unique_user_month'
        ) {
            return res.status(409).json({
                message: 'A budget for this month already exists.'
            });
        }

        return res.status(500).json({
            message: 'Failed to create monthly budget'
        });
    }
};


// Get all budgets belonging to the logged-in user
const getBudgets = async (req, res) => {
    try {
        const userId = req.session.userId;

        const result = await pool.query(
            `SELECT
                b.budget_id,
                b.budget_month::TEXT AS budget_month,
                b.total_limit,
                b.created_at,

                COALESCE(
                    json_agg(
                        json_build_object(
                            'category_budget_id', cb.category_budget_id,
                            'category_id', c.category_id,
                            'category_name', c.category_name,
                            'limit_amount', cb.limit_amount
                        )
                    ) FILTER (WHERE cb.category_budget_id IS NOT NULL),
                    '[]'
                ) AS categories

             FROM budgets b

             LEFT JOIN category_budgets cb
                ON b.budget_id = cb.budget_id

             LEFT JOIN categories c
                ON cb.category_id = c.category_id
                AND c.user_id = b.user_id
                AND c.category_type = 'expense'

             WHERE b.user_id = $1

             GROUP BY b.budget_id

             ORDER BY b.budget_month DESC`,
            [userId]
        );

        return res.status(200).json({
            message: 'Budgets retrieved successfully',
            budgets: result.rows
        });

    } catch (error) {
        console.log(error.message);

        return res.status(500).json({
            message: 'Failed to retrieve budgets'
        });
    }
};


// Get spending progress for a specific budget
const getBudgetProgress = async (req, res) => {
    try {
        const userId = req.session.userId;
        const budgetId = req.params.budgetId;

        const result = await pool.query(
            `SELECT
                b.budget_id,
                b.budget_month::TEXT AS budget_month,
                b.total_limit,

                COALESCE(
                    (
                        SELECT SUM(t.amount)
                        FROM transactions t
                        WHERE t.user_id = b.user_id
                        AND t.transaction_type = 'expense'
                        AND t.transaction_date >= b.budget_month
                        AND t.transaction_date < b.budget_month + INTERVAL '1 month'
                    ), 0
                ) AS total_spent,

                b.total_limit - COALESCE(
                    (
                        SELECT SUM(t.amount)
                        FROM transactions t
                        WHERE t.user_id = b.user_id
                        AND t.transaction_type = 'expense'
                        AND t.transaction_date >= b.budget_month
                        AND t.transaction_date < b.budget_month + INTERVAL '1 month'
                    ), 0
                ) AS remaining_budget,

                COALESCE(
                    (
                        SELECT json_agg(
                            json_build_object(
                                'category_id', c.category_id,
                                'category_name', c.category_name,
                                'limit_amount', cb.limit_amount,
                                'amount_spent', COALESCE(
                                    (
                                        SELECT SUM(t.amount)
                                        FROM transactions t
                                        WHERE t.user_id = b.user_id
                                        AND t.category_id = c.category_id
                                        AND t.transaction_type = 'expense'
                                        AND t.transaction_date >= b.budget_month
                                        AND t.transaction_date < b.budget_month + INTERVAL '1 month'
                                    ), 0
                                )
                            )
                        )
                        FROM category_budgets cb
                        JOIN categories c
                            ON cb.category_id = c.category_id
                        WHERE cb.budget_id = b.budget_id
                    ), '[]'
                ) AS categories

             FROM budgets b
             WHERE b.budget_id = $1
             AND b.user_id = $2`,
            [budgetId, userId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: 'Budget not found.'
            });
        }

        return res.status(200).json({
            message: 'Budget progress retrieved successfully',
            progress: result.rows[0]
        });

    } catch (error) {
        console.log(error.message);

        return res.status(500).json({
            message: 'Failed to retrieve budget progress'
        });
    }
};


// Update an existing monthly budget
const updateBudget = async (req, res) => {
    const userId = req.session.userId;
    const budgetId = req.params.budgetId;

    const { total_limit, categories } = req.body;

    // Validate required information
    if (
        total_limit === undefined ||
        !Array.isArray(categories) ||
        categories.length === 0
    ) {
        return res.status(400).json({
            message: 'Please provide a budget limit and category allocations.'
        });
    }

    // Validate overall budget amount
    if (
        !Number.isFinite(Number(total_limit)) ||
        Number(total_limit) <= 0
    ) {
        return res.status(400).json({
            message: 'Budget amount must be greater than zero.'
        });
    }

    // Prevent duplicate category allocations
    const categoryIds = categories.map(category =>
        Number(category.category_id)
    );

    if (new Set(categoryIds).size !== categoryIds.length) {
        return res.status(400).json({
            message: 'A category can only be allocated once per budget.'
        });
    }

    // Validate category IDs and allocation amounts
    if (
        categories.some(category =>
            !Number.isInteger(Number(category.category_id)) ||
            Number(category.category_id) <= 0 ||
            !Number.isFinite(Number(category.limit_amount)) ||
            Number(category.limit_amount) <= 0
        )
    ) {
        return res.status(400).json({
            message: 'Invalid category allocations.'
        });
    }

    // Ensure allocations do not exceed the overall budget
    const allocatedTotal = categories.reduce(
        (total, category) =>
            total + Math.round(Number(category.limit_amount) * 100),
        0
    );

    if (allocatedTotal > Math.round(Number(total_limit) * 100)) {
        return res.status(400).json({
            message: 'Category allocations cannot exceed the overall budget.'
        });
    }

    const client = await pool.connect();

    try {
        await client.query('BEGIN');

        // Update the budget, checking ownership
        const budgetResult = await client.query(
            `UPDATE budgets
             SET total_limit = $1
             WHERE budget_id = $2
             AND user_id = $3
             RETURNING *`,
            [total_limit, budgetId, userId]
        );

        if (budgetResult.rows.length === 0) {
            await client.query('ROLLBACK');

            return res.status(404).json({
                message: 'Budget not found.'
            });
        }

        // Remove the old category allocations
        await client.query(
            `DELETE FROM category_budgets
             WHERE budget_id = $1`,
            [budgetId]
        );

        // Insert the updated category allocations
        for (const category of categories) {
            const allocationResult = await client.query(
                `INSERT INTO category_budgets
                 (budget_id, category_id, limit_amount)
                 SELECT $1, category_id, $3
                 FROM categories
                 WHERE category_id = $2
                 AND user_id = $4
                 AND category_type = 'expense'`,
                [
                    budgetId,
                    category.category_id,
                    category.limit_amount,
                    userId
                ]
            );

            if (allocationResult.rowCount !== 1) {
                throw new Error(
                    'Invalid category or category does not belong to this user.'
                );
            }
        }

        await client.query('COMMIT');

        return res.status(200).json({
            message: 'Budget updated successfully',
            budget: budgetResult.rows[0]
        });

    } catch (error) {
        await client.query('ROLLBACK');
        console.log(error.message);

        return res.status(500).json({
            message: 'Failed to update budget'
        });

    } finally {
        client.release();
    }
};


// Delete a monthly budget
const deleteBudget = async (req, res) => {
    try {
        const userId = req.session.userId;
        const budgetId = req.params.budgetId;

        const result = await pool.query(
            `DELETE FROM budgets
             WHERE budget_id = $1
             AND user_id = $2
             RETURNING budget_id`,
            [budgetId, userId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: 'Budget not found.'
            });
        }

        return res.status(200).json({
            message: 'Budget deleted successfully'
        });

    } catch (error) {
        console.log(error.message);

        return res.status(500).json({
            message: 'Failed to delete budget'
        });
    }
};



// Export controller functions
module.exports = {
    createBudget,
    getBudgets,
    getBudgetProgress,
    updateBudget,
    deleteBudget
};