from fastapi import FastAPI, APIRouter, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict, EmailStr
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
from passlib.context import CryptContext
from jose import jwt, JWTError

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Security
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
SECRET_KEY = os.environ.get('SECRET_KEY', 'your-secret-key-change-in-production')
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24 * 7  # 7 days

security = HTTPBearer()

# Create the main app
app = FastAPI()
api_router = APIRouter(prefix="/api")

# Models
class UserCreate(BaseModel):
    email: EmailStr
    password: str
    master_password_hash: str  # Hash of master password (for verification)

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class User(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    email: EmailStr
    password_hash: str
    master_password_hash: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user_id: str
    email: str

class CategoryCreate(BaseModel):
    name: str
    color: Optional[str] = "#6366f1"

class Category(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    name: str
    color: str = "#6366f1"
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class PasswordCreate(BaseModel):
    title: str
    username: Optional[str] = None
    encrypted_password: str  # Client-side encrypted
    url: Optional[str] = None
    notes: Optional[str] = None
    category_id: Optional[str] = None
    expiry_days: Optional[int] = None

class PasswordUpdate(BaseModel):
    title: Optional[str] = None
    username: Optional[str] = None
    encrypted_password: Optional[str] = None
    url: Optional[str] = None
    notes: Optional[str] = None
    category_id: Optional[str] = None
    expiry_days: Optional[int] = None

class Password(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    title: str
    username: Optional[str] = None
    encrypted_password: str
    url: Optional[str] = None
    notes: Optional[str] = None
    category_id: Optional[str] = None
    expiry_date: Optional[datetime] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

# Helper functions
def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)

def get_password_hash(password: str) -> str:
    return pwd_context.hash(password)

def create_access_token(data: dict) -> str:
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)) -> dict:
    try:
        token = credentials.credentials
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id: str = payload.get("sub")
        if user_id is None:
            raise HTTPException(status_code=401, detail="Invalid authentication credentials")
        return {"user_id": user_id, "email": payload.get("email")}
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token has expired")
    except jwt.JWTError:
        raise HTTPException(status_code=401, detail="Could not validate credentials")
    except Exception as e:
        raise HTTPException(status_code=401, detail="Invalid authentication credentials")

# Auth routes
@api_router.post("/auth/register", response_model=TokenResponse)
async def register(user_data: UserCreate):
    # Check if user exists
    existing_user = await db.users.find_one({"email": user_data.email})
    if existing_user:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Create user
    user = User(
        email=user_data.email,
        password_hash=get_password_hash(user_data.password),
        master_password_hash=user_data.master_password_hash
    )
    
    doc = user.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    await db.users.insert_one(doc)
    
    # Create token
    access_token = create_access_token(data={"sub": user.id, "email": user.email})
    
    return TokenResponse(
        access_token=access_token,
        user_id=user.id,
        email=user.email
    )

@api_router.post("/auth/login", response_model=TokenResponse)
async def login(user_data: UserLogin):
    user = await db.users.find_one({"email": user_data.email})
    if not user or not verify_password(user_data.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Incorrect email or password")
    
    access_token = create_access_token(data={"sub": user["id"], "email": user["email"]})
    
    return TokenResponse(
        access_token=access_token,
        user_id=user["id"],
        email=user["email"]
    )

class MasterPasswordVerify(BaseModel):
    master_password_hash: str

@api_router.post("/auth/verify-master-password")
async def verify_master_password(
    data: MasterPasswordVerify,
    current_user: dict = Depends(get_current_user)
):
    user = await db.users.find_one({"id": current_user["user_id"]})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Compare the provided hash with stored hash
    if user["master_password_hash"] != data.master_password_hash:
        raise HTTPException(status_code=401, detail="Invalid master password")
    
    return {"verified": True}

# Category routes
@api_router.post("/categories", response_model=Category)
async def create_category(
    category_data: CategoryCreate,
    current_user: dict = Depends(get_current_user)
):
    category = Category(
        user_id=current_user["user_id"],
        name=category_data.name,
        color=category_data.color
    )
    
    doc = category.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    await db.categories.insert_one(doc)
    
    return category

@api_router.get("/categories", response_model=List[Category])
async def get_categories(current_user: dict = Depends(get_current_user)):
    categories = await db.categories.find(
        {"user_id": current_user["user_id"]},
        {"_id": 0}
    ).to_list(1000)
    
    for cat in categories:
        if isinstance(cat['created_at'], str):
            cat['created_at'] = datetime.fromisoformat(cat['created_at'])
    
    return categories

@api_router.delete("/categories/{category_id}")
async def delete_category(
    category_id: str,
    current_user: dict = Depends(get_current_user)
):
    result = await db.categories.delete_one({
        "id": category_id,
        "user_id": current_user["user_id"]
    })
    
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Category not found")
    
    return {"message": "Category deleted"}

# Password routes
@api_router.post("/passwords", response_model=Password)
async def create_password(
    password_data: PasswordCreate,
    current_user: dict = Depends(get_current_user)
):
    expiry_date = None
    if password_data.expiry_days:
        expiry_date = datetime.now(timezone.utc) + timedelta(days=password_data.expiry_days)
    
    password = Password(
        user_id=current_user["user_id"],
        title=password_data.title,
        username=password_data.username,
        encrypted_password=password_data.encrypted_password,
        url=password_data.url,
        notes=password_data.notes,
        category_id=password_data.category_id,
        expiry_date=expiry_date
    )
    
    doc = password.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    doc['updated_at'] = doc['updated_at'].isoformat()
    if doc['expiry_date']:
        doc['expiry_date'] = doc['expiry_date'].isoformat()
    
    await db.passwords.insert_one(doc)
    
    return password

@api_router.get("/passwords", response_model=List[Password])
async def get_passwords(current_user: dict = Depends(get_current_user)):
    passwords = await db.passwords.find(
        {"user_id": current_user["user_id"]},
        {"_id": 0}
    ).to_list(1000)
    
    for pwd in passwords:
        if isinstance(pwd['created_at'], str):
            pwd['created_at'] = datetime.fromisoformat(pwd['created_at'])
        if isinstance(pwd['updated_at'], str):
            pwd['updated_at'] = datetime.fromisoformat(pwd['updated_at'])
        if pwd.get('expiry_date') and isinstance(pwd['expiry_date'], str):
            pwd['expiry_date'] = datetime.fromisoformat(pwd['expiry_date'])
    
    return passwords

@api_router.get("/passwords/{password_id}", response_model=Password)
async def get_password(
    password_id: str,
    current_user: dict = Depends(get_current_user)
):
    password = await db.passwords.find_one({
        "id": password_id,
        "user_id": current_user["user_id"]
    }, {"_id": 0})
    
    if not password:
        raise HTTPException(status_code=404, detail="Password not found")
    
    if isinstance(password['created_at'], str):
        password['created_at'] = datetime.fromisoformat(password['created_at'])
    if isinstance(password['updated_at'], str):
        password['updated_at'] = datetime.fromisoformat(password['updated_at'])
    if password.get('expiry_date') and isinstance(password['expiry_date'], str):
        password['expiry_date'] = datetime.fromisoformat(password['expiry_date'])
    
    return password

@api_router.put("/passwords/{password_id}", response_model=Password)
async def update_password(
    password_id: str,
    password_data: PasswordUpdate,
    current_user: dict = Depends(get_current_user)
):
    existing = await db.passwords.find_one({
        "id": password_id,
        "user_id": current_user["user_id"]
    })
    
    if not existing:
        raise HTTPException(status_code=404, detail="Password not found")
    
    update_data = password_data.model_dump(exclude_unset=True)
    update_data['updated_at'] = datetime.now(timezone.utc).isoformat()
    
    if 'expiry_days' in update_data:
        expiry_days = update_data.pop('expiry_days')
        if expiry_days:
            update_data['expiry_date'] = (datetime.now(timezone.utc) + timedelta(days=expiry_days)).isoformat()
        else:
            update_data['expiry_date'] = None
    
    await db.passwords.update_one(
        {"id": password_id, "user_id": current_user["user_id"]},
        {"$set": update_data}
    )
    
    updated = await db.passwords.find_one({"id": password_id}, {"_id": 0})
    
    if isinstance(updated['created_at'], str):
        updated['created_at'] = datetime.fromisoformat(updated['created_at'])
    if isinstance(updated['updated_at'], str):
        updated['updated_at'] = datetime.fromisoformat(updated['updated_at'])
    if updated.get('expiry_date') and isinstance(updated['expiry_date'], str):
        updated['expiry_date'] = datetime.fromisoformat(updated['expiry_date'])
    
    return Password(**updated)

@api_router.delete("/passwords/{password_id}")
async def delete_password(
    password_id: str,
    current_user: dict = Depends(get_current_user)
):
    result = await db.passwords.delete_one({
        "id": password_id,
        "user_id": current_user["user_id"]
    })
    
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Password not found")
    
    return {"message": "Password deleted"}

# Include router
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
