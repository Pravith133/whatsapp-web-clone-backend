require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const Message = require('./models/Message');

const MONGO_URI = process.env.MONGO_URI;
if (!MONGO_URI) {
  console.error("Please set MONGO_URI in .env");
  process.exit(1);
}

async function connectDB() {
  await mongoose.connect(MONGO_URI);
  console.log('Connected to MongoDB');
}

function findMessageObjects(obj) {
  const messages = [];
  const statuses = [];

  function walk(o) {
    if (!o || typeof o !== 'object') return;
    if (Array.isArray(o)) {
      for (const item of o) walk(item);
      return;
    }

    // heuristics for messages
    if ((o.id || o.message_id || o.msg_id) && (o.from || o.to || o.sender || o.wa_id)) {
      messages.push(o);
    }

    // statuses may be in objects named 'statuses' or have 'status' field
    if (o.status && (o.id || o.message_id || o.meta_msg_id || o.recipient_id)) {
      statuses.push(o);
    }
    if (Array.isArray(o.statuses)) {
      for (const s of o.statuses) statuses.push(s);
    }

    for (const k of Object.keys(o)) {
      const v = o[k];
      if (k === 'messages' && Array.isArray(v)) {
        for (const m of v) messages.push(m);
      } else if (typeof v === 'object') {
        walk(v);
      }
    }
  }

  walk(obj);
  return { messages, statuses };
}

function normalizeMessage(m) {
  const id = m.id || m.message_id || m.msg_id || null;
  const meta_msg_id = m.meta_msg_id || (m.context && m.context.id) || null;
  const from = m.from || m.sender || m.wa_id || null;
  const to = m.to || m.recipient || null;
  const text = (m.text && (m.text.body || m.text)) || m.body || m.caption || null;
  const type = m.type || m.message_type || 'text';

  let timestamp = null;
  if (m.timestamp) {
    // assume unix seconds or milliseconds
    if (String(m.timestamp).length === 10) timestamp = new Date(Number(m.timestamp) * 1000);
    else timestamp = new Date(Number(m.timestamp));
  } else if (m.t) {
    timestamp = new Date(Number(m.t) * 1000);
  }

  return { id, meta_msg_id, from, to, text, type, timestamp, raw: m };
}

async function processFile(filePath) {
  const content = fs.readFileSync(filePath, 'utf8');
  let json;
  try {
    json = JSON.parse(content);
  } catch (e) {
    console.warn(`Skipping ${filePath}: invalid JSON`);
    return;
  }

  const { messages, statuses } = findMessageObjects(json);

  for (const m of messages) {
    const nm = normalizeMessage(m);
    if (!nm.id && !nm.meta_msg_id && !nm.text) continue;
    const filter = nm.id ? { id: nm.id } : { meta_msg_id: nm.meta_msg_id };
    const update = { $set: { ...nm, wa_id: nm.from || nm.to } };
    await Message.findOneAndUpdate(filter, update, { upsert: true, new: true });
  }

  for (const s of statuses) {
    const filter = s.id ? { id: s.id } : (s.message_id ? { id: s.message_id } : (s.meta_msg_id ? { meta_msg_id: s.meta_msg_id } : null));
    if (!filter) continue;
    const newFields = {};
    if (s.status) newFields.status = s.status;
    if (s.status === 'delivered' && s.timestamp) {
      newFields.delivered_at = String(s.timestamp).length === 10 ? new Date(Number(s.timestamp) * 1000) : new Date(Number(s.timestamp));
    }
    if (s.status === 'read' && s.timestamp) {
      newFields.read_at = String(s.timestamp).length === 10 ? new Date(Number(s.timestamp) * 1000) : new Date(Number(s.timestamp));
    }
    await Message.findOneAndUpdate(filter, { $set: newFields }, { upsert: false });
  }

  console.log(`Processed ${path.basename(filePath)} -> ${messages.length} messages, ${statuses.length} statuses`);
}

async function processFolder(folder) {
  const files = fs.readdirSync(folder);
  for (const file of files) {
    const full = path.join(folder, file);
    if (fs.statSync(full).isFile() && full.toLowerCase().endsWith('.json')) {
      try {
        await processFile(full);
      } catch (err) {
        console.error('Error processing', full, err);
      }
    }
  }
}

(async () => {
  const folder = process.argv[2] || './payloads';
  if (!fs.existsSync(folder)) {
    console.error('Payload folder not found:', folder);
    process.exit(1);
  }

  await connectDB();
  await processFolder(folder);
  mongoose.disconnect();
  console.log('Done processing payloads.');
})();
