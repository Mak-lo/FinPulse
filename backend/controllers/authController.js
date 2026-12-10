//FUNCTIONS TO BE USED IN ROUTES

//import database connection
const pool = require('../db');

//import password encryption lib
const bcrypt = require('bcrypt');

const validateRegistrationInput = (name, surname, email, password) => {

    // Check that all inputs are strings
    if (
        typeof name !== 'string' ||
        typeof surname !== 'string' ||
        typeof email !== 'string' ||
        typeof password !== 'string'
    ) {
        return { error: 'Invalid input' };
    }

    // Clean the inputs
    const cleanName = name.trim();
    const cleanSurname = surname.trim();
    const cleanEmail = email.trim().toLowerCase();

    // Check that no field is empty
    if (!cleanName || !cleanSurname || !cleanEmail || !password.trim()) {
        return { error: 'Please fill in all details' };
    }
    
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailPattern.test(cleanEmail)) {
      return { error: 'Please enter a valid email address' };
    }
    
    if (password.length < 8) {
    return { error: 'Password must be at least 8 characters long' };
}
    // Return the cleaned information
    return {
        cleanName,
        cleanSurname,
        cleanEmail,
        password
    };
};




 // Registration function
const registerUser = async (req, res) => {

    // Declare the connection outside try so finally can access it
    let client;
    let transactionStarted = false;

    try {

        const { name, surname, email, password } = req.body;

        // Validate registration information
        const validation = validateRegistrationInput(name, surname, email, password);

        if (validation.error) {
            return res.status(400).json({
                message: validation.error
            });
        }

        const { cleanName, cleanSurname, cleanEmail } = validation;

        // Check if the email already exists
        const existingUser = await pool.query(
            'SELECT user_id FROM users WHERE email = $1',
            [cleanEmail]
        );

        if (existingUser.rows.length > 0) {
            return res.status(409).json({
                message: 'An account with this email already exists'
            });
        }

        // Hash the user's password
        const passwordHash = await bcrypt.hash(password, 12);

        // Get a dedicated database connection for this transaction
        client = await pool.connect();

        // Start the database transaction
        await client.query('BEGIN');
        transactionStarted = true;

        // Create the user's account
        const result = await client.query(
            `INSERT INTO users (name, surname, email, password_hash)
             VALUES ($1, $2, $3, $4)
             RETURNING user_id, name, surname, email, created_at`,
            [cleanName, cleanSurname, cleanEmail, passwordHash]
        );

        // Get the newly created user's ID
        const newUser = result.rows[0];

        // Create the default income and expense categories for this user
        await client.query(
            `INSERT INTO categories (user_id, category_name, category_type)
             VALUES
                ($1, 'Salary', 'income'),
                ($1, 'Business', 'income'),
                ($1, 'Other', 'income'),
                ($1, 'Groceries', 'expense'),
                ($1, 'Transport', 'expense'),
                ($1, 'Rent', 'expense'),
                ($1, 'Utilities', 'expense'),
                ($1, 'Healthcare', 'expense'),
                ($1, 'Education', 'expense'),
                ($1, 'Entertainment', 'expense'),
                ($1, 'Shopping', 'expense'),
                ($1, 'Other', 'expense')`,
            [newUser.user_id]
        );

        // Save the user account and categories together
        await client.query('COMMIT');
        transactionStarted = false;

        return res.status(201).json({
            message: 'Registered successfully',
            user: newUser
        });

    } catch (error) {

        // Undo database changes if the transaction has not been committed
        if (client && transactionStarted) {
            await client.query('ROLLBACK');
            transactionStarted = false;
        }

        console.log(error.message);

        return res.status(500).json({
            message: 'Failed to register you'
        });

    } finally {

        // Release the database connection back to the pool
        if (client) {
            client.release();
        }
    }
};


//login validation
const validateLoginInput = (email, password) => {

    // Check that both inputs are strings
    if (typeof email !== 'string' || typeof password !== 'string') {
        return { error: 'Invalid input' };
    }

    // Clean the email
    const cleanEmail = email.trim().toLowerCase();

    // Check that no field is empty
    if (!cleanEmail || !password.trim()) {
        return { error: 'Please enter your email and password' };
    }

    // Check email format
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailPattern.test(cleanEmail)) {
        return { error: 'Please enter a valid email address' };
    }

    // Return the cleaned information
    return {
        cleanEmail,
        password
    };
};

//login function
const loginUser = async(req,res)=>{
    try{

       const {email,password}=req.body;

       const validation = validateLoginInput( email, password);

        if (validation.error) {
            return res.status(400).json({
                message: validation.error
            });
        }

        const { cleanEmail } = validation;

       const result = await pool.query(
        `SELECT * FROM users where email=$1`,
        [cleanEmail]
    );

       if(result.rows.length===0){
        return res.status(401).json({
            message: 'invalid email or password'
        });
     }

     const user = result.rows[0];

     // Check whether the account is active
  if (!user.is_active) {
    return res.status(403).json({
        message: 'Your account is inactive'
    });
  }
     const isMatch = await bcrypt.compare(password,user.password_hash);

     if(!isMatch){
        return res.status(401).json({
            message: 'invalid email or password'
        });
     }
   //create session
     req.session.userId = user.user_id;

     return res.status(200).json({
        message: 'successful login',
        user:{
            user_id:user.user_id,
            name:user.name,
            surname:user.surname,
            email:user.email
        }
     });
    }catch(error){
        console.log(error.message);
        return res.status(500).json({
            message: 'Couldnt log you in'
        });
    }

};

// Logout function
const logoutUser = (req, res) => {

    req.session.destroy((error) => {

        if (error) {
            return res.status(500).json({
                message: 'Could not log out'
            });
        }

        res.clearCookie('connect.sid');

        return res.status(200).json({
            message: 'Logged out successfully'
        });
    });
};

//get currently logged in user
const getCurrentUser = async(req,res)=>{
    try{

        const result = await pool.query(
            `SELECT name,surname,email
            FROM users
            WHERE user_id = $1`,
            [req.session.userId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: 'User not found'
            });
        }

         return res.status(200).json({
            user: result.rows[0]
        });

    }catch(error){
        console.log(error.message)
         return res.status(500).json({
            message: 'Could not retrieve user information'
        });
    }
};

//export controller functions
module.exports = {
    registerUser,
    loginUser,
    getCurrentUser,
    logoutUser
};


