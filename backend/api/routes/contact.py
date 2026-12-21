"""Public contact form endpoint."""

from __future__ import annotations

import json
import logging
import time
from collections.abc import Awaitable, Callable, Mapping
from email.utils import parseaddr
from re import fullmatch
from typing import Annotated, Any, Literal
from uuid import uuid4

from fastapi import APIRouter, Depends, Request, status
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, StrictStr, ValidationError, field_validator

from api.services.contact_mail import (
    ContactInquiry,
    ContactMailOutcome,
    send_contact_inquiry,
)

router = APIRouter(prefix="/api", tags=["contact"])
logger = logging.getLogger(__name__)

ContactMailSender = Callable[[ContactInquiry], Awaitable[ContactMailOutcome]]

_REQUIRED_FIELDS = ("name", "email", "message")
_EXPECTED_KEYS = frozenset(_REQUIRED_FIELDS)
_EMAIL_PATTERN = (
    r"[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@"
    r"[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?"
    r"(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+"
)
_FIELD_ERROR_CODES = {"required", "invalid_type", "invalid_email"}


class ContactRequest(BaseModel):
    """Validated public contact request."""

    model_config = ConfigDict(extra="forbid")

    name: StrictStr
    email: StrictStr
    message: StrictStr

    @field_validator("name", "message")
    @classmethod
    def _require_non_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("required")
        return value

    @field_validator("email")
    @classmethod
    def _validate_email_address(cls, value: str) -> str:
        normalized_email = value.strip()
        if not normalized_email:
            raise ValueError("required")
        if not _is_single_email_address(normalized_email):
            raise ValueError("invalid_email")
        return normalized_email


class ContactAcceptedResponse(BaseModel):
    """Response returned after explicit provider acceptance."""

    status: Literal["accepted"]


class ContactInvalidRequestResponse(BaseModel):
    """Response returned for malformed request shapes."""

    status: Literal["invalid_request"]


class ContactInvalidResponse(BaseModel):
    """Response returned for field-level request errors."""

    status: Literal["invalid"]
    field_errors: dict[str, Literal["required", "invalid_type", "invalid_email"]]


class ContactRetryResponse(BaseModel):
    """Response returned when sending is rejected or unconfirmed."""

    status: Literal["retry"]


async def get_contact_mail_sender() -> ContactMailSender:
    """Return the configured contact-mail sender."""

    return send_contact_inquiry


CONTACT_MAIL_SENDER_DEPENDENCY = Depends(get_contact_mail_sender)
ContactMailSenderParam = Annotated[
    ContactMailSender,
    CONTACT_MAIL_SENDER_DEPENDENCY,
]


@router.post(
    "/contact",
    summary="Submit a public contact inquiry",
    response_model=ContactAcceptedResponse,
    responses={
        status.HTTP_200_OK: {
            "description": "Provider accepted the inquiry.",
            "model": ContactAcceptedResponse,
        },
        status.HTTP_400_BAD_REQUEST: {
            "description": "Malformed request.",
            "model": ContactInvalidRequestResponse,
        },
        status.HTTP_422_UNPROCESSABLE_ENTITY: {
            "description": "Field-level validation failed.",
            "model": ContactInvalidResponse,
        },
        status.HTTP_503_SERVICE_UNAVAILABLE: {
            "description": "Send was rejected or unconfirmed.",
            "model": ContactRetryResponse,
        },
    },
    openapi_extra={
        "requestBody": {
            "required": True,
            "content": {
                "application/json": {
                    "schema": ContactRequest.model_json_schema(),
                },
            },
        },
    },
)
async def submit_contact(
    request: Request,
    sender: ContactMailSenderParam,
) -> JSONResponse:
    """Validate and send a contact inquiry without echoing submitted data."""

    request_id = request.headers.get("x-request-id", str(uuid4()))
    started_at = time.perf_counter()

    payload = await _read_request_payload(request)
    if not isinstance(payload, Mapping):
        _log_result("invalid_request", started_at, request_id)
        return _invalid_request_response()

    if set(payload).difference(_EXPECTED_KEYS):
        _log_result("invalid_request", started_at, request_id)
        return _invalid_request_response()

    try:
        contact_request = ContactRequest.model_validate(payload)
    except ValidationError as exc:
        field_errors = _field_errors_from_validation(exc)
    else:
        field_errors = {}

    if field_errors:
        _log_result("invalid", started_at, request_id)
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            content={"status": "invalid", "field_errors": field_errors},
        )

    inquiry = ContactInquiry(
        name=contact_request.name,
        email=contact_request.email,
        message=contact_request.message,
    )
    outcome = await sender(inquiry)

    if outcome == ContactMailOutcome.ACCEPTED:
        _log_result("accepted", started_at, request_id)
        return JSONResponse(
            status_code=status.HTTP_200_OK,
            content={"status": "accepted"},
        )

    _log_result("retry", started_at, request_id)
    return JSONResponse(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        content={"status": "retry"},
    )


async def _read_request_payload(request: Request) -> Any:
    try:
        return await request.json()
    except json.JSONDecodeError:
        return None
    except UnicodeDecodeError:
        return None


def _field_errors_from_validation(exc: ValidationError) -> dict[str, str]:
    field_errors: dict[str, str] = {}

    for error in exc.errors(include_input=False):
        location = error.get("loc", ())
        if not location:
            continue

        field_name = str(location[0])
        if field_name not in _EXPECTED_KEYS or field_name in field_errors:
            continue

        field_errors[field_name] = _field_error_code(error)
    return field_errors


def _field_error_code(error: Mapping[str, Any]) -> str:
    error_type = str(error.get("type", ""))
    if error_type == "missing":
        return "required"
    if error_type.startswith("string_type"):
        return "invalid_type"

    context = error.get("ctx")
    if isinstance(context, Mapping):
        validator_error = context.get("error")
        if validator_error is not None:
            message = str(validator_error)
            if message in _FIELD_ERROR_CODES:
                return message

    return "invalid_type"


def _is_single_email_address(value: str) -> bool:
    if any(character in value for character in ("\r", "\n", ",")):
        return False
    if any(character.isspace() for character in value):
        return False

    _, parsed_address = parseaddr(value)
    if parsed_address != value:
        return False

    return fullmatch(_EMAIL_PATTERN, value) is not None


def _invalid_request_response() -> JSONResponse:
    return JSONResponse(
        status_code=status.HTTP_400_BAD_REQUEST,
        content={"status": "invalid_request"},
    )


def _log_result(outcome: str, started_at: float, request_id: str) -> None:
    duration_ms = round((time.perf_counter() - started_at) * 1000, 2)
    logger.info(
        "contact_request_completed",
        extra={
            "outcome": outcome,
            "duration_ms": duration_ms,
            "request_id": request_id,
        },
    )


__all__ = ["get_contact_mail_sender", "router"]
