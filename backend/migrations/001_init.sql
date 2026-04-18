create table customers (
   id                 uuid primary key default uuid_generate_v4(),
   phone              varchar(20) unique not null,
   full_name          varchar(255),
   kyc_status         varchar(20) default 'pending',
   monthly_income_mad decimal(10,2),
   employment_type    varchar(50),
   has_active_default boolean default false,
   is_blacklisted     boolean default false,
   created_at         timestamp default now()
);

create table transactions (
   id              uuid primary key default uuid_generate_v4(),
   customer_id     uuid
      references customers ( id )
   not null,
   amount_ttc_mad  decimal(10,2) not null,
   installments    int not null default 3,
   status          varchar(30) default 'pending',
   mock_payment_id varchar(100),
   idempotency_key varchar(100) unique not null,
   created_at      timestamp default now()
);

create table installments (
   id             uuid primary key default uuid_generate_v4(),
   transaction_id uuid
      references transactions ( id )
   not null,
   installment_no int not null,
   amount_mad     decimal(10,2) not null,
   due_date       date not null,
   status         varchar(20) default 'pending'
);