/**
 * SparkFinder Labs - Main JavaScript
 * Handles navigation, smooth scroll, form submission, and UI interactions
 */

(function() {
    'use strict';

    // ===================================
    // DOM Elements
    // ===================================
    const header = document.getElementById('header');
    const navToggle = document.getElementById('nav-toggle');
    const navMenu = document.getElementById('nav-menu');
    const navLinks = document.querySelectorAll('.nav__link');
    const contactForm = document.getElementById('contact-form');
    const currentYearEl = document.getElementById('current-year');

    // ===================================
    // Configuration
    // ===================================

    // Replace this with your Google Apps Script Web App URL after deployment
    const FORM_ENDPOINT = 'https://script.google.com/macros/s/AKfycbyIHHXtK8TDNcbMDrhCfO2ODy8Kec-KoAOixOUGb_Dnni_QGtvHuOZxTb9I4dAffNQITA/exec';

    // ===================================
    // Initialization
    // ===================================
    function init() {
        setupNavigation();
        setupSmoothScroll();
        setupHeaderScroll();
        setupContactForm();
        setCurrentYear();

        // Hide nav logo initially on homepage (hero logo is visible)
        const heroLogo = document.getElementById('hero-logo');
        const navLogo = document.querySelector('.nav__logo-img');
        if (heroLogo && navLogo) {
            navLogo.classList.add('hidden');
        }
    }

    // ===================================
    // Navigation
    // ===================================
    function setupNavigation() {
        if (navToggle && navMenu) {
            navToggle.addEventListener('click', toggleMobileMenu);

            // Close menu when clicking a nav link
            navLinks.forEach(link => {
                link.addEventListener('click', () => {
                    closeMobileMenu();
                });
            });

            // Close menu when clicking outside
            document.addEventListener('click', (e) => {
                if (navMenu.classList.contains('active') &&
                    !navMenu.contains(e.target) &&
                    !navToggle.contains(e.target)) {
                    closeMobileMenu();
                }
            });

            // Close menu on escape key
            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape' && navMenu.classList.contains('active')) {
                    closeMobileMenu();
                }
            });
        }
    }

    function toggleMobileMenu() {
        navMenu.classList.toggle('active');
        navToggle.classList.toggle('active');
        document.body.style.overflow = navMenu.classList.contains('active') ? 'hidden' : '';
    }

    function closeMobileMenu() {
        navMenu.classList.remove('active');
        navToggle.classList.remove('active');
        document.body.style.overflow = '';
    }

    // ===================================
    // Smooth Scroll
    // ===================================
    function setupSmoothScroll() {
        document.querySelectorAll('a[href^="#"]').forEach(anchor => {
            anchor.addEventListener('click', function(e) {
                const href = this.getAttribute('href');

                // Skip if it's just "#" or empty
                if (href === '#' || href === '') return;

                const target = document.querySelector(href);
                if (target) {
                    e.preventDefault();

                    const headerOffset = header ? header.offsetHeight : 80;
                    const elementPosition = target.getBoundingClientRect().top;
                    const offsetPosition = elementPosition + window.pageYOffset - headerOffset;

                    window.scrollTo({
                        top: offsetPosition,
                        behavior: 'smooth'
                    });
                }
            });
        });
    }

    // ===================================
    // Header Scroll Effect
    // ===================================
    function setupHeaderScroll() {
        if (!header || header.classList.contains('header--solid')) return;

        const heroLogo = document.getElementById('hero-logo');
        const navLogo = document.querySelector('.nav__logo-img');
        const heroSection = document.getElementById('hero');

        let ticking = false;

        function updateHeader() {
            const scrollY = window.scrollY;
            const heroHeight = heroSection ? heroSection.offsetHeight : 600;
            const triggerPoint = heroHeight * 0.4; // Logo starts transitioning at 40% of hero height

            // Header background
            if (scrollY > 50) {
                header.classList.add('header--scrolled');
            } else {
                header.classList.remove('header--scrolled');
            }

            // Logo transition - hero logo fades out, nav logo fades in
            if (heroLogo && navLogo) {
                if (scrollY > triggerPoint) {
                    navLogo.classList.remove('hidden');
                } else {
                    navLogo.classList.add('hidden');
                }

                // Scale and fade the hero logo as user scrolls
                const progress = Math.min(scrollY / triggerPoint, 1);
                const scale = 1 - (progress * 0.3); // Scale from 1 to 0.7
                const opacity = 1 - progress;
                heroLogo.style.transform = `scale(${scale})`;
                heroLogo.style.opacity = opacity;
            }

            ticking = false;
        }

        window.addEventListener('scroll', () => {
            if (!ticking) {
                window.requestAnimationFrame(updateHeader);
                ticking = true;
            }
        }, { passive: true });

        // Initial check
        updateHeader();
    }

    // ===================================
    // Contact Form
    // ===================================
    function setupContactForm() {
        if (!contactForm) return;

        contactForm.addEventListener('submit', handleFormSubmit);
    }

    async function handleFormSubmit(e) {
        e.preventDefault();

        const submitBtn = document.getElementById('submit-btn');
        const btnText = submitBtn.querySelector('.btn__text');
        const btnLoading = submitBtn.querySelector('.btn__loading');
        const formStatus = document.getElementById('form-status');

        // Clear previous status
        formStatus.className = 'form-status';
        formStatus.textContent = '';

        // Validate form
        if (!validateForm()) {
            return;
        }

        // Show loading state
        submitBtn.disabled = true;
        btnText.style.display = 'none';
        btnLoading.style.display = 'inline-flex';

        // Collect form data
        const formData = new FormData(contactForm);
        const data = {};
        formData.forEach((value, key) => {
            data[key] = value;
        });

        // Add timestamp
        data.timestamp = new Date().toISOString();

        try {
            // Check if endpoint is configured
            if (FORM_ENDPOINT === 'YOUR_GOOGLE_APPS_SCRIPT_URL') {
                // Demo mode - simulate success
                await simulateFormSubmission();
                showSuccess(formStatus);
                contactForm.reset();
            } else {
                // Production mode - submit to Google Apps Script
                const response = await fetch(FORM_ENDPOINT, {
                    method: 'POST',
                    mode: 'no-cors', // Required for Google Apps Script
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify(data)
                });

                // With no-cors, we can't read the response, so we assume success
                showSuccess(formStatus);
                contactForm.reset();
            }
        } catch (error) {
            console.error('Form submission error:', error);
            showError(formStatus, 'Something went wrong. Please try again or email us directly.');
        } finally {
            // Reset button state
            submitBtn.disabled = false;
            btnText.style.display = 'inline';
            btnLoading.style.display = 'none';
        }
    }

    function validateForm() {
        const name = document.getElementById('name');
        const email = document.getElementById('email');
        const inquiryType = document.getElementById('inquiry-type');
        const message = document.getElementById('message');
        const formStatus = document.getElementById('form-status');

        // Check required fields
        if (!name.value.trim()) {
            showError(formStatus, 'Please enter your name.');
            name.focus();
            return false;
        }

        if (!email.value.trim()) {
            showError(formStatus, 'Please enter your email address.');
            email.focus();
            return false;
        }

        // Validate email format
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email.value)) {
            showError(formStatus, 'Please enter a valid email address.');
            email.focus();
            return false;
        }

        if (!inquiryType.value) {
            showError(formStatus, 'Please select an inquiry type.');
            inquiryType.focus();
            return false;
        }

        if (!message.value.trim()) {
            showError(formStatus, 'Please enter your message.');
            message.focus();
            return false;
        }

        // Basic XSS prevention - check for script tags
        const fields = [name.value, email.value, message.value];
        const scriptPattern = /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi;

        for (const field of fields) {
            if (scriptPattern.test(field)) {
                showError(formStatus, 'Invalid characters detected. Please remove any HTML tags.');
                return false;
            }
        }

        return true;
    }

    function showSuccess(element) {
        element.className = 'form-status success';
        element.textContent = 'Thank you! Your message has been sent successfully. We\'ll be in touch soon.';
    }

    function showError(element, message) {
        element.className = 'form-status error';
        element.textContent = message;
    }

    function simulateFormSubmission() {
        return new Promise(resolve => setTimeout(resolve, 1500));
    }

    // ===================================
    // Utility Functions
    // ===================================
    function setCurrentYear() {
        if (currentYearEl) {
            currentYearEl.textContent = new Date().getFullYear();
        }
    }

    // ===================================
    // Initialize on DOM Ready
    // ===================================
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

})();
