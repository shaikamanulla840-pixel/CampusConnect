// CampusConnect - Application Script
// Cognifyz Full Stack Development Internship - Task 4, 5, 6 & 7
//
// This file uses event delegation on `document` throughout, so nothing
// needs to be re-initialized after the client-side router swaps
// #app-content's HTML. It handles:
//   1. Form validation rule registration (validation.js does the actual
//      checking - see that file for why delegation matters here).
//   2. Live search + status filtering on the Lost & Found / Events lists.
//   3. A small ripple animation on primary buttons.
//   4. A lightweight client-side router: intercepts clicks on internal
//      links, fetches the target page, and swaps in just the part of the
//      DOM that differs - no full page reload, no flash of a blank page.
//      If anything goes wrong (fetch fails, JS disabled), links just
//      behave like normal <a href> navigation - nothing breaks.
//   5. REST API-powered inline Edit / Delete on cards (Task 5), now with
//      Task 6 authorization errors surfaced from the API.
//   6. A cosmetic password-strength meter for the register form (Task 6).
//   7. External API integration: a live weather forecast for each event,
//      fetched client-side from Open-Meteo (Task 7).

(function () {
  'use strict';

  var prefersReducedMotion = window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ==========================================================
  // 1. Form validation rules (checked by the delegated listener
  //    set up in validation.js)
  // ==========================================================
  if (window.registerFormValidation) {
    window.registerFormValidation('lostFoundForm', {
      itemName: {
        required: true,
        minLength: 3,
        message: 'Item name is required (min 3 characters).'
      },
      location: {
        required: true,
        message: 'Location is required.'
      },
      contact: {
        required: true,
        isContact: true,
        message: 'Enter a valid email address or phone number.'
      },
      description: {
        required: false,
        minLength: 10,
        maxLength: 500,
        message: 'Description should be 10–500 characters, or left empty.'
      }
    });

    window.registerFormValidation('eventsForm', {
      title: {
        required: true,
        minLength: 3,
        message: 'Event title is required (min 3 characters).'
      },
      date: {
        required: true,
        isFutureDate: true,
        message: 'Enter a valid date that is not in the past.'
      },
      location: {
        required: true,
        message: 'Location is required.'
      },
      description: {
        required: false,
        minLength: 10,
        maxLength: 500,
        message: 'Description should be 10–500 characters, or left empty.'
      }
    });

    // Task 6: register/login forms
    window.registerFormValidation('registerForm', {
      name: {
        required: true,
        minLength: 2,
        message: 'Name is required (min 2 characters).'
      },
      email: {
        required: true,
        message: 'Enter a valid email address.'
      },
      password: {
        required: true,
        minLength: 8,
        message: 'Password must be at least 8 characters and include a letter and a number.'
      },
      confirmPassword: {
        required: true,
        message: 'Please confirm your password.'
      }
    });

    window.registerFormValidation('loginForm', {
      email: {
        required: true,
        message: 'Email is required.'
      },
      password: {
        required: true,
        message: 'Password is required.'
      }
    });
  }

  // ==========================================================
  // 2. Live search + filter for the Lost & Found / Events lists
  // ==========================================================
  function applyListFilter(root) {
    if (!root) return;

    var searchInput = root.querySelector('.js-search-input');
    var query = searchInput ? searchInput.value.trim().toLowerCase() : '';

    var activeFilterBtn = root.querySelector('.cc-filter-btn.is-active');
    var filterType = activeFilterBtn ? activeFilterBtn.getAttribute('data-filter-type') : 'all';

    var items = root.querySelectorAll('[data-search-item]');
    var visibleCount = 0;

    items.forEach(function (item) {
      var matchesType = !filterType || filterType === 'all' || item.getAttribute('data-type') === filterType;
      var text = item.textContent.toLowerCase();
      var matchesQuery = query === '' || text.indexOf(query) !== -1;
      var show = matchesType && matchesQuery;

      item.classList.toggle('is-hidden', !show);
      if (show) visibleCount++;
    });

    var noResults = root.querySelector('.js-no-results');
    if (noResults) noResults.hidden = visibleCount !== 0;
  }

  document.addEventListener('input', function (event) {
    if (!event.target.classList || !event.target.classList.contains('js-search-input')) return;
    applyListFilter(event.target.closest('[data-list-root]'));
  });

  document.addEventListener('click', function (event) {
    var btn = event.target.closest('.cc-filter-btn');
    if (!btn) return;

    var group = btn.closest('.cc-filter-group');
    if (group) {
      group.querySelectorAll('.cc-filter-btn').forEach(function (b) {
        b.classList.remove('is-active');
      });
      btn.classList.add('is-active');
    }

    applyListFilter(btn.closest('[data-list-root]'));
  });

  // ==========================================================
  // 3. Button ripple effect (skipped entirely if the person
  //    prefers reduced motion)
  // ==========================================================
  document.addEventListener('mousedown', function (event) {
    if (prefersReducedMotion) return;

    var btn = event.target.closest('.btn-primary');
    if (!btn) return;

    var rect = btn.getBoundingClientRect();
    var size = Math.max(rect.width, rect.height);
    var span = document.createElement('span');

    span.className = 'btn-ripple';
    span.style.width = span.style.height = size + 'px';
    span.style.left = (event.clientX - rect.left - size / 2) + 'px';
    span.style.top = (event.clientY - rect.top - size / 2) + 'px';

    btn.appendChild(span);
    span.addEventListener('animationend', function () {
      span.remove();
    });
  });

  // ==========================================================
  // 4. Lightweight client-side router
  // ==========================================================
  var INTERNAL_ROUTES = ['/', '/lostfound', '/events', '/login', '/register'];
  var PAGE_TO_NAV_HREF = { home: '/', lostfound: '/lostfound', events: '/events', login: '/login', register: '/register' };

  function updateActiveNav(page) {
    var links = document.querySelectorAll('.campus-nav-links .nav-link');
    links.forEach(function (link) {
      var isActive = link.getAttribute('href') === PAGE_TO_NAV_HREF[page];
      link.classList.toggle('active', !!isActive);
    });
  }

  function closeMobileNavIfOpen() {
    var collapseEl = document.getElementById('campusNavLinks');
    if (!collapseEl || !collapseEl.classList.contains('show')) return;
    if (window.bootstrap && window.bootstrap.Collapse) {
      window.bootstrap.Collapse.getOrCreateInstance(collapseEl).hide();
    }
  }

  function navigateTo(url, pushState) {
    var currentContent = document.getElementById('app-content');
    if (!currentContent) {
      window.location.href = url; // no SPA container on this page (e.g. 404) - just navigate normally
      return;
    }

    fetch(url, { headers: { 'X-Requested-With': 'fetch' } })
      .then(function (response) {
        if (!response.ok) throw new Error('Navigation fetch failed: ' + response.status);
        return response.text();
      })
      .then(function (html) {
        var doc = new DOMParser().parseFromString(html, 'text/html');
        var newContent = doc.getElementById('app-content');

        if (!newContent) {
          // Target page doesn't use the SPA container (e.g. it 404'd) -
          // fall back to a real navigation so the person still gets there.
          window.location.href = url;
          return;
        }

        var swap = function () {
          currentContent.innerHTML = newContent.innerHTML;
          currentContent.setAttribute('data-page', newContent.getAttribute('data-page') || '');
          document.title = doc.title;
          updateActiveNav(newContent.getAttribute('data-page'));
          window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
        };

        if (prefersReducedMotion) {
          swap();
        } else {
          currentContent.classList.add('is-swapping');
          setTimeout(function () {
            swap();
            currentContent.classList.remove('is-swapping');
          }, 120);
        }

        if (pushState) {
          history.pushState({ url: url }, '', url);
        }
      })
      .catch(function () {
        // Anything goes wrong (offline, server error, unexpected markup) -
        // don't leave the person stuck. Do a normal full navigation.
        window.location.href = url;
      });
  }

  document.addEventListener('click', function (event) {
    var link = event.target.closest('a');
    if (!link) return;

    // Let modified clicks, new-tab clicks, downloads, and external
    // links behave exactly like normal browser navigation.
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (link.target === '_blank' || link.hasAttribute('download')) return;

    var url;
    try {
      url = new URL(link.href, window.location.origin);
    } catch (e) {
      return;
    }
    if (url.origin !== window.location.origin) return;
    if (INTERNAL_ROUTES.indexOf(url.pathname) === -1) return;
    if (url.pathname === window.location.pathname && url.search === window.location.search) {
      event.preventDefault();
      return; // already here - no-op instead of a redundant fetch
    }

    event.preventDefault();
    closeMobileNavIfOpen();
    navigateTo(url.pathname + url.search, true);
  });

  window.addEventListener('popstate', function () {
    navigateTo(window.location.pathname + window.location.search, false);
  });

  // ==========================================================
  // 5. REST API-powered Edit / Delete (Task 5)
  // Create still goes through the classic HTML form (Task 1-2) since
  // that already gives us full-page validation display + a fresh
  // server-rendered list. Edit and Delete instead call the JSON API
  // directly and update the DOM in place - no reload needed.
  // ==========================================================
  var MODULE_CONFIG = {
    lostfound: {
      apiBase: '/api/lostfound',
      fields: [
        { name: 'itemName', label: 'Item Name', type: 'text' },
        { name: 'location', label: 'Location', type: 'text' },
        { name: 'contact', label: 'Contact', type: 'text' },
        { name: 'description', label: 'Description', type: 'textarea' }
      ]
    },
    events: {
      apiBase: '/api/events',
      fields: [
        { name: 'title', label: 'Title', type: 'text' },
        { name: 'date', label: 'Date', type: 'date' },
        { name: 'location', label: 'Location', type: 'text' },
        { name: 'description', label: 'Description', type: 'textarea' }
      ]
    }
  };

  function buildEditForm(card, config) {
    var form = document.createElement('form');
    form.className = 'pin-card-edit-form';

    var errorBox = document.createElement('div');
    errorBox.className = 'error-summary api-error-box';
    errorBox.hidden = true;
    form.appendChild(errorBox);

    config.fields.forEach(function (field) {
      var row = document.createElement('div');
      row.className = 'form-row';

      var label = document.createElement('label');
      var inputId = 'edit-' + field.name + '-' + card.getAttribute('data-id');
      label.setAttribute('for', inputId);
      label.textContent = field.label;
      row.appendChild(label);

      var input = field.type === 'textarea' ? document.createElement('textarea') : document.createElement('input');
      if (field.type !== 'textarea') input.type = field.type;
      input.id = inputId;
      input.name = field.name;
      input.value = card.dataset[field.name] || '';
      row.appendChild(input);

      form.appendChild(row);
    });

    var actions = document.createElement('div');
    actions.className = 'pin-card-edit-actions';

    var saveBtn = document.createElement('button');
    saveBtn.type = 'submit';
    saveBtn.className = 'btn-primary btn-save';
    saveBtn.textContent = 'Save';

    var cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'btn-cancel';
    cancelBtn.setAttribute('data-action', 'cancel');
    cancelBtn.textContent = 'Cancel';

    actions.appendChild(saveBtn);
    actions.appendChild(cancelBtn);
    form.appendChild(actions);

    return form;
  }

  function startEdit(card) {
    if (!card || card.classList.contains('is-editing')) return;
    var config = MODULE_CONFIG[card.getAttribute('data-module')];
    if (!config) return;

    var form = buildEditForm(card, config);
    card.appendChild(form);
    card.classList.add('is-editing');

    var firstInput = form.querySelector('input, textarea');
    if (firstInput) firstInput.focus();
  }

  function cancelEdit(card) {
    if (!card) return;
    var form = card.querySelector('.pin-card-edit-form');
    if (form) form.remove();
    card.classList.remove('is-editing');
  }

  function applyUpdatedData(card, moduleName, data) {
    Object.keys(data).forEach(function (key) {
      if (key === 'id' || key === 'type') return;
      card.dataset[key] = data[key];
    });

    Object.keys(data).forEach(function (key) {
      if (key === 'id' || key === 'type') return;
      var fieldEl = card.querySelector('[data-field="' + key + '"]');
      if (!fieldEl) return;
      fieldEl.textContent = data[key];
      if (fieldEl.hasAttribute('hidden') || key === 'description') {
        fieldEl.hidden = !data[key];
      }
    });

    if (moduleName === 'lostfound') {
      card.setAttribute('data-status', data.type);
      var badge = card.querySelector('.badge');
      if (badge) {
        badge.textContent = data.type;
        badge.className = 'badge badge-' + data.type;
      }
      var wrapper = card.closest('[data-search-item]');
      if (wrapper) wrapper.setAttribute('data-type', data.type);
    }
  }

  document.addEventListener('submit', function (event) {
    var form = event.target;
    if (!form.classList || !form.classList.contains('pin-card-edit-form')) return;
    event.preventDefault();

    var card = form.closest('[data-card]');
    var moduleName = card.getAttribute('data-module');
    var config = MODULE_CONFIG[moduleName];
    var id = card.getAttribute('data-id');

    var payload = {};
    config.fields.forEach(function (field) {
      var input = form.querySelector('[name="' + field.name + '"]');
      payload[field.name] = input ? input.value : '';
    });
    if (moduleName === 'lostfound') {
      payload.type = card.getAttribute('data-status'); // not user-editable in this form
    }

    var errorBox = form.querySelector('.api-error-box');
    var saveBtn = form.querySelector('.btn-save');
    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.textContent = 'Saving...';
    }

    fetch(config.apiBase + '/' + id, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
      .then(function (response) {
        return response.json().then(function (data) {
          return { ok: response.ok, data: data };
        });
      })
      .then(function (result) {
        if (!result.ok) {
          var messages = (result.data.errors || []).map(function (e) { return e.message; });
          if (errorBox) {
            errorBox.innerHTML = '<strong>Please fix the following:</strong><ul>' +
              messages.map(function (m) { return '<li>' + m + '</li>'; }).join('') + '</ul>';
            errorBox.hidden = false;
          }
          if (saveBtn) {
            saveBtn.disabled = false;
            saveBtn.textContent = 'Save';
          }
          return;
        }
        applyUpdatedData(card, moduleName, result.data);
        cancelEdit(card);
      })
      .catch(function () {
        if (errorBox) {
          errorBox.innerHTML = '<strong>Something went wrong.</strong> Please check your connection and try again.';
          errorBox.hidden = false;
        }
        if (saveBtn) {
          saveBtn.disabled = false;
          saveBtn.textContent = 'Save';
        }
      });
  });

  function updateListCountAndEmptyState(listRoot) {
    if (!listRoot) return;

    var heading = listRoot.querySelector('h2');
    var remaining = listRoot.querySelectorAll('[data-search-item]').length;
    if (heading) {
      heading.textContent = heading.textContent.replace(/\(\d+\)/, '(' + remaining + ')');
    }

    if (remaining === 0) {
      var grid = listRoot.querySelector('.cc-list-grid');
      var toolbar = listRoot.querySelector('.cc-toolbar');
      var noResultsEl = listRoot.querySelector('.js-no-results');
      if (grid) grid.remove();
      if (toolbar) toolbar.remove();
      if (noResultsEl) noResultsEl.remove();

      var emptyMsg = document.createElement('p');
      emptyMsg.className = 'empty-state';
      emptyMsg.textContent = listRoot.getAttribute('data-empty-message') || 'Nothing here yet.';
      listRoot.appendChild(emptyMsg);
    } else {
      applyListFilter(listRoot);
    }
  }

  function handleDelete(card) {
    if (!card) return;
    var config = MODULE_CONFIG[card.getAttribute('data-module')];
    var id = card.getAttribute('data-id');
    var wrapper = card.closest('[data-search-item]');
    var listRoot = wrapper ? wrapper.closest('[data-list-root]') : null;

    fetch(config.apiBase + '/' + id, { method: 'DELETE' })
      .then(function (response) {
        if (response.status === 204) {
          if (!wrapper) return;

          var finish = function () {
            wrapper.remove();
            updateListCountAndEmptyState(listRoot);
          };

          if (prefersReducedMotion) {
            finish();
          } else {
            wrapper.style.transition = 'opacity 0.2s ease, transform 0.2s ease';
            wrapper.style.opacity = '0';
            wrapper.style.transform = 'scale(0.96)';
            setTimeout(finish, 200);
          }
          return;
        }

        // Task 6: surface the real reason (not logged in, not the owner,
        // already deleted, etc.) instead of a generic failure message.
        return response.json().then(function (data) {
          var messages = (data.errors || []).map(function (e) { return e.message; });
          throw new Error(messages.join(' ') || 'Could not delete this item.');
        });
      })
      .catch(function (err) {
        window.alert(err && err.message ? err.message : 'Could not delete this item. Please try again.');
      });
  }

  document.addEventListener('click', function (event) {
    var editBtn = event.target.closest('[data-action="edit"]');
    if (editBtn) {
      startEdit(editBtn.closest('[data-card]'));
      return;
    }

    var cancelBtn = event.target.closest('[data-action="cancel"]');
    if (cancelBtn) {
      cancelEdit(cancelBtn.closest('[data-card]'));
      return;
    }

    var deleteBtn = event.target.closest('[data-action="delete"]');
    if (deleteBtn) {
      // Stops the fallback <form> from submitting a normal POST - we handle
      // the delete via the REST API instead. If this script never loaded
      // (JS disabled), the click reaches the browser's default behavior
      // and the form's real POST fallback runs instead.
      event.preventDefault();
      handleDelete(deleteBtn.closest('[data-card]'));
      return;
    }
  });

  // ==========================================================
  // 6. Password strength meter (Task 6) - cosmetic only. The real
  //    rule is enforced server-side in utils/authValidators.js.
  // ==========================================================
  function scorePassword(password) {
    if (!password) return { level: 'empty', label: '' };
    var score = 0;
    if (password.length >= 8) score++;
    if (password.length >= 12) score++;
    if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++;
    if (/\d/.test(password)) score++;
    if (/[^A-Za-z0-9]/.test(password)) score++;

    if (score <= 1) return { level: 'weak', label: 'Weak' };
    if (score <= 3) return { level: 'medium', label: 'Medium' };
    return { level: 'strong', label: 'Strong' };
  }

  document.addEventListener('input', function (event) {
    if (event.target.id !== 'password') return;
    var meter = document.querySelector('[data-password-meter]');
    if (!meter) return;

    var value = event.target.value;
    if (!value) {
      meter.hidden = true;
      return;
    }

    var result = scorePassword(value);
    meter.hidden = false;
    meter.className = 'cc-password-meter cc-password-meter-' + result.level;
    var label = meter.querySelector('.cc-password-meter-label');
    if (label) label.textContent = result.label;
  });

  // ==========================================================
  // 7. External API integration (Task 7): a real weather forecast
  //    for an event's location + date, via Open-Meteo (free, no API
  //    key required: https://open-meteo.com). Two calls, entirely
  //    client-side: geocode the location text to coordinates, then
  //    fetch the daily forecast and pick out the matching date.
  // ==========================================================
  var WEATHER_CODES = {
    0: '☀️ Clear sky', 1: '🌤️ Mostly clear', 2: '⛅ Partly cloudy', 3: '☁️ Overcast',
    45: '🌫️ Fog', 48: '🌫️ Freezing fog',
    51: '🌦️ Light drizzle', 53: '🌦️ Drizzle', 55: '🌦️ Heavy drizzle',
    61: '🌧️ Light rain', 63: '🌧️ Rain', 65: '🌧️ Heavy rain',
    71: '🌨️ Light snow', 73: '🌨️ Snow', 75: '🌨️ Heavy snow',
    80: '🌦️ Rain showers', 81: '🌦️ Rain showers', 82: '⛈️ Violent rain showers',
    95: '⛈️ Thunderstorm', 96: '⛈️ Thunderstorm with hail', 99: '⛈️ Thunderstorm with hail'
  };

  function describeWeatherCode(code) {
    return WEATHER_CODES[code] || ('Weather code ' + code);
  }

  function fetchWeatherForEvent(location, date) {
    var geocodeUrl = 'https://geocoding-api.open-meteo.com/v1/search?name=' +
      encodeURIComponent(location) + '&count=1&language=en&format=json';

    return fetch(geocodeUrl)
      .then(function (res) { return res.json(); })
      .then(function (geo) {
        if (!geo.results || geo.results.length === 0) {
          return { ok: false, message: "Couldn't find \"" + location + "\" to check the forecast." };
        }

        var place = geo.results[0];
        var forecastUrl = 'https://api.open-meteo.com/v1/forecast?latitude=' + place.latitude +
          '&longitude=' + place.longitude +
          '&daily=temperature_2m_max,temperature_2m_min,weathercode&timezone=auto&forecast_days=16';

        return fetch(forecastUrl)
          .then(function (res) { return res.json(); })
          .then(function (forecast) {
            if (!forecast.daily || !forecast.daily.time) {
              return { ok: false, message: 'Forecast data was not available for that location.' };
            }

            var dayIndex = forecast.daily.time.indexOf(date);
            if (dayIndex === -1) {
              return {
                ok: false,
                message: 'Forecasts only open up 16 days ahead - check back closer to the date.'
              };
            }

            return {
              ok: true,
              place: place.name + (place.country ? ', ' + place.country : ''),
              max: forecast.daily.temperature_2m_max[dayIndex],
              min: forecast.daily.temperature_2m_min[dayIndex],
              code: forecast.daily.weathercode[dayIndex]
            };
          });
      })
      .catch(function () {
        return { ok: false, message: 'Could not reach the weather service. Check your connection and try again.' };
      });
  }

  document.addEventListener('click', function (event) {
    var btn = event.target.closest('[data-action="weather"]');
    if (!btn) return;

    var card = btn.closest('[data-card]');
    var resultEl = card ? card.querySelector('[data-weather-result]') : null;
    if (!card || !resultEl) return;

    var location = card.dataset.location;
    var date = card.dataset.date;

    resultEl.hidden = false;
    resultEl.textContent = 'Checking weather…';
    btn.disabled = true;

    fetchWeatherForEvent(location, date).then(function (result) {
      btn.disabled = false;
      if (!result.ok) {
        resultEl.textContent = result.message;
        return;
      }
      resultEl.textContent = describeWeatherCode(result.code) + ' near ' + result.place +
        ' — ' + Math.round(result.min) + '°C to ' + Math.round(result.max) + '°C';
    });
  });
})();
