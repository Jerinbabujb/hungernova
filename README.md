# HungerNova: Rescue Food. Share Goods. End Hunger.

A free, working prototype of the HungerNova platform, with three parts:

| Folder | What it is | Tech |
|---|---|---|
| `server/` | API + database + serves the website | Node.js, Express, JSON-file database |
| `web/` | Public website and staff dashboard | React, Vite, Leaflet + OpenStreetMap |
| `mobile/` | Android/iOS app (runs in **Expo Go** or as an **APK**) | React Native, Expo SDK 58 |

Everything is free: no paid APIs, no API keys, no database server. Maps use OpenStreetMap/CARTO tiles. Payments are a **demo checkout** (no real money). Stripe can be added later.

---

## 1. Run it on your computer (5 minutes)

You need [Node.js 20 or newer](https://nodejs.org).

```bash
cd hungernova
npm run setup      # installs server, website and mobile app
npm start          # builds the website and starts everything on port 4000
```

Open **http://localhost:4000**. The terminal also prints your computer's Wi-Fi address (for example `http://192.168.1.20:4000`). Your phone needs it.

**Demo logins** (password `demo123`), or use the one-click "Try a demo role" buttons:

| Email | Role |
|---|---|
| admin@hungernova.org | Platform admin |
| center@hungernova.org | Collection center / food bank manager |
| org@hungernova.org | Verified nonprofit (campaigns, needs) |
| business@hungernova.org | Restaurant / grocery partner |
| donor@hungernova.org | Donor + auction buyer |
| driver@hungernova.org | Volunteer driver |
| volunteer@hungernova.org | Volunteer |
| recipient@hungernova.org | Person needing help |
| counselor@hungernova.org | Recovery counselor |

Reset the demo data any time: `npm run reset-data`.

---

## 2. Run the app on your Android phone with Expo Go (no build needed)

1. Install **Expo Go** from the Google Play Store.
2. Keep the server running (`npm start`) and connect your phone to the **same Wi-Fi** as your computer.
3. In a second terminal:
   ```bash
   cd hungernova/mobile
   npx expo start
   ```
4. Scan the QR code with Expo Go. The app finds the server on your computer automatically.
   If it shows "Not connected", go to **Account → Server** and enter the address printed by the server (e.g. `http://192.168.1.20:4000`).

> If your Wi-Fi blocks device-to-device traffic (common on office/public networks), use a phone hotspot, or run `npx expo start --tunnel` and set the server address manually.

---

## 3. Get a real APK file (pick one, all free)

### Option A: GitHub Actions (recommended, nothing to install)
1. Create a free GitHub account and a new repository, then upload this whole `hungernova` folder (or `git push` it).
2. Open the repository's **Actions** tab, choose **Build Android APK**, and click **Run workflow**.
3. After ~15 minutes, open the finished run and download **HungerNova-apk** (a zip containing `app-release.apk`).
4. Copy the APK to your phone, open it, and allow "Install unknown apps" when Android asks.

The workflow file is `.github/workflows/android-apk.yml`.

### Option B: Expo EAS cloud build (free tier)
```bash
cd mobile
npx eas-cli@latest login          # free Expo account
npm run apk:cloud                 # builds an installable .apk in the cloud
```
EAS gives you a download link and QR code when the build finishes.

### Option C: Build on your own computer
Requires Android Studio (for the Android SDK) and JDK 17.
```bash
cd mobile
npm run apk:local
# APK: mobile/android/app/build/outputs/apk/release/app-release.apk
```

**Using the APK:** the APK talks to your server over Wi-Fi. Open the app, go to **Account → Server**, enter your computer's address, and tap **Save & test**. To use it anywhere, deploy `server/` to any free Node host and enter that URL instead.

---

## 4. What's included

**Public website and app**
- **Find Free Food:** interactive map + directory of food banks, free meals, community fridges, shelters, collection centers, hubs. Search by name/address/city/ZIP/food type, filter by type and distance, "use my location", directions.
- **Food distributions:** upcoming free food events on the map, capacity, optional pre-registration, volunteer needs.
- **Request food:** household size, children/seniors, dietary needs, allergies, urgency, pickup or delivery. Privacy-limited for staff. Delivery requests become driver tasks automatically.
- **Donate food:** donor type, food type, quantity, allergens, expiry, storage, pickup window, drop-off center, safety checklist. Pickups become driver tasks. Food rescue board shows soonest-expiring first.
- **Donate clothing:** sizes, gender, season, condition, photos, cleanliness confirmation, destination choice.
- **Donate furniture, electronics, home and education goods:** photos, dimensions, value, faults, data-wipe confirmation, ownership declaration, prohibited-items policy, large-item handling, receipts and status history.
- **Free items + needs board:** browse/request donated goods. Organizations post specific needs (sizes, uniforms, beds) and donors pledge.
- **Barter & exchange:** offer/want listings, proposals, chat, accept/decline/complete, dispute reporting, handoff via collection center or volunteer. Clearly optional and never required for aid.
- **Auctions & resale:** timed auctions with live countdown, min increments, reserve, anti-fraud checks, outbid alerts, fixed-price buy-now, orders, demo payment, disputes, proceeds tracked separately.
- **Donate money & campaigns:** general fund, one-time/monthly, anonymous option, receipts, GoFundMe-style campaigns with progress, donors, updates, share link, use-of-funds, admin approval.
- **Drug & alcohol recovery support:** emergency guidance (911/988/naloxone), SAMHSA National Helpline 1-800-662-4357, FindTreatment.gov, map + directory of programs (detox, outpatient, residential, medication-assisted, counseling, support groups, sober living, youth, family), filters for free/sliding scale, a confidential callback request (can be anonymous, readable only by verified counselors), links to food and shelter.
- **Volunteer:** profile (availability, service area, preferred tasks), shifts with training and safety notes, sign-up, service-hour tracking.
- **Deliveries (Uber Eats-style):** driver dashboard, accept tasks, status steps (en route → picked up → delivered), proof of delivery, special handling notes, nearest-neighbor route optimization on a map, auto-assign to nearest driver.
- **Partners:** sponsorship packages and partner inquiries.
- **Help assistant:** chat in English and Spanish that finds nearby food, distributions, goods, recovery help and shifts (rule-based and free; swap in an AI model later).
- **Support, about, impact report, legal pages.**

**Roles:** recipient, donor, business, volunteer, driver, center manager, nonprofit organization, recovery counselor, auction buyer, admin. Business, nonprofit, center and counselor roles require admin verification.

**Staff dashboard:** overview stats, user verification and suspension, goods review (approve / route to auction / exchange / reject), campaign approval with suspicious-campaign flags, food request queue, inventory management, expiry and low-stock alerts, duplicate detection, smart matching (donations ↔ requests and needs), demand forecast, recovery inbox, finance with separate funds and refunds, partners, support tickets, reports and disputes, audit log, and create forms for distributions, shifts, auctions and centers.

---

## 5. Before a real launch
- Replace demo checkout with Stripe Checkout + verified webhooks (`demoCharge()` in `server/src/index.js`).
- Move from the JSON file database to PostgreSQL or MongoDB.
- Replace sample listings (marked "sample") with verified real partners.
- Complete the legal, tax, food-safety, insurance, privacy and payment-provider reviews listed on the Legal page.

Run the API test suite with `npm test`.
