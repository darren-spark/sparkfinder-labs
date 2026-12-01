/**
 * SparkFinder Labs - Main JavaScript
 * Navigation, light/dark theme, scroll reveal, and the contact form.
 */

(function () {
    'use strict';

    // Google Apps Script Web App URL that receives contact form posts
    const FORM_ENDPOINT = 'https://script.google.com/macros/s/AKfycbyIHHXtK8TDNcbMDrhCfO2ODy8Kec-KoAOixOUGb_Dnni_QGtvHuOZxTb9I4dAffNQITA/exec';

    const root = document.documentElement;

    function init() {
        setupHeader();
        setupNav();
        setupTheme();
        setupReveal();
        setupContactForm();
        setCurrentYear();
    }

    // ---------- Header ----------
    function setupHeader() {
        const header = document.getElementById('header');
        if (!header) return;
        const update = () => header.classList.toggle('is-stuck', window.scrollY > 8);
        window.addEventListener('scroll', update, { passive: true });
        update();
    }

    // ---------- Mobile nav ----------
    function setupNav() {
        const toggle = document.getElementById('nav-toggle');
        const menu = document.getElementById('nav-menu');
        if (!toggle || !menu) return;

        const close = () => {
            menu.classList.remove('is-open');
            toggle.setAttribute('aria-expanded', 'false');
        };

        toggle.addEventListener('click', () => {
            const open = menu.classList.toggle('is-open');
            toggle.setAttribute('aria-expanded', String(open));
        });

        menu.querySelectorAll('a').forEach((a) => a.addEventListener('click', close));

        document.addEventListener('click', (e) => {
            if (!menu.contains(e.target) && !toggle.contains(e.target)) close();
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') close();
        });
    }

    // ---------- Theme ----------
    function setupTheme() {
        const btn = document.getElementById('theme-toggle');
        if (!btn) return;

        btn.addEventListener('click', () => {
            const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
            const current = root.getAttribute('data-theme') || (systemDark ? 'dark' : 'light');
            const next = current === 'dark' ? 'light' : 'dark';
            root.setAttribute('data-theme', next);
            try { localStorage.setItem('theme', next); } catch (err) { /* storage blocked */ }
        });
    }

    // ---------- Scroll reveal ----------
    function setupReveal() {
        const items = document.querySelectorAll('.reveal');
        if (!items.length) return;

        if (!('IntersectionObserver' in window)) {
            items.forEach((el) => el.classList.add('is-in'));
            return;
        }

        const observer = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('is-in');
                    observer.unobserve(entry.target);
                }
            });
        }, { rootMargin: '0px 0px -8% 0px' });

        items.forEach((el) => observer.observe(el));
    }

    // ---------- Contact form ----------
    function setupContactForm() {
        const form = document.getElementById('contact-form');
        if (!form) return;

        // Buttons across the site link here with ?topic=... to pre-pick the inquiry type
        const topic = new URLSearchParams(window.location.search).get('topic');
        const select = document.getElementById('inquiry-type');
        if (topic && select) {
            const match = Array.from(select.options).find((o) => o.value === topic);
            if (match) select.value = topic;
        }

        form.addEventListener('submit', handleFormSubmit);
    }

    async function handleFormSubmit(e) {
        e.preventDefault();

        const form = e.currentTarget;
        const submitBtn = document.getElementById('submit-btn');
        const btnText = submitBtn.querySelector('.btn__text');
        const btnLoading = submitBtn.querySelector('.btn__loading');
        const status = document.getElementById('form-status');

        status.className = 'form-status';
        status.textContent = '';

        if (!validateForm(status)) return;

        // Bots fill the hidden field. Real people never see it.
        if (form.elements.website && form.elements.website.value) {
            showSuccess(status);
            form.reset();
            return;
        }

        submitBtn.disabled = true;
        btnText.style.display = 'none';
        btnLoading.style.display = 'inline-flex';

        // The backend stores name, email, company, inquiry_type, and message.
        // Team size and timing ride along at the top of the message.
        const value = (name) => (form.elements[name] ? form.elements[name].value.trim() : '');
        const extras = [];
        if (value('team_size')) extras.push('Team size: ' + value('team_size'));
        if (value('timing')) extras.push('Timing: ' + value('timing'));

        const data = {
            name: value('name'),
            email: value('email'),
            company: value('company'),
            inquiry_type: value('inquiry_type'),
            message: (extras.length ? extras.join('\n') + '\n\n' : '') + value('message'),
            timestamp: new Date().toISOString()
        };

        try {
            await fetch(FORM_ENDPOINT, {
                method: 'POST',
                mode: 'no-cors', // Required for Google Apps Script
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data)
            });

            // With no-cors the response can't be read, so a completed request counts as sent
            showSuccess(status);
            form.reset();
        } catch (error) {
            console.error('Form submission error:', error);
            showError(status, 'Something went wrong. Please try again or email hello@sparkfinderlabs.com.');
        } finally {
            submitBtn.disabled = false;
            btnText.style.display = 'inline';
            btnLoading.style.display = 'none';
        }
    }

    function validateForm(status) {
        const name = document.getElementById('name');
        const email = document.getElementById('email');
        const inquiryType = document.getElementById('inquiry-type');
        const message = document.getElementById('message');

        if (!name.value.trim()) {
            showError(status, 'Please enter your name.');
            name.focus();
            return false;
        }

        if (!email.value.trim()) {
            showError(status, 'Please enter your email address.');
            email.focus();
            return false;
        }

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email.value)) {
            showError(status, 'Please enter a valid email address.');
            email.focus();
            return false;
        }

        if (!inquiryType.value) {
            showError(status, 'Please pick what you need help with.');
            inquiryType.focus();
            return false;
        }

        if (!message.value.trim()) {
            showError(status, 'Please add a short message.');
            message.focus();
            return false;
        }

        const scriptPattern = /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/i;
        if ([name.value, email.value, message.value].some((v) => scriptPattern.test(v))) {
            showError(status, 'Please remove any HTML tags from your message.');
            return false;
        }

        return true;
    }

    function showSuccess(element) {
        element.className = 'form-status success';
        element.textContent = 'Thanks! Your message is on its way. I\'ll reply within one business day.';
    }

    function showError(element, message) {
        element.className = 'form-status error';
        element.textContent = message;
    }

    // ---------- Utilities ----------
    function setCurrentYear() {
        const el = document.getElementById('current-year');
        if (el) el.textContent = new Date().getFullYear();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
