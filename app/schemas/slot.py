from pydantic import BaseModel
from datetime import datetime

class SlotCreate(BaseModel):
    offering_id: int
    start_time: datetime

class SlotResponse(BaseModel):
    id: int
    offering_id: int
    start_time: datetime
    is_available: bool

    class Config:
        from_attributes = True