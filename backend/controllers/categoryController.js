const pool = require('../db');

// Function to retrieve the logged-in user's categories
const getCategories = async (req, res) => {
    try {

        // Get the currently logged-in user's ID
        const userId = req.session.userId;

        // Retrieve categories belonging to this user
        const result = await pool.query(
            `SELECT category_id, category_name, category_type
             FROM categories
             WHERE user_id = $1
             ORDER BY category_type, category_name`,
            [userId]
        );

        // Return the retrieved categories
        return res.status(200).json({
            message: 'Categories retrieved successfully',
            categories: result.rows
        });

    } catch (error) {

        console.log(error.message);

        return res.status(500).json({
            message: 'Failed to retrieve categories'
        });
    }
};

// Export the controller function
module.exports = {
    getCategories
};