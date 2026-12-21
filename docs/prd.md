# Product Requirements Document (PRD)

## Document Metadata
- **Product/Application:** Small Business Website Contact Form
- **Version:** 1.0

---

## 1. Executive Summary
Add one contact form to the existing Contact page so customers can send inquiries online and staff can review them in one existing business inbox.

## 2. Problem Statement
A review of the website found no clear way for customers to send an inquiry online. Customers need a way to contact the business directly from the website.

## 3. Product Vision
A customer can open the Contact page, send a message, and know whether it was sent. Staff can review the inquiry in the inbox they already use.

## 4. Goals and Success Measures

### 4.1 Goals
- Give customers a clear way to send an inquiry from the Contact page.
- Deliver inquiries to one existing business inbox without keeping a separate website submission history.

### 4.2 Success Measures
| ID | Measure | Baseline | Target | Measurement Method |
|---|---|---|---|---|
| KPI-001 | Valid contact-form test inquiries received in the designated inbox | Not applicable; no contact form is in place | All valid test inquiries are received before launch | Match each valid test submission to the corresponding message in the designated inbox. |

## 5. Scope

### 5.1 In Scope
- One feature: a contact form with required name, email address, and message fields; inbox delivery; and on-page feedback.
- A short privacy note, the agreed spam-handling approach, and keyboard and screen-reader checks.

### 5.2 Out of Scope
- A separate submission history, a staff dashboard, or CRM integration.
- Additional contact channels or a separate thank-you page.

## 6. Personas and Users

### PERSONA-001 — Customer
- **Description:** A website visitor who wants to contact the business.
- **Primary Need:** Send an inquiry online and know whether it was sent.
- **Key Pain Point:** The website has no clear way to send an inquiry.

### PERSONA-002 — Business Staff
- **Description:** Staff who review customer inquiries in the existing business inbox.
- **Primary Need:** Receive the customer's name, email address, and message together.
- **Key Pain Point:** The website provides no clear route for customers to send inquiries to staff.

## 7. Assumptions and Dependencies

### Assumptions
- ASM-001 — The form is made available to all Contact page visitors once launch checks pass (assumption).

### Dependencies
- DEP-001 — Access to update the existing Contact page and configure delivery to the designated business inbox.
- DEP-002 — Access to verify whether the website already has spam protection and a privacy policy.

## 8. Functional Requirements

### PRD-FR-001 — Display and Validate the Form
- **Priority:** Must
- **Feature:** FEAT-001
- **Persona:** PERSONA-001

**Requirement**

The system shall display required name, email address, and message fields on the existing Contact page and block invalid submissions.

**Business Rationale**

Staff need the inquiry and a way to identify and reply to the customer.

**Acceptance Criteria**

1. The existing Contact page displays labeled fields for name, email address, and message.
2. Leaving any required field blank or entering an invalid email address shows an error at the affected field and sends no inquiry.

---

### PRD-FR-002 — Deliver the Inquiry
- **Priority:** Must
- **Feature:** FEAT-001
- **Persona:** PERSONA-002

**Requirement**

The system shall send valid inquiries to the designated existing business inbox.

**Acceptance Criteria**

1. For every valid pre-launch test submission, the designated inbox receives a message containing the submitted name, email address, and message.

---

### PRD-FR-003 — Show the Submission Result
- **Priority:** Must
- **Feature:** FEAT-001
- **Persona:** PERSONA-001

**Requirement**

The system shall show an on-page confirmation after a successful send, or a retry message that preserves all entries if sending fails.

**Acceptance Criteria**

1. A successful send shows a confirmation on the Contact page without redirecting the customer.
2. A simulated send failure shows a retry message instead of a confirmation; the entered name, email address, and message remain available for retry.

## 9. Non-Functional Requirements

### PRD-NFR-001 — Keyboard and Screen-Reader Access
- **Category:** Accessibility
- **Priority:** Must

**Requirement**

The system shall support keyboard-only completion and make field labels, errors, and confirmation available to a screen reader.

**Acceptance Criteria**

1. A tester can complete and submit the form without a mouse; a screen reader announces each field label, the error on an invalid attempt, and the confirmation after a successful attempt.

### PRD-NFR-002 — Privacy Notice and Storage
- **Category:** Privacy
- **Priority:** Must

**Requirement**

The system shall show a short note before submission explaining how the business uses the information, link to the existing privacy policy if available, and keep submitted details only in the business inbox.

**Acceptance Criteria**

1. Before submitting, a tester can read the use note and, if a policy exists, follow the link to it.
2. A test inquiry is received in the inbox, and a configuration and log review confirms the website does not retain its name, email address, or message.

### PRD-NFR-003 — Spam Handling
- **Category:** Security
- **Priority:** Must

**Requirement**

The system shall use the website's existing spam protection if available; otherwise, it shall rely on the inbox's spam filter.

**Acceptance Criteria**

1. The launch review confirms that the existing website protection applies to the form or, if no website protection is available, that the destination inbox has spam filtering enabled.

## 10. User Journeys

### JOURNEY-001 — Send a Customer Inquiry
1. The customer opens the Contact page and reads the privacy note.
2. The customer enters their name, email address, and message, then submits. They correct any flagged fields or retry with their entries intact if sending fails.
3. After a successful send, the customer sees an on-page confirmation and staff receive the inquiry in the business inbox.

**Related Requirements:** PRD-FR-001, PRD-FR-002, PRD-FR-003, PRD-NFR-001, PRD-NFR-002, PRD-NFR-003

## 11. Feature Breakdown

### FEAT-001 — Contact Form
- **Summary:** A form on the existing Contact page that sends customer inquiries to one business inbox.
- **Priority:** Must
- **Related Requirements:** PRD-FR-001, PRD-FR-002, PRD-FR-003, PRD-NFR-001, PRD-NFR-002, PRD-NFR-003

**Implementation Tasks**
1. Add the three labeled fields and the privacy note to the existing Contact page; link the existing policy if available.
2. Validate required fields and email format; show field-specific errors.
3. Configure delivery to the designated business inbox without retaining submission details on the website.
4. Add on-page confirmation and a retry message that preserves entries on failure.
5. Check for existing website spam protection and apply it, or verify the inbox spam filter if none exists.
6. Test validation, send failure and retry, keyboard access, screen-reader feedback, and end-to-end inbox delivery before publishing.

## 12. Constraints
- CON-001 — Use the existing Contact page and one existing business inbox.
- CON-002 — Do not keep a separate website submission history.
- CON-003 — No fixed deadline or additional budget constraint was specified. Launch only after all valid test inquiries reach the inbox.

## 13. Risks
| ID | Risk | Impact | Likelihood | Mitigation |
|---|---|---|---|---|
| RISK-001 | Delivery configuration or spam filtering keeps valid inquiries out of the inbox. | Customers' inquiries may go unanswered. | Not assessed | Check the destination inbox directly for every valid test submission before launch. |

## 14. Open Questions
| ID | Question | Owner | Status | Decision/Due Date |
|---|---|---|---|---|
| OQ-001 | Which existing inbox address should receive submissions? | Business | Open | Before delivery setup |
| OQ-002 | Does the website already have spam protection and a privacy policy? | Website team (assumption) | Open | Before launch |

## 15. Release and Rollout Considerations
- **Target Release:** After all Must requirements pass and all valid test inquiries reach the inbox.
- **Rollout Approach:** Publish on the existing Contact page for all visitors (assumption).
- **Migration Considerations:** No separate submission history is in scope.
- **Training/Support Considerations:** Staff review inquiries in their existing inbox.

## 16. Definition of Product Success
The product is successful when:
- Every valid pre-launch test inquiry reaches the designated business inbox with the submitted name, email address, and message.
- All Must-priority requirements are accepted.
- Required quality, security, and compliance outcomes are evidenced.