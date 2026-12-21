"""Authenticated email-provider adapter for contact inquiries."""

from __future__ import annotations

import asyncio
import json
from collections.abc import Mapping
from dataclasses import dataclass
from enum import StrEnum
from typing import Any, Protocol
from urllib.parse import urlparse

import httpx
from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

CONTACT_SUBJECT = "New website inquiry"


class ContactMailOutcome(StrEnum):
    """Safe send outcomes returned by the provider adapter."""

    ACCEPTED = "accepted"
    FAILED = "failed"
    UNCONFIRMED = "unconfirmed"


@dataclass(frozen=True)
class ContactInquiry:
    """Validated inquiry data received from the contact form."""

    name: str
    email: str
    message: str


class ContactMailSettings(BaseSettings):
    """Runtime configuration for the authenticated provider send."""

    model_config = SettingsConfigDict(
        env_prefix="CONTACT_MAIL_",
        frozen=True,
        populate_by_name=True,
    )

    provider_url: str = Field(
        default="",
        validation_alias="CONTACT_MAIL_PROVIDER_URL",
    )
    api_version: str = Field(
        default="",
        validation_alias="CONTACT_MAIL_API_VERSION",
    )
    bearer_token: str = Field(
        default="",
        validation_alias="CONTACT_MAIL_BEARER_TOKEN",
    )
    from_address: str = Field(default="", validation_alias="CONTACT_MAIL_FROM")
    to_address: str = Field(default="", validation_alias="CONTACT_MAIL_TO")
    timeout_seconds: float = Field(
        default=0.0,
        validation_alias="CONTACT_MAIL_TIMEOUT_SECONDS",
    )
    accepted_status_codes: frozenset[int] = Field(
        default_factory=frozenset,
        validation_alias="CONTACT_MAIL_ACCEPTED_STATUS_CODES",
    )
    rejected_status_codes: frozenset[int] = Field(
        default_factory=frozenset,
        validation_alias="CONTACT_MAIL_REJECTED_STATUS_CODES",
    )
    outcome_field: str = Field(
        default="",
        validation_alias="CONTACT_MAIL_OUTCOME_FIELD",
    )
    accepted_outcomes: frozenset[str] = Field(
        default_factory=frozenset,
        validation_alias="CONTACT_MAIL_ACCEPTED_OUTCOMES",
    )
    rejected_outcomes: frozenset[str] = Field(
        default_factory=frozenset,
        validation_alias="CONTACT_MAIL_REJECTED_OUTCOMES",
    )

    @field_validator("accepted_status_codes", "rejected_status_codes", mode="before")
    @classmethod
    def _validate_status_codes(cls, value: Any) -> frozenset[int]:
        if isinstance(value, str):
            return _parse_status_codes(value)
        return _coerce_status_codes(value)

    @field_validator("accepted_outcomes", "rejected_outcomes", mode="before")
    @classmethod
    def _validate_outcomes(cls, value: Any) -> frozenset[str]:
        if isinstance(value, str):
            return _parse_tokens(value)
        return _coerce_tokens(value)

    @field_validator("timeout_seconds", mode="before")
    @classmethod
    def _validate_timeout(cls, value: Any) -> float:
        if isinstance(value, str):
            return _parse_timeout(value)
        try:
            return float(value)
        except (TypeError, ValueError):
            return 0.0

    @classmethod
    def from_env(
        cls,
        environ: Mapping[str, str] | None = None,
    ) -> ContactMailSettings:
        """Load provider settings from backend environment variables."""

        if environ is None:
            return cls()

        return cls.model_validate(environ)

    def is_configured(self) -> bool:
        """Return whether all live-send configuration is present and usable."""

        parsed_url = urlparse(self.provider_url)
        return all(
            (
                parsed_url.scheme == "https",
                parsed_url.netloc,
                self.api_version,
                self.bearer_token,
                self.from_address,
                self.to_address,
                self.timeout_seconds > 0,
                self.accepted_status_codes,
                self.rejected_status_codes,
                self.outcome_field,
                self.accepted_outcomes,
                self.rejected_outcomes,
            ),
        )


@dataclass(frozen=True)
class ProviderRequest:
    """Structured provider request without concatenated email headers."""

    url: str
    headers: Mapping[str, str]
    payload: Mapping[str, Any]
    timeout_seconds: float


@dataclass(frozen=True)
class ProviderResponse:
    """Minimal provider response needed for safe outcome mapping."""

    status_code: int
    json_body: Mapping[str, Any] | None


class ContactMailTransport(Protocol):
    """Async transport abstraction used by tests and the live adapter."""

    async def send(self, request: ProviderRequest) -> ProviderResponse:
        """Send one provider request and return sanitized response data."""


class HttpxContactMailTransport:
    """HTTPX transport with no client-side retry behavior."""

    async def send(self, request: ProviderRequest) -> ProviderResponse:
        """Send a single HTTPS request to the configured provider."""

        timeout = httpx.Timeout(request.timeout_seconds)
        async with httpx.AsyncClient(timeout=timeout, trust_env=False) as client:
            response = await client.post(
                request.url,
                headers=dict(request.headers),
                json=dict(request.payload),
            )

        json_body: Mapping[str, Any] | None
        try:
            parsed = response.json()
        except json.JSONDecodeError:
            json_body = None
        else:
            json_body = parsed if isinstance(parsed, Mapping) else None

        return ProviderResponse(
            status_code=response.status_code,
            json_body=json_body,
        )


async def send_contact_inquiry(
    inquiry: ContactInquiry,
    settings: ContactMailSettings | None = None,
    transport: ContactMailTransport | None = None,
) -> ContactMailOutcome:
    """Send one validated inquiry and return only a safe outcome."""

    resolved_settings = settings or ContactMailSettings.from_env()
    if not resolved_settings.is_configured():
        return ContactMailOutcome.FAILED

    request = _build_provider_request(inquiry, resolved_settings)
    resolved_transport = transport or HttpxContactMailTransport()

    try:
        async with asyncio.timeout(resolved_settings.timeout_seconds):
            response = await resolved_transport.send(request)
    except (TimeoutError, httpx.TimeoutException):
        return ContactMailOutcome.UNCONFIRMED
    except httpx.HTTPError:
        return ContactMailOutcome.UNCONFIRMED

    return _map_provider_response(response, resolved_settings)


def _build_provider_request(
    inquiry: ContactInquiry,
    settings: ContactMailSettings,
) -> ProviderRequest:
    body = (
        f"Name:\n{inquiry.name}\n\n"
        f"Email address:\n{inquiry.email}\n\n"
        f"Message:\n{inquiry.message}"
    )
    payload: Mapping[str, Any] = {
        "from": {"email": settings.from_address},
        "to": [{"email": settings.to_address}],
        "reply_to": {"email": inquiry.email},
        "subject": CONTACT_SUBJECT,
        "body": {"content_type": "text/plain", "text": body},
        "delivery_options": {
            "save_to_sent_items": False,
            "retain_content_logs": False,
            "track_opens": False,
            "track_clicks": False,
        },
    }
    headers = {
        "Authorization": f"Bearer {settings.bearer_token}",
        "Content-Type": "application/json",
        "X-Api-Version": settings.api_version,
    }
    return ProviderRequest(
        url=settings.provider_url,
        headers=headers,
        payload=payload,
        timeout_seconds=settings.timeout_seconds,
    )


def _map_provider_response(
    response: ProviderResponse,
    settings: ContactMailSettings,
) -> ContactMailOutcome:
    outcome_value = _extract_outcome(response.json_body, settings.outcome_field)
    if (
        response.status_code in settings.accepted_status_codes
        and outcome_value in settings.accepted_outcomes
    ):
        return ContactMailOutcome.ACCEPTED
    if (
        response.status_code in settings.rejected_status_codes
        or outcome_value in settings.rejected_outcomes
    ):
        return ContactMailOutcome.FAILED
    return ContactMailOutcome.UNCONFIRMED


def _extract_outcome(
    json_body: Mapping[str, Any] | None,
    outcome_field: str,
) -> str:
    if json_body is None:
        return ""

    value: Any = json_body
    for part in outcome_field.split("."):
        if not isinstance(value, Mapping):
            return ""
        value = value.get(part)

    return str(value).strip().lower() if value is not None else ""


def _parse_status_codes(raw_value: str) -> frozenset[int]:
    status_codes: set[int] = set()
    for token in raw_value.split(","):
        stripped = token.strip()
        if not stripped:
            continue
        try:
            status_code = int(stripped)
        except ValueError:
            continue
        if 100 <= status_code <= 599:
            status_codes.add(status_code)
    return frozenset(status_codes)


def _coerce_status_codes(value: Any) -> frozenset[int]:
    if value is None:
        return frozenset()
    if isinstance(value, int):
        values = (value,)
    else:
        try:
            values = tuple(value)
        except TypeError:
            return frozenset()

    return frozenset(
        status_code
        for status_code in values
        if isinstance(status_code, int) and 100 <= status_code <= 599
    )


def _parse_timeout(raw_value: str) -> float:
    if not raw_value:
        return 0.0
    try:
        return float(raw_value)
    except ValueError:
        return 0.0


def _parse_tokens(raw_value: str) -> frozenset[str]:
    return frozenset(
        token.strip().lower()
        for token in raw_value.split(",")
        if token.strip()
    )


def _coerce_tokens(value: Any) -> frozenset[str]:
    if value is None:
        return frozenset()
    if isinstance(value, str):
        return _parse_tokens(value)
    try:
        values = tuple(value)
    except TypeError:
        return frozenset()
    return frozenset(str(token).strip().lower() for token in values if str(token).strip())


__all__ = [
    "ContactInquiry",
    "ContactMailOutcome",
    "ContactMailSettings",
    "ContactMailTransport",
    "HttpxContactMailTransport",
    "ProviderRequest",
    "ProviderResponse",
    "send_contact_inquiry",
]

