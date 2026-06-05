const express= require('express');
const authMiddleware = require('../middleware/auth.middleware');
const accountController = require('../controller/account.controller');


const router=express.Router();

router.post('/' , authMiddleware.authMiddleware , accountController.createAccount);
router.get('/' , authMiddleware.authMiddleware , accountController.getAccountsForUser);
router.get('/balance/:accountId' , authMiddleware.authMiddleware , accountController.getAccountBalance);

module.exports=router;