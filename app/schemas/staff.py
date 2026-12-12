from pydantic import BaseModel


class StaffAdd(BaseModel):
    username: str


class StaffResponse(BaseModel):
    id: int
    user_id: int
    username: str

    class Config:
        orm_mode = True
