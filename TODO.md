# TashKent Real Estate — Compliance, Legal & Payment Verification TODO

> Living checklist of legal due diligence, SPV/regulatory, KYC, and payment-gateway items to implement across `server/` and `frontend/`.
> Items marked `[x]` are already in place; items marked `[ ]` are pending implementation.

---

## 0. Current Baseline Already in Place
- [x] Supabase PostgreSQL schema & triggers ([server/schema.sql](server/schema.sql)) with `users`, `projects`, `layouts`, `plots`, `bookings`, `payments`, `ownerships`, `documents`, `notifications`
- [x] Fractional plot unit tracking (`total_fraction_units`, `available_fraction_units`) and booking/ownership models
- [x] Public Terms & Conditions route ([frontend/src/app/terms.tsx](frontend/src/app/terms.tsx))
- [x] Post-investment `documents` table supporting `receipt`, `ownership`, `agreement`, `other`
- [x] Unified Sign In & buyer-only registration with role-based routing ([frontend/src/app/auth/login.tsx](frontend/src/app/auth/login.tsx), [server/users/serializers.py](server/users/serializers.py))
- [x] Extensible Dealer Verification Pipeline (`dealer_profiles` & `verification_records` via `/api/verification/submit/` with `"coming soon"` + Skip fallback) and Design 2 Admin Account ([frontend/src/app/admin/account.tsx](frontend/src/app/admin/account.tsx))
- [x] Separate customer-only Registry page ([frontend/src/app/admin/manage.tsx](frontend/src/app/admin/manage.tsx) & `AdminUserViewSet` filtered to `role='customer'`)

---

## 1. Land Purchase Legal Due Diligence (Karnataka)

### 1A. Seller / Owner KYC & Authority Checks
- [ ] Store Seller PAN (mandatory for property tax / TDS reporting)
- [ ] Store Seller ID & Address Proof references
- [ ] Store Seller Payout Bank Details & verify match with legal owner/authorized recipient
- [ ] Power of Attorney (PoA) document upload + verification that it is registered, valid, and not revoked
- [ ] Seller Entity Documents (if bought from company/firm: incorporation proof, board/partner resolution, authorized signatory verification)
- [ ] Inheritance & Legal-Heir Records (family tree/genealogy, death certificates, release/relinquishment deeds if inherited)

### 1B. Core Title & Karnataka Approvals (Replace `AsyncStorage` Docs)
- [ ] Create `project_documents` & `project_due_diligence` tables in Supabase + Django API (stop saving docs to local `AsyncStorage`)
- [ ] Mother Deed & Sale Deed Chain (30 Years)
- [ ] Encumbrance Certificate (EC — Form 15) + **Nil-Encumbrance / Bank Release Deeds & Loan Closure NOCs** if any past mortgage existed
- [ ] RTC (Pahani) & Mutation Register (MR) Extract
- [ ] DC Conversion Order + **approved conversion sketch & conversion condition verification**
- [ ] Layout Approvals & Release Orders (local planning authority: BDA / BMRDA / DTCP + site/plot release orders)
- [ ] Government Grant & Acquisition Checks (PTCL / non-alienation grant restrictions + KIADB / BDA / NHAI acquisition check)
- [ ] **Jurisdiction-Aware Khata** (support BBMP e-Khata, Panchayat Khata, or local municipal Khata based on district/location — do not hardcode BBMP)
- [ ] Akarbandh, FMB / 11E Survey Sketch, & Village Map
- [ ] Independent Valuation Report
- [ ] Title Search / Legal Due Diligence Report (TSR) with lawyer sign-off

### 1C. Title-Risk & Physical Verification Logs
- [ ] Litigation & Court Search Logs (active civil/revenue court case checks)
- [ ] Attachment / Injunction / *Lis Pendens* Check
- [ ] Co-Owner / Family Consent Verification (confirm no minor, coparcener, or un-signed co-owner claims)
- [ ] Physical Possession Inspection Log (vacant, peaceful possession; no tenants/encroachers/disputes)
- [ ] Boundary & Area Reconciliation (`deed area == RTC area == survey sketch area == physical measurement`)

### 1D. 9-Part Transaction Dossier & Dynamic Tax / TDS Rules
- [ ] 9-Part Transaction Dossier tracking: Agreement to Sell, draft/registered Sale Deed, payment/consideration receipts, PoA/authority pack, seller KYC/TDS pack, possession handover memo, post-registration mutation/Khata update proof
- [ ] Form 141 TDS Workflow (Income-tax Act, 2025) including Schedule B & Schedule E when applicable
- [ ] Create `tax_rules` table (`effective_from`, `effective_to`, `rate_percent`, `threshold_amount`) — **no hard-coded tax rates**

### 1E. The 10 Pre-Payment Hard Blocks (Backend Enforcement)
Enforce server-side block on checkout/payment initialization if **any** of these 10 checks fail:
- [ ] 1. Unresolved title-chain gap
- [ ] 2. Un-cleared charge/mortgage on EC
- [ ] 3. Unverified or revoked PoA
- [ ] 4. Pending litigation or court attachment
- [ ] 5. Missing co-owner or legal-heir signature
- [ ] 6. Missing required conversion or layout approval
- [ ] 7. Boundary or area mismatch across records
- [ ] 8. Seller bank account mismatch
- [ ] 9. Missing mandatory TDS / Form 141 details
- [ ] 10. Missing final lawyer clearance / TSR sign-off

---

## 2. Investment Vehicle (SPV / SM REIT) & Regulatory Docs
- [ ] Add SPV / Offering metadata & document storage (`spv_offerings` or `projects` extension)
- [ ] SPV Certificate of Incorporation (COI) & SPV PAN
- [ ] MOA & AOA (or LLP Agreement) defining voting rights, profit-sharing, and exit rules
- [ ] Sale Deed in the SPV's Name
- [ ] Information Memorandum (IM) / Pitch Deck (IRR, lock-in period, fees, exit strategy)
- [ ] RERA Certificate (if plotted development under RERA)
- [ ] SEBI SM REIT Registration Certificate, Trust Deed & Scheme Offer Document (if structured as SM REIT)

---

## 3. Payment Gateway & India KYC Compliance

### 3A. Merchant Onboarding & Public Website Policies
- [ ] Merchant / Platform KYC table (`merchant_kyc`): COI/LLP, Entity PAN, GST (if applicable), authorized signatory PAN + ID/address proof, settlement bank cancelled cheque/letter
- [x] Public `/terms` page ([frontend/src/app/terms.tsx](frontend/src/app/terms.tsx))
- [ ] Public `/privacy` (Privacy Policy) page
- [ ] Public `/refund-policy` (Refund & Cancellation Policy) page
- [ ] Public `/pricing` (Pricing & Fee Disclosure) page
- [ ] Public `/contact` (Contact & Grievance Support) page
- [ ] Link all 5 policy pages in the landing page footer

### 3B. Strict KYC Data Separation & Aadhaar Compliance
- [ ] Keep `merchant_kyc` and `investor_kyc` in strictly separate tables and APIs
- [ ] Implement `investor_kyc` workflow: PAN, Bank Account Proof (cancelled cheque / statement), Demat / NRI FEMA declaration (when applicable)
- [ ] **UIDAI-compliant Aadhaar e-KYC / offline e-KYC** with explicit user consent & retention logs (**never** store arbitrary raw Aadhaar card file uploads)
- [ ] Gate `/user/plot/checkout` on `investor_kyc.status == 'verified'`

### 3C. Payment Security, Webhooks & Audit Trail
- [ ] Server-side order/payment initialization (`POST /api/payments/create-order/`) — compute amounts strictly on backend
- [ ] Cryptographic HMAC webhook signature verification before updating bookings/ownerships
- [ ] Zero raw card-data storage (no card numbers, CVV, or expiry — RBI tokenization / PCI-DSS compliant)
- [ ] Idempotency key & duplicate webhook protection (prevent double unit/share allotment)
- [ ] Add reconciliation fields on `payments` (`settlement_id`, `utr_number`, `refund_reference_id`, `idempotency_key`)
- [ ] Create immutable `payment_audit_logs` table recording every payment status change

---

## 4. Investor Post-Investment Documents
- [ ] Shareholders' Agreement (SHA) / Investment Agreement (with eSign integration e.g. Digio / Leegality)
- [ ] Auto-generated Share Certificate / Unit Allotment Letter
- [ ] Payment Receipt & Tax Statements (Form 26AS / Capital Gains summary on exit)
