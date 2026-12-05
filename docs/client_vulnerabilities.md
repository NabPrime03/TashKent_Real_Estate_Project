# Client Vulnerabilities & UX Risks

This document tracks client-side architectural, navigation, session-handling, and UI consistency risks identified in the Tashkent Real Estate frontend (`frontend/`), complementing [VULNERABILITIES_AND_RISKS.md](../VULNERABILITIES_AND_RISKS.md).

---

## 1. Unintended Periodic Redirect to Dashboard (`index.tsx` + `AuthContext.tsx`)

- **Severity:** High (Navigation Disruption & Session Stability)
- **Affected Area:**
  - `frontend/src/app/index.tsx` (lines 23–27)
  - `frontend/src/context/AuthContext.tsx` (lines 48–97)
  - `frontend/src/app/_layout.tsx` (lines 24–28)
- **Status:** Resolved (`index.tsx` now guards on `pathname === '/'`, and `AuthContext.tsx` stabilizes `user` references and ignores transient background errors)

### Description
1. The root landing route (`frontend/src/app/index.tsx`) runs an effect that redirects authenticated users to their dashboard whenever `user` or `loading` changes:
   ```tsx
   useEffect(() => {
     if (loading || !user) return;
     const isAdmin = user.role === 'admin' || user.role === 'manager';
     router.replace(isAdmin ? '/admin' : '/user');
   }, [user, loading]);
   ```
2. Meanwhile, `AuthContext` (`frontend/src/context/AuthContext.tsx`) runs `refreshUser()` on a **60-second `setInterval`** as well as on every browser `visibilitychange` (tab focus) and `AppState` `'active'` event. Each call fetches `authService.getMe()` and calls `setUser(me)`, assigning a **new object reference** to `user` even when `user.id` and `user.role` have not changed.
3. Because `AuthProvider` wraps the root `<Stack>` in `_layout.tsx`, if `/` (`index.tsx`) remains mounted in the navigation stack in the background, every `setUser(me)` update re-triggers `index.tsx`'s `useEffect([user, loading])` and executes `router.replace('/admin')` or `router.replace('/user')`.
4. Additionally, `refreshUser()` catches **all** errors (including transient network or 5xx errors, not just `401`) and unconditionally executes `await authService.logout(); setUser(null);`, which triggers `AdminLayout` / `UserLayout` to redirect to `/auth/login`.

### Observed Impact
- While viewing a nested or secondary page, the user is unexpectedly redirected back to `/admin` or `/user` dashboard after a few seconds (when the background sync timer or tab-focus listener fires).
- Transient network/backend hiccups during background `getMe()` polling can log the user out completely.

### Risks
1. **Loss of User Context / Form State:** Navigating away mid-flow discards unsaved form inputs, filters, or scroll positions.
2. **False Logouts on Transient Errors:** Treating non-`401` errors in `refreshUser()` as authentication failures forces unnecessary re-logins.
3. **Unnecessary Full-Tree Re-Renders:** Replacing `user` with a new object reference every 60 seconds re-renders all `useAuth()` consumers across the app.

### Recommended Remediation
1. **Guard `index.tsx` Redirect with Current Path / Focus:** Only perform the root redirect when the active route is actually `/` (e.g., check `usePathname() === '/'` or `useSegments().length === 0`, or use `<Redirect>` only when `/` is focused) so background stack state cannot hijack navigation on other routes.
2. **Stabilize `user` State Updates in `AuthContext.tsx`:** Only call `setUser(me)` when user fields actually changed (or key effects on `user?.id` and `user?.role` instead of the `user` object reference).
3. **Only Log Out on Explicit `401` / Auth Failure:** In `refreshUser()`, let the `401` refresh interceptor (`setOnAuthFailure`) handle expired sessions rather than calling `authService.logout()` in a blanket `catch` block on network/5xx errors.

---

## 2. Inconsistent Font Families & Missing Native Font Loading

- **Severity:** Medium (UI/Brand Inconsistency & Cross-Platform Parity)
- **Affected Area:**
  - `frontend/src/app/_layout.tsx` (lines 10–21)
  - `frontend/tailwind.config.js` (lines 29–32)
  - `frontend/src/app/index.tsx` (lines 14–17)
  - Multiple screens & components duplicating local `SERIF_STYLE` constants (e.g. `frontend/src/app/terms.tsx`, `frontend/src/app/admin/(tabs)/index.tsx`, `frontend/src/components/common/Navbar.tsx`, etc.)
- **Status:** Partially Resolved (Shared `SERIF_STYLE` in `frontend/src/constants/theme.ts` and `tailwind.config.js` aligned to `Jost` & `Cormorant Garamond` across all screens/components; native iOS/Android `expo-font` loading in `_layout.tsx` still pending)

### Description
Font configuration and loading are fragmented across four conflicting definitions:
1. **`_layout.tsx` (Web-only Google Fonts):** Injects a `<link>` for **`Cormorant Garamond`** and **`Jost`** only when `Platform.OS === 'web'`. Neither font is bundled or loaded for native iOS/Android (e.g., via `expo-font`).
2. **`tailwind.config.js` (Unloaded Fonts):** Configures Tailwind/NativeWind `fontFamily` as:
   ```js
   fontFamily: {
     sans: ["DM Sans", "System"],
     serif: ["Playfair Display", "Georgia", "serif"],
   }
   ```
   Neither **`DM Sans`** nor **`Playfair Display`** is loaded anywhere in the project, so `font-sans` and `font-serif` classes silently fall back to system fonts.
3. **`index.tsx` (Different Serif Stack):** Defines `SERIF_STYLE` as `'Georgia, "Times New Roman", serif'` instead of `'Cormorant Garamond', Georgia, serif`.
4. **Duplicated `SERIF_STYLE` Constants:** Over 20 screen and component files independently redefine `const SERIF_STYLE = Platform.OS === 'web' ? { fontFamily: "'Cormorant Garamond', Georgia, serif" } : undefined;`, leaving native platforms with `undefined` (system default font).

### Observed Impact
- The landing page (`index.tsx`) renders headings in `Georgia` / `Times New Roman`, whereas authenticated screens and `Navbar` render headings in `Cormorant Garamond`.
- Tailwind `font-serif` / `font-sans` utility classes do not match the Google Fonts loaded in `_layout.tsx`.
- Native iOS and Android builds do not load `Cormorant Garamond` or `Jost` at all, falling back to default system fonts.

### Risks
1. **Visual & Brand Drift:** Headings, cards, and modals look noticeably different between the landing page, authenticated screens, and Tailwind-styled elements.
2. **Maintenance Overhead:** Updating the brand typeface requires editing 20+ separate `SERIF_STYLE` constants across screens and components.
3. **Broken Native Typography Parity:** Mobile users on iOS/Android do not receive the intended editorial typography.

### Recommended Remediation
1. **Standardize on One Font Pair:** Align `tailwind.config.js` (`fontFamily.sans` and `fontFamily.serif`) with the actual chosen fonts (e.g., `Jost` and `Cormorant Garamond`, or `DM Sans` and `Playfair Display`).
2. **Load Fonts Cross-Platform:** Bundle/load the chosen fonts in `_layout.tsx` using `expo-font` (or `@expo-google-fonts/*`) so they work consistently on **web, iOS, and Android**, not just via a web `<link>` tag.
3. **Centralize Typography Styles:** Replace all duplicated per-file `SERIF_STYLE` constants (including `index.tsx`) with a single shared typography helper/token or Tailwind `font-serif` / `font-sans` classes.

---

## 3. Unvalidated `postMessage` Origin & Wildcard Target on Map Frames

- **Severity:** Medium (Cross-Frame Spoofing / Information Leakage)
- **Affected Area:**
  - `frontend/src/components/common/ExploreLandsMap.tsx` (lines 85, 122–136)
  - `frontend/src/components/admin/LocationPickerField.tsx` (lines 94, 195)
- **Status:** Open

### Description
The Leaflet/MapLibre HTML embedded inside WebViews and web `iframe`s posts messages to the parent window using the wildcard target `'*'` (`window.parent.postMessage(payload, '*')`), and listens for incoming messages via `window.addEventListener('message', ...)` without checking `ev.origin` or `ev.source`.

### Observed Impact
Any script or browser extension able to post a `message` event to the window can inject fake map selection or pin-focus commands (`select_land`, `focus_land`), and outbound coordinates/selection messages are not restricted to the app's own origin.

### Recommended Remediation
1. Replace `'*'` with the explicit app origin where applicable on web.
2. Validate `ev.origin` (or `ev.source`) inside `message` event listeners before parsing and acting on `ev.data`.

---

## 4. JWT Tokens Stored in Unencrypted `AsyncStorage` / `localStorage`

- **Severity:** Medium (Session Token Exposure)
- **Affected Area:**
  - `frontend/src/services/api.ts` (lines 4–5, 23–39)
- **Status:** Open

### Description
Both `tashkent_access_token` and `tashkent_refresh_token` are persisted via `@react-native-async-storage/async-storage`. On web, this writes plaintext tokens into `localStorage`; on mobile (iOS/Android), `AsyncStorage` is unencrypted.

### Risks
1. **Web XSS Token Theft:** Any third-party script or XSS vulnerability on the same origin can read both tokens directly from `localStorage` and impersonate the user or admin.
2. **Unencrypted Mobile Storage:** On rooted/jailbroken devices or backups, plaintext `AsyncStorage` exposes long-lived (7-day) refresh tokens.

### Recommended Remediation
1. On **native (iOS/Android)**, store tokens in `expo-secure-store` (Keychain / EncryptedSharedPreferences).
2. On **web**, consider `HttpOnly`, `Secure`, `SameSite` cookies for refresh tokens, or minimize token lifetime and strictly prevent XSS across all web views.

---

## 5. Client-Only Persistence & Local Cache Overriding Server Data

- **Severity:** High (Data Desynchronization & Cross-Device Inconsistency)
- **Affected Area:**
  - `frontend/src/services/termsService.ts` (lines 3, 49–69)
  - `frontend/src/services/adminService.ts` (lines 24, 395–414)
  - `frontend/src/services/authService.ts` (lines 6, 58–73, 94–104)
- **Status:** Open

### Description
1. **Terms & Conditions (`termsService.ts`):** Admin edits to Terms & Conditions are saved only to `AsyncStorage` (`tashkent_custom_terms_v1`) with no backend API endpoint.
2. **Land Verification Docs (`adminService.ts`):** `saveLandVerificationDocs` / `getAllLandVerificationDocs` persist project verification doc metadata only in `AsyncStorage` (`tashkent_land_verification_docs`).
3. **User Address Override (`authService.ts`):** `getMe()` overwrites the server's `user.address` with `AsyncStorage.getItem('tashkent_user_address_' + user.id)` whenever a local value exists.

### Risks
- Admin changes to Terms or Land Verification Docs are invisible on other devices, browsers, or after clearing browser storage.
- A stale address cached in one browser overrides updated profile data returned by the backend.

### Recommended Remediation
1. Persist custom Terms & Conditions and Land Verification Docs in the Django backend and fetch them via API.
2. Remove the local `USER_ADDRESS_PREFIX` override in `authService.getMe()` so the backend user profile is always the source of truth.

---

## 6. Duplicate API Fan-Out & Split Notification Endpoints

- **Severity:** Low (Performance & Maintainability)
- **Affected Area:**
  - `frontend/src/services/propertyService.ts` (lines 45–50, 79–84)
  - `frontend/src/services/bookingService.ts` (lines 120–125) vs. `frontend/src/services/notificationService.ts` (lines 10–14)
- **Status:** Open

### Description
1. `propertyService.getEnrichedLayouts()` calls `getLayouts()`, `getProjects()`, and `getEnrichedPlots()`, while `getEnrichedPlots()` calls `getLayouts()` and `getProjects()` a second time—resulting in **6 API requests** (2 duplicate pairs) on every screen load and every 30-second `useSyncData` poll.
2. Two different endpoints are used for marking a notification as read: `bookingService.markNotificationRead` calls `PATCH /notifications/{id}/`, whereas `notificationService.markRead` calls `POST /notifications/{id}/mark-read/`.

### Recommended Remediation
1. Refactor `getEnrichedLayouts()` to fetch `getPlots()`, `getLayouts()`, and `getProjects()` once in parallel and reuse the results.
2. Standardize on a single notification mark-read method/endpoint (`notificationService.markRead`).

---

## 7. Stored XSS Risk in Map WebViews / Iframes (`ExploreLandsMap` & `PlotMapViewer`)

- **Severity:** High (Cross-Site Scripting in Map Frame)
- **Affected Area:**
  - `frontend/src/components/common/ExploreLandsMap.tsx` (lines 27–28, 65–66, 92, 104)
  - `frontend/src/components/plot/PlotMapViewer.tsx` (lines 25–26, 46–47, 53)
- **Status:** Open

### Description
1. Both map components embed `JSON.stringify(...)` values directly inside `<script>` blocks in raw HTML strings without escaping `</script>`. If a project name or address contains `</script>`, it can break out of the `<script>` tag.
2. `ExploreLandsMap.tsx` also builds Leaflet pin and popup HTML by concatenating strings directly:
   ```js
   html: '<div class="tk-pin ...">📍 ' + item.name + '</div>'
   m.bindPopup('<strong>' + item.name + '</strong><br/>' + item.plotsText + ' • ' + item.priceText);
   ```

### Observed Impact
If any project `name` or `location` contains HTML or `<script>`/`<img onerror=...>` markup, opening the map renders it as executable HTML/JS inside the map iframe/WebView instead of plain text.

### Recommended Remediation
1. Escape `</` (e.g., `.replace(/</g, '\\u003c')`) when embedding `JSON.stringify(...)` inside `<script>` tags.
2. Escape HTML entities in `item.name`, `item.plotsText`, `item.priceText`, and `label` (or build DOM nodes with `textContent`) before passing them to `L.divIcon` or `bindPopup`.

---

## 8. Concurrent `401` Token-Refresh Race Condition

- **Severity:** Medium (Intermittent Forced Logouts)
- **Affected Area:**
  - `frontend/src/services/api.ts` (lines 61–84, 130–143)
- **Status:** Open

### Description
`refreshAccessToken()` has no in-flight promise lock or deduplication. When a user's 30-minute access token expires and a screen fires multiple parallel API calls (for example, `getEnrichedLayouts()` or Dashboard), each `401` response triggers its own concurrent `POST /auth/token/refresh/` request.

### Observed Impact
- Currently (`ROTATE_REFRESH_TOKENS` disabled), this causes redundant simultaneous refresh requests whenever the access token expires mid-session.
- If `ROTATE_REFRESH_TOKENS` is enabled (or if one concurrent refresh fails), the failing call runs `clearAuthTokens()`, unexpectedly logging the user out to `/auth/login`.

### Recommended Remediation
1. Store a single shared in-flight `refreshPromise` in `api.ts` so concurrent `401` responses await the same refresh request instead of firing multiple `/auth/token/refresh/` calls.

---

## 9. Non-Responsive & Inconsistent Layout Breakpoints Across Web & Mobile

- **Severity:** Medium (UI/UX & Cross-Viewport Usability)
- **Affected Area:**
  - `frontend/src/components/common/Navbar.tsx` (line 49)
  - `frontend/src/app/index.tsx` (lines 277, 291)
  - `frontend/src/app/admin/(tabs)/bookings.tsx` (lines 545, 560, 574)
  - `frontend/src/app/user/(tabs)/bookings.tsx` (lines 282, 297, 311)
  - `frontend/src/app/admin/account.tsx` (line 297), `frontend/src/app/user/layout/[id].tsx` (line 579), `frontend/src/app/user/plot/payment.tsx` (line 666), `frontend/src/components/common/ExploreLandsMap.tsx` (line 222)
- **Status:** Resolved (`Navbar.tsx` breakpoint updated to `width < 1024`, all Buyer/Admin/Terms pages standardized to `max-w-[1440px]` with `px-4 sm:px-6 lg:px-8`, and rigid `min-w-[...]` KPI/summary/filter grids replaced with responsive breakpoints)

### Description
1. **Mismatched Breakpoints:** `Navbar.tsx` switches between compact mobile menu and full desktop bar at `width < 820` via `useWindowDimensions()`, whereas page layouts switch to multi-column desktop mode at Tailwind's `lg:` (`1024px`) breakpoint. Between `820px` and `1023px`, the full desktop navbar (6–7 nav pills + user badge + Logout) crowds into one row while the page body below remains stacked in mobile layout.
2. **Rigid `min-w-[...]` Card Strips:** KPI/summary strips use hardcoded pixel minimum widths (`min-w-[200px]` in `admin/(tabs)/bookings.tsx`, `min-w-[170px]` in `user/(tabs)/bookings.tsx`, `min-w-[125px]` in `index.tsx`) inside `flex-row flex-wrap`, causing uneven wrapping (e.g., 2 cards on top and 1 stretched full-width card below on ~375px–430px screens).
3. **Mixed Sizing Systems:** Mixing JS-based `useWindowDimensions()` checks with NativeWind `sm:`/`md:`/`lg:` classes and fixed-pixel sidebars (`lg:w-[320px]`, `lg:w-[340px]`, `lg:w-[420px]`, `lg:w-[440px]`) leads to inconsistent spacing and cramped layouts on tablet and small mobile viewports.

### Recommended Remediation
1. Align `Navbar.tsx`'s compact breakpoint with the page layout breakpoints (e.g., `< 1024` / `lg`).
2. Replace `min-w-[...]` flex-wrap hacks with consistent responsive grid/column classes (`w-full sm:w-1/2 lg:w-1/3` or `flex-col md:flex-row`) so cards align evenly on all screen sizes.
3. Test and tune padding, typography scale, and map/modal heights across mobile (`360px–430px`), tablet (`768px–1023px`), and desktop (`1024px+`) viewports.

---

## 10. Unrestricted `PATCH` / `DELETE` on `BookingViewSet` (`server/bookings/views.py`)

- **Severity:** High (Data Integrity & Financial Mismatch)
- **Affected Area:**
  - `server/bookings/views.py` (`BookingViewSet`)
  - `server/bookings/serializers.py` (`BookingSerializer`)
- **Status:** Resolved (`http_method_names = ['get', 'post', 'head', 'options']` added to `BookingViewSet`)

### Description
`BookingViewSet` inherited from `rest_framework.viewsets.ModelViewSet` without restricting `http_method_names` or overriding `perform_destroy`.
1. Sending `DELETE /api/bookings/{id}/` deleted the booking record without restoring `plot.available_fraction_units`, permanently stranding those shares.
2. Sending `PATCH /api/bookings/{id}/` allowed modifying `fraction_units` or `plot` (neither was in `BookingSerializer.read_only_fields` because they are required on `POST`) without re-checking `plot.available_fraction_units` or recalculating `quoted_amount`.

### Fix Applied
Restricted `BookingViewSet` in `server/bookings/views.py` to `http_method_names = ['get', 'post', 'head', 'options']`, disabling `PUT`, `PATCH`, and `DELETE` on buyer booking endpoints (cancellations remain handled by the admin cancel action, which safely restores plot availability).
