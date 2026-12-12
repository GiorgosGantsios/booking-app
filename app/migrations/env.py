# shortcut: online mode only (no `alembic upgrade --sql`), upgrade when someone needs a SQL script for a DBA.
from alembic import context

import models  # noqa: F401  registers every table on Base.metadata
from db.database import IS_SQLITE, Base, engine

# The URL comes from DATABASE_URL via db.database, the same place the app reads it.
with engine.connect() as connection:
    # SQLite cannot ALTER most things in place, so batch mode rebuilds the table instead.
    context.configure(connection=connection, target_metadata=Base.metadata, render_as_batch=IS_SQLITE)
    with context.begin_transaction():
        context.run_migrations()
