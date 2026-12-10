from datetime import date
from typing import Literal, Optional
from pydantic import BaseModel, Field

class TransactionBase(BaseModel):
    amount: float = Field(gt=0)
    date: date
    type: Literal["income", "expense"]
    category: str = Field(min_length=1, max_length=50)
    comment: Optional[str] = ""

class TransactionCreate(TransactionBase):
    pass

class TransactionUpdate(TransactionBase):
    pass

class TransactionOut(TransactionBase):
    id: int

    class Config:
        from_attributes = True

class CategorySum(BaseModel):
    category: str
    total: float

class Summary(BaseModel):
    income: float
    expense: float
    balance: float
    expense_by_category: list[CategorySum]
    income_by_category: list[CategorySum]