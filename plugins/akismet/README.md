# Akismet

The official Akismet plugin for Discuss. It checks every new and edited comment with [Akismet](https://akismet.com) before the comment is saved.

- A comment Akismet calls spam goes to the dashboard's Spam view, out of the thread, and nobody is emailed about it.
- Marking a comment as spam, or taking one out of spam, is reported back to Akismet, so it learns from your decisions.
- If Akismet can't be reached, or the key is wrong, comments wait for review instead of being published unchecked.
- Your own comments, posted while you're signed in to the dashboard, are never checked.

## Setting it up

1. Get an API key from [akismet.com](https://akismet.com). Akismet's own terms decide whether your site needs a paid plan.
2. Make sure Discuss has `ENCRYPTION_KEY` set, so the key can be stored encrypted.
3. In the dashboard, open the site's settings, then Plugins, and install Akismet.
4. Enter the API key, tick On for this site, and save.

To try it, post a comment with the name `akismet-guaranteed-spam` from a browser that isn't signed in to the dashboard. Akismet always calls that one spam, so it lands in the Spam view. Turn on Test mode while you try things, so Akismet doesn't learn from your test comments.

## Privacy

Akismet is run by Automattic. For each comment, the plugin sends the commenter's name, email, IP address, browser, and referrer, the comment itself, and the page's address. Say so in your site's privacy policy.

Discuss keeps the IP address, browser, and referrer with a comment only while a moderator might still need them for Akismet. They're deleted once the comment is published or deleted, after 30 days, or when you uninstall Akismet.

## Settings

| Setting | What it does |
|---|---|
| Akismet API key | Required. Stored encrypted and never shown again. Leave it blank when saving to keep the saved key. |
| Test mode | Marks every call as a test, so Akismet doesn't learn from it. |
