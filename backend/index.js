//loads .env to process.env
require('dotenv').config();

//creation of backend server
const express = require('express');
const cors = require('cors');
const pool = require('./db');

//connecting our auth route to the main(importing the auth route)
const authRoutes = require('./routes/authRoutes');
//transaction route
const transactionRoutes = require('./routes/transactionRoutes');
//category routes
const categoryRoutes = require('./routes/categoryRoutes');
//dash board
const dashboardRoutes = require('./routes/dashboardRoutes');
//import budget route
const budgetRoutes = require('./routes/budgetRoutes');
//import savings route
const savingsRoutes = require('./routes/savingsRoutes');
//import alerts route
const alertsRoutes = require('./routes/alertsRoutes');
//addin g sessions
const session = require('express-session');
const pgSession = require('connect-pg-simple')(session);

const PORT = process.env.PORT || 5000;

const app = express();

//middleware
const allowedOrigins = [
    'http://127.0.0.1:5500',
    process.env.FRONTEND_URL
].filter(Boolean);

app.use(cors({
    origin: allowedOrigins,
    credentials: true
}));
app.use(express.json());

// Trust Render's proxy so secure session cookies work.
app.set('trust proxy', 1);
//use sessions
app.use(session({
    store: new pgSession({
        pool:pool,
        createTableIfMissing: true
    }),
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
    maxAge: 1000 * 60 * 60,
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax'
}

}));

//use the routes
app.use('/api/auth', authRoutes);
//use the trans route
app.use('/api/transactions',transactionRoutes);
//use category route
app.use('/api/categories',categoryRoutes);
//use dash
app.use('/api/dashboard', dashboardRoutes);
//use budget roiute
app.use('/api/budgets',budgetRoutes);
//add the savings route
app.use('/api/savings', savingsRoutes);
//add alertb route
app.use('/api/alerts', alertsRoutes);


//test route on page
app.get('/', (req,res)=>{
    res.send('Finpulse server running!');
});

//testing the database connection 
app.get('/testdb', async (req,res)=>{
    try{

        const result= await pool.query('SELECT NOW()');
        res.send("Database Connected at Time:" + result.rows[0].now);

    }catch(error){
        console.log('Database error', error.message);
        res.status(500).send('Database connection failed');
    }
});


//start the server
app.listen(PORT, ()=>console.log(`Server running on http://localhost:${PORT}`));
