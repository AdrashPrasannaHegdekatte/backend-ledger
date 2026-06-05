const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
    email:{
        type: String,
        required: [true , 'Email is required'],
        unique: [true, 'Email already exists'],
        trim: true,
        lowercase: true,
        match: [/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/, 'Please fill a valid email address']

    },

    username:{
        type: String,
        required: [true , 'Username is required'],
        unique: [true, 'Username already exists'],
        trim: true,
        minlength: [3, 'Username must be at least 3 characters long'],
        maxlength: [30, 'Username must be less than 30 characters long']
    },

    password:{ 
        type: String,
        required: [true , 'Password is required'],
        minlength: [6, 'Password must be at least 6 characters long']
    },
    systemUser:{
        type: Boolean,
        default: false,
        immutable: true,
        select: false// System users are not returned in queries by default( becasue they are not real users, and sensitive information..
    }
}, {timestamps: true});

userSchema.pre('save' , async function(next){
    if(!this.isModified('password')){
        return ;
    }

    const hash = await bcrypt.hash(this.password, 10);
    this.password = hash;
    
});

userSchema.methods.comparePassword = async function(Password){
    return await bcrypt.compare(Password, this.password);
}

const userModel = mongoose.model('User', userSchema);

module.exports = userModel;