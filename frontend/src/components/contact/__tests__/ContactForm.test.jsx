import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import ContactForm from '../ContactForm.jsx';

const originalFetch = global.fetch;
const RETRY_MESSAGE = (
  'We couldn\u2019t confirm your message was sent. Your entries are still here. '
  + 'Select Send message to try again.'
);

function mockJsonResponse(status, body) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  };
}

function mockFetch(...responses) {
  const fetchMock = jest.fn();
  responses.forEach((response) => {
    fetchMock.mockResolvedValueOnce(response);
  });
  global.fetch = fetchMock;
  return fetchMock;
}

function fillValidForm() {
  fireEvent.change(screen.getByLabelText('Name'), {
    target: { value: 'Ada Lovelace' },
  });
  fireEvent.change(screen.getByLabelText('Email address'), {
    target: { value: 'ada@example.com' },
  });
  fireEvent.change(screen.getByLabelText('Message'), {
    target: { value: 'Please send details.' },
  });
}

afterEach(() => {
  if (originalFetch) {
    global.fetch = originalFetch;
  } else {
    delete global.fetch;
  }
  jest.restoreAllMocks();
});

test('blocks invalid submissions locally and maps server validation errors', async () => {
  /**
   * run_id=1409d9ad0aa94521b5519d621d1252ba
   * task_id=TASK-004
   * acceptance_criterion=AC-009
   * Verifies validation behavior and that invalid local calls do not fetch.
   */
  const fetchMock = mockFetch(
    mockJsonResponse(422, {
      status: 'invalid',
      field_errors: {
        email: 'invalid_email',
      },
    }),
  );

  render(<ContactForm />);
  fireEvent.click(screen.getByRole('button', { name: 'Send message' }));

  expect(fetchMock).not.toHaveBeenCalled();
  expect(screen.getByText('Check the highlighted fields.')).toBeInTheDocument();
  expect(screen.getByText('Enter your name.')).toBeInTheDocument();
  expect(screen.getByText('Enter your email address.')).toBeInTheDocument();
  expect(screen.getByText('Enter a message.')).toBeInTheDocument();
  expect(screen.getByLabelText('Name')).toHaveFocus();

  fillValidForm();
  fireEvent.click(screen.getByRole('button', { name: 'Send message' }));

  await screen.findByText('Enter an email address like you@example.com.');
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(screen.getByLabelText('Email address')).toHaveAttribute('aria-invalid', 'true');
  expect(screen.getByLabelText('Email address')).toHaveFocus();
});

test('shows the retention notice and omits a policy link when none is configured', () => {
  /**
   * run_id=1409d9ad0aa94521b5519d621d1252ba
   * task_id=TASK-004
   * acceptance_criterion=AC-009
   * Verifies notice-link behavior for the no-public-policy-url configuration.
   */
  render(<ContactForm />);

  expect(screen.getByText(/kept only in our business inbox/u)).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: /privacy policy/u })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Send message' })).toHaveAccessibleDescription(
    /kept only in our business inbox/u,
  );
});

test('confirms accepted submissions in place and clears entries', async () => {
  /**
   * run_id=1409d9ad0aa94521b5519d621d1252ba
   * task_id=TASK-004
   * acceptance_criterion=AC-009
   * Verifies same-page confirmation and accepted form outcome mapping.
   */
  const fetchMock = mockFetch(mockJsonResponse(200, { status: 'accepted' }));

  render(<ContactForm />);
  fillValidForm();
  fireEvent.click(screen.getByRole('button', { name: 'Send message' }));

  await screen.findByText('Message sent. Thanks for getting in touch.');
  expect(fetchMock).toHaveBeenCalledWith('/api/contact', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      message: 'Please send details.',
    }),
  });
  expect(screen.getByLabelText('Name')).toHaveValue('');
  expect(screen.getByLabelText('Email address')).toHaveValue('');
  expect(screen.getByLabelText('Message')).toHaveValue('');
});

test('keeps entries through retry outcomes and allows manual retry', async () => {
  /**
   * run_id=1409d9ad0aa94521b5519d621d1252ba
   * task_id=TASK-004
   * acceptance_criterion=AC-009
   * Verifies retry mapping, preserved entries and manual retry success.
   */
  const fetchMock = mockFetch(
    mockJsonResponse(503, { status: 'retry' }),
    mockJsonResponse(200, { status: 'accepted' }),
  );

  render(<ContactForm />);
  fillValidForm();
  fireEvent.click(screen.getByRole('button', { name: 'Send message' }));

  await screen.findByText(RETRY_MESSAGE);
  expect(screen.getByLabelText('Name')).toHaveValue('Ada Lovelace');
  expect(screen.getByLabelText('Email address')).toHaveValue('ada@example.com');
  expect(screen.getByLabelText('Message')).toHaveValue('Please send details.');

  fireEvent.click(screen.getByRole('button', { name: 'Send message' }));

  await screen.findByText('Message sent. Thanks for getting in touch.');
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
  expect(screen.getByLabelText('Name')).toHaveValue('');
  expect(screen.getByLabelText('Email address')).toHaveValue('');
  expect(screen.getByLabelText('Message')).toHaveValue('');
});
