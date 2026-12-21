import { expect, test } from '@playwright/test';

import {
  contactFields,
  expectContactCall,
  fillContactForm,
  openContactPage,
  routeContactOutcomes,
  submission,
} from '../../support/contact';

test(
  'Blank name is flagged before any inquiry is sent',
  { tag: ['@FEAT-001', '@FAC-002'] },
  async ({ page }) => {
    const initialSubmission = submission('sub-blank-name');
    const correctedSubmission = submission('sub-corrected-name');
    const contactRoute = routeContactOutcomes(page, ['accepted']);
    await contactRoute.ready;

    await test.step('Given a visitor has entered a blank name and otherwise valid contact details', async () => {
      await openContactPage(page);
      await fillContactForm(page, initialSubmission);
    });

    await test.step('When the visitor chooses Send message', async () => {
      await page.getByRole('button', { name: 'Send message' }).click();
    });

    await test.step('Then the name field shows an inline error', async () => {
      await expect(page.getByText('Enter your name.')).toBeVisible();
      await expect(contactFields(page).name).toBeFocused();
    });

    await test.step('And no inquiry is sent', async () => {
      expect(contactRoute.calls).toHaveLength(0);
    });

    await test.step('When the visitor corrects the name and sends the message again', async () => {
      await fillContactForm(page, correctedSubmission);
      await page.getByRole('button', { name: 'Send message' }).click();
    });

    await test.step('Then the inquiry can be accepted', async () => {
      await expectContactCall(contactRoute.calls, 0, correctedSubmission, 'accepted');
      await expect(page.getByText('Message sent. Thanks for getting in touch.')).toBeVisible();
    });
  },
);

test(
  'Whitespace-only email is flagged before any inquiry is sent',
  { tag: ['@FEAT-001', '@FAC-002'] },
  async ({ page }) => {
    const initialSubmission = submission('sub-whitespace-email');
    const correctedSubmission = submission('sub-corrected-email');
    const contactRoute = routeContactOutcomes(page, ['accepted']);
    await contactRoute.ready;

    await test.step('Given a visitor has entered whitespace as the email address and otherwise valid contact details', async () => {
      await openContactPage(page);
      await fillContactForm(page, initialSubmission);
    });

    await test.step('When the visitor chooses Send message', async () => {
      await page.getByRole('button', { name: 'Send message' }).click();
    });

    await test.step('Then the email address field shows an inline error', async () => {
      await expect(page.getByText('Enter your email address.')).toBeVisible();
      await expect(contactFields(page).email).toBeFocused();
    });

    await test.step('And no inquiry is sent', async () => {
      expect(contactRoute.calls).toHaveLength(0);
    });

    await test.step('When the visitor corrects the email address and sends the message again', async () => {
      await fillContactForm(page, correctedSubmission);
      await page.getByRole('button', { name: 'Send message' }).click();
    });

    await test.step('Then the inquiry can be accepted', async () => {
      await expectContactCall(contactRoute.calls, 0, correctedSubmission, 'accepted');
      await expect(page.getByText('Message sent. Thanks for getting in touch.')).toBeVisible();
    });
  },
);

test(
  'Blank message is flagged before any inquiry is sent',
  { tag: ['@FEAT-001', '@FAC-002'] },
  async ({ page }) => {
    const initialSubmission = submission('sub-blank-message');
    const correctedSubmission = submission('sub-corrected-message');
    const contactRoute = routeContactOutcomes(page, ['accepted']);
    await contactRoute.ready;

    await test.step('Given a visitor has entered a blank message and otherwise valid contact details', async () => {
      await openContactPage(page);
      await fillContactForm(page, initialSubmission);
    });

    await test.step('When the visitor chooses Send message', async () => {
      await page.getByRole('button', { name: 'Send message' }).click();
    });

    await test.step('Then the message field shows an inline error', async () => {
      await expect(page.getByText('Enter a message.')).toBeVisible();
      await expect(contactFields(page).message).toBeFocused();
    });

    await test.step('And no inquiry is sent', async () => {
      expect(contactRoute.calls).toHaveLength(0);
    });

    await test.step('When the visitor corrects the message and sends the message again', async () => {
      await fillContactForm(page, correctedSubmission);
      await page.getByRole('button', { name: 'Send message' }).click();
    });

    await test.step('Then the inquiry can be accepted', async () => {
      await expectContactCall(contactRoute.calls, 0, correctedSubmission, 'accepted');
      await expect(page.getByText('Message sent. Thanks for getting in touch.')).toBeVisible();
    });
  },
);

test(
  'Malformed email address is flagged before any inquiry is sent',
  { tag: ['@FEAT-001', '@FAC-002'] },
  async ({ page }) => {
    const initialSubmission = submission('sub-bad-email');
    const correctedSubmission = submission('sub-corrected-bad-email');
    const contactRoute = routeContactOutcomes(page, ['accepted']);
    await contactRoute.ready;

    await test.step('Given a visitor has entered an email address that is not deliverable and otherwise valid contact details', async () => {
      await openContactPage(page);
      await fillContactForm(page, initialSubmission);
    });

    await test.step('When the visitor chooses Send message', async () => {
      await page.getByRole('button', { name: 'Send message' }).click();
    });

    await test.step('Then the email address field shows an inline error', async () => {
      await expect(page.getByText('Enter an email address like you@example.com.')).toBeVisible();
      await expect(contactFields(page).email).toBeFocused();
    });

    await test.step('And no inquiry is sent', async () => {
      expect(contactRoute.calls).toHaveLength(0);
    });

    await test.step('When the visitor corrects the email address and sends the message again', async () => {
      await fillContactForm(page, correctedSubmission);
      await page.getByRole('button', { name: 'Send message' }).click();
    });

    await test.step('Then the inquiry can be accepted', async () => {
      await expectContactCall(contactRoute.calls, 0, correctedSubmission, 'accepted');
      await expect(page.getByText('Message sent. Thanks for getting in touch.')).toBeVisible();
    });
  },
);
