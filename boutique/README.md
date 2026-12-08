# ANA Fashion Boutique website

This is a fast, responsive multi-page static website. The finished files are in
`dist/`.

## Website pages

- `index.html` — Home
- `about.html` — About
- `services.html` — Services
- `gallery.html` — Filterable design gallery
- `bridal.html` — Bridal wear
- `process.html` — Tailoring process
- `contact.html` — Contact, appointments and FAQ

## Edit the content

- Business details, services, gallery entries and FAQ answers: `dist/content.js`
- Page section copy and interactions: `dist/app.js`
- Colours and layout: `dist/style.css`
- Page-specific search titles and descriptions: the corresponding HTML file
- Shared page layouts and interactions: `dist/app.js`
- Brand logo: `dist/assets/ana-boutique-logo.svg`
- Gallery and hero images: `dist/assets/`

## Publish a journal article

The journal is generated from Markdown files in `blog/articles/`. No article is
published until a real Markdown file is added there. To publish with Codex, ask
it to create an article in that folder and provide the article text, author,
publication date, featured image path and alt text, and any preferred SEO title,
meta description or canonical URL. Codex can then run this command to regenerate
the listing, article page and sitemap:

```sh
node scripts/build-blog.mjs
```

Use the filename as the URL slug, for example `custom-blouse-fit.md` becomes
`/blog/custom-blouse-fit`. Each article begins with metadata like this:

```markdown
---
title: "Article title"
description: "Short description shown on the blog card."
published: 2026-12-08
author: "Author name"
featuredImage: "/assets/your-featured-image.jpg"
imageAlt: "A concise description of the photograph."
seoTitle: "Optional search title"
metaDescription: "Optional search description"
canonical: "https://www.anafashionboutique.com/blog/custom-blouse-fit"
---

Write the article in Markdown. Use `##` for section headings, `-` for lists,
`> ` for quotations, and standard Markdown links.
```

The SEO title, meta description and canonical URL are optional; sensible values
are generated when omitted. The Vercel build command pre-renders the existing
site pages, generates article pages and updates `dist/sitemap.xml` on every
deployment.

The current fashion photographs are licensed sample images and are labelled as
inspiration throughout the site. Replace them with ANA Fashion Boutique's own
photographs before publishing.

## Preview locally

From this folder, run:

```sh
python3 -m http.server 4173 --directory dist
```

Then open `http://127.0.0.1:4173`.

## Appointment form

The form validates the visitor's entries and prepares a WhatsApp message. The
visitor must review and send that message in WhatsApp. The site never displays a
successful submission or claims an appointment is confirmed.

If you later want enquiries stored automatically or sent by email, connect the
form to a form service or backend and add the service's privacy/spam settings.
