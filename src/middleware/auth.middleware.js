const userModel= require('../models/user.model');
const jwt=require('jsonwebtoken');
const tokenBlacklistModel = require('../models/blackList.model');

//Work of this middleware is to check if the user is authenticated by verifying the jwt token sent in the request headers or cookies. If the token is valid, it attaches the user information to the request objecct and also changes the request flow to the 
async function authMiddleware(req , res , next){
    const token = req.cookies.token || req.headers.authorization?.split(' ')[1];
    if(!token){
        return res.status(401).json({message:'Unauthorized token missing'});
    }

    const isBlacklisted = await tokenBlacklistModel.findOne({token});
    if(isBlacklisted){
        return res.status(401).json({message:'Unauthorized token is blacklisted'});
    }

    try{
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const user = await userModel.findById(decoded.id);
        req.user = user;
        next();
    }catch(err){
        return res.status(401).json({message:'Unauthorized invalid token'});
    }
}
async function authSystemUser(req , res , next){
    const token = req.cookies.token || req.headers.authorization?.split(' ')[1];
    if(!token){
        return res.status(401).json({message:'Unauthorized token missing'});
    }

    const isBlacklisted = await tokenBlacklistModel.findOne({token});
    if(isBlacklisted){
        return res.status(401).json({message:'Unauthorized token is blacklisted'});
    }

    try{
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const user = await userModel.findById(decoded.id).select('+systemUser');
        if(!user.systemUser){
            return res.status(403).json({message:'Forbidden: System user access only'});
        }
        req.user = user;
        next();
    }catch(err){
        return res.status(401).json({message:'Unauthorized invalid token'});
    }
}
module.exports = {
    authMiddleware,
    authSystemUser
};