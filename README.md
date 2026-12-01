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
├── index.html              # Home page
├── ai-training.html        # AI training for researchers and teams (lead offer)
├── speaking.html           # Talks on ADHD and neurodiversity at work (lead offer)
├── workshops.html          # Team workshops (also offered)
├── coaching.html           # Executive coaching (also offered)
├── contact.html            # Contact page with the lead form
├── css/
│   └── styles.css          # All styles
├── js/
│   └── main.js             # Menu, light/dark theme, contact form
├── images/
│   ├── headshot-800.jpg    # Photo used on the home page
│   ├── headshot.jpg        # Full-size original photo
│   ├── favicon.svg         # Browser tab icon (favicon.png is the fallback)
│   ├── og.png              # Preview image for LinkedIn, Slack, and texts
│   └── logo.png            # Original logo file (the site header draws the logo in code)
├── sitemap.xml             # Page list for search engines
├── robots.txt              # Points search engines to the sitemap
├── google-apps-script.js   # Form backend code (for Google)
├── CNAME                   # Custom domain
└── README.md               # This file
```

---

## Customization Guide

### The look

The site has its own look, taken from the logo: deep navy, burnt orange, and serif headlines (Fraunces).
It stays tied to [dar.ren](https://dar.ren) through the warm paper background, Inter body text, and rounded cards.

### Changing colors

Edit the variables at the top of `css/styles.css`. Light mode is in `:root`. Dark mode is set twice
right below it (once for the toggle, once for the visitor's system setting), so change both.

```css
:root {
    --bg: #f6f4ef;      /* Page background */
    --ink: #0b1030;     /* Navy text */
    --spark: #b84a00;   /* Orange for buttons and links */
    --navy: #0b1030;    /* Dark hero and call-to-action panels */
}
```

### Changing the photo

Replace `images/headshot-800.jpg` with a portrait photo about 800 pixels wide.

### Editing content

All text is in the HTML files. The header and footer are repeated on every page,
so a change to the menu or footer needs to be made in all six files.

| What | Where |
|------|-------|
| Home headline and buttons | `index.html`, `<section class="hero">` |
| Two lead offers | `index.html`, `id="services"` |
| Also offered (workshops, coaching) | `index.html`, `id="more"` |
| Talk topics | `speaking.html`, `id="topics"` |
| Recent work list | `index.html` (`id="work"`) and `ai-training.html` |
| About Darren | `index.html`, `id="about"` |
| Common questions | `index.html`, `id="faq"` |
| Form fields | `contact.html` |

### How leads reach the form

Buttons link to `contact.html?topic=...`, which pre-picks "What do you need help with?" on the form.
The `topic` value must match an `<option value="...">` in `contact.html`.

The form also asks for group size and timing. Those two answers are added to the top of the message,
so the Google Sheet and email need no changes.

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

## Adding a Booking Link (Optional)

To let people book a call directly, add a link to your scheduling page in the side card of `contact.html`:

```html
<div>
    <h3>Book a call</h3>
    <a class="text-link" href="https://calendly.com/YOUR_USERNAME/30min">Pick a time</a>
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
2. **Enable caching**: GitHub Pages handles this automatically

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
