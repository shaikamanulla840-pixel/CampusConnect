// CampusConnect - Event model (Task 6)
const mongoose = require('mongoose');

const eventSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  date: { type: String, required: true }, // stored as YYYY-MM-DD to match the <input type="date"> value
  location: { type: String, required: true, trim: true },
  description: { type: String, default: '', trim: true },
  // Which user posted this event. Null for legacy/seed data posted before
  // authentication existed - those are treated as read-only in the UI.
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
}, {
  timestamps: true
});

module.exports = mongoose.model('Event', eventSchema);
