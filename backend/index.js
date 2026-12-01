//loads .env to process.enc
require('dotenv').config();

//creation of backend server
const express = require('express');
const cors = require('cors');
const pool = require('./db')

const PORT = process.env.PORT || 5000;

const app = express();

//middleware
app.use(cors());
app.use(express.json());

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
        console.log("Failed to connect database");
        res.status(500).send('Database connection failed');
    }
});
//start the server
app.listen(PORT, ()=>console.log(`Server running on http://localhost:${PORT}`));
