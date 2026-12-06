/**
 * SparkFinder Labs - Google Apps Script
 * Form Handler for Contact Form Submissions
 *
 * This script is NOT called by the website directly. The site posts to a
 * Cloudflare Worker (see worker/), which checks Turnstile, rate-limits, and
 * then forwards the inquiry here with a shared secret. Anything that arrives
 * without that secret is rejected, so posting straight to the /exec URL does
 * nothing.
 *
 * SETUP (Project Settings > Script Properties):
 *   SHARED_SECRET   - same value as the Worker's SHARED_SECRET secret (required)
 *   NOTIFICATION_EMAIL - inbox to alert (optional; primary address, not an alias)
 *   SPREADSHEET_ID  - ID of the Google Sheet (from its URL) (required unless
 *                     set in the constant below)
 *
 * Never put the secret in this file: the repository is public.
 */

// ===================================
// CONFIGURATION
// ===================================

// Your email address to receive notifications
// Fallback only. Set the NOTIFICATION_EMAIL script property to the inbox that
// should be alerted. Use the account's primary address, not an alias of it:
// Gmail keeps mail you send to your own alias out of the inbox.
const NOTIFICATION_EMAIL = 'hello@sparkfinderlabs.com';

// Fallback only. Prefer the SPREADSHEET_ID script property.
const SPREADSHEET_ID = 'YOUR_SPREADSHEET_ID';

// The name of the sheet tab to write to
const SHEET_NAME = 'Form Submissions';

// Tab that records rejected posts (no email is sent for these)
const REJECTED_SHEET_NAME = 'Rejected';

// Must match the <option> values in contact.html and the list in the Worker
const INQUIRY_TYPES = [
  'AI Training',
  'Neurodiversity Talk',
  'Team Workshop',
  'Executive Coaching',
  'Something Else'
];

const LIMITS = { name: 100, email: 254, company: 150, message: 5000 };

// Safety caps. Past the email cap, inquiries are still saved to the sheet.
const MAX_EMAILS_PER_HOUR = 20;
const MAX_REJECTED_ROWS_PER_HOUR = 30;

const EMAIL_PATTERN = /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/;

// ===================================
// MAIN HANDLER
// ===================================

/**
 * Handles POST requests forwarded by the Cloudflare Worker
 */
function doPost(e) {
  let raw = '';
  try {
    raw = (e && e.postData && e.postData.contents) || '';
    if (raw.length > 20000) {
      return reject('too-large', raw);
    }

    let data;
    try {
      data = JSON.parse(raw);
    } catch (parseError) {
      return reject('bad-json', raw);
    }
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return reject('bad-json', raw);
    }

    if (!hasValidSecret(data.secret)) {
      return reject('bad-secret', raw);
    }
    delete data.secret;

    const result = validateSubmission(data);
    if (!result.ok) {
      return reject(result.reason, raw);
    }
    const submission = result.submission;

    const lock = LockService.getScriptLock();
    lock.waitLock(20000);
    let emailState;
    try {
      emailState = reserveEmailSlot();
      writeToSheet(submission, emailState === 'send' ? '' : 'Email not sent (hourly cap)');
    } finally {
      lock.releaseLock();
    }

    if (emailState === 'send') {
      sendNotificationEmail(submission);
    } else if (emailState === 'cap-just-hit') {
      sendCapAlert();
    }

    return jsonResponse({ status: 'success' });

  } catch (error) {
    console.error('Error processing form submission:', error);
    return jsonResponse({ status: 'error' });
  }
}

/**
 * Handles GET requests
 */
function doGet(e) {
  return jsonResponse({ status: 'ok' });
}

function jsonResponse(body) {
  return ContentService
    .createTextOutput(JSON.stringify(body))
    .setMimeType(ContentService.MimeType.JSON);
}

// ===================================
// VALIDATION
// ===================================

function hasValidSecret(provided) {
  const expected = PropertiesService.getScriptProperties().getProperty('SHARED_SECRET');
  if (!expected || expected.length < 24) {
    // Not configured: refuse everything rather than accept everything.
    console.error('SHARED_SECRET script property is missing or too short.');
    return false;
  }
  if (typeof provided !== 'string' || provided.length !== expected.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < expected.length; i++) {
    diff |= expected.charCodeAt(i) ^ provided.charCodeAt(i);
  }
  return diff === 0;
}

function validateSubmission(data) {
  const text = function (value) {
    return typeof value === 'string' ? value.trim() : '';
  };

  // Honeypot: real visitors never see or fill this field.
  if (text(data.website)) {
    return { ok: false, reason: 'honeypot' };
  }

  const submission = {
    name: text(data.name),
    email: text(data.email),
    company: text(data.company),
    inquiry_type: text(data.inquiry_type),
    message: text(data.message)
  };

  if (!submission.name || submission.name.length > LIMITS.name) {
    return { ok: false, reason: 'invalid-name' };
  }
  if (!submission.email || submission.email.length > LIMITS.email ||
      !EMAIL_PATTERN.test(submission.email)) {
    return { ok: false, reason: 'invalid-email' };
  }
  if (submission.company.length > LIMITS.company) {
    return { ok: false, reason: 'invalid-company' };
  }
  if (INQUIRY_TYPES.indexOf(submission.inquiry_type) === -1) {
    return { ok: false, reason: 'invalid-inquiry-type' };
  }
  if (!submission.message || submission.message.length > LIMITS.message) {
    return { ok: false, reason: 'invalid-message' };
  }

  return { ok: true, submission: submission };
}

// ===================================
// RATE CAPS
// ===================================

/**
 * Counts an event in the current clock hour and returns the new total.
 * Call while holding the script lock.
 */
function bumpHourlyCounter(name) {
  const cache = CacheService.getScriptCache();
  const key = name + ':' + Utilities.formatDate(new Date(), 'Etc/UTC', 'yyyyMMddHH');
  const count = (parseInt(cache.get(key), 10) || 0) + 1;
  cache.put(key, String(count), 3900);
  return count;
}

/**
 * Returns 'send', 'cap-just-hit' (first one over the cap), or 'capped'.
 */
function reserveEmailSlot() {
  const count = bumpHourlyCounter('emails');
  if (count <= MAX_EMAILS_PER_HOUR) return 'send';
  if (count === MAX_EMAILS_PER_HOUR + 1) return 'cap-just-hit';
  return 'capped';
}

// ===================================
// SPREADSHEET FUNCTIONS
// ===================================

function getSpreadsheet() {
  const id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID') || SPREADSHEET_ID;
  return SpreadsheetApp.openById(id);
}

function getOrCreateSheet(name, headers) {
  const spreadsheet = getSpreadsheet();
  let sheet = spreadsheet.getSheetByName(name);
  if (!sheet) {
    sheet = spreadsheet.insertSheet(name);
    sheet.appendRow(headers);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

/**
 * Stops Sheets from running a submitted value as a formula.
 * A leading apostrophe makes the cell plain text.
 */
function safeCell(value) {
  const str = String(value === null || value === undefined ? '' : value);
  return /^[=+\-@\t\r\n]/.test(str) ? "'" + str : str;
}

/**
 * Writes a validated inquiry to the Google Sheet
 */
function writeToSheet(submission, note) {
  const sheet = getOrCreateSheet(SHEET_NAME, [
    'Timestamp', 'Name', 'Email', 'Company', 'Inquiry Type', 'Message', 'Note'
  ]);

  sheet.appendRow([
    new Date().toISOString(),
    safeCell(submission.name),
    safeCell(submission.email),
    safeCell(submission.company),
    safeCell(submission.inquiry_type),
    safeCell(submission.message),
    safeCell(note || '')
  ]);
}

/**
 * Records a rejected post (capped per hour) and returns a generic error.
 */
function reject(reason, raw) {
  try {
    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      if (bumpHourlyCounter('rejected') <= MAX_REJECTED_ROWS_PER_HOUR) {
        const sheet = getOrCreateSheet(REJECTED_SHEET_NAME, ['Timestamp', 'Reason', 'Payload (first 500 chars)']);
        const preview = String(raw || '').replace(/"secret"\s*:\s*"[^"]*"/g, '"secret":"[removed]"').slice(0, 500);
        sheet.appendRow([new Date().toISOString(), reason, safeCell(preview)]);
      }
    } finally {
      lock.releaseLock();
    }
  } catch (logError) {
    console.error('Could not record rejected post:', logError);
  }
  return jsonResponse({ status: 'error' });
}

// ===================================
// EMAIL FUNCTIONS
// ===================================

/**
 * Sends email notification for a validated inquiry
 */
function getNotificationEmail() {
  return PropertiesService.getScriptProperties().getProperty('NOTIFICATION_EMAIL') || NOTIFICATION_EMAIL;
}

function sendNotificationEmail(submission) {
  const subject = `New Contact Form Submission - ${submission.inquiry_type}`;

  const htmlBody = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <div style="background-color: #1a365d; color: white; padding: 20px; text-align: center;">
        <h1 style="margin: 0; font-size: 24px;">SparkFinder Labs</h1>
        <p style="margin: 10px 0 0; opacity: 0.9;">New Contact Form Submission</p>
      </div>

      <div style="padding: 30px; background-color: #f8fafc;">
        <table style="width: 100%; border-collapse: collapse;">
          <tr>
            <td style="padding: 10px 0; border-bottom: 1px solid #e2e8f0; font-weight: bold; width: 120px;">Name:</td>
            <td style="padding: 10px 0; border-bottom: 1px solid #e2e8f0;">${escapeHtml(submission.name)}</td>
          </tr>
          <tr>
            <td style="padding: 10px 0; border-bottom: 1px solid #e2e8f0; font-weight: bold;">Email:</td>
            <td style="padding: 10px 0; border-bottom: 1px solid #e2e8f0;">
              <a href="mailto:${escapeHtml(submission.email)}" style="color: #1a365d;">${escapeHtml(submission.email)}</a>
            </td>
          </tr>
          <tr>
            <td style="padding: 10px 0; border-bottom: 1px solid #e2e8f0; font-weight: bold;">Company:</td>
            <td style="padding: 10px 0; border-bottom: 1px solid #e2e8f0;">${escapeHtml(submission.company) || 'Not provided'}</td>
          </tr>
          <tr>
            <td style="padding: 10px 0; border-bottom: 1px solid #e2e8f0; font-weight: bold;">Inquiry Type:</td>
            <td style="padding: 10px 0; border-bottom: 1px solid #e2e8f0;">${escapeHtml(submission.inquiry_type)}</td>
          </tr>
        </table>

        <div style="margin-top: 20px;">
          <p style="font-weight: bold; margin-bottom: 10px;">Message:</p>
          <div style="background-color: white; padding: 15px; border-radius: 8px; border: 1px solid #e2e8f0;">
            ${escapeHtml(submission.message).replace(/\n/g, '<br>')}
          </div>
        </div>
      </div>

      <div style="padding: 20px; text-align: center; color: #64748b; font-size: 12px;">
        <p>Submitted on ${new Date().toLocaleString()}</p>
        <p>This email was automatically generated by SparkFinder Labs contact form.</p>
      </div>
    </div>
  `;

  const plainBody = `
New Contact Form Submission
===========================

Name: ${submission.name}
Email: ${submission.email}
Company: ${submission.company || 'Not provided'}
Inquiry Type: ${submission.inquiry_type}

Message:
${submission.message}

---
Submitted on ${new Date().toLocaleString()}
  `;

  GmailApp.sendEmail(getNotificationEmail(), subject, plainBody, {
    htmlBody: htmlBody,
    name: 'SparkFinder Labs Website',
    replyTo: submission.email
  });
}

/**
 * One alert when the hourly email cap is first exceeded
 */
function sendCapAlert() {
  GmailApp.sendEmail(
    getNotificationEmail(),
    'Contact form: hourly email cap reached',
    'More than ' + MAX_EMAILS_PER_HOUR + ' inquiries arrived this hour. ' +
    'New ones are still being saved to the "' + SHEET_NAME + '" tab, marked ' +
    '"Email not sent (hourly cap)". Emails resume at the top of the hour.',
    { name: 'SparkFinder Labs Website' }
  );
}

// ===================================
// UTILITY FUNCTIONS
// ===================================

/**
 * Escapes text for use inside the HTML email
 */
function escapeHtml(input) {
  if (input === null || input === undefined) {
    return '';
  }

  return String(input)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;');
}

/**
 * Test function - run this from the editor to verify setup.
 * It also triggers the permission prompt the first time.
 */
function testSetup() {
  const props = PropertiesService.getScriptProperties();
  const secret = props.getProperty('SHARED_SECRET');
  console.log('SHARED_SECRET set: ' + (secret && secret.length >= 24 ? 'YES' : 'NO (add it in Script Properties)'));

  const result = validateSubmission({
    name: 'Test User',
    email: 'test@example.com',
    company: '=HYPERLINK("http://example.com","formula test")',
    inquiry_type: 'Something Else',
    message: 'This is a test submission to verify the form handler is working correctly.'
  });

  try {
    if (!result.ok) throw new Error('Validation failed: ' + result.reason);

    writeToSheet(result.submission, 'testSetup');
    console.log('Sheet write: SUCCESS (the Company cell should show the formula as plain text)');

    sendNotificationEmail(result.submission);
    console.log('Email send: SUCCESS');

    console.log('All tests passed! Your form handler is ready.');
  } catch (error) {
    console.error('Test failed:', error);
  }
}
