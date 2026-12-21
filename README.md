# Thorn Baker Group — PAYE Registration Form (Redesign)

## Why this exists

After numerous failed attempts to submit the PAYE Registration Form on the
Thorn Baker Group website — accompanied by lots of JavaScript errors showing
up in the browser console — I decided to rebuild it from scratch using proper
UI/UX design principles. The goal was simple: make it easier for the user to
actually interact with the form and complete it.

The same problem appears to affect the form under the user profile in the
dashboard — it doesn't seem to work either.

## Walkthrough

Watch the redesigned form in action — a complete submission from start to
confirmation:

<video src="https://github.com/intelij/tb-paye-form/raw/main/walkthrough.mp4" controls muted width="720"></video>

[▶ Download the walkthrough video](walkthrough.mp4)

## The idea

This redesign is offered in the hope that it inspires the group's Dev Team to
fix the current user workflow. It demonstrates what the experience could look
and feel like: a guided multi-step wizard with inline validation, auto-formatting
(NI number, sort code), draft autosave via `localStorage`, a review step before
submission, and clear feedback at every stage — all while keeping Thorn Baker's
brand (purple `#52277c`, lime `#d3d92b`, Cabin font).

## Files

- `index.html` — semantic, accessible markup
- `styles.css` — brand-led design system, fully responsive
- `app.js` — step navigation, validation, autosave, review, submission

## Running it

Open `index.html` directly, or serve the folder:

```bash
cd thornbaker
python3 -m http.server 8000
```

Then visit `http://localhost:8000`.

Note: submission is currently simulated (the payload is logged to the console)
since no working backend endpoint is available — which is part of the problem
this rebuild is trying to highlight.
