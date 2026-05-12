require('dotenv').config({ path: '../.env' });
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const TelegramBot = require('node-telegram-bot-api');
const webpush = require('web-push');
const path = require('path');
const fs = require('fs');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' }
});

app.use(express.json());
app.use(express.static(path.join(__dirname, '../public')));

// ─── Web Push sozlama ───────────────────────────────────────────
webpush.setVapidDetails(
  'mailto:' + process.env.ADMIN_EMAIL,
  process.env.VAPID_PUBLIC_KEY,
  process.env.VAPID_PRIVATE_KEY
);

// ─── Push subscription saqlash (xotirada, production-da DB kerak) ──
let savedSubscription = null;

app.post('/api/subscribe', (req, res) => {
  savedSubscription = req.body;
  fs.writeFileSync('./subscription.json', JSON.stringify(savedSubscription));
  console.log('✅ Push subscription saqlandi');
  res.json({ ok: true });
});

// Serverda saqlangan subscriptionni yuklash
if (fs.existsSync('./subscription.json')) {
  savedSubscription = JSON.parse(fs.readFileSync('./subscription.json'));
  console.log('✅ Avvalgi subscription yuklandi');
}

// ─── VAPID public key endpointi ────────────────────────────────
app.get('/api/vapid-key', (req, res) => {
  res.json({ publicKey: process.env.VAPID_PUBLIC_KEY });
});

// ─── Telegram Bot ───────────────────────────────────────────────
const bot = new TelegramBot(process.env.BOT_TOKEN, { polling: true });

bot.onText(/\/start/, (msg) => {
  bot.sendMessage(msg.chat.id,
    '👋 Salom! Qo\'ng\'iroq qilish uchun /call buyrug\'ini yuboring.'
  );
});

bot.onText(/\/call/, async (msg) => {
  const callerId = msg.chat.id;
  const callerName = msg.from.first_name || 'Noma\'lum';

  console.log(`📞 Qo'ng'iroq: ${callerName} (${callerId})`);

  if (!savedSubscription) {
    bot.sendMessage(callerId, '❌ Egasi hali PWA-ni ochib Push-ga ruxsat bermagan.');
    return;
  }

  // iOS PWA-ga push notification yuborish
  try {
    await webpush.sendNotification(savedSubscription, JSON.stringify({
      type: 'incoming_call',
      callerId: callerId.toString(),
      callerName: callerName
    }));
    bot.sendMessage(callerId, '📲 Qo\'ng\'iroq yuborildi, javob kutilmoqda...');
  } catch (err) {
    console.error('Push xatosi:', err);
    bot.sendMessage(callerId, '❌ Xatolik yuz berdi, qayta urinib ko\'ring.');
  }
});

// ─── WebRTC Signaling (Socket.io) ──────────────────────────────
// Bog'langan socketlarni saqlash
const sockets = {}; // { userId: socketId }

io.on('connection', (socket) => {
  console.log('🔌 Yangi ulanish:', socket.id);

  // Foydalanuvchi o'zini tanishtiradi
  socket.on('register', (userId) => {
    sockets[userId] = socket.id;
    socket.userId = userId;
    console.log(`📌 Ro'yxatga olindi: ${userId}`);
  });

  // Caller → Owner: offer yuborish
  socket.on('offer', ({ to, offer, callerName }) => {
    const targetSocket = sockets[to];
    if (targetSocket) {
      io.to(targetSocket).emit('offer', {
        from: socket.userId,
        callerName,
        offer
      });
    }
  });

  // Owner → Caller: answer yuborish
  socket.on('answer', ({ to, answer }) => {
    const targetSocket = sockets[to];
    if (targetSocket) {
      io.to(targetSocket).emit('answer', { answer });
    }
  });

  // ICE candidate almashinuvi
  socket.on('ice-candidate', ({ to, candidate }) => {
    const targetSocket = sockets[to];
    if (targetSocket) {
      io.to(targetSocket).emit('ice-candidate', { candidate });
    }
  });

  // Qo'ng'iroqni rad etish
  socket.on('reject', ({ to }) => {
    const targetSocket = sockets[to];
    if (targetSocket) {
      io.to(targetSocket).emit('rejected');
    }
  });

  // Qo'ng'iroqni tugatish
  socket.on('hangup', ({ to }) => {
    const targetSocket = sockets[to];
    if (targetSocket) {
      io.to(targetSocket).emit('hangup');
    }
  });

  socket.on('disconnect', () => {
    if (socket.userId) {
      delete sockets[socket.userId];
    }
  });
});

// ─── Server ishga tushirish ─────────────────────────────────────
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`🚀 Server ishlamoqda: http://localhost:${PORT}`);
});
