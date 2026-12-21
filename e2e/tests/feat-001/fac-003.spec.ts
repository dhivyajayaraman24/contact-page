import { expect, test } from '@playwright/test';

import {
  expectContactCall,
  expectFieldsCleared,
  expectSameContactPage,
  fillContactForm,
  openContactPage,
  routeContactOutcomes,
  submission,
} from '../../support/contact';

test(
  'Accepted valid inquiry confirms on the Contact page and clears the form',
  { tag: ['@FEAT-001', '@FAC-003'] },
  async ({ page }) => {
    const validSubmission = submission('sub-valid-accepted');
    const contactRoute = routeContactOutcomes(page, ['accepted']);
    await contactRoute.ready;

    await test.step('Given a visitor has entered valid contact details', async () => {
      await openContactPage(page);
      await fillContactForm(page, validSubmission);
    });

    await test.step('When the visitor chooses Send message', async () => {
      await page.getByRole('button', { name: 'Send message' }).click();
    });

    await test.step('And the mail provider accepts the inquiry', async () => {
      await expectContactCall(contactRoute.calls, 0, validSubmission, 'accepted');
    });

    await test.step('Then the visitor sees a confirmation on the same Contact page', async () => {
      await expect(page.getByText('Message sent. Thanks for getting in touch.')).toBeVisible();
      await expectSameContactPage(page);
    });

    await test.step('And the name, email address and message fields are cleared', async () => {
      await expectFieldsCleared(page);
    });
  },
);
