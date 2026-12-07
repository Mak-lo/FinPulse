//authetification router all URL's and direct requests

const express = require('express');
const router = express.Router();

//import the controller
const {registerUser, loginUser,getCurrentUser,logoutUser}= require('../controllers/authController');
const verifySession = require('../middleware/authMiddleware');

//connect URLs to the functions
router.post('/register',registerUser);
router.post('/login',loginUser);
router.get('/me',verifySession,getCurrentUser);
router.post('/logout', verifySession,logoutUser);

//connect the middlewqare
router.get('/test-session',verifySession,(req,res)=>{
    res.status(200).json({
        message: 'You are logged in',
        userId: req.session.userId
    });
});




module.exports = router;
