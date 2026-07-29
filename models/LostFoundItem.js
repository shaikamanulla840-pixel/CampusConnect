// CampusConnect - Lost & Found item model (Task 6)
const mongoose = require('mongoose');

const lostFoundItemSchema = new mongoose.Schema({
  type: { type: String, enum: ['lost', 'found'], required: true },
  itemName: { type: String, required: true, trim: true },
  description: { type: String, default: '', trim: true },
  location: { type: String, required: true, trim: true },
  contact: { type: String, required: true, trim: true },
  // Which user posted this report. Null for legacy/seed data posted before
  // authentication existed - those are treated as read-only in the UI.
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
}, {
  timestamps: true
});

module.exports = mongoose.model('LostFoundItem', lostFoundItemSchema);
