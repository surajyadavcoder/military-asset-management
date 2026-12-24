# Database Dump

`military_asset_mgmt_dump.sql` is a full `pg_dump` of the seeded demo database (schema + data),
taken from PostgreSQL 16.

## Restore

```bash
createdb military_asset_mgmt
psql -d military_asset_mgmt -f military_asset_mgmt_dump.sql
```

This is equivalent to running `npm run db:migrate && npm run db:seed` from `backend/`, and is
provided as a reproducible alternative in case the seed script's output needs to match exactly
what was demonstrated in the video walkthrough.

Use the dump **or** `npm run db:migrate`, not both on the same database: the dump has no Prisma migration history.
