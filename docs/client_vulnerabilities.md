# Client Vulnerabilities & UX Risks

This document tracks client-side security, session-handling, navigation, data-integrity, and UI consistency risks identified in the MabRealities (Tashkent Real Estate) platform (`frontend/` and related API integrations), complementing [VULNERABILITIES_AND_RISKS.md](../VULNERABILITIES_AND_RISKS.md).

---

## 1. Unintended Periodic Redirect to Dashboard (`index.tsx` + `AuthContext.tsx`)

- **Severity:** High (Navigation Disruption & Session Stability)
- **Affected Area:**
  - `frontend/src/app/index.tsx`
  - `frontend/src/context/AuthContext.tsx`
  - `frontend/src/app/_layout.tsx`
- **Status:** Resolved (`index.tsx` now guards on `pathname === '/'`, and `AuthContext.tsx` stabilizes `user` references and ignores transient background errors)

### Description
1. The root landing route (`index.tsx`) watches `[user, loading]` and redirects logged-in users to `/admin` or `/user`. Because `AuthProvider` wraps the root `<Stack>`, if `/` remained mounted in the background stack, any update to `user` re-triggered the redirect.
2. `AuthContext` polls `authService.getMe()` every 60 seconds and on tab focus, replacing `user` with a new object reference each time and previously logging the user out on any transient error.

### What Happens in the Workflow (Example)
A user signs in, navigates to **Layouts** or **My Bookings**, and after a few seconds (when the background sync timer or tab-focus check runs), the app suddenly kicks them back to the main dashboard (`/admin` or `/user`) or logs them out on a brief network hiccup.

### Risks
1. **Loss of User Context / Form State:** Navigating away mid-flow discards unsaved inputs, filters, or scroll positions.
2. **False Logouts on Transient Errors:** Treating temporary 5xx/network errors as `401` forces unnecessary re-logins.
3. **Unnecessary Re-Renders:** Replacing `user` with a new object reference every 60 seconds re-renders all `useAuth()` consumers.

### Recommended Remediation
1. Only run the root redirect in `index.tsx` when `pathname === '/'` or `pathname === ''`.
2. Keep the previous `user` object reference in `AuthContext` when `JSON.stringify(prev) === JSON.stringify(me)`.
3. Ignore transient network/5xx errors in background `refreshUser()` and rely on `api.ts`'s `401` handler for genuine session expiration.

---

## 2. Inconsistent Font Families & Missing Native Font Loading

- **Severity:** Medium (UI/Brand Inconsistency & Cross-Platform Parity)
- **Affected Area:**
  - `frontend/src/app/_layout.tsx`
  - `frontend/tailwind.config.js`
  - `frontend/src/constants/theme.ts`
- **Status:** Partially Resolved (Shared `SERIF_STYLE` in `frontend/src/constants/theme.ts` and `tailwind.config.js` aligned to `Jost` & `Cormorant Garamond` across all screens/components; native iOS/Android `expo-font` loading in `_layout.tsx` still pending)

### Description
Previously, `_layout.tsx` loaded `Cormorant Garamond` & `Jost` on web only, `tailwind.config.js` referenced unloaded `DM Sans` & `Playfair Display`, `index.tsx` used `Georgia`, and 20+ files duplicated local `SERIF_STYLE` constants.

### What Happens in the Workflow (Example)
On web, headings on the landing page, login page, and dashboard appeared in different fonts. On native iOS and Android devices, custom fonts are not bundled via `expo-font`, so the app falls back to default system fonts.

### Risks
1. **Visual & Brand Drift:** Headings and cards look different across pages and platforms.
2. **Maintenance Overhead:** Updating typography requires editing many duplicated constants.

### Recommended Remediation
1. Align `tailwind.config.js` (`fontFamily.sans` and `fontFamily.serif`) with `Jost` and `Cormorant Garamond`. *(Done)*
2. Centralize `SERIF_STYLE` in `frontend/src/constants/theme.ts` across all screens and components. *(Done)*
3. Bundle and load `Cormorant Garamond` and `Jost` in `_layout.tsx` via `expo-font` so native iOS/Android builds match web.

---

## 3. Unvalidated `postMessage` Origin & Wildcard Target on Map Frames

- **Severity:** Medium (Cross-Frame Spoofing / Information Leakage)
- **Affected Area:**
  - `frontend/src/components/common/ExploreLandsMap.tsx`
  - `frontend/src/components/admin/LocationPickerField.tsx`
- **Status:** Resolved (`ev.source` and `ev.origin` validated on both parent and iframe listeners; explicit `parentOrigin` / `window.location.origin` passed to `postMessage`)

### Description
The Leaflet/MapLibre HTML embedded inside web `iframe`s previously posted messages to the parent window using the wildcard `'*'` target and listened to `window.addEventListener('message', ...)` without checking `ev.origin` or `ev.source`.

### What Happens in the Workflow (Example)
When a user clicks a pin on the **Explore Lands** map or drags a pin in the Admin **Location Picker**, the map iframe and the main React page communicate via `postMessage`. Without origin/source checks, any other embedded frame or malicious browser extension on the page could send a fake `{ type: 'select_land', id: 5 }` or `{ type: 'pin', ... }` message and hijack the selection.

### Risks
1. **Spoofed Map Actions:** Untrusted frames or scripts can trigger UI state changes (`select_land`, `focus_land`, `pin`).
2. **Broadcast Leakage:** Using `'*'` as the `postMessage` target does not restrict which parent origin can receive the message.

### Recommended Remediation
1. Pass `window.location.origin` as `targetOrigin` instead of `'*'` on web.
2. Validate `ev.source` (`iframeRef.current?.contentWindow` / `window.parent`) and `ev.origin` in every `message` listener.

---

## 4. JWT Tokens Stored in Unencrypted `AsyncStorage` / `localStorage`

- **Severity:** Medium (Session Token Exposure)
- **Affected Area:**
  - `frontend/src/services/api.ts` (lines 4–39)
- **Status:** Open

### Description
Both `tashkent_access_token` and `tashkent_refresh_token` are saved via `@react-native-async-storage/async-storage`. On web, this stores plaintext JWTs in `localStorage`; on mobile (iOS/Android), `AsyncStorage` is unencrypted.

### What Happens in the Workflow (Example)
When a user logs in on the website, their access and 7-day refresh tokens are written directly into `localStorage`. If any third-party script or XSS bug ever executes on the page, it can read both tokens and impersonate that buyer or admin from another browser.

### Risks
1. **Web XSS Token Theft:** Any JavaScript running on the same origin can read `localStorage` and steal the session.
2. **Unencrypted Mobile Storage:** On rooted/jailbroken devices or unencrypted backups, plaintext `AsyncStorage` exposes 7-day refresh tokens.

### Recommended Remediation
1. On **native (iOS/Android)**, install and use `expo-secure-store` (Keychain / EncryptedSharedPreferences).
2. On **web**, move refresh tokens to `HttpOnly`, `Secure`, `SameSite` cookies set by Django, or keep token lifetimes short and strictly eliminate XSS vectors.

---

## 5. Client-Only Persistence & Local Cache Overriding Server Data

- **Severity:** High (Data Desynchronization & Cross-Device Inconsistency)
- **Affected Area:**
  - `frontend/src/services/termsService.ts`
  - `frontend/src/services/adminService.ts` (`saveLandVerificationDocs` / `getAllLandVerificationDocs`)
  - `frontend/src/services/authService.ts` (`USER_ADDRESS_PREFIX`, `logout()`)
- **Status:** Open

### Description
1. **Terms & Conditions (`termsService.ts`):** Admin edits and newly added terms are saved only in `AsyncStorage` (`tashkent_custom_terms_v1`), with no backend database persistence.
2. **Land Verification Docs (`adminService.ts`):** `saveLandVerificationDocs` persists verification doc metadata only in `AsyncStorage` (`tashkent_land_verification_docs`).
3. **User Address Override (`authService.ts`):** `getMe()` overwrites the server's `user.address` with `AsyncStorage.getItem('tashkent_user_address_' + user.id)` whenever a local entry exists.
4. **Incomplete Logout Cleanup (`authService.ts`):** `logout()` only clears JWT tokens, leaving `tashkent_local_agreements`, `tashkent_custom_terms_v1`, `tashkent_land_verification_docs`, and `tashkent_user_address_*` in `localStorage` across account switches on the same browser.

### What Happens in the Workflow (Example)
- An admin edits **Terms & Conditions** on Chrome on their laptop. When a buyer opens the site on their phone, the buyer **still sees the old default terms** because the changes were never saved to the server.
- Conversely, if an admin edits terms and logs out, and a buyer logs in on the **same browser**, the buyer sees the locally cached data left behind in `localStorage`.
- If a user updates their address on another device, logging into an older browser overwrites their new address with the stale cached one.

### Risks
1. **Cross-Device Desync:** Legal terms and verification metadata do not sync across devices or browsers.
2. **Stale Cache Overriding DB:** Local cache silently replaces authoritative server profile data.
3. **Shared-Browser Data Overlap:** Cached entries remain in `localStorage` after logout.

### Recommended Remediation
1. Persist Terms & Conditions and Land Verification Docs in the Django backend and fetch them via API.
2. Remove the `USER_ADDRESS_PREFIX` override in `authService.getMe()` so the backend profile is always the source of truth.
3. Clear user/session caches (e.g., `tashkent_local_agreements`) in `authService.logout()`.

---

## 6. Duplicate API Fan-Out & Split Notification Endpoints

- **Severity:** Low (Performance & Maintainability)
- **Affected Area:**
  - `frontend/src/services/propertyService.ts`
  - `frontend/src/services/bookingService.ts` & `frontend/src/app/user/notifications.tsx`
- **Status:** Resolved (`getEnrichedLayouts()` now fetches plots, layouts, and projects once in parallel; `user/notifications.tsx` standardized on `notificationService.markRead()`)

### Description
1. `propertyService.getEnrichedLayouts()` previously called `getLayouts()`, `getProjects()`, and `getEnrichedPlots()`, while `getEnrichedPlots()` called `getLayouts()` and `getProjects()` a second time—causing 6 API requests instead of 3 on every load and 30-second poll.
2. Marking notifications read used two different endpoints (`PATCH /notifications/{id}/` in `bookingService.ts` vs `POST /notifications/{id}/mark-read/` in `notificationService.ts`).

### What Happens in the Workflow (Example)
Opening **Explore** or **Layouts** sent duplicate requests for the same projects and layouts every time the page loaded or refreshed in the background, slowing down page loads on slower connections.

### Risks
1. **Unnecessary Server & DB Load:** Doubles property API traffic during polling.
2. **Inconsistent API Usage:** Two different code paths for marking notifications read.

### Recommended Remediation
1. Fetch `getLayouts()`, `getProjects()`, and `getPlots()` once in parallel in `getEnrichedLayouts()`. *(Done)*
2. Standardize on `notificationService.markRead()`. *(Done)*

---

## 7. Stored XSS Risk in Map WebViews / Iframes (`ExploreLandsMap` & `PlotMapViewer`)

- **Severity:** High (Cross-Site Scripting in Map Frame)
- **Affected Area:**
  - `frontend/src/components/common/ExploreLandsMap.tsx`
  - `frontend/src/components/plot/PlotMapViewer.tsx`
- **Status:** Resolved (`JSON.stringify` escaped for `</script>`, `escapeHtml` applied to Leaflet pin/popup HTML in `ExploreLandsMap.tsx`, and `textContent` DOM node used for `bindPopup` in `PlotMapViewer.tsx`)

### Description
Both map components previously embedded `JSON.stringify(...)` values directly inside `<script>` tags without escaping `</script>`, and `ExploreLandsMap.tsx` concatenated `item.name`, `item.plotsText`, and `item.priceText` directly into Leaflet HTML strings (`L.divIcon` and `bindPopup`).

### What Happens in the Workflow (Example)
If a project name or location contained HTML tags like `<img ...>` or `<script>`, opening the **Explore Lands** map or **Plot Map** would cause the browser inside the map frame to execute that text as HTML/JavaScript instead of displaying it as plain text.

### Risks
1. **Script Execution in Map Frame:** Malicious markup in project/location fields could run unintended JavaScript inside the map frame.
2. **Broken Map Rendering:** Unescaped HTML characters can break Leaflet markers and popups.

### Recommended Remediation
1. Escape `<` (`\u003c`) when embedding `JSON.stringify(...)` inside `<script>` tags.
2. Escape HTML entities or use `document.createElement` + `textContent` for map labels and popups.

---

## 8. Concurrent `401` Token-Refresh Race Condition

- **Severity:** Medium (Intermittent Forced Logouts)
- **Affected Area:**
  - `frontend/src/services/api.ts` (lines 61–106, 152–165)
- **Status:** Resolved (`refreshAccessToken()` now deduplicates concurrent `401` refreshes via a shared `inFlightRefresh` promise)

### Description
`refreshAccessToken()` previously had no in-flight promise lock. When the 30-minute access token expired while a screen fired multiple parallel API requests, each `401` response triggered a separate `POST /auth/token/refresh/` request simultaneously.

### What Happens in the Workflow (Example)
If a user returned to a multi-request page (like **Layouts** or **Dashboard**) after 35 minutes, all parallel requests failed with `401` at once and raced to refresh the token. If token rotation is enabled or one of the duplicate refreshes fails, `clearAuthTokens()` would unexpectedly kick the user out to the Login screen.

### Risks
1. **Redundant Auth Requests:** Multiple simultaneous refresh calls on every 30-minute expiry.
2. **Unexpected Logouts:** Race condition can clear valid tokens if refresh rotation is enabled.

### Recommended Remediation
1. Store a shared `inFlightRefresh` promise in `api.ts` so concurrent `401`s await the same refresh request. *(Done)*

---

## 9. Non-Responsive & Inconsistent Layout Breakpoints Across Web & Mobile

- **Severity:** Medium (UI/UX & Cross-Viewport Usability)
- **Affected Area:**
  - `frontend/src/components/common/Navbar.tsx`
  - All Buyer & Admin pages (`frontend/src/app/user/**`, `frontend/src/app/admin/**`, `frontend/src/app/index.tsx`, `frontend/src/app/terms.tsx`)
- **Status:** Resolved (`Navbar.tsx` breakpoint updated to `width < 1024`, all Buyer/Admin/Terms pages standardized to `max-w-[1440px]` with `px-4 sm:px-6 lg:px-8`, and rigid `min-w-[...]` KPI/summary/filter grids replaced with responsive breakpoints)

### Description
`Navbar.tsx` previously switched to compact mode at `width < 820` while page layouts used `lg:` (`1024px`), pages used inconsistent container widths (`max-w-3xl`, `max-w-4xl`, `max-w-6xl`, `1024px`, `1120px`), and KPI/summary strips used rigid `min-w-[...]` widths.

### What Happens in the Workflow (Example)
On tablets (`820px–1023px`), the desktop navbar crowded into one row while the page below was in mobile layout; on phones (`360px–430px`), 3-card summary strips wrapped unevenly (2 on top, 1 stretched full-width below); and on wide monitors (`1440px+`), pages had large empty side margins.

### Risks
1. **Cramped Tablet Navigation:** Overlapping or wrapping navbar pills between `820px` and `1023px`.
2. **Uneven Mobile Grids:** Stretched cards and squeezed search inputs on small screens.

### Recommended Remediation
1. Align `Navbar.tsx`'s compact breakpoint to `width < 1024`. *(Done)*
2. Standardize page containers to `max-w-[1440px]` with `px-4 sm:px-6 lg:px-8` and responsive grid/flex classes. *(Done)*

---

## 10. Unrestricted `PATCH` / `DELETE` on `BookingViewSet` (`server/bookings/views.py`)

- **Severity:** High (Data Integrity & Financial Mismatch)
- **Affected Area:**
  - `server/bookings/views.py` (`BookingViewSet`)
  - `server/bookings/serializers.py` (`BookingSerializer`)
- **Status:** Resolved (`http_method_names = ['get', 'post', 'head', 'options']` added to `BookingViewSet`)

### Description
`BookingViewSet` inherited from `ModelViewSet` without restricting `http_method_names` or overriding `perform_destroy`, leaving `PUT`, `PATCH`, and `DELETE` enabled on `/api/bookings/`.

### What Happens in the Workflow (Example)
- **Delete (`DELETE /api/bookings/{id}/`):** If a buyer's booking for 25% of Plot 1 is deleted directly, the booking disappears from **My Bookings** and **Admin Bookings**, but Plot 1 still only shows **75% available**—permanently stranding that 25%.
- **Edit (`PATCH /api/bookings/{id}/`):** Because `fraction_units` and `plot` were not read-only on updates, a `PATCH` request could change a 1% booking (₹50,000) to 100% ownership without checking availability or updating `quoted_amount`.

### Risks
1. **Stranded Plot Inventory:** Deleted bookings never restore `plot.available_fraction_units`.
2. **Price–Ownership Mismatch:** Modifying `fraction_units` or `plot` on an existing booking without recalculation or locking.

### Recommended Remediation
1. Restrict `BookingViewSet` to `http_method_names = ['get', 'post', 'head', 'options']` so cancellations only happen through the admin cancel flow (which safely restores plot availability). *(Done)*
