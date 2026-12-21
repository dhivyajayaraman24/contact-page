"""Tests for the contact email provider adapter."""

import asyncio
from dataclasses import dataclass, field
from unittest import TestCase

import httpx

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


@dataclass
class SlowTransport:
    requests: list[ProviderRequest] = field(default_factory=list)

    async def send(self, request: ProviderRequest) -> ProviderResponse:
        self.requests.append(request)
        await asyncio.sleep(request.timeout_seconds + 0.05)
        return ProviderResponse(
            status_code=202,
            json_body={"result": {"state": "accepted"}},
        )


@dataclass
class FailingTransport:
    requests: list[ProviderRequest] = field(default_factory=list)

    async def send(self, request: ProviderRequest) -> ProviderResponse:
        self.requests.append(request)
        raise httpx.ConnectError("network unavailable")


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
    case.assertEqual(
        request.payload["reply_to"],
        {"email": "ada@example.test"},
    )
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


def test_provider_request_uses_fixed_addresses_and_no_retention() -> None:
    """Verify provider request construction for launch evidence.

    run_id=1409d9ad0aa94521b5519d621d1252ba
    task_id=TASK-004
    acceptance_criterion=AC-009
    Verifies fixed sender/recipient, Reply-To, body values and retention flags.
    """

    inquiry = ContactInquiry(
        name="Katherine Johnson",
        email="katherine@example.test",
        message="Synthetic staging delivery test 004-A.",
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
    case.assertEqual(request.url, "https://provider.example.test/send")
    case.assertEqual(request.timeout_seconds, 3.0)
    case.assertEqual(request.headers["Authorization"], "Bearer test-token")
    case.assertEqual(request.headers["X-Api-Version"], "2026-12-verified")
    case.assertEqual(request.payload["from"], {"email": "hello@example.test"})
    case.assertEqual(request.payload["to"], [{"email": "inbox@example.test"}])
    case.assertEqual(
        request.payload["reply_to"],
        {"email": "katherine@example.test"},
    )
    case.assertEqual(
        request.payload["delivery_options"],
        {
            "save_to_sent_items": False,
            "retain_content_logs": False,
            "track_opens": False,
            "track_clicks": False,
        },
    )
    case.assertIn("Katherine Johnson", request.payload["body"]["text"])
    case.assertIn("katherine@example.test", request.payload["body"]["text"])
    case.assertIn(
        "Synthetic staging delivery test 004-A.",
        request.payload["body"]["text"],
    )


def test_timeout_and_network_failure_return_unconfirmed_for_retry() -> None:
    """Verify uncertain transport failures map to retry.

    run_id=1409d9ad0aa94521b5519d621d1252ba
    task_id=TASK-004
    acceptance_criterion=AC-009
    Verifies timeout and network failure simulations do not claim acceptance.
    """

    inquiry = ContactInquiry(
        name="Mary Jackson",
        email="mary@example.test",
        message="Synthetic slow-provider delivery test 004-B.",
    )
    settings = _settings().model_copy(update={"timeout_seconds": 0.01})
    slow_transport = SlowTransport()
    failing_transport = FailingTransport()

    timeout_outcome = asyncio.run(
        send_contact_inquiry(
            inquiry,
            settings=settings,
            transport=slow_transport,
        ),
    )
    network_outcome = asyncio.run(
        send_contact_inquiry(
            inquiry,
            settings=settings,
            transport=failing_transport,
        ),
    )

    case = TestCase()
    case.assertEqual(timeout_outcome, ContactMailOutcome.UNCONFIRMED)
    case.assertEqual(network_outcome, ContactMailOutcome.UNCONFIRMED)
    case.assertEqual(len(slow_transport.requests), 1)
    case.assertEqual(len(failing_transport.requests), 1)


def test_unexpected_provider_response_returns_unconfirmed() -> None:
    """Verify unexpected provider responses do not claim success.

    run_id=1409d9ad0aa94521b5519d621d1252ba
    task_id=TASK-004
    acceptance_criterion=AC-009
    Verifies unexpected status/body mapping remains a retry outcome.
    """

    inquiry = ContactInquiry(
        name="Dorothy Vaughan",
        email="dorothy@example.test",
        message="Synthetic unexpected-provider delivery test 004-C.",
    )

    outcome = asyncio.run(
        send_contact_inquiry(
            inquiry,
            settings=_settings(),
            transport=RecordingTransport(
                ProviderResponse(
                    status_code=202,
                    json_body={"result": {"state": "queued_unknown"}},
                ),
            ),
        ),
    )

    TestCase().assertEqual(outcome, ContactMailOutcome.UNCONFIRMED)

