// Service Worker - Push notification handler

self.addEventListener('install', (e) => {
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(clients.claim());
});

// ── Push notification keldi ──────────────────────────────────────
self.addEventListener('push', (event) => {
  if (!event.data) return;

  let data;
  try {
    data = event.data.json();
  } catch {
    data = { type: 'unknown', callerName: 'Noma\'lum' };
  }

  if (data.type === 'incoming_call') {
    const title = `📞 ${data.callerName} qo'ng'iroq qilmoqda`;
    const options = {
      body: 'Qabul qilish uchun bosing',
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      tag: 'incoming-call',
      requireInteraction: true,        // iOS: foydalanuvchi bosmaguncha turadi
      renotify: true,
      data: data,
      actions: [
        { action: 'accept', title: '✅ Qabul' },
        { action: 'reject', title: '❌ Rad' }
      ]
    };

    event.waitUntil(
      self.registration.showNotification(title, options)
    );
  }
});

// ── Notification bosildi ────────────────────────────────────────
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const data = event.notification.data || {};

  if (event.action === 'reject') {
    // Rad etish — sahifani ochmasdan signalni yuborish
    event.waitUntil(
      clients.matchAll({ type: 'window' }).then((windowClients) => {
        windowClients.forEach(client => {
          client.postMessage({ type: 'reject_call', callerId: data.callerId });
        });
      })
    );
    return;
  }

  // Qabul qilish yoki notification tanasi bosildi — sahifani ochish
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      // Agar sahifa allaqachon ochiq bo'lsa
      for (const client of windowClients) {
        if (client.url.includes(self.location.origin)) {
          client.focus();
          client.postMessage({ type: 'incoming_call', ...data });
          return;
        }
      }
      // Yangi oyna ochish
      return clients.openWindow('/').then(newClient => {
        // Biroz kuting sahifa yuklansin, keyin xabar yuboring
        setTimeout(() => {
          newClient?.postMessage({ type: 'incoming_call', ...data });
        }, 1500);
      });
    })
  );
});
