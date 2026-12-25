// Mongoose model — used only when MONGODB_URI is set (see config/db.js).
// The default demo runs on the in-memory store in data/seed.js.
const mongoose = require('mongoose');
module.exports = mongoose.models.Attendance || mongoose.model('Attendance', new mongoose.Schema({ studentId:String, busId:String, date:String, status:{type:String,enum:['present','absent']} }, { timestamps: true }));
