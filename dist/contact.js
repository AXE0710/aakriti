const form = document.querySelector('#contact-form');
const status = document.querySelector('#contact-form-status');

form?.addEventListener('submit', event => {
  event.preventDefault();

  const fields = new FormData(form);
  const body = [
    `Name: ${fields.get('name')}`,
    `Email: ${fields.get('email')}`,
    '',
    fields.get('message'),
  ].join('\n');
  const subject = 'Aakriti Aquatic website enquiry';
  const mailto = `mailto:connect@auroviaadvisory.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  status.textContent = 'Your email app should open with a draft. Review and send it there.';
  window.location.href = mailto;
});
