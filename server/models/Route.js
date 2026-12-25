// Mongoose model — used only when MONGODB_URI is set (see config/db.js).
// The default demo runs on the in-memory store in data/seed.js.
const mongoose = require('mongoose');
module.exports = mongoose.models.Route || mongoose.model('Route', new mongoose.Schema({ name:String, code:String, startPoint:String, endPoint:String, distanceKm:Number, estimatedMinutes:Number, stops:[{ name:String, lat:Number, lng:Number, time:String }] }, { timestamps: true }));
