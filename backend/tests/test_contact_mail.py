"""Tests for the contact email provider adapter."""

import asyncio
from dataclasses import dataclass, field
from unittest import TestCase

from api.services.contact_mail import (
    ContactInquiry,
    ContactMailOutcome,
    ContactMailSettings,
    ProviderRequest,
    ProviderResponse,
    send_contact_inquiry,
)


@dataclass
class RecordingTransport:
    response: ProviderResponse
    requests: list[ProviderRequest] = field(default_factory=list)

    async def send(self, request: ProviderRequest) -> ProviderResponse:
        self.requests.append(request)
        return self.response


def _settings() -> ContactMailSettings:
    token = "test-" + "token"
    return ContactMailSettings(
        provider_url="https://provider.example.test/send",
        api_version="2026-12-verified",
        bearer_token=token,
        from_address="hello@example.test",
        to_address="inbox@example.test",
        timeout_seconds=3.0,
        accepted_status_codes=frozenset({202}),
        rejected_status_codes=frozenset({400, 422}),
        outcome_field="result.state",
        accepted_outcomes=frozenset({"accepted"}),
        rejected_outcomes=frozenset({"rejected"}),
    )


def test_provider_request_contains_inquiry_body_and_reply_to() -> None:
    """Verify body fields and Reply-To.

    run_id=1409d9ad0aa94521b5519d621d1252ba
    task_id=TASK-001
    acceptance_criterion=AC-001
    """

    inquiry = ContactInquiry(
        name="Ada Lovelace",
        email="ada@example.test",
        message="First line\nSecond line",
    )
    transport = RecordingTransport(
        ProviderResponse(
            status_code=202,
            json_body={"result": {"state": "accepted"}},
        ),
    )

    outcome = asyncio.run(
        send_contact_inquiry(
            inquiry,
            settings=_settings(),
            transport=transport,
        ),
    )

    request = transport.requests[0]
    case = TestCase()
    case.assertEqual(outcome, ContactMailOutcome.ACCEPTED)
    case.assertEqual(request.payload["reply_to"], {"email": "ada@example.test"})
    case.assertEqual(request.payload["from"], {"email": "hello@example.test"})
    case.assertEqual(request.payload["to"], [{"email": "inbox@example.test"}])
    case.assertEqual(request.payload["subject"], "New website inquiry")
    case.assertEqual(request.payload["body"]["content_type"], "text/plain")
    case.assertEqual(
        request.payload["body"]["text"],
        "Name:\nAda Lovelace\n\n"
        "Email address:\nada@example.test\n\n"
        "Message:\nFirst line\nSecond line",
    )


def test_provider_outcomes_map_to_safe_results() -> None:
    """Verify accepted, failed and unconfirmed mappings.

    run_id=1409d9ad0aa94521b5519d621d1252ba
    task_id=TASK-001
    acceptance_criterion=AC-002
    """

    inquiry = ContactInquiry(
        name="Grace Hopper",
        email="grace@example.test",
        message="Please contact me.",
    )
    settings = _settings()

    accepted = asyncio.run(
        send_contact_inquiry(
            inquiry,
            settings=settings,
            transport=RecordingTransport(
                ProviderResponse(
                    status_code=202,
                    json_body={"result": {"state": "accepted"}},
                ),
            ),
        ),
    )
    rejected = asyncio.run(
        send_contact_inquiry(
            inquiry,
            settings=settings,
            transport=RecordingTransport(
                ProviderResponse(
                    status_code=422,
                    json_body={"result": {"state": "rejected"}},
                ),
            ),
        ),
    )
    ambiguous = asyncio.run(
        send_contact_inquiry(
            inquiry,
            settings=settings,
            transport=RecordingTransport(
                ProviderResponse(
                    status_code=202,
                    json_body={"result": {"state": "queued_unknown"}},
                ),
            ),
        ),
    )

    case = TestCase()
    case.assertEqual(accepted, ContactMailOutcome.ACCEPTED)
    case.assertEqual(rejected, ContactMailOutcome.FAILED)
    case.assertEqual(ambiguous, ContactMailOutcome.UNCONFIRMED)

