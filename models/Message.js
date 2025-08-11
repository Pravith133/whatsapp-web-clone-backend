const mongoose = require('mongoose');

const MessageSchema = new mongoose.Schema({
  wa_id: { type: String, index: true },
  from: String,
  to: String,
  id: { type: String, index: true },
  meta_msg_id: String,
  type: String,
  text: String,
  timestamp: Date,
  status: { type: String, enum: ['sent', 'delivered', 'read', 'unknown'], default: 'unknown' },
  delivered_at: Date,
  read_at: Date,
  raw: { type: Object },
}, { timestamps: true });

module.exports = mongoose.model('Message', MessageSchema);
