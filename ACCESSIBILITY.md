# Accessibility

Discuss puts a comment form and a thread on other people's sites, so it should work for everyone who reads those sites, including people who use a keyboard, a screen reader, or zoom. The goal is to meet the [Web Content Accessibility Guidelines (WCAG) 2.2](https://www.w3.org/TR/WCAG22/) at level AA for the widget and the dashboard. Discuss doesn't meet that yet, and it hasn't been audited.

## What works today

- The widget is built from standard HTML. The comment form is a real `<form>`, actions such as Reply, Share, and Collapse are real `<button>` elements, and the form has a heading.
- The form fields and the action buttons show a focus ring when you move to them with the keyboard.
- Animations and transitions are switched off when your system asks for reduced motion.
- The widget has a dark colour scheme that follows the host site's dark mode when the site owner sets `darkSelector`.
- Every colour is a CSS variable, so a site owner can raise the contrast to suit their readers.
- Comment bodies are plain, semantic HTML (paragraphs, lists, quotes, and code), which screen readers handle well.

## Known gaps

- The name, email, and comment fields rely on placeholder text and have no labels. A screen reader may announce the placeholder or nothing, and the hint disappears once you start typing.
- The line beside a thread collapses it when clicked, but it can't be reached with the keyboard. The collapse button next to each comment can.
- The collapse buttons don't say whether a thread is open or closed.
- New comments, errors, and the "awaiting moderation" state aren't announced to screen readers.
- The thread isn't marked up as a list of comments, so a screen reader can't tell you how many there are or jump between them.
- The dashboard hasn't been checked for accessibility at all.

These are planned fixes, not choices. Issue #20, which moves the widget's inline styles into classes, is a good moment to fix the widget's markup too.

## Where it's tested

The widget is built for current versions of Chrome, Edge, Firefox, and Safari. Automated tests run in Chromium. There's no automated accessibility testing and no screen reader testing yet.

## Reporting a barrier

If something in Discuss gets in your way, [open an issue](https://github.com/karthikeyankc/discuss/issues/new) and say what you were trying to do, what got in the way, and which browser and assistive technology you use. A screenshot or a short recording helps, if you can share one. If you'd rather not report it in public, email the maintainer at the address on [his GitHub profile](https://github.com/karthikeyankc).
