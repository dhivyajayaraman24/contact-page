@FEAT-001
Feature: FEAT-001 Contact Form
  Visitors can send inquiries from the existing Contact page and staff can confirm
  staged delivery in the existing business inbox.

  @FEAT-001 @FAC-001
  Scenario: Contact page shows the required form and use note without a policy link
    Given a visitor opens the existing Contact page when no approved privacy policy is available
    Then the page shows one contact form
    And the form asks for name, email address and message as required fields
    And the use note appears before Send message
    And the use note does not include a privacy policy link

  @FEAT-001 @FAC-001
  Scenario: Contact page shows the use note with the existing policy link
    Given a visitor opens the existing Contact page when an approved privacy policy is available
    Then the page shows one contact form
    And the form asks for name, email address and message as required fields
    And the use note appears before Send message
    And the use note includes a link to the existing privacy policy

  @FEAT-001 @FAC-002
  Scenario: Blank name is flagged before any inquiry is sent
    Given a visitor has entered a blank name and otherwise valid contact details
    When the visitor chooses Send message
    Then the name field shows an inline error
    And no inquiry is sent
    When the visitor corrects the name and sends the message again
    Then the inquiry can be accepted

  @FEAT-001 @FAC-002
  Scenario: Whitespace-only email is flagged before any inquiry is sent
    Given a visitor has entered whitespace as the email address and otherwise valid contact details
    When the visitor chooses Send message
    Then the email address field shows an inline error
    And no inquiry is sent
    When the visitor corrects the email address and sends the message again
    Then the inquiry can be accepted

  @FEAT-001 @FAC-002
  Scenario: Blank message is flagged before any inquiry is sent
    Given a visitor has entered a blank message and otherwise valid contact details
    When the visitor chooses Send message
    Then the message field shows an inline error
    And no inquiry is sent
    When the visitor corrects the message and sends the message again
    Then the inquiry can be accepted

  @FEAT-001 @FAC-002
  Scenario: Malformed email address is flagged before any inquiry is sent
    Given a visitor has entered an email address that is not deliverable and otherwise valid contact details
    When the visitor chooses Send message
    Then the email address field shows an inline error
    And no inquiry is sent
    When the visitor corrects the email address and sends the message again
    Then the inquiry can be accepted

  @FEAT-001 @FAC-003
  Scenario: Accepted valid inquiry confirms on the Contact page and clears the form
    Given a visitor has entered valid contact details
    When the visitor chooses Send message
    And the mail provider accepts the inquiry
    Then the visitor sees a confirmation on the same Contact page
    And the name, email address and message fields are cleared

  @FEAT-001 @FAC-004
  Scenario: Rejected inquiry preserves entries and succeeds on deliberate retry
    Given a visitor has entered valid contact details
    When the visitor chooses Send message
    And the mail provider rejects the inquiry
    Then the visitor sees a retry message instead of a confirmation
    And the name, email address and message entries remain in the form
    When the visitor deliberately sends the same message again
    And the mail provider accepts the retry
    Then the visitor sees a confirmation on the same Contact page

  @FEAT-001 @FAC-004
  Scenario: Unconfirmed inquiry preserves entries and succeeds on deliberate retry
    Given a visitor has entered valid contact details
    When the visitor chooses Send message
    And the mail provider cannot confirm whether the inquiry was accepted
    Then the visitor sees a retry message instead of a confirmation
    And the name, email address and message entries remain in the form
    When the visitor deliberately sends the same message again
    And the mail provider accepts the retry
    Then the visitor sees a confirmation on the same Contact page

  @FEAT-001 @FAC-005 @staging
  Scenario: Staff verify a staged inquiry in the designated inbox
    Given a valid staging inquiry has been accepted for delivery
    When staff open the designated existing business inbox
    Then staff find one delivered message matching the submitted name, email address and message
    And staff can reply to the submitted email address
