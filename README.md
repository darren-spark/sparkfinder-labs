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

## Form Backend Setup (Cloudflare Worker + Google Apps Script)

The contact form posts to a Cloudflare Worker, which screens out spam and forwards real inquiries to Google Apps Script. The script saves them to Google Sheets and sends an email notification.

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
6. Open Project Settings (gear icon) → Script Properties and add:
   - `SPREADSHEET_ID`: the Sheet ID from Step 1
   - `NOTIFICATION_EMAIL`: the inbox to alert. Use the account's primary address, not an alias of it, or Gmail keeps the alerts out of the inbox.
   - `SHARED_SECRET`: a long random value (`openssl rand -hex 32`). The Worker in Step 5 gets the same value.

Never put the secret in the code. This repository is public.

### Step 3: Test the Script

1. In Apps Script, select `testSetup` from the function dropdown
2. Click "Run"
3. Grant permissions when prompted (this is safe - it's your own script)
4. Check your email and spreadsheet for the test entry

### Step 4: Deploy as Web App

1. Click "Deploy" → "New deployment"
2. Click the gear icon → "Web app"
3. Configure:
   - Execute as: "Me"
   - Who has access: "Anyone"
4. Click "Deploy"
5. Copy the Web App URL. Keep it private: it goes into the Worker as a secret, not into the site.

### Step 5: Deploy the Cloudflare Worker

The site never talks to Apps Script directly. It posts to the Worker in `worker/`, which checks the Cloudflare Turnstile token, rate-limits by visitor, validates the fields, and forwards the inquiry to Apps Script with the shared secret. Posts that reach the script without the secret are rejected and logged to the "Rejected" tab.

```bash
cd worker
npm install
npx wrangler login
npx wrangler secret put TURNSTILE_SECRET   # Turnstile widget secret key
npx wrangler secret put SHARED_SECRET      # same value as the script property
npx wrangler secret put APPS_SCRIPT_URL    # Web App URL from Step 4
npx wrangler deploy
```

`js/main.js` holds the two public values: the Worker URL (`FORM_ENDPOINT`) and the Turnstile site key (`TURNSTILE_SITE_KEY`).

To test the Worker locally, see the notes at the top of `worker/test/run.mjs`.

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

The pages are static, but the contact form has a backend, and that backend is the attack surface. Each item below is enforced by a check in `qa/security-check.mjs` or `worker/test/run.mjs`.

- **HTTPS enforced**: GitHub Pages provides the certificate
- **Backend address is private**: the Apps Script URL lives only in the Worker's secrets, never in files served to browsers
- **Shared secret**: Apps Script rejects any post that does not carry the secret the Worker adds
- **Bot check**: the Worker verifies a Cloudflare Turnstile token server-side before forwarding
- **Rate limit and origin check**: 5 posts a minute per visitor, and only from sparkfinderlabs.com
- **Server-side validation**: field lengths, email format, and inquiry type are checked in the Worker and again in Apps Script. Browser validation is a convenience only
- **Spreadsheet safety**: values that start with `=`, `+`, `-`, or `@` are stored as text so they cannot run as formulas
- **Email cap**: at most 20 notification emails an hour

### Security checks

```bash
node qa/security-check.mjs          # static checks, run before every push
node qa/security-check.mjs --live   # also probes the deployed Worker and site
cd worker && npm test               # abuse tests against a local Worker (see worker/test/run.mjs)
```

GitHub Actions (`.github/workflows/qa.yml`) runs all three on every push and pull request, and repeats the live probes every Monday.

The original form had none of these protections: the Apps Script URL was in `js/main.js`, the script accepted anything posted to it, and this section claimed otherwise. If you change the form, the Worker, or the script, update the checks in the same commit.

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
