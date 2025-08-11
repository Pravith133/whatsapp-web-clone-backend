WhatsApp Web Clone — Backend
---------------------------
This backend provides:
- a payload processor (processor.js) to read JSON payloads and insert/update messages into MongoDB
- a small Express API (server.js) with endpoints:
  GET /chats
  GET /chats/:wa_id
  POST /send

Setup:
1. Copy .env.example to .env and set MONGO_URI
2. Place sample JSON payload files into the payloads/ folder
3. Install dependencies: npm install
4. Run payload processor: npm run process-payloads
5. Start server: npm start
