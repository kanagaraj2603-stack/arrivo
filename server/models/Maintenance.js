// Mongoose model — used only when MONGODB_URI is set (see config/db.js).
// The default demo runs on the in-memory store in data/seed.js.
const mongoose = require('mongoose');
module.exports = mongoose.models.Maintenance || mongoose.model('Maintenance', new mongoose.Schema({ busId:String, type:String, description:String, cost:Number, date:String, status:String }, { timestamps: true }));
