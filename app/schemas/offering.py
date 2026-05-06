from pydantic import BaseModel, Field, field_validator, validator
from datetime import time
from typing import List, Optional
from .enums import WeekDay

class OfferingCreate(BaseModel):
    business_id: int
    name: str = Field(..., min_length=1, max_length=100)
    price: float = Field(..., gt=0)
    duration: int = Field(..., gt=0)

    start_time: time
    end_time: time

    available_days: List[WeekDay]

    @field_validator("available_days")
    @classmethod
    def validate_days(cls, v):
        allowed = {"mon", "tue", "wed", "thu", "fri", "sat", "sun"}
        invalid = set(v) - allowed
        if invalid:
            raise ValueError(f"Invalid days: {invalid}")
        return v

    @field_validator("end_time")
    @classmethod
    def validate_time_order(cls, end_time, info):
        start_time = info.data.get("start_time")
        if start_time and end_time <= start_time:
            raise ValueError("end_time must be after start_time")
        return end_time
    
    @validator('available_days', pre=True, always=True)
    def validate_ids_length(cls, value):
        if len(value) == 0:
            raise ValueError("Available days list cannot be empty")
        return value

class OfferingUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=100)
    duration: Optional[int] = Field(None, gt=0)
    price: Optional[float] = Field(None, gt=0)

    available_days: Optional[List[WeekDay]] = None
    start_time: Optional[time] = None
    end_time: Optional[time] = None

    @field_validator("available_days")
    @classmethod
    def validate_days(cls, v):
        if v is None:
            return v

        allowed = {"mon", "tue", "wed", "thu", "fri", "sat", "sun"}
        invalid = set(v) - allowed
        if invalid:
            raise ValueError(f"Invalid days: {invalid}")
        return v

    @field_validator("end_time")
    @classmethod
    def validate_time_order(cls, end_time, info):
        start_time = info.data.get("start_time")

        # only validate if both exist in request
        if start_time and end_time and end_time <= start_time:
            raise ValueError("end_time must be after start_time")

        return end_time
    
    @validator('available_days', pre=True, always=True)
    def validate_ids_length(cls, value):
        if len(value) == 0:
            raise ValueError("Available days list cannot be empty")
        return value

class OfferingResponse(BaseModel):
    id: int
    business_id: int
    name: str
    duration: int
    price: float
    available_days: List[WeekDay]
    start_time: time
    end_time: time
    
    class Config:
        orm_mode = True
        