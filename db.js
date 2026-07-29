// CampusConnect - Database Connection
// Cognifyz Full Stack Development Internship - Task 6
//
// Connects to MongoDB via Mongoose. If no database is reachable (no local
// mongod running, no MONGODB_URI configured, or the network is down), the
// app logs a clear warning and falls back to the same in-memory arrays used
// in Tasks 1-5, so it still runs for local demo purposes without a database
// installed. The fallback is NOT the real Task 6 answer - it exists so the
// app remains runnable everywhere; see README "Task 6" for how to point it
// at a real MongoDB instance (local install or a free MongoDB Atlas cluster).

const mongoose = require('mongoose');

let connected = false;

async function connectDB() {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/campusconnect';

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 3000 // fail fast instead of hanging the server startup
    });
    connected = true;
    console.log(`✅ Connected to MongoDB (${uri})`);
  } catch (err) {
    connected = false;
    console.warn('⚠️  Could not connect to MongoDB:', err.message);
    console.warn('⚠️  Falling back to a temporary in-memory store - data will NOT persist between restarts.');
    console.warn('⚠️  See README.md "Task 6" section for how to connect a real MongoDB database.');
  }

  return connected;
}

function isDbConnected() {
  return connected;
}

module.exports = { connectDB, isDbConnected, mongoose };
