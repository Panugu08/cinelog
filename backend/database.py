import os
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base
from dotenv import load_dotenv

# Load secret environment variables from backend/.env into os.environ
load_dotenv()

# Connection string pointing to our PostgreSQL database (local today, cloud on Day 15)
DATABASE_URL = os.getenv("DATABASE_URL")

# The "engine" manages the low-level network connection pool to PostgreSQL
engine = create_engine(DATABASE_URL)

# Factory that creates a fresh database conversation ("session") for each API request.
# autocommit=False means changes aren't permanently saved until we explicitly call db.commit().
SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine
)

# Base class that all of our SQLAlchemy table models (Movie, JournalEntry) inherit from
Base = declarative_base()


def get_db():
    """
    FastAPI dependency injected into endpoints via `Depends(get_db)`.
    Opens a database session at the start of a request, hands (`yield`s) it to the
    route function, and guarantees `db.close()` runs at the end—even if an error occurs!
    """
    db = SessionLocal()

    try:
        yield db
    finally:
        db.close()
