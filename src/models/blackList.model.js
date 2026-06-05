const mongoose = require('mongoose');


const tokenBlacklistSchema = new mongoose.Schema({
    token:{
        type: String,
        required: [true , "Token is required"],
        unique: [true , "Token must be unique"]
    }
    
},
    {timestamp: true}

);

tokenBlacklistSchema.index({createdAt: 1}, {expireAfterSeconds: 3600});//expire after 1 hour

module.exports = mongoose.model('BlackList', tokenBlacklistSchema);