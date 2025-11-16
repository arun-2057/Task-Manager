from sqlalchemy.orm import Session
from . import models, schemas
from .utils import get_password_hash
from typing import Optional

# --- Users ---
def get_user_by_username(db: Session, username: str) -> Optional[models.User]:
    return db.query(models.User).filter(models.User.username == username).first()

def create_user(db: Session, user: schemas.UserCreate) -> models.User:
    hashed_pw = get_password_hash(user.password)
    db_user = models.User(username=user.username, email=user.email, hashed_password=hashed_pw)
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    return db_user

# --- Tasks ---
def get_tasks(db: Session, skip: int = 0, limit: int = 10, q: Optional[str] = None, completed: Optional[bool] = None):
    query = db.query(models.Task)
    if q:
        query = query.filter(models.Task.title.contains(q))
    if completed is not None:
        query = query.filter(models.Task.completed == completed)
    return query.offset(skip).limit(limit).all()

def get_task(db: Session, task_id: int):
    return db.query(models.Task).filter(models.Task.id == task_id).first()

def create_task(db: Session, task: schemas.TaskCreate):
    new_task = models.Task(title=task.title, description=task.description)
    db.add(new_task)
    db.commit()
    db.refresh(new_task)
    return new_task

def delete_task(db: Session, task_id: int):
    task = get_task(db, task_id)
    if task:
        db.delete(task)
        db.commit()
    return task

def update_status(db: Session, task_id: int, status: bool):
    task = get_task(db, task_id)
    if task:
        task.completed = status
        db.commit()
        db.refresh(task)
    return task
