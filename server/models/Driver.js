// Mongoose model — used only when MONGODB_URI is set (see config/db.js).
// The default demo runs on the in-memory store in data/seed.js.
const mongoose = require('mongoose');
module.exports = mongoose.models.Driver || mongoose.model('Driver', new mongoose.Schema({ name:String, phone:String, licenseNumber:String, experienceYears:Number, busId:String, status:String }, { timestamps: true }));
