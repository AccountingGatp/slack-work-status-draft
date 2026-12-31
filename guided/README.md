# Guided reports

Run `npm start` and open `/guided/` on the application host. Sign in with the dashboard password. The original dashboard and cron retain their own behavior, including any existing scheduled sends. This separate page never sends email. It has no scheduled preparation or saved work in progress. Leaving the page clears input.

The protected route in server.js loads this module on demand. It reuses the existing settings, password guard, mail encoder and Gmail client. No new tables, changes to OAuth or required dependencies. The saved Slack channel, timezone and initial recipients come from Automation Settings. Verify the channel ID and recipients for your client. Changing the client name does not switch channels.

Slack modes read text from channel history and replies. The parent search begins 30 days before the default reporting week and can be extended manually. Very old threads outside that window, inaccessible history and file contents are excluded. Slack IDs may appear in source evidence. Check names and facts against Slack. If the bot cannot read channel replies, an authorized Slack token with the appropriate channel history scope and membership may be provided via the optional server variable GUIDED_SLACK_TOKEN for this page only. Access failures stop extraction. For rate limits or function timeouts use shorter ranges or manual entry.

OpenAI receives selected Slack text including thread context for extraction. Review questions and edit suggestions before composition. Only approved report inputs go to the second OpenAI request. Drafts are plain text, including report URLs. Check Gmail before retrying a save after a connection interruption.

Run `node --test` to check boundaries and mocked integrations. To remove this feature, revert the single feature commit, including the guarded route and both guided directories.
