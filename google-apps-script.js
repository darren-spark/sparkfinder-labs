/**
 * SparkFinder Labs - Google Apps Script
 * Form Handler for Contact Form Submissions
 *
 * SETUP INSTRUCTIONS:
 * 1. Go to https://script.google.com/
 * 2. Create a new project
 * 3. Replace the default Code.gs content with this code
 * 4. Update the configuration variables below
 * 5. Deploy as a Web App (see README for detailed steps)
 */

// ===================================
// CONFIGURATION - UPDATE THESE VALUES
// ===================================

// Your email address to receive notifications
const NOTIFICATION_EMAIL = 'hello@sparkfinderlabs.com';

// The ID of your Google Sheet (from the URL)
// Example: https://docs.google.com/spreadsheets/d/YOUR_SHEET_ID_HERE/edit
const SPREADSHEET_ID = 'YOUR_SPREADSHEET_ID';

// The name of the sheet tab to write to
const SHEET_NAME = 'Form Submissions';

// ===================================
// MAIN HANDLER
// ===================================

/**
 * Handles POST requests from the contact form
 */
function doPost(e) {
  try {
    // Parse the incoming JSON data
    const data = JSON.parse(e.postData.contents);

    // Write to spreadsheet
    writeToSheet(data);

    // Send email notification
    sendNotificationEmail(data);

    // Return success response
    return ContentService
      .createTextOutput(JSON.stringify({
        status: 'success',
        message: 'Form submitted successfully'
      }))
      .setMimeType(ContentService.MimeType.JSON);

  } catch (error) {
    // Log the error
    console.error('Error processing form submission:', error);

    // Return error response
    return ContentService
      .createTextOutput(JSON.stringify({
        status: 'error',
        message: error.toString()
      }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

/**
 * Handles GET requests (for testing)
 */
function doGet(e) {
  return ContentService
    .createTextOutput(JSON.stringify({
      status: 'ok',
      message: 'SparkFinder Labs Form Handler is running'
    }))
    .setMimeType(ContentService.MimeType.JSON);
}

// ===================================
// SPREADSHEET FUNCTIONS
// ===================================

/**
 * Writes form data to Google Sheet
 */
function writeToSheet(data) {
  const spreadsheet = SpreadsheetApp.openById(SPREADSHEET_ID);
  let sheet = spreadsheet.getSheetByName(SHEET_NAME);

  // Create sheet if it doesn't exist
  if (!sheet) {
    sheet = spreadsheet.insertSheet(SHEET_NAME);
    // Add headers
    sheet.appendRow([
      'Timestamp',
      'Name',
      'Email',
      'Company',
      'Inquiry Type',
      'Message'
    ]);
    // Format header row
    sheet.getRange(1, 1, 1, 6).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }

  // Sanitize data before writing
  const sanitizedData = {
    timestamp: sanitize(data.timestamp) || new Date().toISOString(),
    name: sanitize(data.name) || '',
    email: sanitize(data.email) || '',
    company: sanitize(data.company) || '',
    inquiry_type: sanitize(data.inquiry_type) || '',
    message: sanitize(data.message) || ''
  };

  // Append new row
  sheet.appendRow([
    sanitizedData.timestamp,
    sanitizedData.name,
    sanitizedData.email,
    sanitizedData.company,
    sanitizedData.inquiry_type,
    sanitizedData.message
  ]);
}

// ===================================
// EMAIL FUNCTIONS
// ===================================

/**
 * Sends email notification for new form submission
 */
function sendNotificationEmail(data) {
  const subject = `New Contact Form Submission - ${data.inquiry_type || 'General Inquiry'}`;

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
            <td style="padding: 10px 0; border-bottom: 1px solid #e2e8f0;">${sanitize(data.name)}</td>
          </tr>
          <tr>
            <td style="padding: 10px 0; border-bottom: 1px solid #e2e8f0; font-weight: bold;">Email:</td>
            <td style="padding: 10px 0; border-bottom: 1px solid #e2e8f0;">
              <a href="mailto:${sanitize(data.email)}" style="color: #1a365d;">${sanitize(data.email)}</a>
            </td>
          </tr>
          <tr>
            <td style="padding: 10px 0; border-bottom: 1px solid #e2e8f0; font-weight: bold;">Company:</td>
            <td style="padding: 10px 0; border-bottom: 1px solid #e2e8f0;">${sanitize(data.company) || 'Not provided'}</td>
          </tr>
          <tr>
            <td style="padding: 10px 0; border-bottom: 1px solid #e2e8f0; font-weight: bold;">Inquiry Type:</td>
            <td style="padding: 10px 0; border-bottom: 1px solid #e2e8f0;">${sanitize(data.inquiry_type)}</td>
          </tr>
        </table>

        <div style="margin-top: 20px;">
          <p style="font-weight: bold; margin-bottom: 10px;">Message:</p>
          <div style="background-color: white; padding: 15px; border-radius: 8px; border: 1px solid #e2e8f0;">
            ${sanitize(data.message).replace(/\n/g, '<br>')}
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

Name: ${sanitize(data.name)}
Email: ${sanitize(data.email)}
Company: ${sanitize(data.company) || 'Not provided'}
Inquiry Type: ${sanitize(data.inquiry_type)}

Message:
${sanitize(data.message)}

---
Submitted on ${new Date().toLocaleString()}
  `;

  GmailApp.sendEmail(NOTIFICATION_EMAIL, subject, plainBody, {
    htmlBody: htmlBody,
    name: 'SparkFinder Labs Website'
  });
}

// ===================================
// UTILITY FUNCTIONS
// ===================================

/**
 * Sanitizes input to prevent XSS and injection attacks
 */
function sanitize(input) {
  if (input === null || input === undefined) {
    return '';
  }

  return String(input)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .trim();
}

/**
 * Test function - run this to verify setup
 */
function testSetup() {
  const testData = {
    name: 'Test User',
    email: 'test@example.com',
    company: 'Test Company',
    inquiry_type: 'General Inquiry',
    message: 'This is a test submission to verify the form handler is working correctly.',
    timestamp: new Date().toISOString()
  };

  try {
    writeToSheet(testData);
    console.log('Sheet write: SUCCESS');

    sendNotificationEmail(testData);
    console.log('Email send: SUCCESS');

    console.log('All tests passed! Your form handler is ready.');
  } catch (error) {
    console.error('Test failed:', error);
  }
}
