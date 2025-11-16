from fastapi import FastAPI, Depends, HTTPException, status
from sqlalchemy.orm import Session
from datetime import timedelta
from fastapi.security import OAuth2PasswordRequestForm
from typing import Optional

from . import models, schemas, crud, database, utils
from .dependencies import get_db, get_current_user

# create DB tables
models.Base = database.Base  # no-op but ensures import
database.Base.metadata.create_all(bind=database.engine)

app = FastAPI(title="Task Manager API with Auth & Pagination")
from fastapi.middleware.cors import CORSMiddleware

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allow all frontend URLs for testing
    allow_credentials=True,
    allow_methods=["*"],  # <-- THIS ALLOWS OPTIONS
    allow_headers=["*"],
)

# --- Auth endpoints ---
@app.post("/token", response_model=schemas.Token)
def login_for_access_token(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = crud.get_user_by_username(db, form_data.username)
    if not user or not utils.verify_password(form_data.password, user.hashed_password):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Incorrect username or password")
    access_token_expires = timedelta(minutes=utils.ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = utils.create_access_token(data={"sub": user.username}, expires_delta=access_token_expires)
    return {"access_token": access_token, "token_type": "bearer"}

@app.post("/register", response_model=schemas.UserOut)
def register_user(user: schemas.UserCreate, db: Session = Depends(get_db)):
    existing = crud.get_user_by_username(db, user.username)
    if existing:
        raise HTTPException(status_code=400, detail="Username already registered")
    created = crud.create_user(db, user)
    return created

# --- Tasks endpoints ---
@app.get("/tasks", response_model=list[schemas.Task])
def read_tasks(skip: int = 0, limit: int = 10, q: Optional[str] = None, completed: Optional[bool] = None, db: Session = Depends(get_db)):
    tasks = crud.get_tasks(db, skip=skip, limit=limit, q=q, completed=completed)
    return tasks

@app.post("/tasks", response_model=schemas.Task)
def create_task(task: schemas.TaskCreate, db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    return crud.create_task(db, task)

@app.get("/tasks/{task_id}", response_model=schemas.Task)
def read_task(task_id: int, db: Session = Depends(get_db)):
    task = crud.get_task(db, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    return task

@app.delete("/tasks/{task_id}")
def delete_task(task_id: int, db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    task = crud.delete_task(db, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    return {"message": "Task deleted"}

@app.put("/tasks/{task_id}/complete")
def mark_complete(task_id: int, db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    task = crud.update_status(db, task_id, True)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    return {"message": "Task marked complete"}

@app.put("/tasks/{task_id}/incomplete")
def mark_incomplete(task_id: int, db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    task = crud.update_status(db, task_id, False)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    return {"message": "Task marked incomplete"}
