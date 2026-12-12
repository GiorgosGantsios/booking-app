#!/usr/bin/env python3
"""One-off copy of the development SQLite database into a deployed Postgres one.

    python scripts/migrate_sqlite_to_postgres.py \
        --source app/app.db \
        --target postgresql+psycopg2://booking:PASSWORD@localhost:5432/booking_app

Primary keys are preserved so foreign keys stay intact, which means the target
must be empty -- a second run collides on ids it already inserted. Pass
--truncate to empty the target tables first.
"""

import argparse
import os
import sys

# The app's modules import each other at top level (`from db.database import ...`),
# so app/ has to be on the path rather than treated as a package.
REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(REPO_ROOT, "app"))

from sqlalchemy import create_engine, insert, select, text  # noqa: E402

from db.database import Base  # noqa: E402

# models/__init__.py is empty, so each module has to be imported by name to get
# its table registered on Base.metadata.
from models import (  # noqa: E402,F401
    availability_exception,
    booking,
    business,
    business_staff,
    offering,
    slot,
    user,
)

# Parents before children: rows are inserted in this order and cleared in reverse.
TABLE_ORDER = [
    "users",
    "businesses",
    "offerings",
    "slots",
    "bookings",
    "business_staff",
    "availability_exceptions",
]


def parse_args():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument(
        "--source",
        default=os.path.join(REPO_ROOT, "app", "app.db"),
        help="path to the SQLite file (default: app/app.db)",
    )
    parser.add_argument(
        "--target",
        default=os.environ.get("DATABASE_URL"),
        help="target SQLAlchemy URL (default: $DATABASE_URL)",
    )
    parser.add_argument("--truncate", action="store_true", help="delete existing rows in the target first")
    parser.add_argument("--batch-size", type=int, default=500, help="rows per INSERT (default: 500)")
    return parser.parse_args()


def reset_sequences(connection, tables):
    """Copied rows carry explicit ids, which leaves Postgres' identity sequences
    at 1 -- the next app INSERT would collide. Fast-forward them past the data."""
    for table in tables:
        if "id" not in table.c:
            continue
        connection.execute(
            text(
                "SELECT setval("
                "  pg_get_serial_sequence(:table_name, 'id'),"
                "  COALESCE((SELECT MAX(id) FROM " + table.name + "), 0) + 1,"
                "  false"
                ")"
            ),
            {"table_name": table.name},
        )


def main():
    args = parse_args()

    if not args.target:
        sys.exit("No target: pass --target or set DATABASE_URL.")
    if not os.path.exists(args.source):
        sys.exit(f"Source database not found: {args.source}")

    source_engine = create_engine("sqlite:///" + os.path.abspath(args.source))
    target_engine = create_engine(args.target)

    tables = [Base.metadata.tables[name] for name in TABLE_ORDER]

    Base.metadata.create_all(bind=target_engine)

    with source_engine.connect() as source, target_engine.begin() as target:
        if args.truncate:
            for table in reversed(tables):
                target.execute(table.delete())
            print("Cleared target tables.")

        for table in tables:
            rows = [dict(row) for row in source.execute(select(table)).mappings()]
            if not rows:
                print(f"{table.name:24} 0 rows")
                continue

            for start in range(0, len(rows), args.batch_size):
                target.execute(insert(table), rows[start:start + args.batch_size])
            print(f"{table.name:24} {len(rows)} rows")

        if target_engine.dialect.name == "postgresql":
            reset_sequences(target, tables)
            print("Reset id sequences.")

    print("\nDone.")


if __name__ == "__main__":
    main()
