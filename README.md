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

## Scheduled email
A Vercel Cron task runs every five minutes. The server checks:
- `SCHEDULE_DAY=2` for Tuesday (0 Sunday, 6 Saturday).
- `SCHEDULE_HOUR=10`, `SCHEDULE_MINUTE=0` and `SCHEDULE_TIMEZONE=Asia/Kolkata` (change timezone to your preferred IANA zone).
- `AUTO_SEND_ENABLED=false` until you have tested with a non-production recipient.

One scheduled run per local date and recipient is claimed in Neon table `scheduled_email_runs` before email is sent. Ambiguous failures are marked `needs_review` and not automatically retried to reduce duplicate email risk; verify Gmail Sent before manual intervention.

## Pre-production checklist
- Revoke the Google refresh token that was exposed and authorize a fresh one.
- Confirm dashboard authentication, Slack pagination/data, AI summary, edited Gmail draft, Gmail OAuth redirect, and encrypted token storage.
- Confirm Neon connectivity, cron authentication, selected time zone, recipient, and scheduled send using a test mailbox.
- Check the Vercel plan supports the configured cron frequency. Scheduler invocation times are best effort rather than exact.
