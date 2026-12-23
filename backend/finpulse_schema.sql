CREATE TABLE users (
    user_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    name VARCHAR(50) NOT NULL,
    surname VARCHAR(50) NOT NULL,

    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,

    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    email_verified BOOLEAN NOT NULL DEFAULT FALSE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_login_at TIMESTAMPTZ,

    CONSTRAINT valid_user_name CHECK (LENGTH(TRIM(name)) > 0),
    CONSTRAINT valid_user_surname CHECK (LENGTH(TRIM(surname)) > 0)
);



CREATE TABLE categories (
    category_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    user_id INTEGER NOT NULL,

    category_name VARCHAR(50) NOT NULL,

    category_type VARCHAR(10) NOT NULL,

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_category_user
        FOREIGN KEY (user_id)
        REFERENCES users(user_id)
        ON DELETE CASCADE,

    CONSTRAINT valid_category_type
        CHECK (category_type IN ('income', 'expense')),

    CONSTRAINT unique_user_category
        UNIQUE (user_id, category_name, category_type),

    CONSTRAINT valid_category_name
        CHECK (LENGTH(TRIM(category_name)) > 0)
);

CREATE TABLE transactions (
    transaction_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    user_id INTEGER NOT NULL,
    category_id INTEGER NOT NULL,

    amount NUMERIC(12,2) NOT NULL,

    transaction_type VARCHAR(10) NOT NULL,

    description VARCHAR(255),

    transaction_date DATE NOT NULL DEFAULT CURRENT_DATE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_transaction_user
        FOREIGN KEY (user_id)
        REFERENCES users(user_id)
        ON DELETE CASCADE,

    CONSTRAINT fk_transaction_category
        FOREIGN KEY (category_id)
        REFERENCES categories(category_id),

    CONSTRAINT valid_transaction_amount
        CHECK (amount > 0),

    CONSTRAINT valid_transaction_type
        CHECK (transaction_type IN ('income', 'expense')),

    CONSTRAINT valid_transaction_description
        CHECK (
            description IS NULL
            OR LENGTH(TRIM(description)) > 0
        )
);

CREATE TABLE budgets (
    budget_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    user_id INTEGER NOT NULL,

    budget_month DATE NOT NULL,

    total_limit NUMERIC(12,2) NOT NULL,

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_budget_user
        FOREIGN KEY (user_id)
        REFERENCES users(user_id)
        ON DELETE CASCADE,

    CONSTRAINT valid_budget_amount
        CHECK (total_limit > 0),

    CONSTRAINT valid_budget_month
        CHECK (EXTRACT(DAY FROM budget_month) = 1),

    CONSTRAINT unique_user_month
        UNIQUE (user_id, budget_month)
);

CREATE TABLE category_budgets (
    category_budget_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    budget_id INTEGER NOT NULL,
    category_id INTEGER NOT NULL,

    limit_amount NUMERIC(12,2) NOT NULL,

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_category_budget
        FOREIGN KEY (budget_id)
        REFERENCES budgets(budget_id)
        ON DELETE CASCADE,

    CONSTRAINT fk_budget_category
        FOREIGN KEY (category_id)
        REFERENCES categories(category_id),

    CONSTRAINT valid_category_limit
        CHECK (limit_amount > 0),

    CONSTRAINT unique_budget_category
        UNIQUE (budget_id, category_id)
);



CREATE TABLE savings_goals (
    goal_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    user_id INTEGER NOT NULL,

    goal_name VARCHAR(100) NOT NULL,

    target_amount NUMERIC(12,2) NOT NULL,

    target_date DATE,

    status VARCHAR(15) NOT NULL DEFAULT 'active',

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_goal_user
        FOREIGN KEY (user_id)
        REFERENCES users(user_id)
        ON DELETE CASCADE,

    CONSTRAINT valid_goal_amount
        CHECK (target_amount > 0),

    CONSTRAINT valid_goal_name
        CHECK (LENGTH(TRIM(goal_name)) > 0),

    CONSTRAINT valid_goal_status
        CHECK (status IN ('active', 'completed', 'cancelled'))
);

CREATE TABLE savings_contributions (
    contribution_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    goal_id INTEGER NOT NULL,

    amount NUMERIC(12,2) NOT NULL,

    contribution_date DATE NOT NULL DEFAULT CURRENT_DATE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_contribution_goal
        FOREIGN KEY (goal_id)
        REFERENCES savings_goals(goal_id)
        ON DELETE CASCADE,

    CONSTRAINT valid_contribution_amount
        CHECK (amount > 0)
);

CREATE TABLE alerts (
    alert_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    user_id INTEGER NOT NULL,

    alert_type VARCHAR(30) NOT NULL,

    message VARCHAR(255) NOT NULL,

    is_read BOOLEAN NOT NULL DEFAULT FALSE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_alert_user
        FOREIGN KEY (user_id)
        REFERENCES users(user_id)
        ON DELETE CASCADE,

    CONSTRAINT valid_alert_type
        CHECK (
            alert_type IN (
                'budget_warning',
                'budget_exceeded',
                'savings_milestone'
            )
        ),

    CONSTRAINT valid_alert_message
        CHECK (LENGTH(TRIM(message)) > 0)
);
