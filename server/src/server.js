require('dotenv').config();
const http = require('http');
const { Server } = require('socket.io');

const createApp = require('./app');
const connectDB = require('./config/db');
const { registerSocketHandlers } = require('./sockets');

const PORT = process.env.PORT || 5000;

async function start() {
  await connectDB(process.env.MONGO_URI);

  const app = createApp();
  const server = http.createServer(app);

  const io = new Server(server, {
    cors: {
      origin: process.env.CLIENT_URL || '*',
      credentials: true
    }
  });

  registerSocketHandlers(io);
  app.set('io', io);

  server.listen(PORT, () => {
    console.log(`TaskFlow server listening on port ${PORT}`);
  });

  return server;
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
