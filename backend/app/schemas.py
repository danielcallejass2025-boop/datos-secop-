from pydantic import BaseModel, EmailStr
from typing import Optional, List
from datetime import datetime

class UserBase(BaseModel):
    email: EmailStr
    username: str
    full_name: Optional[str] = None
    role: str = "visualizer"

class UserUpdate(BaseModel):
    email: Optional[EmailStr] = None
    username: Optional[str] = None
    full_name: Optional[str] = None
    role: Optional[str] = None
    password: Optional[str] = None
    is_active: Optional[bool] = None

class UserCreate(UserBase):
    password: str

class UserResponse(UserBase):
    id: int
    is_active: bool
    created_at: datetime
    
    class Config:
        from_attributes = True

class ContractBase(BaseModel):
    proceso_id: str
    numero_contrato: Optional[str] = None
    objeto_contratacion: Optional[str] = None
    valor_contrato: Optional[float] = None
    fecha_inicio: Optional[datetime] = None
    fecha_fin: Optional[datetime] = None
    proveedor: Optional[str] = None
    entidad: Optional[str] = "Gobernación de Risaralda"
    estado: Optional[str] = None
    municipio: Optional[str] = None
    departamento: Optional[str] = "Risaralda"
    modalidad_contratacion: Optional[str] = None

class ContractCreate(ContractBase):
    pass

class ContractResponse(ContractBase):
    id: int
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True

class ContractListResponse(BaseModel):
    data: List[ContractResponse]
    total: int
    page: int
    limit: int

class Token(BaseModel):
    access_token: str
    token_type: str

class TokenData(BaseModel):
    email: Optional[str] = None

# ==================== ALERTAS ====================
class AlertBase(BaseModel):
    title: str
    message: str
    alert_type: str = "info"
    recipient_email: Optional[EmailStr] = None

class AlertCreate(AlertBase):
    send_immediately: bool = False

class AlertResponse(AlertBase):
    id: int
    created_by: int
    sent: bool
    sent_at: Optional[datetime] = None
    created_at: datetime
    
    class Config:
        from_attributes = True