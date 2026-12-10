# Учёт личных финансов

Веб-приложение для учёта доходов и расходов с визуализацией статистики.

## Стек технологий
* **Бэкенд:** Python 3.10+, FastAPI, SQLAlchemy, Uvicorn
* **База данных:** SQLite
* **Фронтенд:** HTML5, CSS3, JavaScript, Chart.js

## Зависимости
Все зависимости указаны в файле `requirements.txt`.

## Установка и запуск
1. Клонируйте репозиторий:
   git clone <ссылка>
2. Создайте виртуальное окружение и активируйте его:
   python -m venv venv
   venv\Scripts\activate  # Для Windows
3. Установите зависимости:
   pip install -r requirements.txt
4. Инициализируйте базу данных (создаст файл finance.db):
   python init_db.py
5. Запустите сервер:
   uvicorn main:app --reload
6. Откройте в браузере: http://127.0.0.1:8000

## API Endpoints

Интерактивная документация доступна по адресу: `http://127.0.0.1:8000/docs`

* `GET /api/transactions` — Получить список операций (поддерживает фильтры: `?date_from=2023-01-01&type=expense`)
* `POST /api/transactions` — Создать операцию
  * Пример JSON: `{"amount": 1500, "date": "2023-10-25", "type": "expense", "category": "Продукты", "comment": "Пятёрочка"}`
* `PUT /api/transactions/{id}` — Обновить операцию по ID (тело запроса как у POST).
* `DELETE /api/transactions/{id}` — Удалить операцию.
* `GET /api/reports/summary` — Получить итоги (доходы, расходы, баланс, разбивка по категориям).
* `GET /api/transactions/export` — Экспорт в CSV.