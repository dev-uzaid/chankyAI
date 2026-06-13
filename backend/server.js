import http from 'http';
import { Server } from 'socket.io';
import app from './src/app.js';
import connectDB from './src/config/db.js';
import { initSchedulers } from './src/jobs/cronJobs.js';
import { startRealtimeMarketFeed } from './src/services/zerodhaService.js';

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  // 1. Connect to Database
  await connectDB();

  // 2. Create HTTP Server
  const server = http.createServer(app);

  // 3. Initialize Socket.IO
  const io = new Server(server, {
    cors: {
      origin: '*', // Allow all origins for dev/testing
      methods: ['GET', 'POST'],
    },
  });

  io.on('connection', (socket) => {
    console.log(`Socket client connected: ${socket.id}`);
    
    socket.on('disconnect', () => {
      console.log(`Socket client disconnected: ${socket.id}`);
    });
  });

  // 4. Start Realtime Price Engine (Socket.IO broadcasts)
  startRealtimeMarketFeed(io);

  // 5. Initialize Schedulers (Cron Jobs)
  initSchedulers();

  // 6. Start listening
  server.listen(PORT, () => {
    console.log(`Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
  });
};

startServer().catch((err) => {
  console.error('Fatal: Server startup failed:', err);
  process.exit(1);
});
