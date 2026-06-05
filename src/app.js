const express = require('express');
const userRoutes = require('./routes/auth.routes');
const cookieParser = require('cookie-parser');
const accountRoutes = require('./routes/account.routes');
const transactionRoutes = require('./routes/transaction.route');
const app = express();
app.use(express.json());
app.use(cookieParser());

app.use('/api/auth', userRoutes);
app.use('/api/accounts', accountRoutes);
app.use('/api/transactions', transactionRoutes);


module.exports = app;