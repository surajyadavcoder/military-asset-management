--
-- PostgreSQL database dump
--


-- Dumped from database version 16.16 (Ubuntu 16.16-0ubuntu0.24.04.1)
-- Dumped by pg_dump version 16.16 (Ubuntu 16.16-0ubuntu0.24.04.1)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: AssignmentStatus; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."AssignmentStatus" AS ENUM (
    'ASSIGNED',
    'RETURNED'
);


--
-- Name: Role; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."Role" AS ENUM (
    'ADMIN',
    'BASE_COMMANDER',
    'LOGISTICS_OFFICER'
);


--
-- Name: TransferStatus; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."TransferStatus" AS ENUM (
    'PENDING',
    'COMPLETED',
    'CANCELLED'
);


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: asset_transfers; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.asset_transfers (
    id integer NOT NULL,
    source_base_id integer NOT NULL,
    destination_base_id integer NOT NULL,
    equipment_type_id integer NOT NULL,
    quantity integer NOT NULL,
    status public."TransferStatus" DEFAULT 'PENDING'::public."TransferStatus" NOT NULL,
    transfer_date date NOT NULL,
    initiated_by integer NOT NULL,
    received_by integer,
    confirmed_at timestamp(3) without time zone,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT chk_diff_bases CHECK ((source_base_id <> destination_base_id)),
    CONSTRAINT chk_transfer_qty CHECK ((quantity > 0))
);


--
-- Name: asset_transfers_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.asset_transfers_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: asset_transfers_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.asset_transfers_id_seq OWNED BY public.asset_transfers.id;


--
-- Name: assignments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.assignments (
    id integer NOT NULL,
    base_id integer NOT NULL,
    equipment_type_id integer NOT NULL,
    personnel_name text NOT NULL,
    personnel_details text,
    quantity integer NOT NULL,
    status public."AssignmentStatus" DEFAULT 'ASSIGNED'::public."AssignmentStatus" NOT NULL,
    assigned_date date NOT NULL,
    returned_date date,
    created_by integer NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT chk_assignment_qty CHECK ((quantity > 0))
);


--
-- Name: assignments_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.assignments_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: assignments_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.assignments_id_seq OWNED BY public.assignments.id;


--
-- Name: audit_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.audit_logs (
    id integer NOT NULL,
    user_id integer,
    action text NOT NULL,
    entity text NOT NULL,
    entity_id integer,
    details jsonb,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: audit_logs_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.audit_logs_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: audit_logs_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.audit_logs_id_seq OWNED BY public.audit_logs.id;


--
-- Name: bases; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.bases (
    id integer NOT NULL,
    name text NOT NULL,
    location text,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: bases_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.bases_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: bases_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.bases_id_seq OWNED BY public.bases.id;


--
-- Name: equipment_types; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.equipment_types (
    id integer NOT NULL,
    name text NOT NULL,
    category text NOT NULL,
    unit text DEFAULT 'unit'::text NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: equipment_types_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.equipment_types_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: equipment_types_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.equipment_types_id_seq OWNED BY public.equipment_types.id;


--
-- Name: expenditures; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.expenditures (
    id integer NOT NULL,
    base_id integer NOT NULL,
    equipment_type_id integer NOT NULL,
    quantity integer NOT NULL,
    expenditure_date date NOT NULL,
    reason text NOT NULL,
    created_by integer NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT chk_expenditure_qty CHECK ((quantity > 0))
);


--
-- Name: expenditures_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.expenditures_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: expenditures_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.expenditures_id_seq OWNED BY public.expenditures.id;


--
-- Name: purchases; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.purchases (
    id integer NOT NULL,
    base_id integer NOT NULL,
    equipment_type_id integer NOT NULL,
    quantity integer NOT NULL,
    purchase_date date NOT NULL,
    created_by integer NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT chk_purchase_qty CHECK ((quantity > 0))
);


--
-- Name: purchases_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.purchases_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: purchases_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.purchases_id_seq OWNED BY public.purchases.id;


--
-- Name: users; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.users (
    id integer NOT NULL,
    name text NOT NULL,
    email text NOT NULL,
    password_hash text NOT NULL,
    role public."Role" NOT NULL,
    base_id integer,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT chk_commander_has_base CHECK (((role <> 'BASE_COMMANDER'::public."Role") OR (base_id IS NOT NULL)))
);


--
-- Name: users_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.users_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: users_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.users_id_seq OWNED BY public.users.id;


--
-- Name: asset_transfers id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.asset_transfers ALTER COLUMN id SET DEFAULT nextval('public.asset_transfers_id_seq'::regclass);


--
-- Name: assignments id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.assignments ALTER COLUMN id SET DEFAULT nextval('public.assignments_id_seq'::regclass);


--
-- Name: audit_logs id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_logs ALTER COLUMN id SET DEFAULT nextval('public.audit_logs_id_seq'::regclass);


--
-- Name: bases id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bases ALTER COLUMN id SET DEFAULT nextval('public.bases_id_seq'::regclass);


--
-- Name: equipment_types id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.equipment_types ALTER COLUMN id SET DEFAULT nextval('public.equipment_types_id_seq'::regclass);


--
-- Name: expenditures id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.expenditures ALTER COLUMN id SET DEFAULT nextval('public.expenditures_id_seq'::regclass);


--
-- Name: purchases id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.purchases ALTER COLUMN id SET DEFAULT nextval('public.purchases_id_seq'::regclass);


--
-- Name: users id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users ALTER COLUMN id SET DEFAULT nextval('public.users_id_seq'::regclass);


--
-- Data for Name: asset_transfers; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.asset_transfers (id, source_base_id, destination_base_id, equipment_type_id, quantity, status, transfer_date, initiated_by, received_by, confirmed_at, created_at) FROM stdin;
1	1	2	1	10	COMPLETED	2026-09-15	5	3	2026-12-24 01:16:13.832	2026-12-24 01:16:13.833
2	3	1	3	5	PENDING	2026-10-10	4	\N	\N	2026-12-24 01:16:13.841
3	2	3	2	1	CANCELLED	2026-09-20	3	\N	\N	2026-12-24 01:16:13.842
\.


--
-- Data for Name: assignments; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.assignments (id, base_id, equipment_type_id, personnel_name, personnel_details, quantity, status, assigned_date, returned_date, created_by, created_at) FROM stdin;
1	1	1	Hav. Sanjay Rathod	Infantry Section A	15	ASSIGNED	2026-09-20	\N	2	2026-12-24 01:16:13.85
3	2	4	Nk. Vivek Shetty	Signals Unit	8	ASSIGNED	2026-09-25	\N	3	2026-12-24 01:16:13.859
4	3	3	Nk. Farhan Ali	Recon Platoon	6	ASSIGNED	2026-09-28	\N	4	2026-12-24 01:16:13.864
2	1	5	Hav. Deepak Pillai	Infantry Section A	10	RETURNED	2026-09-21	2026-10-15	2	2026-12-24 01:16:13.856
\.


--
-- Data for Name: audit_logs; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.audit_logs (id, user_id, action, entity, entity_id, details, created_at) FROM stdin;
1	1	PURCHASE_CREATED	Purchase	1	{"baseId": 1, "quantity": 50, "equipmentTypeId": 1}	2026-12-24 01:16:13.781
2	5	PURCHASE_CREATED	Purchase	2	{"baseId": 1, "quantity": 200, "equipmentTypeId": 6}	2026-12-24 01:16:13.787
3	2	PURCHASE_CREATED	Purchase	3	{"baseId": 1, "quantity": 40, "equipmentTypeId": 5}	2026-12-24 01:16:13.79
4	5	PURCHASE_CREATED	Purchase	4	{"baseId": 2, "quantity": 5, "equipmentTypeId": 2}	2026-12-24 01:16:13.795
5	3	PURCHASE_CREATED	Purchase	5	{"baseId": 2, "quantity": 30, "equipmentTypeId": 4}	2026-12-24 01:16:13.803
6	6	PURCHASE_CREATED	Purchase	6	{"baseId": 3, "quantity": 20, "equipmentTypeId": 3}	2026-12-24 01:16:13.809
7	4	PURCHASE_CREATED	Purchase	7	{"baseId": 3, "quantity": 25, "equipmentTypeId": 7}	2026-12-24 01:16:13.815
8	1	PURCHASE_CREATED	Purchase	8	{"baseId": 1, "quantity": 6, "equipmentTypeId": 8}	2026-12-24 01:16:13.827
9	6	PURCHASE_CREATED	Purchase	9	{"baseId": 2, "quantity": 150, "equipmentTypeId": 6}	2026-12-24 01:16:13.83
10	1	PURCHASE_CREATED	Purchase	10	{"baseId": 3, "quantity": 35, "equipmentTypeId": 1}	2026-12-24 01:16:13.832
11	1	TRANSFER_CONFIRMED	AssetTransfer	1	\N	2026-12-24 01:16:13.843
12	1	TRANSFER_INITIATED	AssetTransfer	2	\N	2026-12-24 01:16:13.844
13	1	TRANSFER_CANCELLED	AssetTransfer	3	\N	2026-12-24 01:16:13.846
14	2	ASSIGNMENT_CREATED	Assignment	1	\N	2026-12-24 01:16:13.851
15	2	ASSIGNMENT_CREATED	Assignment	2	\N	2026-12-24 01:16:13.858
16	3	ASSIGNMENT_CREATED	Assignment	3	\N	2026-12-24 01:16:13.863
17	4	ASSIGNMENT_CREATED	Assignment	4	\N	2026-12-24 01:16:13.865
18	2	ASSIGNMENT_RETURNED	Assignment	2	\N	2026-12-24 01:16:13.87
19	2	EXPENDITURE_CREATED	Expenditure	1	\N	2026-12-24 01:16:13.873
20	3	EXPENDITURE_CREATED	Expenditure	2	\N	2026-12-24 01:16:13.875
21	4	EXPENDITURE_CREATED	Expenditure	3	\N	2026-12-24 01:16:13.878
\.


--
-- Data for Name: bases; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.bases (id, name, location, created_at) FROM stdin;
1	Mumbai Base	Maharashtra, India	2026-12-24 01:16:13.693
2	Pune Base	Maharashtra, India	2026-12-24 01:16:13.696
3	Delhi Base	Delhi, India	2026-12-24 01:16:13.698
\.


--
-- Data for Name: equipment_types; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.equipment_types (id, name, category, unit, created_at) FROM stdin;
1	Assault Rifle (Fictional M-5)	Weapon	unit	2026-12-24 01:16:13.699
2	Armored Transport Vehicle	Vehicle	unit	2026-12-24 01:16:13.701
3	Night Vision Goggles	Optics	unit	2026-12-24 01:16:13.702
4	Field Radio Unit	Communications	unit	2026-12-24 01:16:13.703
5	Body Armor Vest	Protective Gear	unit	2026-12-24 01:16:13.704
6	Ammunition Crate (5.56mm, fictional)	Ammunition	crate	2026-12-24 01:16:13.705
7	Field Medical Kit	Medical	kit	2026-12-24 01:16:13.707
8	Portable Generator	Support Equipment	unit	2026-12-24 01:16:13.708
\.


--
-- Data for Name: expenditures; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.expenditures (id, base_id, equipment_type_id, quantity, expenditure_date, reason, created_by, created_at) FROM stdin;
1	1	6	60	2026-10-02	Live-fire training exercise	2	2026-12-24 01:16:13.871
2	2	6	40	2026-10-08	Range qualification	3	2026-12-24 01:16:13.874
3	3	7	5	2026-10-11	Field exercise consumption	4	2026-12-24 01:16:13.877
\.


--
-- Data for Name: purchases; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.purchases (id, base_id, equipment_type_id, quantity, purchase_date, created_by, created_at) FROM stdin;
1	1	1	50	2026-09-01	1	2026-12-24 01:16:13.776
2	1	6	200	2026-09-02	5	2026-12-24 01:16:13.785
3	1	5	40	2026-09-05	2	2026-12-24 01:16:13.788
4	2	2	5	2026-09-03	5	2026-12-24 01:16:13.793
5	2	4	30	2026-09-10	3	2026-12-24 01:16:13.801
6	3	3	20	2026-09-04	6	2026-12-24 01:16:13.804
7	3	7	25	2026-09-12	4	2026-12-24 01:16:13.814
8	1	8	6	2026-10-01	1	2026-12-24 01:16:13.822
9	2	6	150	2026-10-05	6	2026-12-24 01:16:13.828
10	3	1	35	2026-10-06	1	2026-12-24 01:16:13.831
\.


--
-- Data for Name: users; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.users (id, name, email, password_hash, role, base_id, is_active, created_at) FROM stdin;
1	Aditi Sharma	admin@military-assets.local	$2b$10$6R78Jr1B50.khW.KnPkMwOuyxRZqD/G.j/FZg3ltdLhishIz1cQgG	ADMIN	\N	t	2026-12-24 01:16:13.768
2	Col. Raghav Menon	commander.mumbai@military-assets.local	$2b$10$6R78Jr1B50.khW.KnPkMwOuyxRZqD/G.j/FZg3ltdLhishIz1cQgG	BASE_COMMANDER	1	t	2026-12-24 01:16:13.77
3	Col. Isha Kapoor	commander.pune@military-assets.local	$2b$10$6R78Jr1B50.khW.KnPkMwOuyxRZqD/G.j/FZg3ltdLhishIz1cQgG	BASE_COMMANDER	2	t	2026-12-24 01:16:13.771
4	Col. Arjun Verma	commander.delhi@military-assets.local	$2b$10$6R78Jr1B50.khW.KnPkMwOuyxRZqD/G.j/FZg3ltdLhishIz1cQgG	BASE_COMMANDER	3	t	2026-12-24 01:16:13.772
5	Neha Joshi	logistics1@military-assets.local	$2b$10$6R78Jr1B50.khW.KnPkMwOuyxRZqD/G.j/FZg3ltdLhishIz1cQgG	LOGISTICS_OFFICER	\N	t	2026-12-24 01:16:13.773
6	Rohan Das	logistics2@military-assets.local	$2b$10$6R78Jr1B50.khW.KnPkMwOuyxRZqD/G.j/FZg3ltdLhishIz1cQgG	LOGISTICS_OFFICER	\N	t	2026-12-24 01:16:13.774
\.


--
-- Name: asset_transfers_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.asset_transfers_id_seq', 3, true);


--
-- Name: assignments_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.assignments_id_seq', 4, true);


--
-- Name: audit_logs_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.audit_logs_id_seq', 21, true);


--
-- Name: bases_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.bases_id_seq', 3, true);


--
-- Name: equipment_types_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.equipment_types_id_seq', 8, true);


--
-- Name: expenditures_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.expenditures_id_seq', 3, true);


--
-- Name: purchases_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.purchases_id_seq', 10, true);


--
-- Name: users_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.users_id_seq', 6, true);


--
-- Name: asset_transfers asset_transfers_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.asset_transfers
    ADD CONSTRAINT asset_transfers_pkey PRIMARY KEY (id);


--
-- Name: assignments assignments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.assignments
    ADD CONSTRAINT assignments_pkey PRIMARY KEY (id);


--
-- Name: audit_logs audit_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_logs
    ADD CONSTRAINT audit_logs_pkey PRIMARY KEY (id);


--
-- Name: bases bases_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bases
    ADD CONSTRAINT bases_name_key UNIQUE (name);


--
-- Name: bases bases_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bases
    ADD CONSTRAINT bases_pkey PRIMARY KEY (id);


--
-- Name: equipment_types equipment_types_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.equipment_types
    ADD CONSTRAINT equipment_types_name_key UNIQUE (name);


--
-- Name: equipment_types equipment_types_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.equipment_types
    ADD CONSTRAINT equipment_types_pkey PRIMARY KEY (id);


--
-- Name: expenditures expenditures_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.expenditures
    ADD CONSTRAINT expenditures_pkey PRIMARY KEY (id);


--
-- Name: purchases purchases_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.purchases
    ADD CONSTRAINT purchases_pkey PRIMARY KEY (id);


--
-- Name: users users_email_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_email_key UNIQUE (email);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: asset_transfers_destination_base_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX asset_transfers_destination_base_id_idx ON public.asset_transfers USING btree (destination_base_id);


--
-- Name: asset_transfers_equipment_type_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX asset_transfers_equipment_type_id_idx ON public.asset_transfers USING btree (equipment_type_id);


--
-- Name: asset_transfers_source_base_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX asset_transfers_source_base_id_idx ON public.asset_transfers USING btree (source_base_id);


--
-- Name: asset_transfers_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX asset_transfers_status_idx ON public.asset_transfers USING btree (status);


--
-- Name: assignments_base_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX assignments_base_id_idx ON public.assignments USING btree (base_id);


--
-- Name: assignments_equipment_type_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX assignments_equipment_type_id_idx ON public.assignments USING btree (equipment_type_id);


--
-- Name: assignments_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX assignments_status_idx ON public.assignments USING btree (status);


--
-- Name: audit_logs_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX audit_logs_created_at_idx ON public.audit_logs USING btree (created_at);


--
-- Name: audit_logs_entity_entity_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX audit_logs_entity_entity_id_idx ON public.audit_logs USING btree (entity, entity_id);


--
-- Name: audit_logs_user_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX audit_logs_user_id_idx ON public.audit_logs USING btree (user_id);


--
-- Name: expenditures_base_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX expenditures_base_id_idx ON public.expenditures USING btree (base_id);


--
-- Name: expenditures_equipment_type_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX expenditures_equipment_type_id_idx ON public.expenditures USING btree (equipment_type_id);


--
-- Name: expenditures_expenditure_date_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX expenditures_expenditure_date_idx ON public.expenditures USING btree (expenditure_date);


--
-- Name: purchases_base_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX purchases_base_id_idx ON public.purchases USING btree (base_id);


--
-- Name: purchases_equipment_type_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX purchases_equipment_type_id_idx ON public.purchases USING btree (equipment_type_id);


--
-- Name: purchases_purchase_date_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX purchases_purchase_date_idx ON public.purchases USING btree (purchase_date);


--
-- Name: users_base_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX users_base_id_idx ON public.users USING btree (base_id);


--
-- Name: users_role_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX users_role_idx ON public.users USING btree (role);


--
-- Name: asset_transfers asset_transfers_destination_base_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.asset_transfers
    ADD CONSTRAINT asset_transfers_destination_base_id_fkey FOREIGN KEY (destination_base_id) REFERENCES public.bases(id);


--
-- Name: asset_transfers asset_transfers_equipment_type_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.asset_transfers
    ADD CONSTRAINT asset_transfers_equipment_type_id_fkey FOREIGN KEY (equipment_type_id) REFERENCES public.equipment_types(id);


--
-- Name: asset_transfers asset_transfers_initiated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.asset_transfers
    ADD CONSTRAINT asset_transfers_initiated_by_fkey FOREIGN KEY (initiated_by) REFERENCES public.users(id);


--
-- Name: asset_transfers asset_transfers_received_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.asset_transfers
    ADD CONSTRAINT asset_transfers_received_by_fkey FOREIGN KEY (received_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: asset_transfers asset_transfers_source_base_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.asset_transfers
    ADD CONSTRAINT asset_transfers_source_base_id_fkey FOREIGN KEY (source_base_id) REFERENCES public.bases(id);


--
-- Name: assignments assignments_base_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.assignments
    ADD CONSTRAINT assignments_base_id_fkey FOREIGN KEY (base_id) REFERENCES public.bases(id);


--
-- Name: assignments assignments_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.assignments
    ADD CONSTRAINT assignments_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id);


--
-- Name: assignments assignments_equipment_type_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.assignments
    ADD CONSTRAINT assignments_equipment_type_id_fkey FOREIGN KEY (equipment_type_id) REFERENCES public.equipment_types(id);


--
-- Name: audit_logs audit_logs_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_logs
    ADD CONSTRAINT audit_logs_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: expenditures expenditures_base_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.expenditures
    ADD CONSTRAINT expenditures_base_id_fkey FOREIGN KEY (base_id) REFERENCES public.bases(id);


--
-- Name: expenditures expenditures_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.expenditures
    ADD CONSTRAINT expenditures_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id);


--
-- Name: expenditures expenditures_equipment_type_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.expenditures
    ADD CONSTRAINT expenditures_equipment_type_id_fkey FOREIGN KEY (equipment_type_id) REFERENCES public.equipment_types(id);


--
-- Name: purchases purchases_base_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.purchases
    ADD CONSTRAINT purchases_base_id_fkey FOREIGN KEY (base_id) REFERENCES public.bases(id);


--
-- Name: purchases purchases_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.purchases
    ADD CONSTRAINT purchases_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id);


--
-- Name: purchases purchases_equipment_type_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.purchases
    ADD CONSTRAINT purchases_equipment_type_id_fkey FOREIGN KEY (equipment_type_id) REFERENCES public.equipment_types(id);


--
-- Name: users users_base_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_base_id_fkey FOREIGN KEY (base_id) REFERENCES public.bases(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: _prisma_migrations; Type: TABLE; Schema: public; Owner: -
--
-- This table is Prisma's own migration-bookkeeping table. It must be present
-- and record the init migration as already applied, or `prisma migrate deploy`
-- run against a database restored from this dump will try to re-create every
-- table and fail with "relation already exists".
--

CREATE TABLE public._prisma_migrations (
    id character varying(36) NOT NULL,
    checksum character varying(64) NOT NULL,
    finished_at timestamp with time zone,
    migration_name character varying(255) NOT NULL,
    logs text,
    rolled_back_at timestamp with time zone,
    started_at timestamp with time zone DEFAULT now() NOT NULL,
    applied_steps_count integer DEFAULT 0 NOT NULL,
    CONSTRAINT _prisma_migrations_pkey PRIMARY KEY (id)
);

INSERT INTO public._prisma_migrations (id, checksum, finished_at, migration_name, logs, rolled_back_at, started_at, applied_steps_count) VALUES
    ('00000000-0000-0000-0000-000000000001', 'e56c5ae25bde219c7fdb65bd902c24a0edff1f7a4d5423462a606857dfad0795', now(), '00000000000000_init', NULL, NULL, now(), 1);

--
-- PostgreSQL database dump complete
--


