'use client';

// Carries an email typed on a marketing page to /signup without putting it in the URL.
const KEY = 'cmd-signup-email';

export function rememberSignupEmail(email) {
  try {
    window.sessionStorage.setItem(KEY, email);
  } catch {
    // Private mode: they type it again
  }
}

export function takeSignupEmail() {
  try {
    const email = window.sessionStorage.getItem(KEY) ?? '';
    window.sessionStorage.removeItem(KEY);
    return email;
  } catch {
    return '';
  }
}
