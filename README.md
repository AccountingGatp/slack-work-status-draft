# GATP Weekly Work Status Mail

Professional Slack-to-Gmail weekly reporting dashboard, with editable draft preview and optional scheduled sending.

## Urgent: rotate leaked Google token
The earlier version displayed a Gmail OAuth refresh token directly in HTML. Revoke the exposed token in the Google account, and reconnect Google securely. Do not commit or paste tokens into GitHub, tickets, or chat.

## Vercel setup
Set the variables from `.env.example` as Vercel Environment Variables. Use a strong `DASHBOARD_PASSWORD`, random `OAUTH_STATE_SECRET` and `CRON_SECRET`, Neon `DATABASE_URL`, and a `TOKEN_ENCRYPTION_KEY` containing 64 hex characters (32 random bytes). Configure the Google OAuth allowed redirect URL exactly as `https://YOUR-DOMAIN/api/auth/callback`. Use **Connect / Reconnect Gmail** in the dashboard. Its new callback stores the refresh token encrypted in Neon; it never prints tokens.

Required services: Slack bot with history permission and membership in `SLACK_CHANNEL_ID`, `OPENAI_API_KEY`, Google OAuth client ID/secret, and recipient `EMAIL_RECIPIENT`.

## Manual workflow
1. Login and generate preview from Slack messages for the previous completed Sunday–Saturday week.
2. Review and edit subject/body. The preview does not send email or save a draft.
3. Save the **edited** version to Gmail Drafts. The save button never sends email.

## Settings-driven email automation
All operational settings are managed through **Automation Settings** on the dashboard and stored in Neon (table `email_automation_settings`). Changing them does **not** require a redeploy.

- Select weekday, exact hour/minute (AM/PM), and timezone.
- Choose **Gmail draft only** or **Send email directly**.
- Set To/CC/BCC, Slack source channel, subject prefix and optional email style instructions.
- Use **Save settings**, **Run now**, **Send test email**, **Next scheduled run**, and **Delivery history**.
- New installations start with automation **disabled** and **draft** mode, even if old scheduling environment variables are configured.
- A test email requires an explicit test recipient and confirmation and contains no client report data. Do not use client addresses for tests.
- Direct-send manual runs require confirmation. Scheduled direct delivery occurs only when automation is enabled and mode is set to Send.
- One scheduled run per configured local date/timezone is claimed atomically in Neon. Failures are marked **needs_review** rather than blindly resent.

Vercel Cron wakes the application every five minutes via `/api/cron/send`. The backend reads the latest settings from Neon on each invocation. Exact dispatch is best effort, depending on cron timing. `CRON_SECRET` remains configured in Vercel; infrastructure secrets should never be exposed through the UI.

## Pre-production checklist
- Revoke the Google refresh token that was exposed and authorize a fresh one.
- Confirm dashboard authentication, Slack pagination/data, AI summary, edited Gmail draft, Gmail OAuth redirect, and encrypted token storage.
- Confirm Neon connectivity, cron authentication, selected time zone, recipient, and scheduled send using a test mailbox.
- Check the Vercel plan supports the configured cron frequency. Scheduler invocation times are best effort rather than exact.
