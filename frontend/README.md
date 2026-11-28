# TashKent Real Estate — Frontend (Web & Mobile)

Universal **Expo + React Native + NativeWind (Tailwind CSS)** frontend for the **TashKent Land & Plot Registry** platform, connected to the Django REST Framework backend.

---

## Tech Stack

- **Framework:** Expo (`~58.1.0`) + Expo Router (file-based routing in `src/app/`)
- **UI & Styling:** React Native, React Native Web, NativeWind (`^4.2.7`), Tailwind CSS (`^3.4.19`)
- **Language:** TypeScript (`~6.0.3`)
- **Auth & Storage:** JWT (`Bearer` access + automatic refresh) persisted via `@react-native-async-storage/async-storage`
- **Interactive Views:** Custom HTML5 3D Plot Canvas & Google Maps embed (`iframe` on Web, `react-native-webview` on Mobile)

---

## Architecture & Folder Structure

```text
frontend/
├── tailwind.config.js          # NativeWind config (darkMode: "class", scans ./src/**)
├── global.css                  # Tailwind directives
├── src/
│   ├── app/                    # Expo Router screens
│   │   ├── _layout.tsx         # Root Stack wrapped in AuthProvider
│   │   ├── index.tsx           # Editorial Landing Page (User & Admin Sign In CTAs)
│   │   ├── terms.tsx           # 3-Year Lock-In Covenant & Terms page
│   │   ├── auth/
│   │   │   ├── login.tsx       # Dual-portal login (?portal=user | ?portal=admin)
│   │   │   └── register.tsx    # Buyer registration
│   │   ├── admin/              # Admin Portal (protected by role)
│   │   │   ├── _layout.tsx     # Persistent responsive Navbar + Slot
│   │   │   ├── (tabs)/
│   │   │   │   ├── index.tsx   # Admin Dashboard KPIs
│   │   │   │   ├── lands.tsx   # Lands & Plots list (activate/close/block/delete)
│   │   │   │   └── bookings.tsx# Approve / Cancel buyer bookings
│   │   │   ├── create-land.tsx # Create Land + Document Checklist + Flexible Plots
│   │   │   └── manage.tsx      # Users, Payments, Ownerships, Documents & Notifications
│   │   └── user/               # Buyer Portal
│   │       ├── _layout.tsx     # Persistent responsive Navbar + Slot
│   │       ├── (tabs)/
│   │       │   ├── index.tsx   # Listed Plots Marketplace (search & availability filter)
│   │       │   ├── bookings.tsx# My Bookings & payment completion
│   │       │   └── account.tsx # Profile edit, Owned Plots (3-yr lock-in), Payments & Docs
│   │       ├── notifications.tsx # Buyer notifications & mark-as-read
│   │       └── plot/
│   │           ├── [id].tsx    # Plot Detail (3D View, Google Maps, Docs, Share Calculator)
│   │           └── checkout.tsx# Full vs EMI selector & 3-Year Lock-In Agreement
│   ├── components/
│   │   ├── admin/DocumentChecklist.tsx
│   │   ├── common/             # Badge, Button, Card, Input, Navbar
│   │   └── plot/               # OwnershipCalculator, Plot3DViewer, PlotCard, PlotMapViewer
│   ├── context/AuthContext.tsx # Global auth state, signIn, register, updateProfile, signOut
│   ├── services/               # api.ts, authService.ts, propertyService.ts, adminService.ts, bookingService.ts
│   ├── types/index.ts          # Shared TypeScript interfaces
│   └── utils/                  # alert.ts (web-safe alerts), format.ts (INR, area, EMI, 3-yr lock)
```

---

## Application Workflow

1. **Landing & Authentication (`/`, `/auth/login`, `/auth/register`)**
   - Visitors land on `/` and choose **User Sign In** or **Admin Sign In**.
   - Authenticated users are routed to `/admin` (`admin` / `manager` roles) or `/user` (`customer` role).
2. **Admin Workflow (`/admin/*`)**
   - **Dashboard (`/admin`):** View land, plot, booking, and revenue KPIs.
   - **Create Land & Plots (`/admin/create-land`):** Enter land address & coordinates, verify **Ownership Record**, **EC**, and **NOC**, and add any number of plots with dimensions/area and price.
   - **Manage Lands & Bookings (`/admin/lands`, `/admin/bookings`):** Activate/close lands, block/unblock or delete plots, and approve/cancel reservations.
   - **Management Console (`/admin/manage`):** Manage users, payments, ownerships, issue documents, and send notifications.
3. **Buyer Workflow (`/user/*`)**
   - **Marketplace (`/user`):** Search and filter available verified plots.
   - **Plot Detail (`/user/plot/[id]`):** Inspect the interactive **3D Plot View**, **Google Maps Location**, verified documents, and select **1%–100%** ownership with live owned-area and price calculations.
   - **Checkout (`/user/plot/checkout`):** Choose **Full Payment** or **EMI Plan**, accept the **3-Year Non-Sale Lock-In Agreement**, and confirm ownership.
   - **Account & Notifications (`/user/account`, `/user/notifications`):** Edit profile, track owned plot areas & 3-year lock-in dates, view payment history, documents, and notifications.

---

## Backend Setup (Web & Mobile)

The frontend talks to the Django REST API (`/api/`). Make sure the backend is running before using the app.

### 1. For Web (`http://localhost:8081`)

In the project root `.env`, allow the Expo Web origin:

```env
ALLOWED_HOSTS=127.0.0.1,localhost
CORS_ALLOWED_ORIGINS=http://localhost:8081,http://127.0.0.1:8081
```

Start Django:

```bash
python manage.py migrate
python manage.py runserver
```

### 2. For Mobile (Android Emulator, iOS Simulator, or Physical Device)

- **Android Emulator:** `api.ts` automatically uses `http://10.0.2.2:8000/api`. Add `10.0.2.2` to `ALLOWED_HOSTS` in the root `.env`:
  ```env
  ALLOWED_HOSTS=127.0.0.1,localhost,10.0.2.2
  ```
- **iOS Simulator:** Uses `http://127.0.0.1:8000/api` (works with default `runserver`).
- **Physical Phone (Expo Go on same Wi-Fi):**
  1. Find your computer's local IP (e.g., `192.168.1.50`).
  2. Add it to `ALLOWED_HOSTS` in the root `.env`:
     ```env
     ALLOWED_HOSTS=127.0.0.1,localhost,10.0.2.2,192.168.1.50
     ```
  3. Run Django bound to all interfaces:
     ```bash
     python manage.py runserver 0.0.0.0:8000
     ```
  4. Create `frontend/.env` with your machine's LAN IP:
     ```env
     EXPO_PUBLIC_API_URL=http://192.168.1.50:8000/api
     ```

---

## Running the Frontend

```bash
cd frontend
npm install
```

### Run Website (Web)

```bash
npx expo start --web -c
```

### Run on Mobile

```bash
# Start Expo dev server (scan QR code with Expo Go on Android/iOS)
npx expo start -c

# Or launch directly on an emulator/simulator:
npx expo start --android
npx expo start --ios
```

### Typecheck & Lint

```bash
npx tsc --noEmit
npx expo lint
```
