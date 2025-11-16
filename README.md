# Task Manager API + Simple Frontend

Features:
- FastAPI backend with JWT authentication (register/login/token)
- Task CRUD, protected endpoints for create/delete/update
- Pagination, searching (by title substring), and filtering (completed)
- Simple Bootstrap frontend (login/register, list, create, search, pagination)
- SQLite DB (tasks.db) stored locally

## Setup

1. Create & activate venv:
```bash
python -m venv venv
source venv/bin/activate  # mac/linux
# .\venv\Scripts\activate  # windows
```
2. Install:
```bash
pip install -r requirements.txt
```
3. Run the backend
```bash
uvicorn app.main:app --reload
```
Backend docs: http://127.0.0.1:8000/docs

4. Serve frontend:

Option A: Open frontend/index.html in your browser (works if backend at localhost:8000)

Option B: Serve with a static server:
```bash
python -m http.server 5500 --directory frontend
# then open http://127.0.0.1:5500
```