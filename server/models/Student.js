// Mongoose model — used only when MONGODB_URI is set (see config/db.js).
// The default demo runs on the in-memory store in data/seed.js.
const mongoose = require('mongoose');
module.exports = mongoose.models.Student || mongoose.model('Student', new mongoose.Schema({ name:String, rollNumber:String, department:String, year:Number, email:String, phone:String, busId:String, routeId:String, stopName:String }, { timestamps: true }));
