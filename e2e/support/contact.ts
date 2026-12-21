import { expect, type Page, type Request, type Route } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

type Submission = {
  name: string;
  email: string;
  message: string;
};

type ContactCall = {
  method: string;
  path: string;
  body: Record<string, unknown>;
  responseStatus: number;
  responseBody: Record<string, unknown>;
};

type ContactOutcome = 'accepted' | 'retry';

const seedPath = path.resolve(__dirname, '../fixtures/feat-001-contact-form.seed.json');
const seed = JSON.parse(fs.readFileSync(seedPath, 'utf8'));

export function submission(id: string): Submission {
  const record = seed.submissions[id];
  if (!record) {
    throw new Error(`Missing seeded submission ${id}`);
  }
  return record;
}

export async function openContactPage(page: Page) {
  await page.goto('/contact');
  await expect(page.getByRole('heading', { name: 'Contact' })).toBeVisible();
}

export function contactFields(page: Page) {
  return {
    name: page.getByLabel('Name'),
    email: page.getByLabel('Email address'),
    message: page.getByLabel('Message'),
  };
}

export async function fillContactForm(page: Page, details: Submission) {
  const fields = contactFields(page);
  await fields.name.fill(details.name);
  await fields.email.fill(details.email);
  await fields.message.fill(details.message);
}

export async function expectRequiredContactForm(page: Page) {
  await expect(page.locator('form')).toHaveCount(1);

  const fields = contactFields(page);
  await expect(fields.name).toBeVisible();
  await expect(fields.name).toHaveAttribute('required', '');
  await expect(fields.email).toBeVisible();
  await expect(fields.email).toHaveAttribute('required', '');
  await expect(fields.message).toBeVisible();
  await expect(fields.message).toHaveAttribute('required', '');
}

export async function expectUseNoteBeforeSend(page: Page) {
  const useNote = page.getByText(/We use your details to respond to your inquiry/u);
  const sendButton = page.getByRole('button', { name: 'Send message' });
  await expect(useNote).toBeVisible();
  await expect(sendButton).toBeVisible();

  await expect(useNote).toHaveJSProperty('isConnected', true);
  const notePrecedesButton = await useNote.evaluate((noteElement) => {
    const button = document.querySelector('button[type="submit"]');
    return Boolean(
      button
      && (noteElement.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING),
    );
  });
  expect(notePrecedesButton).toBe(true);
}

export async function expectSameContactPage(page: Page) {
  await expect(page).toHaveURL(/\/contact$/u);
  await expect(page.getByRole('heading', { name: 'Contact' })).toBeVisible();
}

export async function expectFieldValues(page: Page, details: Submission) {
  const fields = contactFields(page);
  await expect(fields.name).toHaveValue(details.name);
  await expect(fields.email).toHaveValue(details.email);
  await expect(fields.message).toHaveValue(details.message);
}

export async function expectFieldsCleared(page: Page) {
  const fields = contactFields(page);
  await expect(fields.name).toHaveValue('');
  await expect(fields.email).toHaveValue('');
  await expect(fields.message).toHaveValue('');
}

export function routeContactOutcomes(page: Page, outcomes: ContactOutcome[]) {
  const calls: ContactCall[] = [];

  const routePromise = page.route('**/api/contact', async (route: Route, request: Request) => {
    const outcome = outcomes[Math.min(calls.length, outcomes.length - 1)] ?? 'accepted';
    const responseStatus = outcome === 'accepted' ? 200 : 503;
    const responseBody = outcome === 'accepted' ? { status: 'accepted' } : { status: 'retry' };
    const requestUrl = new URL(request.url());
    const body = request.postDataJSON() as Record<string, unknown>;

    calls.push({
      method: request.method(),
      path: requestUrl.pathname,
      body,
      responseStatus,
      responseBody,
    });

    await route.fulfill({
      status: responseStatus,
      contentType: 'application/json',
      body: JSON.stringify(responseBody),
    });
  });

  return {
    calls,
    ready: routePromise,
  };
}

export async function expectContactCall(
  calls: ContactCall[],
  index: number,
  expectedSubmission: Submission,
  expectedStatus: ContactOutcome,
) {
  await expect.poll(() => calls.length).toBeGreaterThan(index);
  const call = calls[index];
  const responseStatus = expectedStatus === 'accepted' ? 200 : 503;
  const responseBody = expectedStatus === 'accepted' ? { status: 'accepted' } : { status: 'retry' };

  expect(call.method).toBe('POST');
  expect(call.path).toBe('/api/contact');
  expect(Object.keys(call.body).sort()).toEqual(['email', 'message', 'name']);
  expect(call.body).toEqual(expectedSubmission);
  expect(call.responseStatus).toBe(responseStatus);
  expect(call.responseBody).toEqual(responseBody);
}
