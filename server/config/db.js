// Optional MongoDB connection.
// Honest note: the demo runs on the in-memory seeded store (data/seed.js) so
// `npm install && npm start` works with zero external services. Mongoose
// models live in server/models/ for a real deployment; the connection below
// is only attempted when MONGODB_URI is set, and a failure never crashes
// the demo — it falls back to in-memory mode.
async function connectDB() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.log('[db] MONGODB_URI not set — running in demo in-memory mode (seeded data).');
    return 'in-memory';
  }
  try {
    const mongoose = require('mongoose');
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
    console.log('[db] Connected to MongoDB.');
    return 'mongodb';
  } catch (err) {
    console.warn(`[db] MongoDB connection failed (${err.message}) — falling back to in-memory mode.`);
    return 'in-memory';
  }
}
module.exports = { connectDB };
