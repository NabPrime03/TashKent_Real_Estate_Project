# Vulnerabilities & Risks

This document tracks architectural, security, and data-integrity risks identified in the Tashkent Real Estate platform along with recommended remediations.

---

## 1. Stale Client-Side Cache Overriding Backend Source of Truth (`localStorage` / `AsyncStorage` Precedence)

- **Severity:** High (Data Integrity & Financial UI Mismatch)
- **Affected Area:**
  - `frontend/src/app/user/(tabs)/bookings.tsx` (lines 431–449, View Details modal around line 755)
- **Status:** Open

### Description
When fetching bookings from the backend API while online, the buyer's `My Bookings` screen reads `agreementsMap[item.id]` from client-side local storage (`localStorage` / `AsyncStorage`) and gives it **higher priority** than the live `item.payment_mode` returned by the server:

```ts
const localAgr = agreementsMap[item.id];
const mode = item.emi_plan
  ? 'emi'
  : localAgr?.paymentMode || item.payment_mode || 'full';
```

Even when the device is connected to the internet and receives authoritative booking/payment data from the backend, any cached entry in `agreementsMap[item.id]` silently overrides `item.payment_mode`.

### Observed Impact
- Booking **`BK-2026-0004`** (Plot 10, `id = 4`) was recorded in the backend database as `payment_mode = 'full'`, `emi_months = None`, with no `EmiPlan` record.
- On the buyer's `My Bookings` UI, the card displayed **`EMI Plan (12 mo)`** because `localStorage` contained a stale `agreementsMap[4]` entry with `paymentMode: 'emi'`, while the Admin side (reading directly from the database) saw **`Full Payment`**.

### Risks
1. **Buyer–Admin State Desynchronization:** The buyer and admin see conflicting payment terms (`EMI` vs. `Full Payment`) for the exact same booking, leading to disputes during payment verification and allotment.
2. **Primary-Key Collision After DB Resets / Multiple Accounts:** Keying client storage by auto-incrementing integer `booking.id` (`agreementsMap[item.id]`) means that if the database is reset, re-seeded, or another user logs in on the same browser, an old booking `#4` in `localStorage` will attach its cached terms to a completely different booking `#4`.
3. **Client-Side Tampering / Spoofing:** `localStorage` and `AsyncStorage` are user-controlled. Any UI or agreement display that trusts local storage over authenticated API responses can be manipulated on the client.
4. **Silent Failure to Sync:** Because the UI does not reconcile or invalidate mismatched local cache against the API response, stale data persists indefinitely across page reloads.

### Recommended Remediation
1. **Enforce Backend as Single Source of Truth:** When online API data is present, always use `item.emi_plan` and `item.payment_mode` / `item.emi_months` directly:
   ```ts
   const mode = item.emi_plan ? 'emi' : item.payment_mode || 'full';
   ```
   Only fall back to local cache when the app is genuinely offline and cannot reach the backend.
2. **Persist All Agreement & Payment Metadata Server-Side:** Store `payment_mode`, `emi_months`, and `agreement_accepted_at` in the backend database during checkout so the client never needs to rely on `localStorage` for contract/payment terms.
3. **Key Cache Safely & Prune on Sync:** If any offline cache is kept, namespace keys by `user_id` and `booking_ref` (not bare numeric `id`), and overwrite or clear stale entries whenever fresh API responses arrive.
