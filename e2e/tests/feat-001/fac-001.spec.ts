import { expect, test } from '@playwright/test';

import {
  expectRequiredContactForm,
  expectUseNoteBeforeSend,
  openContactPage,
} from '../../support/contact';

test(
  'Contact page shows the required form and use note without a policy link',
  { tag: ['@FEAT-001', '@FAC-001'] },
  async ({ page }) => {
    await test.step('Given a visitor opens the existing Contact page when no approved privacy policy is available', async () => {
      await openContactPage(page);
    });

    await test.step('Then the page shows one contact form', async () => {
      await expect(page.locator('form')).toHaveCount(1);
    });

    await test.step('And the form asks for name, email address and message as required fields', async () => {
      await expectRequiredContactForm(page);
    });

    await test.step('And the use note appears before Send message', async () => {
      await expectUseNoteBeforeSend(page);
    });

    await test.step('And the use note does not include a privacy policy link', async () => {
      await expect(page.getByRole('link', { name: /privacy policy/u })).toHaveCount(0);
    });
  },
);

test(
  'Contact page shows the use note with the existing policy link',
  { tag: ['@FEAT-001', '@FAC-001'] },
  async ({ page }) => {
    await test.step('Given a visitor opens the existing Contact page when an approved privacy policy is available', async () => {
      await openContactPage(page);
    });

    await test.step('Then the page shows one contact form', async () => {
      await expect(page.locator('form')).toHaveCount(1);
    });

    await test.step('And the form asks for name, email address and message as required fields', async () => {
      await expectRequiredContactForm(page);
    });

    await test.step('And the use note appears before Send message', async () => {
      await expectUseNoteBeforeSend(page);
    });

    await test.step('And the use note includes a link to the existing privacy policy', async () => {
      const policyLink = page.getByRole('link', { name: /privacy policy/u });
      await expect(policyLink).toBeVisible();
      await expect(policyLink).toHaveAttribute('href', /privacy/u);
    });
  },
);
