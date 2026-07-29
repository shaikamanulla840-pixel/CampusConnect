// CampusConnect - Client-Side Validation
// Cognifyz Full Stack Development Internship - Task 2
// Refactored for Task 4: rules are registered once (by form id) and checked
// through a single delegated 'submit' listener on document. This matters
// because the Task 4 client-side router replaces #app-content's HTML when
// navigating between pages - a plain getElementById + addEventListener
// setup would go stale the moment the DOM was swapped. Delegation means
// the listener never needs to be re-attached, no matter how the form
// element on the page came to exist.
//
// IMPORTANT: this is a convenience layer only. It can be bypassed
// (disabled JS, direct API calls, browser devtools), so server.js
// independently re-validates every field on every request.

(function () {
  // formId -> { fieldName: ruleConfig }
  var registeredForms = {};

  /**
   * Registers validation rules for a form. Safe to call at any time -
   * typically once, up front, in app.js - regardless of whether that
   * form's markup exists in the DOM yet.
   * @param {string} formId
   * @param {object} rules - map of fieldName -> rule config
   *   rule config supports:
   *     required: boolean
   *     minLength: number    (only enforced if the field has content -
   *                           combine with required:true to make it mandatory)
   *     maxLength: number
   *     isContact: boolean   (email OR phone)
   *     isFutureDate: boolean
   *     message: string      (shown when the field is invalid)
   */
  function registerFormValidation(formId, rules) {
    registeredForms[formId] = rules;
  }

  function validateForm(form, rules) {
    var isValid = true;

    // Clear old error messages first
    Object.keys(rules).forEach(function (fieldName) {
      var errorEl = form.querySelector('[data-error-for="' + fieldName + '"]');
      if (errorEl) errorEl.textContent = '';
      var inputEl = form.querySelector('[name="' + fieldName + '"]');
      if (inputEl) inputEl.classList.remove('input-invalid');
    });

    Object.keys(rules).forEach(function (fieldName) {
      var rule = rules[fieldName];
      var inputEl = form.querySelector('[name="' + fieldName + '"]');
      if (!inputEl) return;

      var value = (inputEl.value || '').trim();
      var fieldIsValid = true;

      if (rule.required && value.length === 0) {
        fieldIsValid = false;
      }

      // minLength/maxLength only apply once there's content - an optional
      // field left empty should not fail a "min 10 characters" rule.
      if (fieldIsValid && value.length > 0 && rule.minLength && value.length < rule.minLength) {
        fieldIsValid = false;
      }

      if (fieldIsValid && value.length > 0 && rule.maxLength && value.length > rule.maxLength) {
        fieldIsValid = false;
      }

      if (fieldIsValid && rule.isContact && value.length > 0) {
        var emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        var phonePattern = /^[+]?[\d\s-]{7,15}$/;
        if (!emailPattern.test(value) && !phonePattern.test(value)) {
          fieldIsValid = false;
        }
      }

      if (fieldIsValid && rule.isFutureDate && value.length > 0) {
        var today = new Date();
        today.setHours(0, 0, 0, 0);
        var enteredDate = new Date(value);
        if (isNaN(enteredDate.getTime()) || enteredDate < today) {
          fieldIsValid = false;
        }
      }

      if (!fieldIsValid) {
        isValid = false;
        inputEl.classList.add('input-invalid');
        var errorEl = form.querySelector('[data-error-for="' + fieldName + '"]');
        if (errorEl) errorEl.textContent = rule.message;
      }
    });

    return isValid;
  }

  // One delegated listener, registered once, handles every form we know
  // about - present now or added later via the client-side router.
  document.addEventListener('submit', function (event) {
    var form = event.target;
    if (!form || !form.id || !registeredForms[form.id]) return;

    var rules = registeredForms[form.id];
    var isValid = validateForm(form, rules);

    if (!isValid) {
      event.preventDefault();
    }
  });

  // Expose registration function globally so app.js can call it.
  window.registerFormValidation = registerFormValidation;
})();
