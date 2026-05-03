from fastapi import FastAPI
from routers import users, businesses, offerings
from models import *
from db.database import Base, engine

app = FastAPI()

Base.metadata.create_all(bind=engine)

app.include_router(users.router)
app.include_router(businesses.router)
app.include_router(offerings.router)