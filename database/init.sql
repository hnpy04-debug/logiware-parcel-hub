-- LOGIWARE PARCEL HUB v2 - POSTGRESQL 16 DDL (11 BẢNG + INDEXES)

CREATE TABLE IF NOT EXISTS users (
    id              BIGSERIAL PRIMARY KEY,
    full_name       VARCHAR(120) NOT NULL,
    email           VARCHAR(150) UNIQUE,
    phone           VARCHAR(20)  NOT NULL UNIQUE,
    building_block  VARCHAR(30),
    apartment_code  VARCHAR(30),
    password_hash   VARCHAR(255) NOT NULL,
    role            VARCHAR(20)  NOT NULL CHECK (role IN ('ADMIN', 'STAFF', 'CUSTOMER')),
    is_active       BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS storage_locations (
    id              BIGSERIAL PRIMARY KEY,
    location_code   VARCHAR(30)  NOT NULL UNIQUE,
    zone_name       VARCHAR(50)  NOT NULL,
    max_weight_kg   NUMERIC(8,2) NOT NULL DEFAULT 30.00,
    status          VARCHAR(20)  NOT NULL DEFAULT 'AVAILABLE'
                    CHECK (status IN ('AVAILABLE', 'OCCUPIED', 'MAINTENANCE')),
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS pricing_rules (
    id                  BIGSERIAL PRIMARY KEY,
    rule_name           VARCHAR(100)  NOT NULL,
    size_tier           VARCHAR(20)   NOT NULL CHECK (size_tier IN ('SMALL', 'MEDIUM', 'LARGE', 'OVERSIZE')),
    base_handling_fee   NUMERIC(12,2) NOT NULL DEFAULT 0,
    daily_rate          NUMERIC(12,2) NOT NULL,
    late_fee_per_day    NUMERIC(12,2) NOT NULL DEFAULT 0,
    free_grace_hours    INT           NOT NULL DEFAULT 12,
    is_active           BOOLEAN       NOT NULL DEFAULT TRUE,
    created_at          TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at          TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS time_slots (
    id              BIGSERIAL PRIMARY KEY,
    slot_label      VARCHAR(50) NOT NULL,
    start_time      TIME        NOT NULL,
    end_time        TIME        NOT NULL,
    max_capacity    INT         NOT NULL DEFAULT 15,
    is_active       BOOLEAN     NOT NULL DEFAULT TRUE,
    CHECK (end_time > start_time)
);

CREATE TABLE IF NOT EXISTS storage_orders (
    id                      BIGSERIAL PRIMARY KEY,
    order_code              VARCHAR(30)   NOT NULL UNIQUE,
    tracking_code           VARCHAR(60),
    carrier_name            VARCHAR(50),
    customer_id             BIGINT        REFERENCES users(id),
    assigned_staff_id       BIGINT        REFERENCES users(id),
    recipient_phone         VARCHAR(20)   NOT NULL,
    recipient_name          VARCHAR(120),
    apartment_code          VARCHAR(30)   NOT NULL,
    shipper_phone           VARCHAR(20),
    pickup_pin              VARCHAR(10)   NOT NULL,
    delivery_mode           VARCHAR(30)   NOT NULL DEFAULT 'COUNTER_PICKUP'
                            CHECK (delivery_mode IN ('COUNTER_PICKUP', 'HOME_DELIVERY')),
    delivery_address        VARCHAR(255),
    delivery_time_window    VARCHAR(100),
    door_delivery_fee       NUMERIC(12,2) NOT NULL DEFAULT 0,
    is_cod                  BOOLEAN       NOT NULL DEFAULT FALSE,
    cod_amount              NUMERIC(12,2) NOT NULL DEFAULT 0,
    cod_paid_by_hub         BOOLEAN       NOT NULL DEFAULT FALSE,
    received_by_staff_id    BIGINT        REFERENCES users(id),
    released_by_staff_id    BIGINT        REFERENCES users(id),
    status                  VARCHAR(30)   NOT NULL DEFAULT 'PENDING_DROP_OFF'
                            CHECK (status IN (
                                'PENDING_DROP_OFF', 'STORED', 'PICKUP_SCHEDULED',
                                'DELIVERY_REQUESTED', 'OUT_FOR_DELIVERY', 'RESCHEDULE_REQUESTED', 'REJECTED_HIGH_COD',
                                'COMPLETED', 'OVERDUE', 'CANCELLED'
                            )),
    expected_pickup_date    DATE          NOT NULL DEFAULT CURRENT_DATE,
    actual_check_in_at      TIMESTAMPTZ,
    actual_check_out_at     TIMESTAMPTZ,
    receive_photo_url       VARCHAR(500),
    customer_note           TEXT,
    staff_note              TEXT,
    created_at              TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at              TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS storage_items (
    id                      BIGSERIAL PRIMARY KEY,
    order_id                BIGINT        NOT NULL REFERENCES storage_orders(id) ON DELETE CASCADE,
    pricing_rule_id         BIGINT        NOT NULL REFERENCES pricing_rules(id),
    location_id             BIGINT        REFERENCES storage_locations(id),
    item_code               VARCHAR(40)   NOT NULL UNIQUE,
    item_name               VARCHAR(150)  NOT NULL,
    quantity                INT           NOT NULL DEFAULT 1 CHECK (quantity > 0),
    weight_kg               NUMERIC(8,2),
    condition_on_receive    VARCHAR(255),
    snapshot_base_fee       NUMERIC(12,2) NOT NULL DEFAULT 0,
    snapshot_daily_rate     NUMERIC(12,2) NOT NULL,
    snapshot_late_fee_rate  NUMERIC(12,2) NOT NULL DEFAULT 0,
    snapshot_grace_hours    INT           NOT NULL DEFAULT 12,
    created_at              TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS appointments (
    id                  BIGSERIAL PRIMARY KEY,
    order_id            BIGINT      NOT NULL REFERENCES storage_orders(id) ON DELETE CASCADE,
    customer_id         BIGINT      NOT NULL REFERENCES users(id),
    slot_id             BIGINT      NOT NULL REFERENCES time_slots(id),
    handled_by_staff_id BIGINT      REFERENCES users(id),
    appointment_type    VARCHAR(20) NOT NULL CHECK (appointment_type IN ('DROP_OFF', 'PICK_UP')),
    appointment_date    DATE        NOT NULL,
    status              VARCHAR(20) NOT NULL DEFAULT 'PENDING'
                        CHECK (status IN ('PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED', 'NO_SHOW')),
    note                VARCHAR(255),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS invoices (
    id                      BIGSERIAL PRIMARY KEY,
    invoice_code            VARCHAR(30)   NOT NULL UNIQUE,
    order_id                BIGINT        NOT NULL REFERENCES storage_orders(id),
    confirmed_by_staff_id   BIGINT        REFERENCES users(id),
    billed_days             INT           NOT NULL DEFAULT 0 CHECK (billed_days >= 0),
    overdue_days            INT           NOT NULL DEFAULT 0 CHECK (overdue_days >= 0),
    base_fee                NUMERIC(12,2) NOT NULL DEFAULT 0,
    storage_fee             NUMERIC(12,2) NOT NULL DEFAULT 0,
    late_fee                NUMERIC(12,2) NOT NULL DEFAULT 0,
    door_delivery_fee       NUMERIC(12,2) NOT NULL DEFAULT 0,
    extra_fee               NUMERIC(12,2) NOT NULL DEFAULT 0,
    cod_reimbursement       NUMERIC(12,2) NOT NULL DEFAULT 0,
    total_amount            NUMERIC(12,2) NOT NULL,
    payment_method          VARCHAR(20)   CHECK (payment_method IN ('CASH', 'BANK_TRANSFER', 'QR_CODE')),
    payment_status          VARCHAR(20)   NOT NULL DEFAULT 'UNPAID'
                            CHECK (payment_status IN ('UNPAID', 'PAID', 'REFUNDED')),
    paid_at                 TIMESTAMPTZ,
    created_at              TIMESTAMPTZ   NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS order_status_logs (
    id              BIGSERIAL PRIMARY KEY,
    order_id        BIGINT      NOT NULL REFERENCES storage_orders(id) ON DELETE CASCADE,
    changed_by      BIGINT      NOT NULL REFERENCES users(id),
    from_status     VARCHAR(30),
    to_status       VARCHAR(30) NOT NULL,
    reason          VARCHAR(255),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS urgent_requests (
    id                      BIGSERIAL PRIMARY KEY,
    order_id                BIGINT      NOT NULL REFERENCES storage_orders(id) ON DELETE CASCADE,
    requested_by_user_id    BIGINT      NOT NULL REFERENCES users(id),
    request_type            VARCHAR(40) NOT NULL,
    reason                  TEXT        NOT NULL,
    status                  VARCHAR(20) NOT NULL DEFAULT 'PENDING'
                            CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
    handled_by_admin_id     BIGINT      REFERENCES users(id),
    admin_note              TEXT,
    handled_at              TIMESTAMPTZ,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS warehouse_movements (
    id                  BIGSERIAL PRIMARY KEY,
    order_id            BIGINT      NOT NULL REFERENCES storage_orders(id) ON DELETE CASCADE,
    movement_type       VARCHAR(30) NOT NULL CHECK (movement_type IN ('INBOUND', 'OUTBOUND_COUNTER', 'OUTBOUND_HOME_DELIVERY')),
    handled_by_staff_id BIGINT      NOT NULL REFERENCES users(id),
    location_code       VARCHAR(50),
    tracking_code       VARCHAR(60),
    quantity            INT         NOT NULL DEFAULT 1,
    note                VARCHAR(255),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_orders_customer_status   ON storage_orders(customer_id, status);
CREATE INDEX IF NOT EXISTS idx_orders_assigned_staff    ON storage_orders(assigned_staff_id, status);
CREATE INDEX IF NOT EXISTS idx_orders_recipient_phone   ON storage_orders(recipient_phone, status);
CREATE INDEX IF NOT EXISTS idx_orders_expected_pickup   ON storage_orders(expected_pickup_date) WHERE status = 'STORED';
CREATE INDEX IF NOT EXISTS idx_appointments_date_slot   ON appointments(appointment_date, slot_id, status);
CREATE INDEX IF NOT EXISTS idx_urgent_requests_status   ON urgent_requests(status, created_at);
CREATE INDEX IF NOT EXISTS idx_movements_order_created  ON warehouse_movements(order_id, created_at);


-- V5 Migration: Floor info on locations + Staff Reviews & Complaints
ALTER TABLE storage_locations ADD COLUMN IF NOT EXISTS floor VARCHAR(50) NOT NULL DEFAULT 'Tầng 1';

CREATE TABLE IF NOT EXISTS staff_reviews (
    id BIGSERIAL PRIMARY KEY,
    order_id BIGINT NOT NULL REFERENCES storage_orders(id) ON DELETE CASCADE,
    customer_id BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    staff_id BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    rating INT NOT NULL DEFAULT 5 CHECK (rating BETWEEN 1 AND 5),
    feedback_type VARCHAR(20) NOT NULL DEFAULT 'RATING',
    comment VARCHAR(500) NOT NULL,
    admin_reply VARCHAR(500),
    is_resolved BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_staff_reviews_staff ON staff_reviews(staff_id, created_at DESC);
