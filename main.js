document.addEventListener('DOMContentLoaded', () => {
  initNavbar();
  initCounters();
  initScrollAnimations();
  initGalleryCarousel();
  initGalleryFilters();
  initReviewsCarousel();
  initLightbox();
  initContactForm();
  initMobileBar();
  initSymptomChecker();
  initServiceFromLink();
  initServiceNav();
});

function initNavbar() {
  const navbar = document.getElementById('navbar');
  const navToggle = document.getElementById('navToggle');
  const navLinks = document.getElementById('navLinks');
  if (!navbar) return;

  // Run scroll behaviour on every page, not just ones with a hero
  const onScroll = () => navbar.classList.toggle('scrolled', window.scrollY > 80);
  window.addEventListener('scroll', onScroll);
  onScroll();

  if (navToggle && navLinks) {
    navToggle.addEventListener('click', () => {
      navToggle.classList.toggle('active');
      const open = navLinks.classList.toggle('active');
      navToggle.setAttribute('aria-expanded', String(open));
    });
    navLinks.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', () => {
        navToggle.classList.remove('active');
        navLinks.classList.remove('active');
        navToggle.setAttribute('aria-expanded', 'false');
      });
    });
  }
}

function initCounters() {
  const counters = document.querySelectorAll('.counter');
  if (!counters.length) return;
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) { animateCounter(entry.target); observer.unobserve(entry.target); }
    });
  }, { threshold: 0.5 });
  counters.forEach(c => observer.observe(c));
}

function animateCounter(el) {
  const target = parseInt(el.dataset.target, 10);
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = target; return; }
  const duration = 2000;
  const start = performance.now();
  function update(now) {
    const p = Math.min((now - start) / duration, 1);
    const eased = 1 - Math.pow(1 - p, 3);
    const current = Math.floor(eased * target);
    el.textContent = current;
    if (p < 1) requestAnimationFrame(update);
    else el.textContent = target;
  }
  requestAnimationFrame(update);
}

function initScrollAnimations() {
  const els = document.querySelectorAll('.animate-on-scroll');
  if (!els.length) return;
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('visible'); observer.unobserve(e.target); } });
  }, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });
  els.forEach(el => observer.observe(el));
}

function initGalleryCarousel() {
  const track = document.getElementById('galleryTrack');
  const prevBtn = document.getElementById('galleryPrev');
  const nextBtn = document.getElementById('galleryNext');
  const count = document.getElementById('galleryCount');
  const dots = document.getElementById('galleryDots');
  if (!track || !prevBtn || !nextBtn) return;

  let idx = 0;
  let near = false; // true once the visitor has scrolled close to the gallery

  function perView() { return window.innerWidth <= 768 ? 1 : window.innerWidth <= 1024 ? 2 : 3; }
  function visibleItems() { return [...track.querySelectorAll('.gallery-item')].filter(el => el.style.display !== 'none'); }
  function maxIdx() { return Math.max(0, visibleItems().length - perView()); }

  function update() {
    const pv = perView();
    const gap = 24;
    const w = (track.parentElement.offsetWidth - gap * (pv - 1)) / pv;
    track.style.transform = `translateX(-${idx * (w + gap)}px)`;

    const items = visibleItems();
    const last = Math.min(idx + pv, items.length);
    if (count) count.textContent = `${last > idx + 1 ? `Photos ${idx + 1} to ${last}` : `Photo ${last}`} of ${items.length}`;
    drawDots(Math.ceil(items.length / pv), idx >= maxIdx() ? Infinity : Math.round(idx / pv));
    prevBtn.disabled = idx === 0;
    nextBtn.disabled = idx >= maxIdx();

    // Load the photos on screen and the next few, so they're ready before the visitor gets there
    if (near) items.slice(Math.max(0, idx - pv), idx + pv * 3).forEach(el => { el.querySelector('img').loading = 'eager'; });
  }

  // A short row of dots, one for each set of photos. Only five show at a time, and the row
  // slides along to keep the current one in view. Smaller end dots mean there are more that way.
  function drawDots(total, current) {
    if (!dots) return;
    current = Math.min(current, total - 1);
    while (dots.children.length > total) dots.lastChild.remove();
    while (dots.children.length < total) dots.appendChild(document.createElement('span'));
    const start = Math.max(0, Math.min(current - 2, total - 5));
    dots.style.transform = `translateX(${start * -16}px)`; // 16px = one dot plus its gap in style.css
    [...dots.children].forEach((d, i) => {
      const more = (i <= start && start > 0) || (i >= start + 4 && start + 5 < total);
      d.className = `gallery-dot${i === current ? ' active' : more ? ' small' : ''}`;
    });
  }

  // Move by as many photos as fit on screen: three on computers, one on phones
  function move(dir) {
    const pv = perView();
    const set = dir > 0 ? Math.floor(idx / pv) + 1 : Math.ceil(idx / pv) - 1;
    idx = Math.min(maxIdx(), Math.max(0, set * pv));
    update();
  }
  prevBtn.addEventListener('click', () => move(-1));
  nextBtn.addEventListener('click', () => move(1));

  let sx = 0;
  track.addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, { passive: true });
  track.addEventListener('touchend', e => {
    const diff = sx - e.changedTouches[0].clientX;
    if (Math.abs(diff) > 50) move(diff > 0 ? 1 : -1);
  }, { passive: true });

  window.addEventListener('resize', () => { idx = Math.min(idx, maxIdx()); update(); });

  // Sent by the filter buttons: go back to the first photo and update the counter
  track.addEventListener('gallery:filtered', () => { idx = 0; update(); });

  new IntersectionObserver((entries, observer) => {
    if (!entries[0].isIntersecting) return;
    near = true;
    update();
    observer.disconnect();
  }, { rootMargin: '800px 0px' }).observe(track.parentElement);

  update();
}

function initGalleryFilters() {
  const btns = document.querySelectorAll('.gallery-filter-btn');
  const track = document.getElementById('galleryTrack');
  if (!btns.length || !track) return;

  // Hide a category button until it has at least one photo
  btns.forEach(btn => {
    const f = btn.dataset.filter;
    if (f !== 'all' && !track.querySelector(`.gallery-item[data-category="${f}"]`)) btn.style.display = 'none';
  });

  btns.forEach(btn => {
    btn.addEventListener('click', () => {
      btns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const f = btn.dataset.filter;

      // Show/hide items
      track.querySelectorAll('.gallery-item').forEach(item => {
        item.style.display = (f === 'all' || item.dataset.category === f) ? '' : 'none';
      });

      // Jump back to the first photo without animating
      track.style.transition = 'none';
      track.dispatchEvent(new Event('gallery:filtered'));

      // Re-enable transition after reset
      setTimeout(() => { track.style.transition = ''; }, 50);
    });
  });
}

function initReviewsCarousel() {
  const track = document.getElementById('reviewsTrack');
  const prevBtn = document.getElementById('reviewsPrev');
  const nextBtn = document.getElementById('reviewsNext');
  if (!track || !prevBtn || !nextBtn) return;

  const cards = track.querySelectorAll('.review-card');
  let idx = 0;

  function perView() { return window.innerWidth <= 768 ? 1 : window.innerWidth <= 1024 ? 2 : 3; }
  function maxIdx() { return Math.max(0, cards.length - perView()); }

  function update() {
    const pv = perView();
    const gap = 24;
    const w = (track.parentElement.offsetWidth - gap * (pv - 1)) / pv;
    track.style.transform = `translateX(-${idx * (w + gap)}px)`;
  }

  prevBtn.addEventListener('click', () => { idx = Math.max(0, idx - 1); update(); });
  nextBtn.addEventListener('click', () => { idx = Math.min(maxIdx(), idx + 1); update(); });

  let sx = 0;
  track.addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, { passive: true });
  track.addEventListener('touchend', e => {
    const diff = sx - e.changedTouches[0].clientX;
    if (Math.abs(diff) > 50) { idx = diff > 0 ? Math.min(maxIdx(), idx + 1) : Math.max(0, idx - 1); update(); }
  }, { passive: true });

  window.addEventListener('resize', () => { idx = Math.min(idx, maxIdx()); update(); });
  update();
}

function initLightbox() {
  const lb = document.getElementById('lightbox');
  if (!lb) return;
  const img = document.getElementById('lightboxImg');
  const cap = document.getElementById('lightboxCaption');
  const close = lb.querySelector('.lightbox-close');
  const prev = lb.querySelector('.lightbox-prev');
  const next = lb.querySelector('.lightbox-next');
  let items = [], cur = 0;

  function gather() {
    items = [];
    document.querySelectorAll('.gallery-item, .gallery-masonry-item').forEach(el => {
      if (el.style.display === 'none') return; // hidden by a filter
      const src = el.querySelector('img') ? el.querySelector('img').src : '';
      items.push({ src, caption: el.dataset.caption || '', element: el });
    });
  }

  function show() {
    const it = items[cur];
    if (!it) return;
    if (img) { img.src = it.src; img.style.display = ''; }
    if (cap) cap.textContent = it.caption;
  }

  document.addEventListener('click', e => {
    const item = e.target.closest('.gallery-item, .gallery-masonry-item');
    if (!item) return;
    gather();
    const i = items.findIndex(g => g.element === item);
    if (i === -1) return;
    cur = i; show(); lb.classList.add('active'); document.body.style.overflow = 'hidden';
  });

  // Let keyboard users open photos too
  document.querySelectorAll('.gallery-item').forEach(el => {
    el.tabIndex = 0;
    el.setAttribute('role', 'button');
    el.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); el.click(); }
    });
  });

  // Swipe between photos on phones
  let sx = 0;
  lb.addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, { passive: true });
  lb.addEventListener('touchend', e => {
    const diff = sx - e.changedTouches[0].clientX;
    if (Math.abs(diff) < 50 || !items.length) return;
    cur = (cur + (diff > 0 ? 1 : -1) + items.length) % items.length;
    show();
  }, { passive: true });

  function closeLb() { lb.classList.remove('active'); document.body.style.overflow = ''; }
  if (close) close.addEventListener('click', closeLb);
  lb.addEventListener('click', e => { if (e.target === lb) closeLb(); });
  if (prev) prev.addEventListener('click', e => { e.stopPropagation(); cur = (cur - 1 + items.length) % items.length; show(); });
  if (next) next.addEventListener('click', e => { e.stopPropagation(); cur = (cur + 1) % items.length; show(); });
  document.addEventListener('keydown', e => {
    if (!lb.classList.contains('active')) return;
    if (e.key === 'Escape') closeLb();
    if (e.key === 'ArrowLeft' && prev) prev.click();
    if (e.key === 'ArrowRight' && next) next.click();
  });
}

function initContactForm() {
  const form = document.getElementById('contactForm');
  if (!form) return;
  const success = document.getElementById('formSuccess');

  form.addEventListener('submit', e => {
    e.preventDefault();
    form.querySelectorAll('.error').forEach(el => el.classList.remove('error'));
    let valid = true;

    const name = form.querySelector('#name');
    const phone = form.querySelector('#phone');
    const message = form.querySelector('#message');
    const email = form.querySelector('#email');

    if (!name.value.trim()) { name.classList.add('error'); valid = false; }
    if (!phone.value.trim()) { phone.classList.add('error'); valid = false; }
    if (!message.value.trim()) { message.classList.add('error'); valid = false; }
    if (email && email.value.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value)) { email.classList.add('error'); valid = false; }
    if (!valid) return;

    form.style.display = 'none';
    if (success) success.style.display = 'block';
  });

  form.querySelectorAll('input, textarea, select').forEach(f => {
    f.addEventListener('input', () => f.classList.remove('error'));
    f.addEventListener('change', () => f.classList.remove('error'));
  });
}

// Call / Directions / Enquire bar along the bottom of the screen on phones
function initMobileBar() {
  const form = document.getElementById('ctaContactForm');
  const icon = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const bar = document.createElement('nav');
  bar.className = 'mobile-bar';
  bar.setAttribute('aria-label', 'Quick contact');
  bar.innerHTML = `
    <a href="tel:0296048155">${icon('<path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07 19.5 19.5 0 01-6-6 19.79 19.79 0 01-3.07-8.67A2 2 0 014.11 2h3a2 2 0 012 1.72c.127.96.361 1.903.7 2.81a2 2 0 01-.45 2.11L8.09 9.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0122 16.92z"/>')}Call</a>
    <a href="https://www.google.com/maps/dir/?api=1&destination=Mainalign%20Suspension%2C%204%2F10%20Long%20Street%2C%20Smithfield%20NSW%202164" target="_blank" rel="noopener noreferrer">${icon('<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z"/><circle cx="12" cy="10" r="3"/>')}Directions</a>
    <a href="${form ? '#cta-section' : '../#cta-section'}" class="mobile-bar-main">${icon('<path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/>')}Enquire</a>`;
  document.body.appendChild(bar);

  // Show it once the visitor scrolls, and hide it while the contact form is on screen
  let formVisible = false;
  const update = () => {
    const show = window.scrollY > 300 && !formVisible;
    bar.classList.toggle('visible', show);
    bar.inert = !show;
  };
  if (form) new IntersectionObserver(([entry]) => { formVisible = entry.isIntersecting; update(); }).observe(form);
  window.addEventListener('scroll', update, { passive: true });
  update();
}

// "What's your vehicle doing?" on the home page
function initSymptomChecker() {
  const options = document.getElementById('symptomOptions');
  if (!options) return;
  const buttons = options.querySelectorAll('.symptom-btn');
  const result = document.getElementById('symptomResult');
  const learn = document.getElementById('symptomLearn');
  const message = document.getElementById('ctaMessage');
  let picked = null;
  let autoMessage = '';

  buttons.forEach(btn => btn.addEventListener('click', () => {
    picked = btn.dataset;
    buttons.forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
    document.getElementById('symptomTitle').textContent = btn.textContent;
    document.getElementById('symptomAdvice').textContent = picked.advice;
    learn.style.display = picked.link ? '' : 'none';
    learn.href = `services/#${picked.link}`;
    result.hidden = false;
    // On phones the answer opens below the buttons, so bring it into view
    result.scrollIntoView({ block: 'nearest' });
  }));

  // Fill in the contact form, without replacing anything the visitor typed
  document.getElementById('symptomBook').addEventListener('click', () => {
    if (!picked) return;
    selectCtaService(picked.service);
    if (message && (!message.value.trim() || message.value === autoMessage)) {
      message.value = picked.message;
      autoMessage = picked.message;
      message.dispatchEvent(new Event('input'));
    }
  });
}

function selectCtaService(name) {
  const select = document.getElementById('ctaService');
  if (!select || ![...select.options].some(o => o.value === name)) return;
  select.value = name;
  select.dispatchEvent(new Event('input'));
}

// Buttons on the Services page link here with ?service=..., so choose it on the form
function initServiceFromLink() {
  const name = new URLSearchParams(window.location.search).get('service');
  if (name) selectCtaService(name);
}

// Services page: highlight the jump menu link for the section on screen
function initServiceNav() {
  const nav = document.getElementById('serviceNav');
  if (!nav) return;
  const list = nav.querySelector('.service-nav-list');
  const links = [...list.querySelectorAll('a')];
  const sections = links.map(a => document.querySelector(a.getAttribute('href')));
  let current = null;
  let timer;

  const update = () => {
    const line = nav.getBoundingClientRect().bottom + window.innerHeight * 0.25;
    let active = null;
    sections.forEach((s, i) => {
      const box = s.getBoundingClientRect();
      if (box.top <= line && box.bottom > line) active = links[i];
    });
    if (active === current) return;
    current = active;
    links.forEach(a => {
      if (a === active) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
  };
  // On phones the menu scrolls sideways, so keep the active link in view. This waits for the
  // page to stop, because moving the menu mid-scroll can cut the page's own scroll short.
  const centre = () => {
    if (current) list.scrollTo({ left: current.offsetLeft - (list.clientWidth - current.offsetWidth) / 2 });
  };
  window.addEventListener('scroll', () => {
    update();
    clearTimeout(timer);
    timer = setTimeout(centre, 200);
  }, { passive: true });
  window.addEventListener('resize', update);
  update();
}

// CTA Form

const ctaForm = document.getElementById('ctaContactForm');
const ctaSubmitBtn = document.getElementById('ctaSubmitBtn');
const ctaSpinner = document.getElementById('ctaSpinner');
const ctaBtnText = document.getElementById('ctaBtnText');
const ctaBtnIcon = document.getElementById('ctaBtnIcon');
const ctaSuccessMsg = document.getElementById('ctaSuccessMsg');

const ctaValidations = [
  ['ctaFirstName', 'ctaf-firstName', v => v.trim().length > 0],
  ['ctaLastName',  'ctaf-lastName',  v => v.trim().length > 0],
  ['ctaEmail',     'ctaf-email',     v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim())],
  ['ctaPhone',     'ctaf-phone',     v => v.replace(/\D/g, '').length >= 8],
  ['ctaService',   'ctaf-service',   v => v !== ''],
  ['ctaRego',      'ctaf-rego',      v => v.trim().length > 0],
  ['ctaMessage',   'ctaf-message',   v => v.trim().length > 0],
];

function ctaValidateField(inputId, wrapperId, fn) {
  const input = document.getElementById(inputId);
  const wrapper = document.getElementById(wrapperId);
  const valid = fn(input.value);
  wrapper.classList.toggle('has-error', !valid);
  return valid;
}

// Rego: letters and numbers only, max 6. Done here rather than with maxlength so
// that pasting "ABC 123" gives ABC123 instead of being cut off at "ABC 12".
const ctaRego = document.getElementById('ctaRego');
if (ctaRego) {
  ctaRego.addEventListener('input', () => {
    const clean = v => v.replace(/[^a-z0-9]/gi, '').toUpperCase();
    const value = clean(ctaRego.value).slice(0, 6);
    if (value === ctaRego.value) return;
    const caret = clean(ctaRego.value.slice(0, ctaRego.selectionStart)).length;
    ctaRego.value = value;
    ctaRego.setSelectionRange(caret, caret);
  });
}

ctaValidations.forEach(([inputId, wrapperId, fn]) => {
  const el = document.getElementById(inputId);
  if (!el) return;
  el.addEventListener('blur', () => ctaValidateField(inputId, wrapperId, fn));
  el.addEventListener('input', () => {
    if (document.getElementById(wrapperId).classList.contains('has-error')) {
      ctaValidateField(inputId, wrapperId, fn);
    }
  });
});

// Only the home page has this form
if (ctaForm) ctaForm.addEventListener('submit', async function(e) {
  e.preventDefault();

  const allValid = ctaValidations
    .map(([id, wid, fn]) => ctaValidateField(id, wid, fn))
    .every(Boolean);

  if (!allValid) return;

  ctaSubmitBtn.disabled = true;
  ctaSpinner.style.display = 'block';
  ctaBtnText.textContent = 'Sending…';
  ctaBtnIcon.style.display = 'none';
  ctaSuccessMsg.classList.remove('visible');

  try {
    const response = await fetch(ctaForm.action, {
      method: 'POST',
      body: new FormData(ctaForm),
      headers: { 'Accept': 'application/json' },
    });

    if (response.ok) {
      ctaForm.reset();
      ctaSuccessMsg.classList.add('visible');
      ctaSuccessMsg.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } else {
      alert('Something went wrong. Please try again or contact us directly.');
    }
  } catch {
    alert('Unable to send. Please check your connection and try again.');
  } finally {
    ctaSubmitBtn.disabled = false;
    ctaSpinner.style.display = 'none';
    ctaBtnText.textContent = 'Send Message';
    ctaBtnIcon.style.display = '';
  }
});