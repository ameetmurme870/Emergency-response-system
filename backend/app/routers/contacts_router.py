"""Emergency Contacts CRUD endpoints."""

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.auth import get_current_user, parse_user_settings
from app.database import get_db
from app.models import Contact, User
from app.schemas import ContactCreate, ContactOut, ContactUpdate
from app.services.twilio_service import TwilioDispatchService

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


class ShareLocationRequest(BaseModel):
    latitude: float
    longitude: float
    address: str = ""
    nearest_hospital: str = ""
    nearest_police: str = ""
    contact_ids: list[int] | None = None


@router.post("/share-location")
def share_location_to_contacts(
    payload: ShareLocationRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Send live GPS location directly to saved emergency contacts via WhatsApp & SMS."""
    query = db.query(Contact).filter(Contact.user_id == current_user.id)
    if payload.contact_ids:
        query = query.filter(Contact.id.in_(payload.contact_ids))
    contacts = query.order_by(Contact.priority.asc()).all()
    if not contacts:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No saved emergency contacts found",
        )

    maps_link = f"https://www.google.com/maps?q={payload.latitude:.6f},{payload.longitude:.6f}"
    parts = [
        f"EMERGENCY LOCATION from {current_user.name}",
        f"GPS: {payload.latitude:.6f}, {payload.longitude:.6f}",
    ]
    if payload.address:
        parts.append(f"Address: {payload.address}")
    parts.append(f"Map: {maps_link}")
    if payload.nearest_hospital:
        parts.append(f"Nearest Hospital: {payload.nearest_hospital}")
    if payload.nearest_police:
        parts.append(f"Nearest Police: {payload.nearest_police}")
    message_body = "\n".join(parts)

    user_settings = parse_user_settings(current_user)
    twilio = TwilioDispatchService()
    twilio_configured = twilio.has_sms_config() or twilio.has_whatsapp_config()
    results = []
    for c in contacts:
        if c.whatsapp_opt_in:
            wa_res = twilio.send_whatsapp(
                recipient_name=c.name,
                recipient_phone=c.phone,
                body=message_body,
                user_allow_real=user_settings.allow_real_emergency_calls,
                direct_contact_send=True,
            )
            results.append(
                {
                    "contact_id": c.id,
                    "name": c.name,
                    "channel": "whatsapp",
                    "status": wa_res.status,
                    "is_sandbox": wa_res.is_sandbox,
                    "provider_sid": wa_res.provider_sid,
                }
            )
        sms_res = twilio.send_sms(
            recipient_name=c.name,
            recipient_phone=c.phone,
            body=message_body,
            user_allow_real=user_settings.allow_real_emergency_calls,
            direct_contact_send=True,
        )
        results.append(
            {
                "contact_id": c.id,
                "name": c.name,
                "channel": "sms",
                "status": sms_res.status,
                "is_sandbox": sms_res.is_sandbox,
                "provider_sid": sms_res.provider_sid,
            }
        )

    delivered_ids = sorted({r["contact_id"] for r in results if r["status"] == "sent"})
    failed_ids = sorted({r["contact_id"] for r in results if r["status"] == "failed"})
    any_sandbox = any(r["is_sandbox"] for r in results)
    return {
        "sent_count": len(delivered_ids),
        "delivered_ids": delivered_ids,
        "failed_ids": failed_ids,
        "twilio_configured": twilio_configured,
        "is_sandbox": any_sandbox,
        "contacts": [{"id": c.id, "name": c.name, "phone": c.phone} for c in contacts],
        "results": results,
    }
