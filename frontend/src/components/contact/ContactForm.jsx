import { useId, useRef, useState } from 'react';

import { submitContact } from '../../services/contactApi.js';
import './contact-form.css';

const EMPTY_DRAFT = {
  name: '',
  email: '',
  message: '',
};

const ERROR_SUMMARY = 'Check the highlighted fields.';
const RETRY_MESSAGE = (
  'We couldn\u2019t confirm your message was sent. Your entries are still here. '
  + 'Select Send message to try again.'
);
const SUCCESS_MESSAGE = 'Message sent. Thanks for getting in touch.';

function validateDraft(draft) {
  const errors = {};
  const trimmedEmail = draft.email.trim();

  if (!draft.name.trim()) {
    errors.name = 'Enter your name.';
  }

  if (!trimmedEmail) {
    errors.email = 'Enter your email address.';
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
    errors.email = 'Enter an email address like you@example.com.';
  }

  if (!draft.message.trim()) {
    errors.message = 'Enter a message.';
  }

  return errors;
}

function isSameDraft(firstDraft, secondDraft) {
  return (
    firstDraft.name === secondDraft.name
    && firstDraft.email === secondDraft.email
    && firstDraft.message === secondDraft.message
  );
}

export default function ContactForm() {
  const formId = useId();
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState({ type: 'idle', message: '' });
  const [isPending, setIsPending] = useState(false);
  const nameRef = useRef(null);
  const emailRef = useRef(null);
  const messageRef = useRef(null);
  const draftRef = useRef(EMPTY_DRAFT);
  const sendIdRef = useRef(0);

  const fieldRefs = {
    name: nameRef,
    email: emailRef,
    message: messageRef,
  };

  function updateDraft(fieldName, value) {
    const nextDraft = {
      ...draftRef.current,
      [fieldName]: value,
    };
    draftRef.current = nextDraft;
    setDraft(nextDraft);

    setStatus((currentStatus) => (
      currentStatus.type === 'success' ? { type: 'idle', message: '' } : currentStatus
    ));

    setErrors((currentErrors) => {
      if (!currentErrors[fieldName]) {
        return currentErrors;
      }

      const nextFieldErrors = validateDraft(nextDraft);
      const nextErrors = { ...currentErrors };

      if (nextFieldErrors[fieldName]) {
        nextErrors[fieldName] = nextFieldErrors[fieldName];
      } else {
        delete nextErrors[fieldName];
      }

      return nextErrors;
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (isPending) {
      return;
    }

    const validationErrors = validateDraft(draftRef.current);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setStatus({ type: 'error', message: ERROR_SUMMARY });
      const firstInvalidField = Object.keys(validationErrors)[0];
      fieldRefs[firstInvalidField].current?.focus();
      return;
    }

    const submittedDraft = { ...draftRef.current };
    const sendId = sendIdRef.current + 1;
    sendIdRef.current = sendId;
    setIsPending(true);
    setErrors({});
    setStatus({ type: 'pending', message: 'Sending message...' });

    const result = await submitContact(submittedDraft);

    if (sendIdRef.current !== sendId) {
      return;
    }

    setIsPending(false);

    if (result.status === 'accepted') {
      if (isSameDraft(draftRef.current, submittedDraft)) {
        draftRef.current = EMPTY_DRAFT;
        setDraft(EMPTY_DRAFT);
      }
      setStatus({ type: 'success', message: SUCCESS_MESSAGE });
      return;
    }

    if (result.status === 'invalid' && Object.keys(result.fieldErrors).length > 0) {
      setErrors(result.fieldErrors);
      setStatus({ type: 'error', message: ERROR_SUMMARY });
      const firstInvalidField = Object.keys(result.fieldErrors)[0];
      fieldRefs[firstInvalidField].current?.focus();
      return;
    }

    setStatus({ type: 'error', message: RETRY_MESSAGE });
  }

  return (
    <div className="contact-surface">
      <div className="contact-card">
        <header className="contact-card-head">
          <h2>Send a message</h2>
          <p className="contact-card-note" id={`${formId}-required-note`}>
            All fields are required.
          </p>
        </header>

        <form
          className="contact-form"
          aria-describedby={`${formId}-required-note`}
          onSubmit={handleSubmit}
          noValidate
        >
          <div className="contact-field">
            <label htmlFor={`${formId}-name`}>Name</label>
            <input
              ref={nameRef}
              id={`${formId}-name`}
              name="name"
              autoComplete="name"
              placeholder="Your name"
              value={draft.name}
              onChange={(event) => updateDraft('name', event.target.value)}
              aria-invalid={errors.name ? 'true' : 'false'}
              aria-describedby={errors.name ? `${formId}-name-error` : undefined}
              required
            />
            {errors.name ? (
              <p className="contact-field-error" id={`${formId}-name-error`}>
                {errors.name}
              </p>
            ) : null}
          </div>

          <div className="contact-field">
            <label htmlFor={`${formId}-email`}>Email address</label>
            <input
              ref={emailRef}
              id={`${formId}-email`}
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={draft.email}
              onChange={(event) => updateDraft('email', event.target.value)}
              aria-invalid={errors.email ? 'true' : 'false'}
              aria-describedby={errors.email ? `${formId}-email-error` : undefined}
              required
            />
            {errors.email ? (
              <p className="contact-field-error" id={`${formId}-email-error`}>
                {errors.email}
              </p>
            ) : null}
          </div>

          <div className="contact-field">
            <label htmlFor={`${formId}-message`}>Message</label>
            <textarea
              ref={messageRef}
              id={`${formId}-message`}
              name="message"
              placeholder="How can we help?"
              value={draft.message}
              onChange={(event) => updateDraft('message', event.target.value)}
              aria-invalid={errors.message ? 'true' : 'false'}
              aria-describedby={errors.message ? `${formId}-message-error` : undefined}
              required
            />
            {errors.message ? (
              <p className="contact-field-error" id={`${formId}-message-error`}>
                {errors.message}
              </p>
            ) : null}
          </div>

          <p className="contact-privacy" id={`${formId}-privacy-note`}>
            <svg aria-hidden="true" viewBox="0 0 24 24" className="contact-icon">
              <rect x="5" y="10" width="14" height="10" rx="2" />
              <path d="M8 10V7a4 4 0 0 1 8 0v3" />
            </svg>
            <span>
              We use your details to respond to your inquiry. Your message and contact
              details are kept only in our business inbox.
            </span>
          </p>

          <div className="contact-actions">
            <button
              type="submit"
              className="contact-submit"
              disabled={isPending}
              aria-describedby={`${formId}-privacy-note ${formId}-send-status`}
            >
              {isPending ? 'Sending message...' : 'Send message'}
            </button>
            <div
              className="contact-feedback"
              data-state={status.type}
              id={`${formId}-send-status`}
              role="status"
              aria-live="polite"
              aria-atomic="true"
            >
              {status.message}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

export { validateDraft };
