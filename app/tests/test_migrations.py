from alembic.autogenerate import compare_metadata
from alembic.migration import MigrationContext
from sqlalchemy import text

from db.database import Base, engine
from main import migrate_database


def test_migrations_build_exactly_the_schema_the_models_describe():
    """Adding or changing a model without a matching migration fails here, before it breaks production."""
    Base.metadata.drop_all(bind=engine)
    try:
        migrate_database()
        migrate_database()  # a second start (or the old container during a rolling swap) must be a no-op
        with engine.connect() as connection:
            assert compare_metadata(MigrationContext.configure(connection), Base.metadata) == []
    finally:
        Base.metadata.drop_all(bind=engine)
        with engine.begin() as connection:
            connection.execute(text("DROP TABLE IF EXISTS alembic_version"))
