
const pool = require('../db');


// Retrieve alerts belonging to the logged-in user
const getAlerts = async (req, res) => {
    try {
        const userId = req.session.userId;

        const result = await pool.query(
            `SELECT *
             FROM alerts
             WHERE user_id = $1
             ORDER BY created_at DESC`,
            [userId]
        );

        return res.status(200).json({
            message: 'Alerts retrieved successfully.',
            alerts: result.rows
        });

    } catch (error) {
        console.log(error.message);

        return res.status(500).json({
            message: 'Failed to retrieve alerts.'
        });
    }
};


// Mark an individual alert as read
const markAlertRead = async (req, res) => {
    try {
        const userId = req.session.userId;
        const alertId = req.params.alertId;

        const result = await pool.query(
            `UPDATE alerts
             SET is_read = TRUE
             WHERE alert_id = $1
             AND user_id = $2
             RETURNING *`,
            [alertId, userId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: 'Alert not found.'
            });
        }

        return res.status(200).json({
            message: 'Alert marked as read.',
            alert: result.rows[0]
        });

    } catch (error) {
        console.log(error.message);

        return res.status(500).json({
            message: 'Failed to update alert.'
        });
    }
};


// Mark all alerts as read
const markAllAlertsRead = async (req, res) => {
    try {
        const userId = req.session.userId;

        await pool.query(
            `UPDATE alerts
             SET is_read = TRUE
             WHERE user_id = $1
             AND is_read = FALSE`,
            [userId]
        );

        return res.status(200).json({
            message: 'All alerts marked as read.'
        });

    } catch (error) {
        console.log(error.message);

        return res.status(500).json({
            message: 'Failed to update alerts.'
        });
    }
};


module.exports = {
    getAlerts,
    markAlertRead,
    markAllAlertsRead
};
