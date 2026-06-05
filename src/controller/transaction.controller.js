const transactionModel = require('../models/transaction.model');
const accountModel = require('../models/account.model');
const emailService = require('../services/email.service');
const ledgerModel = require('../models/ledger.model');
const mongoose = require('mongoose');


async function createTransaction(req, res){
    //validate the users
    const {fromAccount, toAccount, amount , idempotencyKey} = req.body;
    if(!fromAccount || !toAccount || !amount || !idempotencyKey){
        return res.status(400).json({message: 'Missing required fields fromAccount, toAccount, amount or idempotencyKey'});
    }

    const fromUserAccount = await accountModel.findOne(
        {_id: fromAccount});

    const toUserAccount = await accountModel.findOne(
        {_id: toAccount});
    if(!fromUserAccount || !toUserAccount){
        return res.status(404).json({message: 'Invalid fromAccount or toAccount'});

    }
    //validate the idempotency key

    const isTransactionExists = await transactionModel.findOne({idempotencyKey});
    if(isTransactionExists){
        if(isTransactionExists.status === 'COMPLETED'){
            return res.status(200).json({message: 'Transaction already completed', transaction: isTransactionExists});
        }
        if(isTransactionExists.status === 'PENDING'){
            return res.status(200).json({message: 'Transaction is pending'});
        }
        if(isTransactionExists.status === 'FAILED'){
            return res.status(200).json({message: 'Transaction already failed'});
        }
        if(isTransactionExists.status === 'REVERSED'){
            return res.status(200).json({message: 'Transaction was reversed,please try again'});
        }
    }

    //check acccount status

    if(fromUserAccount.status !== 'ACTIVE' || toUserAccount.status !== 'ACTIVE'){
        return res.status(400).json({message: 'Both accounts must be active to perform a transaction'});
    }

    //Derive sender balance from the leadger..
    const balance = await fromUserAccount.getbalance();
    if(balance < amount){
        return res.status(400).json({message: `Insufficient balance in the fromAccount . 
            Current balance is ${balance} and the requested amount is ${amount}`});
    }
    let transaction;
    try{
    //crate a transaction with the pending status
    const session = await mongoose.startSession();
    session.startTransaction();//either it will complete all the task or other it will not count any of the task if error occures in any of the further steps..
     transaction = new transactionModel({
        fromAccount,
        toAccount,
        amount,
        idempotencyKey,
        status: 'PENDING'
    });//this will not be saved in the database,just created at the server memory. 

    try{
        await transaction.save({session});
    }catch(err){
        // handle duplicate idempotency key (race or previous create)
        if(err && err.code === 11000 && err.keyPattern && err.keyPattern.idempotencyKey){
            const existing = await transactionModel.findOne({idempotencyKey});
            await session.abortTransaction();
            session.endSession();
            return res.status(200).json({message: 'Transaction already exists', transaction: existing});
        }
        throw err;
    }

    const creditLedgerEntry = await ledgerModel.create([{
        account: toAccount,
        transaction: transaction._id,
        amount: amount,
        type: 'CREDIT'
    }], {session});

    const debitLedgerEntry = await ledgerModel.create([{
        account: fromAccount,
        transaction: transaction._id,
        amount: amount,
        type: 'DEBIT'
    }], {session});

    await(()=>{
        return newpromise((resolve)=>setTimeout(resolve,100000));
    })

    await transactionModel.findOneAndUpdate(
        {_id: transaction._id},
        {status: 'COMPLETED'},
        {session}
    );

    await session.commitTransaction();
    session.endSession();
}catch(err){
    return res.status(500).json({message: 'Transaction is being processed, please try again later'});
}

    //Send the email notification to both the sender and the receiver..
    await emailService.sendTransactionEmail(req.user.email, req.user.username, amount, toAccount);

    return res.status(201).json({
        message: 'Transaction completed successfully',
        transaction
    });


}   

async function createInitialFundTransaction(req , res){
    const {toAccount, amount , idempotencyKey} = req.body;

    if(!toAccount || !amount || !idempotencyKey){
        return res.status(400).json({message: 'Missing required fields toAccount, amount or idempotencyKey'});
    }

    const toUserAccount = await accountModel.findOne(
        {_id: toAccount});
    
    if(!toUserAccount){
        return res.status(404).json({message: 'Invalid toAccount'});    
    }

    const fromUserAccount = await accountModel.findOne({
        user: req.user._id
    })

    if(!fromUserAccount){
        return res.status(404).json({message: 'System account not found for the user'});
    } 

    const session = await mongoose.startSession();
    session.startTransaction();
    const transaction = new transactionModel({ 
        fromAccount: fromUserAccount._id,
        toAccount,
        amount: amount,
        idempotencyKey,
        status: 'PENDING'
    });

    try{
        await transaction.save({ session });
    }catch(err){
        if(err && err.code === 11000 && err.keyPattern && err.keyPattern.idempotencyKey){
            const existing = await transactionModel.findOne({idempotencyKey});
            await session.abortTransaction();
            session.endSession();
            return res.status(200).json({message: 'Transaction already exists', transaction: existing});
        }
        throw err;
    }

    const debitLedgerEntry = new ledgerModel({
        account: fromUserAccount._id,
        transaction: transaction._id,
        amount: amount,
        type: 'DEBIT'
    });

    await debitLedgerEntry.save({ session });

    const creditLedgerEntry = new ledgerModel({
        account: toAccount,
        transaction: transaction._id,
        amount: amount,
        type: 'CREDIT'
    });

    await creditLedgerEntry.save({ session });

    transaction.status = 'COMPLETED';
    await transaction.save({session});  

    await session.commitTransaction();
    session.endSession();
    return res.status(201).json({message: 'Initial fund transaction created successfully', transaction});
}

module.exports = {
    createTransaction,
    createInitialFundTransaction
}