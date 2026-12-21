# Architecture Requirements Document (ARD)

## Document Metadata

- **Product/Application:** Small Business Website Contact Form
- **Version:** 1.0

---

## 1. Architecture Summary

FEAT-001 adds one React contact form to the existing Contact page. A same-origin FastAPI endpoint validates each submission and calls the business email provider’s authenticated sending API during the request. The form confirms that the provider accepted the message for delivery; actual receipt is verified in the designated inbox before launch. The website keeps no submission history. Production launch is blocked until the business verifies that the provider does not retain inquiry contents outside the designated inbox.

## 2. Architecture Drivers

- PRD-FR-001 — Collect and validate the required name, email address, and message on the existing Contact page.
- PRD-FR-002 — Deliver valid inquiries to the designated existing business inbox.
- PRD-FR-003 — Show the result on the same page and preserve entries for retry if sending cannot be confirmed.
- PRD-NFR-001 — Support keyboard-only completion and screen-reader announcements for labels, errors, and confirmation.
- PRD-NFR-002 — Explain how inquiry data is used and retain it only in the business inbox.
- PRD-NFR-003 — Reuse existing website spam protection where available; otherwise use inbox spam filtering.
- CON-001 — Use the existing Contact page and one existing business inbox.
- CON-002 — Do not keep a separate website submission history.
- CON-003 — No fixed deadline or additional budget constraint was specified; launch only after all valid test inquiries reach the inbox.

## 3. Architecture Principles

1. Keep the form on the existing website and keep inquiry processing stateless on the website.
2. Distinguish provider acceptance from inbox receipt; never show a confirmation when acceptance is unknown.
3. Reuse established repository and platform patterns where appropriate.
4. Keep presentation, orchestration, domain, integration, and persistence concerns separated.

## 4. System Context

### 4.1 Actors

- Customer (PERSONA-001) — Submits an inquiry from the public Contact page without signing in.
- Business staff (PERSONA-002) — Review inquiries and reply from the existing business inbox.
- Website team — Configures and operates the form and reviews delivery outcomes in host logs on demand.

### 4.2 External Systems

| ID | System | Purpose | Interface | Owner |
|---|---|---|---|---|
| EXT-001 | Existing website host | Serves the Contact page and routes same-origin form requests to FastAPI; provides secret storage and host logs | HTTPS routing and host configuration | Website team (assumption) |
| EXT-002 | Business email provider | Accepts outbound inquiry messages and delivers them to the designated existing business inbox | Authenticated HTTPS sending API | Email provider operates service; business administers account |

## 5. Technology Stack

| Layer | Technology | Version/Constraint | Rationale |
|---|---|---|---|
| Frontend | React | Use the repository-supported React stack | Standard frontend technology stack for generated applications. |
| Backend | FastAPI | Use the repository-supported FastAPI stack | Standard backend API technology stack for generated applications. |
| Data | Existing business inbox | No application database or website submission history; follow the existing inbox retention policy | Keeps the inbox as the only durable record of inquiries. |
| Hosting | Existing website host | Same HTTPS origin as the Contact page; existing staging for pre-launch testing | Reuses the existing website and supports end-to-end tests before publication. |

## 6. Logical Architecture

### 6.1 Components

#### COMP-001 — React Contact Form

- **Responsibility:** Render labeled required fields, privacy notice, conditional privacy-policy link, and accessible submission feedback. Keep entries in the current form for correction or manual retry.
- **Inputs:** Name, email address, message, and endpoint response.
- **Outputs:** Same-origin submission; field errors, confirmation, or retry message.
- **Dependencies:** Existing Contact page, COMP-002, and existing privacy policy if available.
- **Repository Area:** TBD — ARC-OQ-005.

#### COMP-002 — FastAPI Submission Handler

- **Responsibility:** Validate required fields and email format before sending, apply the existing website spam protection if available at the applicable website layer, and map delivery outcomes to safe responses.
- **Inputs:** Form payload and request context.
- **Outputs:** Validated inquiry for COMP-003, response for COMP-001, and minimal outcome metadata for host logs.
- **Dependencies:** COMP-003, EXT-001, and existing website spam protection if available.
- **Repository Area:** TBD — ARC-OQ-005.

#### COMP-003 — Email Provider Adapter

- **Responsibility:** Send the inquiry through the provider API using a configured recipient and approved business sender. Set `Reply-To` to the validated customer email and enforce the configured timeout.
- **Inputs:** Validated inquiry, sender and recipient configuration, send-only credential, and timeout.
- **Outputs:** Provider accepted, send failed, or acceptance unknown.
- **Dependencies:** EXT-002 and the host secret store.
- **Repository Area:** TBD — ARC-OQ-005.

### 6.2 Data Flow

1. The customer opens the existing Contact page over HTTPS, reads the privacy note, and submits the name, email address, and message to COMP-002 via COMP-001.
2. COMP-002 validates the input. Invalid entries produce field-specific errors without a provider call. Existing website spam protection applies where available; otherwise the destination inbox filters spam.
3. COMP-003 sends valid inquiries to EXT-002 over HTTPS within the submission request. The recipient and sender come from server configuration, not the browser. The provider delivers accepted mail to the designated inbox.
4. COMP-001 shows confirmation only on provider acceptance. On rejection or an unconfirmed send, it shows a retry message and preserves all entries in the current form. The website does not store the submission or retry state.

## 7. Architecture Decisions

### ARD-DEC-001 — Host the Form and API on the Same Origin

- **Status:** Accepted
- **Related Requirements:** PRD-FR-001, PRD-FR-003, PRD-NFR-001

**Decision**

Embed the React form in the existing Contact page and expose the FastAPI endpoint under the same website origin.

**Rationale**

Customers can submit and see the result without leaving the page. The browser does not need a cross-origin API integration.

**Consequences**

- The existing host must route the submission endpoint to FastAPI and support equivalent staging tests.

**Alternatives Considered**

- A separate managed host, with same-origin proxying or a cross-origin API. Neither is needed given the confirmed existing-host option.

### ARD-DEC-002 — Send During the Request and Let the Customer Retry

- **Status:** Accepted
- **Related Requirements:** PRD-FR-002, PRD-FR-003

**Decision**

Use the business email provider’s authenticated API during the form request. Confirm only explicit provider acceptance. Configure the timeout to leave time for FastAPI to return a retry response before the host request limit. Do not retry automatically, queue inquiries, or persist idempotency state.

**Rationale**

The customer sees the known outcome immediately without the site retaining inquiries for later delivery.

**Consequences**

- A manual retry can deliver a duplicate if the first request timed out after the provider accepted it. Provider acceptance does not guarantee inbox receipt.

**Alternatives Considered**

- Automatic retry on temporary failure. Not selected because the agreed flow leaves retries to the customer.
- Provider-side duplicate prevention. Not selected; manual retry without submission state is the accepted trade-off.

### ARD-DEC-003 — Keep the Inbox as the Only Durable Record

- **Status:** Accepted
- **Related Requirements:** PRD-NFR-002

**Decision**

Process inquiry contents transiently on the website. Retain them only in the designated business inbox under its existing policy. Verify mail-provider handling of Sent Items, delivery logs, and other retained copies before launch.

**Rationale**

Staff already work in the inbox; the form needs no separate submission history.

**Consequences**

- No database or data migration is needed. Launch is blocked if the provider retains copies outside the inbox and that retention cannot be disabled.

**Alternatives Considered**

- An inbox plus a private website submission history. Excluded by the product requirements.

## 8. API and Integration Architecture

### ARD-API-001 — Submit Contact Inquiry

- **Type:** REST
- **Operation/Topic:** `POST /api/contact` (assumption; confirm route and contract conventions in ARC-OQ-005).
- **Provider:** COMP-002
- **Consumers:** COMP-001
- **Authentication:** Public endpoint; no visitor login.
- **Versioning:** Internal to the website; deploy the React form and its API contract together rather than publishing a separate versioned API (assumption; ARC-OQ-005).

**Request/Input Contract**

JSON with required string fields `name`, `email`, and `message`. Reject blank values and invalid email format on the server. Do not accept sender or recipient overrides from the client.

**Response/Output Contract**

Return provider acceptance, field errors keyed to the affected inputs, or a generic retryable send error. Do not echo inquiry contents or expose raw provider responses.

**Error Handling**

Invalid submissions do not call the email provider. Rejection, timeout, or an unconfirmed outcome prompts a manual retry and preserves entries in the current form. No automatic retries or server-side deduplication; duplicate delivery on manual retry is possible.

### ARD-API-002 — Send Inquiry Email

- **Type:** REST
- **Operation/Topic:** Provider sending operation TBD — ARC-OQ-002.
- **Provider:** EXT-002
- **Consumers:** COMP-003
- **Authentication:** Dedicated, send-only credential from the host’s secret store.
- **Versioning:** Use the supported API version for the business account; exact version TBD — ARC-OQ-002.

**Request/Input Contract**

Map the validated name, email address, and message to the email body. Use the configured provider-approved business sender and designated recipient, and set `Reply-To` to the validated customer email.

**Response/Output Contract**

Map explicit provider acceptance to success. Map rejection to send failure and timeout or an ambiguous response to unconfirmed. The provider’s acceptance response is not proof of inbox receipt.

**Error Handling**

Apply the configured timeout and return a safe outcome without raw provider details. Do not retry or queue failed or unconfirmed sends.

## 9. Data Architecture

### DATA-001 — Customer Inquiry

- **Purpose:** Give staff the message and the information needed to respond.
- **System of Record:** Designated existing business inbox in EXT-002.
- **Classification:** Confidential — name, email address, and message.
- **Retention:** Existing business inbox policy. No separate website storage, provider-retained content copies outside the inbox, or durable retry state. Verify provider settings before launch.
- **Key Relationships:** Each received email contains the submitted name, email address, and message; `Reply-To` points to the submitter’s validated address. No customer-account record is created.

### Data Migration

- **Required:** No
- **Approach:** Not applicable; the feature adds a new intake path to the existing inbox rather than moving records.

## 10. Security Architecture

### ARD-SEC-001 — Protect Inquiry Data and Restrict Sending

- **Related Requirements:** PRD-FR-001, PRD-FR-002, PRD-NFR-002, PRD-NFR-003

The implementation must:

- Validate inputs on the server and send only from the approved sender to the configured business inbox. Use the validated customer address only as contact data and `Reply-To`, not as the sender identity.
- Use HTTPS from the browser to the website and from FastAPI to the provider. Use existing provider encryption at rest for inbox mail.
- Display the use notice before submission and link to the existing privacy policy if available. Apply existing website spam protection if available; otherwise confirm inbox filtering is enabled.

The implementation must not:

- Expose credentials to the browser or allow clients to choose the sender or recipient.
- Retain inquiry contents in website storage, logs, or diagnostics. Do not publish while provider retention outside the inbox is unverified or enabled.

### Security Controls

- **Authentication:** No visitor login; FastAPI authenticates to the provider with a dedicated, send-only credential.
- **Authorization:** The form can invoke only the configured inquiry send; mailbox access remains under existing business permissions.
- **Secrets Management:** Keep the credential in the host’s secret store and make it available only to the server runtime.
- **Encryption:** HTTPS on both connections; existing provider encryption at rest for inbox messages.
- **Audit Logging:** Website team reviews host logs on demand; form request logs contain only outcome, duration, and request ID.
- **Dependency/CVE Scanning:** Enforced by BuildIQ's build checks
- **SBOM:** Not in scope for now

## 11. Reliability, Performance, and Scalability

### ARD-OPS-001 — Verify Inbox Delivery

- **Target:** Every valid pre-launch test submission reaches the designated business inbox with the submitted name, email address, and message (KPI-001).
- **Validation Method:** Send controlled valid inquiries from staging and match each submission directly to its received email. Do not substitute provider acceptance for inbox verification.

### ARD-OPS-002 — Bound the Wait for an Unconfirmed Send

- **Target:** The configurable provider-call timeout is shorter than the host request limit, and a simulated slow provider produces the on-page retry message before the host limit with all entries intact.
- **Validation Method:** Measure end-to-end response times in staging for normal sends and simulated timeouts. Compare timeout behavior against the host limit and verify the retained fields and absence of a confirmation. No separate traffic-volume launch target applies.

## 12. Observability

- **Logging:** Use existing host logs for outcome, duration, and request ID only. Website team reviews on demand.
- **Metrics:** Use logged outcomes and durations and record staging timings. No separate metrics pipeline.
- **Tracing:** Use the request ID for correlation; no distributed tracing required.
- **Alerting:** No automated alerts for this feature; use on-demand review.
- **Sensitive Data Restrictions:** Exclude inquiry fields, request bodies, credentials, and raw provider payloads from logs and diagnostics.

## 13. Deployment Architecture

- **Environments:** Use the existing staging environment for controlled tests against the designated inbox. Publish to the existing production Contact page after the launch criteria pass. Separate development and test deployments are not required by this feature.
- **Deployment Model:** Serve the React form and FastAPI endpoint from the existing website host under the same origin. Publish the form for all Contact page visitors after launch checks pass (assumption from ASM-001).
- **Configuration Management:** Configure the approved sender, recipient, provider integration, and timeout server-side. Use the host’s secret store for the send-only credential. Set the policy link and spam protection according to what already exists on the website.
- **Rollback:** Not in scope for now
- **Infrastructure as Code:** Not in scope for now

## 14. Testing Architecture

Required test levels:

- **Unit tests:** Check required fields, email validation, and outcome mapping.
- **Integration tests:** Verify provider request construction, acceptance, rejection, and timeout handling; verify the existing spam protection path or inbox-filter fallback.
- **Contract tests:** Verify the form and API agree on valid input, field errors, acceptance, and retry responses. Check provider mapping against the supported sending API.
- **End-to-end tests:** On staging, verify on-page confirmation without redirection, matching inbox delivery, validation and retry behavior, the use notice and policy link if available, keyboard-only completion, and screen-reader announcements for labels, errors, and confirmation.
- **Security tests:** Verify HTTPS, fixed sender and recipient, credential isolation, and no inquiry contents in website storage or logs. Review provider settings for retained copies before launch.
- **Performance tests:** Measure normal and simulated-timeout response times in staging and verify the retry response precedes the host request limit.

Minimum quality expectations:

- **Coverage Threshold:** Enforced by BuildIQ's build checks
- **Blocking Security Severity:** Enforced by BuildIQ's build checks
- **Required Build/Lint Checks:** Enforced by BuildIQ's build checks

## 15. Architecture Constraints

- ARC-CON-001 — Use React for the frontend and FastAPI for the backend, as specified in Section 5.
- ARC-CON-002 — Use the existing Contact page, the same website origin for the API, and one existing business inbox (CON-001).
- ARC-CON-003 — Keep inquiry contents only in the designated inbox under the existing retention policy. Do not add website submission storage, inquiry-content logging, or provider-retained copies outside the inbox (CON-002, PRD-NFR-002).
- ARC-CON-004 — Require HTTPS on both connections, a dedicated server-side send-only credential, and existing provider encryption at rest.
- ARC-CON-005 — Publish only after all Must requirements pass, all valid staging test inquiries reach the inbox, and provider retention is verified. No fixed deadline or additional budget constraint was specified (CON-003).

## 16. Risks and Trade-offs

| ID | Risk/Trade-off | Impact | Mitigation |
|---|---|---|---|
| ARC-RISK-001 | Provider accepts the send, but delivery configuration or filtering prevents inbox receipt (RISK-001). | The customer sees confirmation, but staff miss the inquiry. | Match every valid staging submission to the destination inbox before launch; review host outcomes on demand. |
| ARC-RISK-002 | Provider accepts a message but times out before returning confirmation. | A manual retry can deliver a duplicate. | Do not retry automatically. Preserve entries, report that sending could not be confirmed, and accept the duplicate-delivery trade-off. |
| ARC-RISK-003 | Provider retains message contents in Sent Items, delivery logs, or another store. | Inbox-only retention is not met. | Verify provider configuration, disable separate retention where necessary, and block launch until verified. |

## 17. Open Architecture Questions

| ID | Question | Owner | Status | Decision/Due Date |
|---|---|---|---|---|
| ARC-OQ-001 | What are the designated existing inbox address and provider-approved sender address? | Business | Open | Before delivery setup |
| ARC-OQ-002 | What send operation and supported API version apply to the business account, and does the provider retain inquiry contents outside the destination inbox? If it does, can those copies be disabled and the result verified? | Business, with website team | Open — retention verification blocks launch | API details before integration; retention verified before launch |
| ARC-OQ-003 | What existing website spam protection and privacy policy are available? If no website protection exists, is the inbox spam filter enabled? | Website team (assumption) | Open | Before launch |
| ARC-OQ-004 | What is the host request limit, and what configurable provider timeout lets the form return a retry response before it? | Website team | Open | Before staging timeout validation |
| ARC-OQ-005 | Which repository paths and route and response conventions apply to the three components and submission endpoint? `POST /api/contact` and no separate public API version are working assumptions. | Website team | Open | Before implementation |

## 18. Feature Mapping

| Feature | Relevant Components | Decision IDs | Interface IDs | Security IDs |
|---|---|---|---|---|
| FEAT-001 | COMP-001, COMP-002, COMP-003 | ARD-DEC-001, ARD-DEC-002, ARD-DEC-003 | ARD-API-001, ARD-API-002 | ARD-SEC-001 |

### SPEC-001 — Contact Form

**Feature:** FEAT-001. A visitor submits a name, email address, and message from the existing Contact page. Valid submissions go to the existing business inbox. The form shows field-level errors, on-page confirmation when sending is accepted, or a retry message with entries preserved. No website history, dashboard, or CRM integration is included.

**Implementation tasks**

1. Embed the React form with three labeled required fields, keyboard access, and the privacy notice and policy link if available.
2. Add the same-origin FastAPI endpoint and server-side validation; show and announce errors at the affected fields.
3. Connect the authenticated email provider using the fixed sender and recipient, `Reply-To`, secret-store credential, and configurable timeout. Verify inbox-only retention and restrict host logs to allowed metadata.
4. Add accessible on-page confirmation and preserve entered values on send failure or timeout so the customer can retry manually.
5. Apply existing website spam protection, or verify inbox spam filtering if the website has none.
6. Run staging checks for accessibility, validation, delivery, failure, retry, timing, and privacy; publish only after the launch criteria pass.