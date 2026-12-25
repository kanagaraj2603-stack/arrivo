// Mongoose model — used only when MONGODB_URI is set (see config/db.js).
// The default demo runs on the in-memory store in data/seed.js.
const mongoose = require('mongoose');
module.exports = mongoose.models.Fuel || mongoose.model('Fuel', new mongoose.Schema({ busId:String, date:String, litres:Number, cost:Number, odometerKm:Number, fuelStation:String }, { timestamps: true }));
