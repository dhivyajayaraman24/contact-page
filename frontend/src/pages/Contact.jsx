import ContactForm from '../components/contact/ContactForm.jsx';

function EnvelopeIllustration() {
  return (
    <svg className="contact-illustration" viewBox="0 0 448 248" aria-hidden="true" fill="none">
      <defs>
        <pattern id="mail-grid" width="24" height="24" patternUnits="userSpaceOnUse">
          <path className="art-grid" d="M24 0H0V24" fill="none" />
        </pattern>
      </defs>
      <path fill="url(#mail-grid)" d="M0 0h448v248H0z" />
      <circle className="art-line" cx="224" cy="124" r="94" strokeDasharray="3 6" />
      <path
        className="art-line"
        d="M38 207h22m-11-11v22M379 45h20m-10-10v20M70 71h38m-21 12h21m226 83h43m-43 12h22"
      />
      <path
        className="art-envelope"
        strokeWidth="1.6"
        d="m145 119 71-59a12 12 0 0 1 16 0l71 59v64a7 7 0 0 1-7 7H152a7 7 0 0 1-7-7Z"
      />
      <rect
        className="art-paper"
        x="178"
        y="65"
        width="92"
        height="106"
        rx="4"
        strokeWidth="1.5"
      />
      <path
        className="art-ink"
        d="M195 88h28m-28 15h58m-58 13h58m-58 13h39"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        className="art-envelope"
        strokeWidth="1.6"
        d="m145 119 79 45 79-45v64a7 7 0 0 1-7 7H152a7 7 0 0 1-7-7Z"
      />
      <path className="art-ink" d="m147 187 56-35m98 35-56-35" strokeWidth="1.5" />
    </svg>
  );
}

export default function Contact() {
  return (
    <>
      <a className="skip" href="#main-content">Skip to content</a>
      <header className="site-header">
        <nav className="wrap site-nav" aria-label="Primary">
          <a className="nav-brand" href="/" aria-label="Home">
            <span className="brand-icon" aria-hidden="true">T</span>
            <span>Todolist</span>
          </a>
          <a className="nav-link" href="/contact" aria-current="page">Contact</a>
        </nav>
      </header>

      <main id="main-content">
        <section className="wrap contact-layout" aria-labelledby="contact-title">
          <div className="contact-intro">
            <p className="contact-eyebrow">Get in touch</p>
            <h1 id="contact-title">Contact</h1>
            <p className="intro-copy">
              Have a question for us? Send a message and we&rsquo;ll use your email address
              to reply.
            </p>
            <EnvelopeIllustration />
          </div>

          <div className="contact-work">
            <ContactForm />
          </div>
        </section>
      </main>
    </>
  );
}
