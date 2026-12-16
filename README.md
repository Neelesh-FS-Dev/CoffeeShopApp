# ☕ Coffee Shop App — Full Stack

A complete coffee-shop ordering platform: a **React Native (CLI, TypeScript, no Expo)** mobile app for Customers, Staff/Baristas and Admins, backed by a **Node.js + Express + TypeScript** API with **PostgreSQL + Sequelize**, **Redis**, **Socket.io**, **JWT + OTP auth**, **Razorpay** payments, **Cloudinary** uploads, **FCM** push and **Nodemailer** email.

```
CoffeeShopApp/
├── backend/            # Node + Express + TS API
│   └── src/
│       ├── config/     # env, db (Sequelize), redis, logger
│       ├── models/     # Sequelize models + associations
│       ├── services/   # otp, token, payment, cloudinary, fcm, email, loyalty, coupon, pricing, queue, socket
│       ├── middleware/  # auth, error, validate (zod), upload (multer), rateLimit
│       ├── controllers/ # request handlers per domain
│       ├── routes/     # express routers (mounted under /api)
│       ├── sockets/    # Socket.io auth + rooms
│       ├── cron/       # node-cron scheduled jobs
│       └── seeders/    # seed.ts (demo data) + sync.ts
└── src/                # React Native app
    ├── api/            # axios client + typed endpoint wrappers
    ├── store/          # Redux Toolkit (auth, cart)
    ├── services/       # storage, socket, push
    ├── components/     # shared UI kit
    ├── navigation/     # role-based navigators
    ├── screens/        # auth / customer / staff / admin
    ├── theme/          # design tokens
    ├── hooks/ utils/ types/
```

---

## 1. Backend

### Prerequisites
- Node 22+
- PostgreSQL running locally (or a `DATABASE_URL`)
- Redis running locally (optional in dev — features degrade gracefully)

### Setup
```bash
cd backend
cp .env.example .env          # fill in credentials (see below)
npm install
createdb coffeeshop           # or point DATABASE_URL at an existing db
npm run seed                  # recreates schema + inserts demo data
npm run dev                   # starts API on http://localhost:4000
```

`npm run dev` syncs the schema automatically in development (`sequelize.sync({ alter: true })`). Use `npm run seed` once to load demo categories, products, tables, coupons and accounts.

### Demo accounts (created by the seeder)
| Role | Login |
|------|-------|
| Admin | `admin@coffeeshop.com` / `admin123` |
| Staff | `staff@coffeeshop.com` / `staff123` |
| Customer | phone `+919999999999` — OTP is printed to the server console in dev (`OTP_DEV_MODE=true`) |

### Environment variables
`PORT, DATABASE_URL, REDIS_URL, JWT_SECRET, JWT_REFRESH_SECRET, TWILIO_SID, TWILIO_AUTH_TOKEN, TWILIO_PHONE, RAZORPAY_KEY_ID, RAZORPAY_SECRET, CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_SECRET, FIREBASE_SERVICE_ACCOUNT_JSON, SMTP_USER, SMTP_PASS, FRONTEND_URL` — see `backend/.env.example`.

Every third-party integration **degrades gracefully** when its credentials are absent, so you can run the whole app locally with just Postgres:
- OTP → printed to console + returned in the API response (`OTP_DEV_MODE`)
- Razorpay → mock order/verify
- Cloudinary → placeholder image URL
- FCM / SMTP → logged instead of sent

### Key business logic
- **Loyalty** — earn 1 pt / ₹10; 100 pts = ₹10; birthday 2× for 7 days; expire after 6 months of inactivity (cron). Staff never earn.
- **Coupons** — `FLAT50` (₹50 off > ₹300), `SAVE10` (10% off max ₹100), `FREECOOKIE` (free item), `LOYALTY2X` (double points).
- **Queue** — every active order gets a position; ETA = sum of `preparationTime` of orders ahead; recomputed and pushed over Socket.io on every change.
- **Cron** — midnight (reset stats + expire coupons), Monday 09:00 (weekly loyalty email), every 15 min (booking reminders ~1h ahead), every 5 min (promote scheduled orders), daily 01:00 (expire inactive points).

### Socket.io events
`order:new` (→ staff/admin), `order:status_update` (→ customer + order room), `queue:update` (→ waiting customer / staff board), `table:occupied` (→ admin/staff). Clients authenticate with the JWT access token in `handshake.auth.token`.

---

## 2. Mobile app

### Setup
```bash
# from repo root
npm install
# iOS only:
cd ios && pod install && cd ..

npm start                 # Metro
npm run android           # or
npm run ios
```

> Native modules used: `react-native-razorpay`, `@react-native-firebase/*`, `react-native-camera-kit` (QR), `react-native-vector-icons`, `react-native-svg`. These require the usual native linking / `pod install` and (for Firebase) `google-services.json` / `GoogleService-Info.plist`. Vector-icons fonts must be linked per platform.

The app talks to the API at `http://10.0.2.2:4000/api` on Android emulators and `http://localhost:4000/api` on iOS simulators (see `src/config/index.ts`). Change this for a physical device or staging.

### Roles & navigation
On login the app inspects the user's `role` and mounts the matching navigator:
- **Customer** → bottom tabs (Home, Menu, Rewards, Orders, Profile) + stack (Product Detail, Cart, Checkout, Order Tracking, Table Booking, Notifications, Favourites, Address Book, Scan Table).
- **Staff** → Live Orders Kanban, Order Detail, Menu Availability, Bookings, QR scanner.
- **Admin** → tabs (Dashboard, Analytics, Menu Manager, More) + stack (Product/Category forms, Tables & QR, Coupons, Staff, Bookings, Shifts, Broadcast, All Orders).

---

## 3. Build order followed
Backend (init → models → auth → products → orders/payments → sockets → loyalty/coupons → bookings → analytics → cron) then Mobile (init → auth → menu → cart/checkout → tracking → loyalty → booking → staff → admin → push). See the task list in the repo history.

## 4. Notes / next steps
- Replace `sequelize.sync` with proper migrations before production.
- Add automated tests (the structure is test-friendly: services are pure, controllers are thin).
- Wire real Firebase config files for push to function on device.
