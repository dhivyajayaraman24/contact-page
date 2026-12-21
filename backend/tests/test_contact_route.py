"""Tests for the public contact endpoint."""

from dataclasses import dataclass, field
from unittest import TestCase

import httpx
import pytest

from api.main import app
from api.routes.contact import get_contact_mail_sender
from api.services.contact_mail import ContactInquiry, ContactMailOutcome


@dataclass
class RecordingSender:
    outcome: ContactMailOutcome
    inquiries: list[ContactInquiry] = field(default_factory=list)

    async def __call__(self, inquiry: ContactInquiry) -> ContactMailOutcome:
        self.inquiries.append(inquiry)
        return self.outcome


@pytest.fixture
def anyio_backend() -> str:
    return "asyncio"


def _override_sender(sender: RecordingSender):
    async def override_sender() -> RecordingSender:
        return sender

    return override_sender


def _make_client() -> httpx.AsyncClient:
    transport = httpx.ASGITransport(app=app)
    return httpx.AsyncClient(transport=transport, base_url="http://testserver")


@pytest.mark.anyio
async def test_invalid_contact_requests_do_not_invoke_sender() -> None:
    """Verify invalid requests return safe errors before sending.

    run_id=1409d9ad0aa94521b5519d621d1252ba
    task_id=TASK-002
    acceptance_criterion=AC-003
    """

    case = TestCase()
    sender = RecordingSender(ContactMailOutcome.ACCEPTED)
    app.dependency_overrides[get_contact_mail_sender] = _override_sender(sender)

    try:
        async with _make_client() as client:
            missing_response = await client.post(
                "/api/contact",
                json={"name": "Ada", "email": "ada@example.test"},
            )
            malformed_response = await client.post(
                "/api/contact",
                content="{not json",
                headers={"content-type": "application/json"},
            )
            unexpected_key_response = await client.post(
                "/api/contact",
                json={
                    "name": "Ada",
                    "email": "ada@example.test",
                    "message": "Hello",
                    "sender": "mallory@example.test",
                },
            )
            invalid_email_response = await client.post(
                "/api/contact",
                json={
                    "name": "Ada",
                    "email": "Ada <ada@example.test>",
                    "message": "Hello",
                },
            )
            invalid_type_response = await client.post(
                "/api/contact",
                json={
                    "name": "Ada",
                    "email": ["ada@example.test"],
                    "message": "Hello",
                },
            )
    finally:
        app.dependency_overrides.clear()

    case.assertEqual(missing_response.status_code, 422)
    case.assertEqual(
        missing_response.json(),
        {
            "status": "invalid",
            "field_errors": {"message": "required"},
        },
    )
    case.assertEqual(malformed_response.status_code, 400)
    case.assertEqual(malformed_response.json(), {"status": "invalid_request"})
    case.assertEqual(unexpected_key_response.status_code, 400)
    case.assertEqual(unexpected_key_response.json(), {"status": "invalid_request"})
    case.assertEqual(invalid_email_response.status_code, 422)
    case.assertEqual(
        invalid_email_response.json(),
        {
            "status": "invalid",
            "field_errors": {"email": "invalid_email"},
        },
    )
    case.assertEqual(invalid_type_response.status_code, 422)
    case.assertEqual(
        invalid_type_response.json(),
        {
            "status": "invalid",
            "field_errors": {"email": "invalid_type"},
        },
    )
    case.assertEqual(sender.inquiries, [])


@pytest.mark.anyio
async def test_contact_outcomes_map_to_contract_responses() -> None:
    """Verify only explicit acceptance returns accepted.

    run_id=1409d9ad0aa94521b5519d621d1252ba
    task_id=TASK-002
    acceptance_criterion=AC-004
    """

    case = TestCase()
    payload = {
        "name": "Grace Hopper",
        "email": "  grace@example.test  ",
        "message": "Please contact me.\nKeep this spacing.  ",
    }
    cases = (
        (ContactMailOutcome.ACCEPTED, 200, {"status": "accepted"}),
        (ContactMailOutcome.FAILED, 503, {"status": "retry"}),
        (ContactMailOutcome.UNCONFIRMED, 503, {"status": "retry"}),
    )

    for outcome, expected_status, expected_body in cases:
        sender = RecordingSender(outcome)
        app.dependency_overrides[get_contact_mail_sender] = _override_sender(sender)

        try:
            async with _make_client() as client:
                response = await client.post("/api/contact", json=payload)
        finally:
            app.dependency_overrides.clear()

        case.assertEqual(response.status_code, expected_status)
        case.assertEqual(response.json(), expected_body)
        case.assertEqual(
            sender.inquiries,
            [
                ContactInquiry(
                    name="Grace Hopper",
                    email="grace@example.test",
                    message="Please contact me.\nKeep this spacing.  ",
                ),
            ],
        )
