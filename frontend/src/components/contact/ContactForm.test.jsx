import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import Contact from '../../pages/Contact.jsx';
import ContactForm from './ContactForm.jsx';

const originalFetch = global.fetch;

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

test('renders the public contact form without prototype-only controls', () => {
  /**
   * run_id=1409d9ad0aa94521b5519d621d1252ba
   * task_id=TASK-003
   * acceptance_criterion=AC-005
   * Verifies the public form fields, note, and privacy copy are present without prototype UI.
   */
  render(<Contact />);

  expect(screen.getByText('Get in touch')).toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 1, name: 'Contact' })).toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 2, name: 'Send a message' })).toBeInTheDocument();
  expect(screen.getByText('All fields are required.')).toBeInTheDocument();
  expect(screen.getByLabelText('Name')).toHaveAttribute('autocomplete', 'name');
  expect(screen.getByLabelText('Name')).toHaveAttribute('placeholder', 'Your name');
  expect(screen.getByLabelText('Email address')).toHaveAttribute('type', 'email');
  expect(screen.getByLabelText('Email address')).toHaveAttribute('autocomplete', 'email');
  expect(screen.getByLabelText('Email address')).toHaveAttribute('placeholder', 'you@example.com');
  expect(screen.getByLabelText('Message')).toHaveAttribute('placeholder', 'How can we help?');
  expect(screen.getByText(/We use your details to respond to your inquiry/u)).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Privacy policy' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Send message' })).toBeInTheDocument();
  expect(screen.queryByText(/View as/u)).not.toBeInTheDocument();
  expect(screen.queryByText(/sample notice/u)).not.toBeInTheDocument();
  expect(screen.queryByText(/test failure/u)).not.toBeInTheDocument();
});

test('blocks invalid submissions locally and shows server field errors', async () => {
  /**
   * run_id=1409d9ad0aa94521b5519d621d1252ba
   * task_id=TASK-003
   * acceptance_criterion=AC-006
   * Verifies local validation prevents fetch and recognized 422 errors map beside inputs.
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

  fireEvent.change(screen.getByLabelText('Name'), {
    target: { value: 'Ada Lovelace' },
  });
  expect(screen.queryByText('Enter your name.')).not.toBeInTheDocument();

  fireEvent.change(screen.getByLabelText('Email address'), {
    target: { value: 'ada@example.com' },
  });
  fireEvent.change(screen.getByLabelText('Message'), {
    target: { value: 'Please send details.' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Send message' }));

  await screen.findByText('Enter an email address like you@example.com.');
  expect(screen.getByLabelText('Email address')).toHaveAttribute('aria-invalid', 'true');
  expect(screen.getByLabelText('Email address')).toHaveFocus();
});

test('posts valid values to the relative endpoint and clears after acceptance', async () => {
  /**
   * run_id=1409d9ad0aa94521b5519d621d1252ba
   * task_id=TASK-003
   * acceptance_criterion=AC-007
   * Verifies valid submit calls /api/contact, clears fields, and confirms in place.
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
  expect(screen.getByRole('button', { name: 'Send message' })).toBeInTheDocument();
});

test('keeps failed entries available and allows successful manual retry', async () => {
  /**
   * run_id=1409d9ad0aa94521b5519d621d1252ba
   * task_id=TASK-003
   * acceptance_criterion=AC-008
   * Verifies failed or unconfirmed sends keep values and a later manual retry can confirm.
   */
  const fetchMock = mockFetch(
    mockJsonResponse(503, { status: 'retry' }),
    mockJsonResponse(200, { status: 'accepted' }),
  );

  render(<ContactForm />);
  fillValidForm();
  fireEvent.click(screen.getByRole('button', { name: 'Send message' }));

  await screen.findByText(
    'We couldn\u2019t confirm your message was sent. Your entries are still here. Select Send message to try again.',
  );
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
