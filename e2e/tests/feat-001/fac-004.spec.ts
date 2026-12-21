import { expect, test } from '@playwright/test';

import {
  expectContactCall,
  expectFieldValues,
  expectSameContactPage,
  fillContactForm,
  openContactPage,
  routeContactOutcomes,
  submission,
} from '../../support/contact';

const retryMessage = (
  'We couldn\u2019t confirm your message was sent. Your entries are still here. '
  + 'Select Send message to try again.'
);
const confirmationMessage = 'Message sent. Thanks for getting in touch.';

test(
  'Rejected inquiry preserves entries and succeeds on deliberate retry',
  { tag: ['@FEAT-001', '@FAC-004'] },
  async ({ page }) => {
    const validSubmission = submission('sub-valid-retry-rejected');
    const contactRoute = routeContactOutcomes(page, ['retry', 'accepted']);
    await contactRoute.ready;

    await test.step('Given a visitor has entered valid contact details', async () => {
      await openContactPage(page);
      await fillContactForm(page, validSubmission);
    });

    await test.step('When the visitor chooses Send message', async () => {
      await page.getByRole('button', { name: 'Send message' }).click();
    });

    await test.step('And the mail provider rejects the inquiry', async () => {
      await expectContactCall(contactRoute.calls, 0, validSubmission, 'retry');
    });

    await test.step('Then the visitor sees a retry message instead of a confirmation', async () => {
      await expect(page.getByText(retryMessage)).toBeVisible();
      await expect(page.getByText(confirmationMessage)).toHaveCount(0);
    });

    await test.step('And the name, email address and message entries remain in the form', async () => {
      await expectFieldValues(page, validSubmission);
    });

    await test.step('When the visitor deliberately sends the same message again', async () => {
      await page.getByRole('button', { name: 'Send message' }).click();
    });

    await test.step('And the mail provider accepts the retry', async () => {
      await expectContactCall(contactRoute.calls, 1, validSubmission, 'accepted');
    });

    await test.step('Then the visitor sees a confirmation on the same Contact page', async () => {
      await expect(page.getByText(confirmationMessage)).toBeVisible();
      await expectSameContactPage(page);
    });
  },
);

test(
  'Unconfirmed inquiry preserves entries and succeeds on deliberate retry',
  { tag: ['@FEAT-001', '@FAC-004'] },
  async ({ page }) => {
    const validSubmission = submission('sub-valid-retry-unconfirmed');
    const contactRoute = routeContactOutcomes(page, ['retry', 'accepted']);
    await contactRoute.ready;

    await test.step('Given a visitor has entered valid contact details', async () => {
      await openContactPage(page);
      await fillContactForm(page, validSubmission);
    });

    await test.step('When the visitor chooses Send message', async () => {
      await page.getByRole('button', { name: 'Send message' }).click();
    });

    await test.step('And the mail provider cannot confirm whether the inquiry was accepted', async () => {
      await expectContactCall(contactRoute.calls, 0, validSubmission, 'retry');
    });

    await test.step('Then the visitor sees a retry message instead of a confirmation', async () => {
      await expect(page.getByText(retryMessage)).toBeVisible();
      await expect(page.getByText(confirmationMessage)).toHaveCount(0);
    });

    await test.step('And the name, email address and message entries remain in the form', async () => {
      await expectFieldValues(page, validSubmission);
    });

    await test.step('When the visitor deliberately sends the same message again', async () => {
      await page.getByRole('button', { name: 'Send message' }).click();
    });

    await test.step('And the mail provider accepts the retry', async () => {
      await expectContactCall(contactRoute.calls, 1, validSubmission, 'accepted');
    });

    await test.step('Then the visitor sees a confirmation on the same Contact page', async () => {
      await expect(page.getByText(confirmationMessage)).toBeVisible();
      await expectSameContactPage(page);
    });
  },
);
