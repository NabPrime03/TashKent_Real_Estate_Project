# Client Vulnerabilities & UX Risks

This document tracks client-side architectural, navigation, session-handling, and UI consistency risks identified in the Tashkent Real Estate frontend (`frontend/`), complementing [VULNERABILITIES_AND_RISKS.md](../VULNERABILITIES_AND_RISKS.md).

---

## 1. Unintended Periodic Redirect to Dashboard (`index.tsx` + `AuthContext.tsx`)

- **Severity:** High (Navigation Disruption & Session Stability)
- **Affected Area:**
  - `frontend/src/app/index.tsx` (lines 23–27)
  - `frontend/src/context/AuthContext.tsx` (lines 48–97)
  - `frontend/src/app/_layout.tsx` (lines 24–28)
- **Status:** Open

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
- **Status:** Open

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
