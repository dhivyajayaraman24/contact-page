# Contact Form Staging Launch Checklist

Use this checklist before release. Do not copy inquiry bodies into this
document, tickets, logs, screenshots or diagnostics. Record synthetic test IDs,
counts, timings and pass/fail evidence only.

## Automated Evidence

- Backend contact endpoint tests cover malformed JSON, non-object bodies,
  unexpected keys, field validation, accepted provider outcomes, rejected
  provider outcomes and unconfirmed provider outcomes.
- Backend provider adapter tests cover authenticated HTTPS request construction,
  fixed From and To addresses, customer Reply-To, timeout handling, network
  failure handling, unexpected provider responses and disabled off-inbox
  retention flags.
- Frontend contact form tests cover local validation, server validation mapping,
  notice rendering, same-page confirmation and manual retry with entries intact.

## Staging Delivery Evidence

For each synthetic inquiry, use a distinct name, email address and message token
that are safe to disclose as test identifiers. Match each accepted staging send
directly in the real business inbox before release.

| Test ID | Submitted At UTC | API Result | Inbox Match | Name Match | Email Match | Message Token Match | Reply-To Match | Pass/Fail |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
|  |  |  |  |  |  |  |  |  |
|  |  |  |  |  |  |  |  |  |
|  |  |  |  |  |  |  |  |  |

Required counts:

- Total valid synthetic submissions attempted:
- Total provider accepted responses:
- Total real inbox matches:
- Total unmatched accepted responses:
- Total rejected or unconfirmed responses:

Release is blocked by any provider accepted response that cannot be matched to
the real inbox.

## Timing And Retry Evidence

Confirm the host request limit and configured provider timeout before measuring.
Measure from form submission to final on-page result.

| Scenario | Test ID | Response Time | Host Limit | Entries Preserved | Confirmation Shown | Pass/Fail |
| --- | --- | --- | --- | --- | --- | --- |
| Normal provider response |  |  |  |  |  |  |
| Simulated slow provider |  |  |  |  |  |  |
| Manual retry after retry result |  |  |  |  |  |  |

Must-pass conditions:

- Normal provider response completes before the host request limit.
- Simulated slow-provider retry result arrives before the host request limit.
- Retry result preserves name, email and message entries.
- Retry result does not show the confirmation message.
- Manual retry uses the preserved entries and records its own pass/fail result.

## Accessibility And Content Checks

- Keyboard-only path reaches the name, email, message and submit controls in a
  logical order.
- Keyboard-only users can submit invalid data, reach the first invalid field and
  retry without losing entries.
- Screen reader announces labels for name, email and message controls.
- Screen reader announces field errors and the same-page confirmation or retry
  status.
- Required-fields notice is present.
- Privacy/retention notice is present.
- Privacy policy link is present only when the approved public policy URL is
  configured, and absent otherwise.

## Security And Retention Checks

- Sender address is the approved fixed business sender.
- Recipient address is the approved existing business inbox.
- Customer address is used only as Reply-To.
- Provider send URL uses HTTPS.
- Send-only provider credential is supplied from backend host secrets.
- No provider URL, bearer token, client secret, sender or recipient is present
  in frontend source, frontend JSON, browser storage or `VITE_*` variables.
- Existing spam protection or inbox filtering is enabled.
- Business inbox encryption at rest is verified with the mail provider or host.
- Website responses do not echo submitted name, email or message values.
- Website storage, logs and diagnostics do not contain inquiry contents.
- Provider Sent Items, delivery logs, event logs, analytics, webhooks and other
  possible stored copies have been checked.
- Off-inbox content retention is disabled where the provider supports it.
- Any unavoidable provider-retained inquiry content has a documented owner,
  retention period and legal approval.

Release is blocked by any failed Must, missing real inbox match, unverified
provider retention path or unavoidable retained copy that has not been approved.
Do not mark live checks as passing until the evidence above is completed in the
actual staging and provider environments.
