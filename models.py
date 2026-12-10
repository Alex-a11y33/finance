from sqlalchemy import Column, Integer, Float, String, Date, CheckConstraint
from database import Base


class Transaction(Base):
    __tablename__ = "transactions"

    id = Column(Integer, primary_key=True, index=True)
    amount = Column(Float, nullable=False)
    date = Column(Date, nullable=False, index=True)
    type = Column(String, nullable=False)          # 'income' | 'expense'
    category = Column(String, nullable=False)
    comment = Column(String, default="")

    __table_args__ = (
        CheckConstraint("amount > 0", name="ck_amount_positive"),
        CheckConstraint("type IN ('income','expense')", name="ck_type_valid"),
    )