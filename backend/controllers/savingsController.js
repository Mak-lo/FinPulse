
// Import the database connection
const pool = require('../db');


// Create a new savings goal
const createGoal = async (req, res) => {
    try {
        const userId = req.session.userId;

        const { goal_name, target_amount, target_date } = req.body;

        // Validate required information
        if (
            !goal_name ||
            !goal_name.trim() ||
            target_amount === undefined ||
            target_amount === null
        ) {
            return res.status(400).json({
                message: 'Please provide a goal name and target amount.'
            });
        }

        // Validate target amount
        if (
            !Number.isFinite(Number(target_amount)) ||
            Number(target_amount) <= 0
        ) {
            return res.status(400).json({
                message: 'Target amount must be greater than zero.'
            });
        }

        // Validate target date if provided
        if (
            target_date &&
            (
                !/^\d{4}-\d{2}-\d{2}$/.test(target_date) ||
                Number.isNaN(Date.parse(target_date)) ||
                new Date(`${target_date}T00:00:00Z`).toISOString().slice(0, 10) !== target_date
            )
        ) {
            return res.status(400).json({
                message: 'Please provide a valid target date.'
            });
        }

        const result = await pool.query(
            `INSERT INTO savings_goals
             (user_id, goal_name, target_amount, target_date)
             VALUES ($1, $2, $3, $4)
             RETURNING *`,
            [
                userId,
                goal_name.trim(),
                target_amount,
                target_date || null
            ]
        );

        return res.status(201).json({
            message: 'Savings goal created successfully.',
            goal: result.rows[0]
        });

    } catch (error) {
        console.log(error.message);

        return res.status(500).json({
            message: 'Failed to create savings goal.'
        });
    }
};


// Retrieve all savings goals for the logged-in user
const getGoals = async (req, res) => {
    try {
        const userId = req.session.userId;

        const result = await pool.query(
            `SELECT *
             FROM savings_goals
             WHERE user_id = $1
             ORDER BY created_at DESC`,
            [userId]
        );

        return res.status(200).json({
            message: 'Savings goals retrieved successfully.',
            goals: result.rows
        });

    } catch (error) {
        console.log(error.message);

        return res.status(500).json({
            message: 'Failed to retrieve savings goals.'
        });
    }
};


// Add a contribution towards a savings goal
const addContribution = async (req, res) => {
    try {
        const userId = req.session.userId;
        const goalId = req.params.goalId;
        const { amount } = req.body;

        // Validate contribution amount
        if (
            amount === undefined ||
            !Number.isFinite(Number(amount)) ||
            Number(amount) <= 0
        ) {
            return res.status(400).json({
                message: 'Contribution amount must be greater than zero.'
            });
        }

        const contributionAmount = Number(amount);

        // Check that the goal belongs to the logged-in user
        const goalResult = await pool.query(
            `SELECT goal_id, goal_name, target_amount, status
             FROM savings_goals
             WHERE goal_id = $1
             AND user_id = $2`,
            [goalId, userId]
        );

        if (goalResult.rows.length === 0) {
            return res.status(404).json({
                message: 'Savings goal not found.'
            });
        }

        const goal = goalResult.rows[0];

        if (goal.status !== 'active') {
            return res.status(400).json({
                message: 'Contributions can only be made to active goals.'
            });
        }

        // Get the amount saved before this contribution
        const previousResult = await pool.query(
            `SELECT COALESCE(SUM(amount), 0) AS amount_saved
             FROM savings_contributions
             WHERE goal_id = $1`,
            [goalId]
        );

        const previousSaved = Number(previousResult.rows[0].amount_saved);

        // Save the new contribution
        const result = await pool.query(
            `INSERT INTO savings_contributions
             (goal_id, amount)
             VALUES ($1, $2)
             RETURNING *`,
            [goalId, contributionAmount]
        );

        // Calculate the new savings progress
        const currentSaved = previousSaved + contributionAmount;
        const targetAmount = Number(goal.target_amount);

        const previousPercentage = (previousSaved / targetAmount) * 100;
        const currentPercentage = (currentSaved / targetAmount) * 100;

        // Check which savings milestones have been reached
        const milestones = [25, 50, 75, 100];

        try {
            for (const milestone of milestones) {

                // Only create an alert when a milestone is crossed
                if (
                    previousPercentage < milestone &&
                    currentPercentage >= milestone
                ) {
                    await pool.query(
                        `INSERT INTO alerts
                         (user_id, alert_type, message)
                         VALUES ($1, 'savings_milestone', $2)`,
                        [
                            userId,
                            `Congratulations! You have reached ${milestone}% of your ${goal.goal_name} savings goal.`
                        ]
                    );
                }
            }

        } catch (alertError) {
            console.log('Savings alert error:', alertError.message);
        }

        // Mark the goal as completed when the target is reached
        if (currentSaved >= targetAmount) {
            await pool.query(
                `UPDATE savings_goals
                 SET status = 'completed'
                 WHERE goal_id = $1
                 AND user_id = $2`,
                [goalId, userId]
            );
        }

        return res.status(201).json({
            message: 'Savings contribution added successfully.',
            contribution: result.rows[0]
        });

    } catch (error) {
        console.log(error.message);

        return res.status(500).json({
            message: 'Failed to add savings contribution.'
        });
    }
};

// Retrieve progress for a specific savings goal
const getGoalProgress = async (req, res) => {
    try {
        const userId = req.session.userId;
        const goalId = req.params.goalId;

        const result = await pool.query(
            `SELECT
                g.goal_id,
                g.goal_name,
                g.target_amount,
                g.target_date,
                g.status,

                COALESCE(SUM(c.amount), 0) AS amount_saved,

                GREATEST(
                    g.target_amount - COALESCE(SUM(c.amount), 0),
                    0
                ) AS amount_remaining

             FROM savings_goals g

             LEFT JOIN savings_contributions c
                ON g.goal_id = c.goal_id

             WHERE g.goal_id = $1
             AND g.user_id = $2

             GROUP BY g.goal_id`,
            [goalId, userId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: 'Savings goal not found.'
            });
        }

        return res.status(200).json({
            message: 'Savings goal progress retrieved successfully.',
            progress: result.rows[0]
        });

    } catch (error) {
        console.log(error.message);

        return res.status(500).json({
            message: 'Failed to retrieve savings goal progress.'
        });
    }
};


// Export controller functions
module.exports = {
    createGoal,
    getGoals,
    addContribution,
    getGoalProgress
};
