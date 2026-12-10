import csv
import io
from datetime import date

from fastapi import Depends, FastAPI, HTTPException
from fastapi.responses import StreamingResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy.orm import Session

import models
import schemas
from database import Base, engine, get_db

Base.metadata.create_all(bind=engine)

app = FastAPI(title="Учёт личных финансов")


def _apply_filters(query, date_from, date_to, type_, category):
    if date_from:
        query = query.filter(models.Transaction.date >= date_from)
    if date_to:
        query = query.filter(models.Transaction.date <= date_to)
    if type_:
        query = query.filter(models.Transaction.type == type_)
    if category:
        query = query.filter(models.Transaction.category == category)
    return query


@app.get("/api/transactions", response_model=list[schemas.TransactionOut])
def list_transactions(
        date_from: date | None = None,
        date_to: date | None = None,
        type: str | None = None,
        category: str | None = None,
        db: Session = Depends(get_db),
):
    q = db.query(models.Transaction)
    q = _apply_filters(q, date_from, date_to, type, category)
    return q.order_by(
        models.Transaction.date.desc(), models.Transaction.id.desc()
    ).all()


@app.post("/api/transactions", response_model=schemas.TransactionOut, status_code=201)
def create_transaction(
        payload: schemas.TransactionCreate, db: Session = Depends(get_db)
):
    tx = models.Transaction(**payload.model_dump())
    db.add(tx)
    db.commit()
    db.refresh(tx)
    return tx


@app.put("/api/transactions/{tx_id}", response_model=schemas.TransactionOut)
def update_transaction(
        tx_id: int,
        payload: schemas.TransactionUpdate,
        db: Session = Depends(get_db),
):
    tx = db.get(models.Transaction, tx_id)
    if not tx:
        raise HTTPException(status_code=404, detail="Операция не найдена")
    for k, v in payload.model_dump().items():
        setattr(tx, k, v)
    db.commit()
    db.refresh(tx)
    return tx


@app.delete("/api/transactions/{tx_id}", status_code=204)
def delete_transaction(tx_id: int, db: Session = Depends(get_db)):
    tx = db.get(models.Transaction, tx_id)
    if not tx:
        raise HTTPException(status_code=404, detail="Операция не найдена")
    db.delete(tx)
    db.commit()


@app.get("/api/reports/summary", response_model=schemas.Summary)
def get_summary(
        date_from: date | None = None,
        date_to: date | None = None,
        type: str | None = None,
        category: str | None = None,
        db: Session = Depends(get_db),
):
    q = db.query(models.Transaction)
    q = _apply_filters(q, date_from, date_to, type, category)
    rows = q.all()

    income = sum(r.amount for r in rows if r.type == "income")
    expense = sum(r.amount for r in rows if r.type == "expense")

    by_cat_exp = {}
    by_cat_inc = {}

    for r in rows:
        if r.type == "expense":
            by_cat_exp[r.category] = by_cat_exp.get(r.category, 0.0) + r.amount
        elif r.type == "income":
            by_cat_inc[r.category] = by_cat_inc.get(r.category, 0.0) + r.amount

    return schemas.Summary(
        income=income,
        expense=expense,
        balance=income - expense,
        expense_by_category=[
            schemas.CategorySum(category=c, total=t)
            for c, t in sorted(by_cat_exp.items(), key=lambda x: -x[1])
        ],
        income_by_category=[
            schemas.CategorySum(category=c, total=t)
            for c, t in sorted(by_cat_inc.items(), key=lambda x: -x[1])
        ]
    )


@app.get("/api/transactions/export")
def export_csv(
        date_from: date | None = None,
        date_to: date | None = None,
        type: str | None = None,
        category: str | None = None,
        db: Session = Depends(get_db),
):
    q = db.query(models.Transaction)
    q = _apply_filters(q, date_from, date_to, type, category)
    rows = q.order_by(models.Transaction.date).all()

    buf = io.StringIO()
    buf.write("\ufeff")
    writer = csv.writer(buf, delimiter=";")
    writer.writerow(["ID", "Дата", "Тип", "Категория", "Сумма", "Комментарий"])
    for r in rows:
        writer.writerow(
            [r.id, r.date.isoformat(), r.type, r.category, r.amount, r.comment or ""]
        )
    buf.seek(0)

    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": "attachment; filename=transactions.csv"},
    )


app.mount("/", StaticFiles(directory="static", html=True), name="static")