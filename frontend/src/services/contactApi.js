export const CONTACT_API_PATH = '/api/contact';

const SERVER_ERROR_MESSAGES = {
  name: {
    required: 'Enter your name.',
    invalid_type: 'Enter your name.',
  },
  email: {
    required: 'Enter your email address.',
    invalid_type: 'Enter your email address.',
    invalid_email: 'Enter an email address like you@example.com.',
  },
  message: {
    required: 'Enter a message.',
    invalid_type: 'Enter a message.',
  },
};

export function mapServerFieldErrors(fieldErrors = {}) {
  return Object.entries(fieldErrors).reduce((mappedErrors, [fieldName, code]) => {
    const fieldMessages = SERVER_ERROR_MESSAGES[fieldName];
    if (!fieldMessages?.[code]) {
      return mappedErrors;
    }

    return {
      ...mappedErrors,
      [fieldName]: fieldMessages[code],
    };
  }, {});
}

export async function submitContact(draft) {
  let response;

  try {
    response = await fetch(CONTACT_API_PATH, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: draft.name,
        email: draft.email,
        message: draft.message,
      }),
    });
  } catch {
    return { status: 'retry' };
  }

  let body;
  try {
    body = await response.json();
  } catch {
    return { status: 'retry' };
  }

  if (response.status === 200 && body?.status === 'accepted') {
    return { status: 'accepted' };
  }

  if (
    response.status === 422
    && body?.status === 'invalid'
    && body.field_errors
    && typeof body.field_errors === 'object'
  ) {
    return {
      status: 'invalid',
      fieldErrors: mapServerFieldErrors(body.field_errors),
    };
  }

  return { status: 'retry' };
}
