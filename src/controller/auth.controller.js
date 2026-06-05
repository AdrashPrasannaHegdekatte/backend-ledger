const userModel = require('../models/user.model');
const jwt = require('jsonwebtoken');
const emailService = require('../services/email.service');
const nodemailer = require('nodemailer');
const blackListModel = require('../models/blackList.model');
async function registerUser(req, res){
    const {email, username, password, systemUser} = req.body;
    const ifUserExists = await userModel.findOne({email});
    if(ifUserExists){
        return res.status(400).json({message: 'User already exists'});
    }

    const isSystemUser = systemUser === true || systemUser === 'true';

    const newUser = await userModel.create({
        email,
        username,
        password,
        systemUser: isSystemUser
    });

      await emailService.sendRegistrationEmail(newUser.email, newUser.username);
   

    const token = jwt.sign({id: newUser._id}, process.env.JWT_SECRET, {expiresIn: '1h'});
    
    res.cookie('token', token);

    res.status(201).json({
        
        user:{
            id: newUser._id,
            email: newUser.email,
            username: newUser.username,
            systemUser: newUser.systemUser
        },
         token});

    }


async function loginUser(req, res){
    const {email, password} = req.body;
    const user = await userModel.findOne({email});
    if(!user){
        return res.status(400).json({message: 'Invalid email or password'});
    }

    isValidPassword=await user.comparePassword(password);
    if(!isValidPassword){
        return res.status(400).json({message: 'Invalid email or password'});
    }

    const token = jwt.sign({id: user._id}, process.env.JWT_SECRET, {expiresIn: '1h'});
    res.cookie('token', token);

    res.status(200).json({
        user: {
            id: user._id,
            email: user.email,
            username: user.username
        },
        token
    });

    await emailService.sendRegistrationEmail(user.email, user.username);
}

async function logoutUser(req, res){
    const token = req.cookies.token || req.headers['authorization']?.split(' ')[1];
    if(!token){
        return res.status(400).json({message: 'No token provided'});
    }

    res.clearCookie('token');
    await blackListModel.create({token});
    return res.status(200).json({message: 'Logged out successfully'});
}
module.exports = {
    registerUser,
    loginUser,
    logoutUser
}
