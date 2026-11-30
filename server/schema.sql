-- ============================================================================
-- TashKent Real Estate — Supabase (PostgreSQL) Schema & Triggers
-- Matches Django ORM models in server/ (custom db_table names)
-- Note: `users` is used instead of `user` because `user` is reserved in PostgreSQL.
-- ============================================================================

-- 1. USERS
CREATE TABLE IF NOT EXISTS users (
    id              BIGSERIAL PRIMARY KEY,
    password        VARCHAR(128) NOT NULL,
    last_login      TIMESTAMPTZ NULL,
    is_superuser    BOOLEAN NOT NULL DEFAULT FALSE,
    username        VARCHAR(150) NOT NULL UNIQUE,
    first_name      VARCHAR(150) NOT NULL DEFAULT '',
    last_name       VARCHAR(150) NOT NULL DEFAULT '',
    is_staff        BOOLEAN NOT NULL DEFAULT FALSE,
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    date_joined     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    email           VARCHAR(254) UNIQUE NULL,
    phone           VARCHAR(20) NOT NULL DEFAULT '',
    role            VARCHAR(20) NOT NULL DEFAULT 'customer'
                    CHECK (role IN ('customer', 'admin', 'manager'))
);

-- 2. PROJECTS (LANDS)
CREATE TABLE IF NOT EXISTS projects (
    id              BIGSERIAL PRIMARY KEY,
    name            VARCHAR(200) NOT NULL,
    description     TEXT NOT NULL DEFAULT '',
    location        VARCHAR(255) NOT NULL DEFAULT '',
    latitude        NUMERIC(9, 6) NULL,
    longitude       NUMERIC(9, 6) NULL,
    status          VARCHAR(20) NOT NULL DEFAULT 'draft'
                    CHECK (status IN ('draft', 'active', 'closed')),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. LAYOUTS
CREATE TABLE IF NOT EXISTS layouts (
    id              BIGSERIAL PRIMARY KEY,
    project_id      BIGINT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    name            VARCHAR(200) NOT NULL,
    description     TEXT NOT NULL DEFAULT ''
);

-- 4. PLOTS
CREATE TABLE IF NOT EXISTS plots (
    id                       BIGSERIAL PRIMARY KEY,
    layout_id                BIGINT NOT NULL REFERENCES layouts(id) ON DELETE CASCADE,
    plot_number              VARCHAR(50) NOT NULL,
    area_sqft                NUMERIC(12, 2) NOT NULL DEFAULT 0,
    total_price              NUMERIC(14, 2) NOT NULL DEFAULT 0,
    total_fraction_units     INTEGER NOT NULL DEFAULT 100 CHECK (total_fraction_units > 0),
    available_fraction_units INTEGER NOT NULL DEFAULT 100 CHECK (available_fraction_units >= 0),
    status                   VARCHAR(20) NOT NULL DEFAULT 'available'
                             CHECK (status IN ('available', 'reserved', 'sold', 'blocked')),
    latitude                 NUMERIC(9, 6) NULL,
    longitude                NUMERIC(9, 6) NULL,
    image                    VARCHAR(100) NOT NULL DEFAULT '',
    CONSTRAINT uq_layout_plot_number UNIQUE (layout_id, plot_number),
    CONSTRAINT chk_available_le_total CHECK (available_fraction_units <= total_fraction_units)
);

-- 5. BOOKINGS
CREATE TABLE IF NOT EXISTS bookings (
    id              BIGSERIAL PRIMARY KEY,
    user_id         BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    plot_id         BIGINT NOT NULL REFERENCES plots(id) ON DELETE RESTRICT,
    fraction_units  INTEGER NOT NULL CHECK (fraction_units > 0),
    quoted_amount   NUMERIC(14, 2) NOT NULL,
    status          VARCHAR(20) NOT NULL DEFAULT 'pending'
                    CHECK (status IN ('pending', 'payment_pending', 'paid', 'confirmed', 'cancelled')),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. PAYMENTS
CREATE TABLE IF NOT EXISTS payments (
    id                  BIGSERIAL PRIMARY KEY,
    booking_id          BIGINT NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE RESTRICT,
    user_id             BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    amount              NUMERIC(14, 2) NOT NULL,
    provider            VARCHAR(50) NOT NULL DEFAULT 'pending_provider',
    provider_order_id   VARCHAR(120) NOT NULL DEFAULT '',
    provider_payment_id VARCHAR(120) NOT NULL DEFAULT '',
    status              VARCHAR(20) NOT NULL DEFAULT 'created'
                        CHECK (status IN ('created', 'pending', 'paid', 'failed', 'refunded')),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. OWNERSHIPS
CREATE TABLE IF NOT EXISTS ownerships (
    id              BIGSERIAL PRIMARY KEY,
    user_id         BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    plot_id         BIGINT NOT NULL REFERENCES plots(id) ON DELETE RESTRICT,
    fraction_units  INTEGER NOT NULL CHECK (fraction_units > 0),
    purchase_price  NUMERIC(14, 2) NOT NULL,
    status          VARCHAR(20) NOT NULL DEFAULT 'active'
                    CHECK (status IN ('active', 'transferred', 'cancelled')),
    purchased_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ownerships_user_id ON ownerships(user_id);
CREATE INDEX IF NOT EXISTS idx_ownerships_plot_id ON ownerships(plot_id);

-- 8. DOCUMENTS
CREATE TABLE IF NOT EXISTS documents (
    id              BIGSERIAL PRIMARY KEY,
    user_id         BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    booking_id      BIGINT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    name            VARCHAR(255) NOT NULL,
    document_type   VARCHAR(20) NOT NULL DEFAULT 'other'
                    CHECK (document_type IN ('receipt', 'ownership', 'agreement', 'other')),
    file            VARCHAR(100) NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. NOTIFICATIONS
CREATE TABLE IF NOT EXISTS notifications (
    id              BIGSERIAL PRIMARY KEY,
    user_id         BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title           VARCHAR(200) NOT NULL,
    message         TEXT NOT NULL,
    is_read         BOOLEAN NOT NULL DEFAULT FALSE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- TRIGGERS & FUNCTIONS
-- ============================================================================

-- Trigger 1: Auto-update updated_at timestamp on bookings & payments
CREATE OR REPLACE FUNCTION fn_set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at := NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_bookings_updated_at ON bookings;
CREATE TRIGGER trg_bookings_updated_at
    BEFORE UPDATE ON bookings
    FOR EACH ROW
    EXECUTE FUNCTION fn_set_updated_at();

DROP TRIGGER IF EXISTS trg_payments_updated_at ON payments;
CREATE TRIGGER trg_payments_updated_at
    BEFORE UPDATE ON payments
    FOR EACH ROW
    EXECUTE FUNCTION fn_set_updated_at();

-- Trigger 2: Convert blank '' user email to NULL so unique constraint allows multiple no-email users
CREATE OR REPLACE FUNCTION fn_normalize_user_email()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.email IS NOT NULL AND BTRIM(NEW.email) = '' THEN
        NEW.email := NULL;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_users_normalize_email ON users;
CREATE TRIGGER trg_users_normalize_email
    BEFORE INSERT OR UPDATE ON users
    FOR EACH ROW
    EXECUTE FUNCTION fn_normalize_user_email();

-- Trigger 3: Keep plot status in sync when all fractional units are booked or restored
CREATE OR REPLACE FUNCTION fn_sync_plot_availability()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.available_fraction_units = 0 AND OLD.available_fraction_units > 0 AND NEW.status = 'available' THEN
        NEW.status := 'reserved';
    ELSIF NEW.available_fraction_units > 0 AND OLD.available_fraction_units = 0 AND NEW.status = 'reserved' THEN
        NEW.status := 'available';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_plots_sync_availability ON plots;
CREATE TRIGGER trg_plots_sync_availability
    BEFORE UPDATE OF available_fraction_units ON plots
    FOR EACH ROW
    EXECUTE FUNCTION fn_sync_plot_availability();

-- Trigger 4: Restore plot units if a booking is marked cancelled
CREATE OR REPLACE FUNCTION fn_restore_plot_units_on_booking_cancel()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.status = 'cancelled' AND OLD.status <> 'cancelled' THEN
        UPDATE plots
        SET available_fraction_units = LEAST(total_fraction_units, available_fraction_units + OLD.fraction_units)
        WHERE id = OLD.plot_id;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_booking_restore_units_on_cancel ON bookings;
CREATE TRIGGER trg_booking_restore_units_on_cancel
    AFTER UPDATE OF status ON bookings
    FOR EACH ROW
    EXECUTE FUNCTION fn_restore_plot_units_on_booking_cancel();

-- 10. DEALER PROFILES (TashKent Admin / Firm Details)
CREATE TABLE IF NOT EXISTS dealer_profiles (
    id                 BIGSERIAL PRIMARY KEY,
    user_id            BIGINT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    address            TEXT NOT NULL DEFAULT '',
    pan_masked         VARCHAR(20) NOT NULL DEFAULT '',
    aadhaar_last4      VARCHAR(4) NOT NULL DEFAULT '',
    kyc_consent_at     TIMESTAMPTZ NULL,
    bank_holder        VARCHAR(150) NOT NULL DEFAULT '',
    bank_name          VARCHAR(120) NOT NULL DEFAULT '',
    bank_account_last4 VARCHAR(4) NOT NULL DEFAULT '',
    bank_ifsc          VARCHAR(20) NOT NULL DEFAULT '',
    nominee_name       VARCHAR(150) NOT NULL DEFAULT '',
    nominee_relationship VARCHAR(60) NOT NULL DEFAULT '',
    nominee_phone      VARCHAR(20) NOT NULL DEFAULT '',
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. VERIFICATION RECORDS (Extensible Verification Pipeline)
CREATE TABLE IF NOT EXISTS verification_records (
    id           BIGSERIAL PRIMARY KEY,
    user_id      BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    subject_type VARCHAR(20) NOT NULL DEFAULT 'dealer'
                 CHECK (subject_type IN ('dealer', 'investor', 'land')),
    doc_type     VARCHAR(40) NOT NULL,
    masked_value VARCHAR(255) NOT NULL DEFAULT '',
    status       VARCHAR(30) NOT NULL DEFAULT 'pending'
                 CHECK (status IN ('pending', 'verified', 'failed', 'skipped_unintegrated')),
    provider_ref VARCHAR(120) NOT NULL DEFAULT '',
    note         TEXT NOT NULL DEFAULT '',
    verified_at  TIMESTAMPTZ NULL,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_verification_user_subject_doc UNIQUE (user_id, subject_type, doc_type)
);

-- 12. WHATSAPP OTP VERIFICATIONS
CREATE TABLE IF NOT EXISTS otp_verifications (
    id                  BIGSERIAL PRIMARY KEY,
    phone               VARCHAR(20) NOT NULL,
    purpose             VARCHAR(20) NOT NULL DEFAULT 'register'
                        CHECK (purpose IN ('register', 'login_2fa', 'phone_verify')),
    otp_hash            VARCHAR(128) NOT NULL,
    attempts            INTEGER NOT NULL DEFAULT 0,
    max_attempts        INTEGER NOT NULL DEFAULT 5,
    is_used             BOOLEAN NOT NULL DEFAULT FALSE,
    expires_at          TIMESTAMPTZ NOT NULL,
    verified_at         TIMESTAMPTZ NULL,
    provider_message_id VARCHAR(120) NOT NULL DEFAULT '',
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_otp_phone_purpose_created
    ON otp_verifications(phone, purpose, created_at DESC);
