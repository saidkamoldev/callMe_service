# 📞 Qo'ng'iroq Tizimi — O'rnatish Qo'llanmasi

## 1-qadam: VPS-ga ulanish va Node.js o'rnatish

```bash
ssh root@YOUR_SERVER_IP

# Node.js 20 o'rnatish
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs

# Versiyani tekshirish
node -v   # v20.x.x chiqishi kerak
npm -v    # 10.x.x chiqishi kerak
```

---

## 2-qadam: Loyihani serverga yuklash

```bash
# Uy papkasiga o'tish
cd /home

# Papka yaratish va fayllarni yuklash (mahalliy kompyuterdan):
# scp -r ./call-app root@YOUR_SERVER_IP:/home/call-app

# Yoki git orqali:
# git clone https://github.com/sizning-repo/call-app.git

cd call-app
npm install
```

---

## 3-qadam: Telegram Bot yaratish

1. Telegramda **@BotFather** ni oching
2. `/newbot` yuboring
3. Bot nomini kiriting (masalan: `Mening Qo'ng'iroq Botim`)
4. Username kiriting (masalan: `my_call_bot`)
5. **Token**ni nusxalang — keyingi qadamda kerak

---

## 4-qadam: VAPID Keys yaratish

```bash
cd /home/call-app
npx web-push generate-vapid-keys
```

Natija shunday ko'rinadi:
```
Public Key: BNxyz123...
Private Key: abc456...
```
Ikkalasini nusxalab oling.

---

## 5-qadam: .env faylini to'ldirish

```bash
cp .env.example .env
nano .env
```

Quyidagilarni to'ldiring:
```env
BOT_TOKEN=7123456789:AAHxyz...       # BotFather dan olgan token
VAPID_PUBLIC_KEY=BNxyz123...          # Yuqoridagi Public Key
VAPID_PRIVATE_KEY=abc456...           # Yuqoridagi Private Key
ADMIN_EMAIL=siz@email.com
PORT=3000
```

`Ctrl+X` → `Y` → `Enter` (saqlash)

---

## 6-qadam: Nginx o'rnatish va domen sozlash

```bash
sudo apt install nginx -y

# Nginx config yaratish
sudo nano /etc/nginx/sites-available/call-app
```

Quyidagini yozing (yourdomain.com o'rniga o'zingizning domeningizni qo'ying):
```nginx
server {
    listen 80;
    server_name yourdomain.com www.yourdomain.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

```bash
# Saqlash va yoqish
sudo ln -s /etc/nginx/sites-available/call-app /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

---

## 7-qadam: SSL sertifikat (HTTPS) — iOS uchun MAJBURIY

```bash
sudo apt install certbot python3-certbot-nginx -y
sudo certbot --nginx -d yourdomain.com -d www.yourdomain.com
```

Email so'raganda — emailingizni kiriting.
Avtomatik redirect so'raganda — `2` (Yes) tanlang.

---

## 8-qadam: Serverni doim ishlab turishini ta'minlash (PM2)

```bash
sudo npm install -g pm2

cd /home/call-app
pm2 start server/index.js --name call-app
pm2 save
pm2 startup   # Ko'rsatma chiqadi, uni bajaring
```

Tekshirish:
```bash
pm2 status      # running ko'rinishi kerak
pm2 logs call-app  # loglarni ko'rish
```

---

## 9-qadam: iOS-da PWA sifatida o'rnatish

1. iPhone-da **Safari** ni oching (Chrome emas!)
2. `https://yourdomain.com` ga kiring
3. Pastdagi **Share** (ulashish) tugmasini bosing
4. **"Add to Home Screen"** (Bosh ekranga qo'shish) tanlang
5. **"Add"** bosing
6. Bosh ekranda ilovani oching
7. **"Ruxsat berish"** tugmasini bosib Push-ga ruxsat bering ✅

---

## 10-qadam: Telegram botini sozlash

Telegram botingizga yozing:
```
/start
```

Bot javob berishi kerak. Keyin `/call` yuboring — iOS-da notification kelishi kerak!

---

## Muammolar va yechimlar

| Muammo | Yechim |
|--------|--------|
| Push notification kelmayapti | Safari-da ochganingizni va Home Screen-da ekanligini tekshiring |
| Bot javob bermayapti | `pm2 logs call-app` da xatolikni ko'ring |
| HTTPS ishlamayapti | `sudo certbot renew` va Nginx config tekshiring |
| Mikrofon ishlamayapti | Safari settings → yourdomain.com → Mikrofon: Allow |
| WebRTC ulanmayapti | STUN server ishlayotganini tekshiring, TURN kerak bo'lishi mumkin |

---

## Foydali buyruqlar

```bash
pm2 restart call-app   # Serverni qayta ishga tushirish
pm2 logs call-app      # Real-time loglar
pm2 stop call-app      # To'xtatish
sudo nginx -t          # Nginx config tekshirish
sudo systemctl status nginx  # Nginx holati
```
