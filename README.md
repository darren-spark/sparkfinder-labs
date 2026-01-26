# SparkFinder Labs Website

A professional, lightweight consulting website built with pure HTML5, CSS3, and JavaScript. Designed for GitHub Pages hosting with Google Apps Script form handling.

## Quick Start

### Local Preview

1. Open `index.html` in your web browser
2. Or use a local server: `python3 -m http.server 8000` then visit `http://localhost:8000`

### Deploy to GitHub Pages

1. Create a new GitHub repository
2. Upload all files to the repository
3. Go to Settings → Pages
4. Set Source to "Deploy from a branch" and select `main` (or `master`)
5. Your site will be live at `https://yourusername.github.io/repository-name/`

---

## File Structure

```
sparkfinder-labs/
├── index.html              # Main landing page
├── contact.html            # Contact page with form
├── css/
│   └── styles.css          # All styles
├── js/
│   └── main.js             # JavaScript functionality
├── images/
│   ├── logo.png            # Your logo (add this)
│   ├── headshot.jpg        # Founder photo (add this)
│   └── icons/              # Service icons (optional)
├── google-apps-script.js   # Form backend code (for Google)
├── CNAME                   # Custom domain (edit this)
└── README.md               # This file
```

---

## Customization Guide

### Adding Your Logo

1. Save your logo as `images/logo.png`
2. Recommended size: 200x50 pixels (or similar aspect ratio)
3. Use a transparent PNG for best results

### Adding Your Headshot

1. Save your photo as `images/headshot.jpg`
2. Recommended size: 400x400 pixels (square)
3. The image will be cropped to a square in the about section

### Updating Contact Information

Edit these files to update contact details:

**index.html** (footer section):
```html
<p><a href="mailto:your-email@example.com">your-email@example.com</a></p>
<p><a href="tel:+15551234567">(555) 123-4567</a></p>
```

**contact.html** (contact info section):
```html
<a href="mailto:your-email@example.com">your-email@example.com</a>
<a href="tel:+15551234567">(555) 123-4567</a>
```

### Updating Social Media Links

Find the social media section in the footer of both `index.html` and `contact.html`:
```html
<a href="https://linkedin.com/in/your-profile" class="social-link" aria-label="LinkedIn">
<a href="https://twitter.com/your-handle" class="social-link" aria-label="Twitter">
```

### Changing Colors

Edit `css/styles.css` and modify the CSS variables at the top:

```css
:root {
    --color-primary: #1a365d;      /* Navy blue - main brand color */
    --color-accent: #d97706;       /* Gold/amber - buttons, highlights */
    --color-text: #1e293b;         /* Dark charcoal - body text */
}
```

### Editing Content

All text content is in the HTML files. Key sections:

| Section | Location | What to Edit |
|---------|----------|--------------|
| Hero headline | `index.html` line ~35 | Main tagline |
| About text | `index.html` line ~50-70 | Company description, credentials |
| Services | `index.html` line ~90-140 | Service offerings |
| Metrics | `index.html` line ~200 | Results numbers |
| Testimonial | `index.html` line ~215 | Client quote |

---

## Form Backend Setup (Google Apps Script)

The contact form sends submissions to Google Sheets and sends email notifications using Google Apps Script.

### Step 1: Create a Google Sheet

1. Go to [Google Sheets](https://sheets.google.com)
2. Create a new blank spreadsheet
3. Name it "SparkFinder Labs - Contact Form"
4. Copy the Sheet ID from the URL:
   ```
   https://docs.google.com/spreadsheets/d/COPY_THIS_PART/edit
   ```

### Step 2: Create the Apps Script

1. Go to [Google Apps Script](https://script.google.com)
2. Click "New project"
3. Name the project "SparkFinder Labs Form Handler"
4. Delete the default code in `Code.gs`
5. Copy the entire contents of `google-apps-script.js` and paste it
6. Update the configuration at the top:
   ```javascript
   const NOTIFICATION_EMAIL = 'your-email@example.com';
   const SPREADSHEET_ID = 'your-sheet-id-from-step-1';
   ```

### Step 3: Test the Script

1. In Apps Script, select `testSetup` from the function dropdown
2. Click "Run"
3. Grant permissions when prompted (this is safe - it's your own script)
4. Check your email and spreadsheet for the test entry

### Step 4: Deploy as Web App

1. Click "Deploy" → "New deployment"
2. Click the gear icon → "Web app"
3. Configure:
   - Description: "Contact Form Handler v1"
   - Execute as: "Me"
   - Who has access: "Anyone"
4. Click "Deploy"
5. Copy the Web App URL

### Step 5: Connect to Website

1. Open `js/main.js`
2. Find this line near the top:
   ```javascript
   const FORM_ENDPOINT = 'YOUR_GOOGLE_APPS_SCRIPT_URL';
   ```
3. Replace with your Web App URL:
   ```javascript
   const FORM_ENDPOINT = 'https://script.google.com/macros/s/YOUR_ID/exec';
   ```

### Testing the Form

1. Open your website
2. Go to the Contact page
3. Fill out and submit the form
4. Check your email and Google Sheet for the submission

---

## Custom Domain Setup

### Step 1: Configure CNAME File

1. Open the `CNAME` file
2. Replace the contents with your domain:
   ```
   www.sparkfinderlabs.com
   ```
   Or for apex domain:
   ```
   sparkfinderlabs.com
   ```

### Step 2: Configure DNS

Add these records at your domain registrar:

**For www subdomain:**
| Type | Name | Value |
|------|------|-------|
| CNAME | www | yourusername.github.io |

**For apex domain (sparkfinderlabs.com):**
| Type | Name | Value |
|------|------|-------|
| A | @ | 185.199.108.153 |
| A | @ | 185.199.109.153 |
| A | @ | 185.199.110.153 |
| A | @ | 185.199.111.153 |

### Step 3: Enable HTTPS

1. Go to your repository Settings → Pages
2. Wait for DNS to propagate (can take up to 24 hours)
3. Check "Enforce HTTPS" once available

---

## Adding a Calendly Widget (Optional)

To add scheduling functionality:

1. Sign up at [Calendly](https://calendly.com)
2. Set up your availability
3. Get your embed code
4. In `contact.html`, replace the schedule-card section:

```html
<div class="schedule-card">
    <h3>Schedule a Call</h3>
    <!-- Calendly inline widget begin -->
    <div class="calendly-inline-widget"
         data-url="https://calendly.com/YOUR_USERNAME/30min"
         style="min-width:320px;height:630px;">
    </div>
    <script src="https://assets.calendly.com/assets/external/widget.js" async></script>
    <!-- Calendly inline widget end -->
</div>
```

---

## Security Features

This website is designed with security in mind:

- **No server-side code**: Static sites have no server attack vectors
- **HTTPS enforced**: GitHub Pages provides free SSL certificates
- **Form validation**: Client-side validation prevents common issues
- **Input sanitization**: Google Apps Script sanitizes all inputs
- **No exposed API keys**: Form endpoint is a public URL by design

---

## Performance Tips

The site is already optimized, but you can further improve:

1. **Compress images**: Use tools like [TinyPNG](https://tinypng.com)
2. **Add a favicon**: Save as `favicon.ico` in the root folder
3. **Enable caching**: GitHub Pages handles this automatically

---

## Browser Support

Tested and working in:
- Chrome 90+
- Firefox 88+
- Safari 14+
- Edge 90+
- Mobile Safari (iOS 14+)
- Chrome Mobile (Android)

---

## Troubleshooting

### Form not submitting?
1. Check browser console for errors (F12 → Console)
2. Verify the Apps Script is deployed and URL is correct
3. Ensure Apps Script permissions are granted

### Styles not loading?
1. Make sure file paths are correct
2. Clear browser cache (Ctrl+Shift+R)

### Custom domain not working?
1. DNS changes can take 24-48 hours
2. Verify CNAME file has no extra spaces/lines
3. Check DNS records are correct

### Images not showing?
1. Verify files exist in the `images/` folder
2. Check file names match exactly (case-sensitive)
3. Use web-safe formats (PNG, JPG, WebP)

---

## Need Help?

For questions about:
- **Website edits**: Check this README first
- **GitHub Pages**: See [GitHub Pages documentation](https://docs.github.com/en/pages)
- **Google Apps Script**: See [Apps Script documentation](https://developers.google.com/apps-script)

---

## License

This website was created for SparkFinder Labs. All rights reserved.
