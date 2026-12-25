// Mongoose model — used only when MONGODB_URI is set (see config/db.js).
// The default demo runs on the in-memory store in data/seed.js.
const mongoose = require('mongoose');
module.exports = mongoose.models.Announcement || mongoose.model('Announcement', new mongoose.Schema({ title:String, message:String, priority:String, author:String }, { timestamps: true }));
