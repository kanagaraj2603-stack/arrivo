// Mongoose model — used only when MONGODB_URI is set (see config/db.js).
// The default demo runs on the in-memory store in data/seed.js.
const mongoose = require('mongoose');
module.exports = mongoose.models.User || mongoose.model('User', new mongoose.Schema({ name:String, email:{type:String,unique:true}, password:String, role:{type:String,enum:['admin','student','driver']}, busId:String, routeId:String, studentId:String, driverId:String }, { timestamps: true }));
