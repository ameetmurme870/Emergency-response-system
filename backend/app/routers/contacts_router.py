"""Emergency Contacts CRUD endpoints."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.database import get_db
from app.models import Contact, User
from app.schemas import ContactCreate, ContactOut, ContactUpdate

router = APIRouter(prefix="/api/contacts", tags=["contacts"])


def _to_out(c: Contact) -> ContactOut:
    return ContactOut(
        id=c.id,
        user_id=c.user_id,
        name=c.name,
        phone=c.phone,
        relationship=c.relationship_type,
        whatsapp_opt_in=c.whatsapp_opt_in,
        priority=c.priority,
        created_at=c.created_at,
    )


@router.get("", response_model=list[ContactOut])
def list_contacts(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.query(Contact).filter(Contact.user_id == current_user.id).order_by(Contact.priority.asc()).all()
    return [_to_out(r) for r in rows]


@router.post("", response_model=ContactOut, status_code=status.HTTP_201_CREATED)
def create_contact(
    payload: ContactCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    contact = Contact(
        user_id=current_user.id,
        name=payload.name.strip(),
        phone=payload.phone.strip(),
        relationship_type=payload.relationship.strip(),
        whatsapp_opt_in=payload.whatsapp_opt_in,
        priority=payload.priority,
    )
    db.add(contact)
    db.commit()
    db.refresh(contact)
    return _to_out(contact)


@router.put("/{contact_id}", response_model=ContactOut)
def update_contact(
    contact_id: int,
    payload: ContactUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    contact = db.query(Contact).filter(Contact.id == contact_id, Contact.user_id == current_user.id).first()
    if not contact:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Contact not found")
    if payload.name is not None:
        contact.name = payload.name.strip()
    if payload.phone is not None:
        contact.phone = payload.phone.strip()
    if payload.relationship is not None:
        contact.relationship_type = payload.relationship.strip()
    if payload.whatsapp_opt_in is not None:
        contact.whatsapp_opt_in = payload.whatsapp_opt_in
    if payload.priority is not None:
        contact.priority = payload.priority
    db.commit()
    db.refresh(contact)
    return _to_out(contact)


@router.delete("/{contact_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_contact(
    contact_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    contact = db.query(Contact).filter(Contact.id == contact_id, Contact.user_id == current_user.id).first()
    if not contact:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Contact not found")
    db.delete(contact)
    db.commit()
