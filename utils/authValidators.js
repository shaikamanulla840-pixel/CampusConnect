// CampusConnect - Auth validators (Task 6)
// Same philosophy as the Lost & Found / Events validators in server.js:
// used both for the register/login forms and reusable if an API route is
// ever added for auth.

function isFilled(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// A slightly more "complex" validation rule (the kind the original Task 2
// brief mentioned as an example: password strength). Requires at least 8
// characters with at least one letter and one number - strict enough to
// block trivially weak passwords, loose enough not to be annoying to test.
function isStrongEnoughPassword(password) {
  if (typeof password !== 'string' || password.length < 8) return false;
  return /[A-Za-z]/.test(password) && /\d/.test(password);
}

// Rough strength label for the live client-side meter. Cosmetic only -
// the server-side rule above is what's actually enforced.
function getPasswordStrength(password) {
  if (!password) return 'empty';
  let score = 0;
  if (password.length >= 8) score++;
  if (password.length >= 12) score++;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++;
  if (/\d/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;

  if (score <= 1) return 'weak';
  if (score <= 3) return 'medium';
  return 'strong';
}

function validateRegistration(body) {
  const errors = [];

  if (!isFilled(body.name) || body.name.trim().length < 2) {
    errors.push({ field: 'name', message: 'Name is required (min 2 characters).' });
  }
  if (!isFilled(body.email) || !EMAIL_PATTERN.test(body.email.trim())) {
    errors.push({ field: 'email', message: 'Enter a valid email address.' });
  }
  if (!isFilled(body.password) || !isStrongEnoughPassword(body.password)) {
    errors.push({
      field: 'password',
      message: 'Password must be at least 8 characters and include a letter and a number.'
    });
  }
  if (body.password !== body.confirmPassword) {
    errors.push({ field: 'confirmPassword', message: 'Passwords do not match.' });
  }

  return errors;
}

function validateLogin(body) {
  const errors = [];

  if (!isFilled(body.email)) {
    errors.push({ field: 'email', message: 'Email is required.' });
  }
  if (!isFilled(body.password)) {
    errors.push({ field: 'password', message: 'Password is required.' });
  }

  return errors;
}

module.exports = { validateRegistration, validateLogin, getPasswordStrength, EMAIL_PATTERN };
