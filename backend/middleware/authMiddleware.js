// Middleware checks and processes requests before they reach the controller.

// Checks whether the user is logged in before allowing access to protected routes.

const verifySession = (req, res, next) => {

    if (!req.session.userId) {
        return res.status(401).json({
            message: 'Please log in first'
        });
    }

    next();
};

module.exports = verifySession;