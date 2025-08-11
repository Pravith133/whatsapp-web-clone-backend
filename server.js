require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const Message = require('./models/Message');

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 4000;
const MONGO_URI = process.env.MONGO_URI;
if (!MONGO_URI) {
  console.error("Set MONGO_URI in .env");
  process.exit(1);
}

mongoose.connect(MONGO_URI).then(() => console.log("MongoDB connected")).catch(err => { console.error(err); process.exit(1); });

// Get list of chats (unique wa_id) with last message
app.get('/chats', async (req, res) => {
  try {
    const agg = await Message.aggregate([
      { $sort: { timestamp: -1, createdAt: -1 } },
      {
        $group: {
          _id: "$wa_id",
          lastMessage: { $first: "$text" },
          lastTimestamp: { $first: "$timestamp" },
          sample: { $first: "$$ROOT" }
        }
      },
      { $sort: { lastTimestamp: -1 } }
    ]);
    res.json(agg);
  } catch (err) {
    console.error(err);
    res.status(500).send('Server error');
  }
});

// Get all messages for one wa_id
app.get('/chats/:wa_id', async (req, res) => {
  const wa_id = req.params.wa_id;
  try {
    const messages = await Message.find({ wa_id }).sort({ timestamp: 1, createdAt: 1 });
    res.json(messages);
  } catch (err) {
    console.error(err);
    res.status(500).send('Server error');
  }
});

// Send message (demo)
app.post('/send', async (req, res) => {
  try {
    const { wa_id, from, to, text } = req.body;
    const newMsg = new Message({
      wa_id,
      from,
      to,
      id: `local-${Date.now()}`,
      text,
      type: 'text',
      timestamp: new Date(),
      status: 'sent',
      raw: { demo: true }
    });
    await newMsg.save();
    res.json(newMsg);
  } catch (err) {
    console.error(err);
    res.status(500).send('Server error');
  }
});

app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
