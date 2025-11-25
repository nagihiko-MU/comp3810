// models/event.js
// Event schema based on the official technical plan (M18 + M20)

const mongoose = require('mongoose');

const eventSchema = new mongoose.Schema({
  // Event title
  title: { type: String, required: true },

  // Detailed event description
  description: { type: String, required: true },

  // Event datetime
  dateTime: { type: Date, required: true },

  // Location / venue of the event
  location: { type: String, required: true },

  // Cover image URL (used for UI display)
  coverImageUrl: { type: String },

  // Tags for filtering (e.g., workshop, music, sport)
  tags: [String],

  // Maximum number of participants
  maxParticipants: { type: Number, default: 100 },

  // User who created the event (admin/club)
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },

  // Event creation time
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Event', eventSchema);
