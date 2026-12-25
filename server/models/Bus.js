// Mongoose model — used only when MONGODB_URI is set (see config/db.js).
// The default demo runs on the in-memory store in data/seed.js.
const mongoose = require('mongoose');
module.exports = mongoose.models.Bus || mongoose.model('Bus', new mongoose.Schema({ number:Number, plateNumber:String, routeId:String, driverId:String, capacity:Number, status:{type:String,enum:['running','idle','maintenance'],default:'idle'}, lat:Number, lng:Number, speed:Number, nextStop:String, etaMinutes:Number, updatedAt:Date }, { timestamps: true }));
