// Public legal pages: `GET /legal/privacy` and `GET /legal/terms`. These URLs go in the app (Settings,
// sign-up, Legend Pass offer) and in App Store Connect / Google Play Console.
// Who publishes the app is set on the server, never hard-coded: LEGAL_PUBLISHER_NAME,
// LEGAL_PUBLISHER_ADDRESS (optional), LEGAL_CONTACT_EMAIL. A missing name or email renders as a visible "[to fill]".
// Keep these texts in line with what the code actually does (docs/legal/STORE_DATA_DISCLOSURES.md).

export const LEGAL_UPDATED = '2026-11-19';

export interface LegalEnv {
  LEGAL_PUBLISHER_NAME?: string;
  LEGAL_PUBLISHER_ADDRESS?: string;
  LEGAL_CONTACT_EMAIL?: string;
}

interface Publisher {
  name: string;
  /** Name, then the postal address when one is set: "H2OCorp" or "H2OCorp, 1 rue X, Paris". */
  identity: string;
  email: string;
}

const escapeHtml = (value: string) =>
  value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

function publisherOf(env: LegalEnv): Publisher {
  const pick = (value: string | undefined, label: string) => escapeHtml(value?.trim() || `[to fill: ${label}]`);
  const name = pick(env.LEGAL_PUBLISHER_NAME, 'publisher name');
  const address = env.LEGAL_PUBLISHER_ADDRESS?.trim();
  return {
    name,
    identity: address ? `${name}, ${escapeHtml(address)}` : name,
    email: pick(env.LEGAL_CONTACT_EMAIL, 'contact email'),
  };
}

function page(title: string, body: string): string {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · Tatakae</title>
<style>
:root{color-scheme:light dark;--bg:#ffffff;--fg:#14182a;--muted:#5a6177;--line:#dfe3ee;--accent:#2d5bd7}
@media (prefers-color-scheme:dark){:root{--bg:#050b1a;--fg:#e8ecf7;--muted:#9aa3bd;--line:#1d2742;--accent:#7fa2ff}}
body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif}
main{max-width:760px;margin:0 auto;padding:32px 16px 64px}
h1{font-size:28px;line-height:1.2;margin:0 0 4px}h2{font-size:20px;margin:32px 0 8px;padding-top:16px;border-top:1px solid var(--line)}
h3{font-size:16px;margin:20px 0 4px}p,li{color:var(--fg)}.muted{color:var(--muted)}a{color:var(--accent)}
table{width:100%;border-collapse:collapse;font-size:14px;margin:8px 0}th,td{text-align:left;vertical-align:top;padding:8px;border-bottom:1px solid var(--line)}
th{color:var(--muted);font-weight:600}
</style></head><body><main>
${body}
</main></body></html>`;
}

export function privacyHtml(env: LegalEnv): string {
  const p = publisherOf(env);
  return page(
    'Privacy Policy',
    `<h1>Privacy Policy</h1>
<p class="muted">Tatakae · Last updated ${LEGAL_UPDATED}</p>

<p>Tatakae is a focus and habit app. It works <strong>without an account and offline</strong>: by default, everything you create
(quests, focus sessions, journal, goals, photos, screen time) is stored <strong>only on your device</strong>. Data leaves your
device only for the optional features listed below, and only when you use them. We do not sell your data, do not show ads and do
not use advertising or tracking SDKs.</p>

<h2>1. Who is responsible</h2>
<p>The data controller is ${p.identity}. Contact for any privacy question or request: <a href="mailto:${p.email}">${p.email}</a>.</p>

<h2>2. Data that stays on your device</h2>
<p>The following is stored in the app's local database on your phone and is <strong>not sent to us</strong> unless you turn on
cloud sync (section 3.1):</p>
<ul>
<li>Your hero name, quests, habits, tasks, focus sessions, goals, XP, objectives, journal entries (including mood and energy) and settings.</li>
<li><strong>Photos</strong> you pick from your library (profile picture, objective or quest images). The app only reads the photos you
choose; it has no camera or microphone access. The image files stay on your device; cloud sync only stores the reference to the local
file, not the image itself.</li>
<li><strong>Screen time</strong>. On iPhone, Tatakae uses Apple's Screen Time framework (Family Controls / DeviceActivity): Apple
draws the app names and durations inside a protected view and <strong>Tatakae never receives them</strong>. On Android, with the
"Usage access" permission you grant, the app reads daily usage totals per app and stores them on the device to show your
statistics. App blocking rules work the same way and stay on the device.</li>
<li>Notifications are scheduled locally on the device. We do not use push tokens.</li>
</ul>
<p>Deleting the app deletes this local data.</p>

<h2>3. Data processed by our servers (optional features)</h2>

<h3>3.1 Account and cloud sync (optional)</h3>
<p>If you create an account, we process your <strong>email address, name and password</strong> (stored hashed by our authentication
provider), or the identifiers given by <strong>Sign in with Apple</strong> or <strong>Google</strong> if you use them. With sync on,
a copy of your app data listed in section 2 (except photo files and screen time) is stored on our servers so you can restore it
on another device. Purpose: provide the sync service you asked for. Legal basis: performance of a contract (GDPR art. 6(1)(b)).</p>

<h3>3.2 World leaderboard (optional, opt-in)</h3>
<p>If you join the leaderboard, we store and <strong>publicly show</strong> your chosen pseudonym, level and XP, your measured focus time,
active days and a score. If you choose to share it, a small version of your profile photo is also shown. On Android, your
<strong>average daily screen time</strong> (one number per period, never per app) is used in the score. You can leave the leaderboard
at any time from the app, which removes your entry. Other players can report a name or photo; reports are reviewed to moderate
abusive content. Legal basis: your consent (art. 6(1)(a)), which you can withdraw at any time by leaving the leaderboard.</p>

<h3>3.3 Support messages</h3>
<p>When you contact support from the app, we receive your message, the email address you optionally give us to get a reply, and
technical context (operating system, its version and the app version). Legal basis: our legitimate interest in answering you
(art. 6(1)(f)). Messages are kept as long as needed to handle your request and at most 3 years.</p>

<h3>3.4 Crash and performance reports</h3>
<p>In release builds, the app sends crash reports and performance measurements (start-up time, slow screens) to Sentry. These contain
technical data only: device model, OS version, app version, the screen where the problem happened and the error trace. They are
configured not to include your name, email, user id, IP address, screenshots or the content you create. Legal basis: our legitimate
interest in keeping the app stable (art. 6(1)(f)). Reports are kept up to 90 days.</p>

<h3>3.5 Anonymous usage statistics (only if you agree)</h3>
<p>The app asks whether you want to share anonymous usage statistics. Nothing is collected or sent before you say yes. If you
agree, the app sends a few events to PostHog (EU hosting): onboarding finished, focus session finished (mode, status, minutes
rounded), leaderboard joined, account linked, offer screen viewed, with a random installation id. They never include your name,
email, quests, journal, categories or any content you create, and they are not linked to your account. Legal basis: your consent
(art. 6(1)(a)). You can withdraw it at any time in Settings; the app then stops sending and forgets the random id. Events are kept
up to 12 months.</p>

<h3>3.6 Purchases</h3>
<p>Legend Pass subscriptions are sold and billed by Apple (App Store) or Google (Google Play). We never see your payment details.
The store tells the app whether you have an active subscription.</p>

<h3>3.7 Technical logs and abuse prevention</h3>
<p>Our servers process IP addresses briefly to rate-limit requests and prevent abuse (for example, a hashed IP address may be kept
with a leaderboard report sent without an account). Legal basis: legitimate interest (art. 6(1)(f)).</p>

<h2>4. Service providers</h2>
<table>
<tr><th>Provider</th><th>Purpose</th><th>Location</th></tr>
<tr><td>Neon (Databricks)</td><td>Database, authentication and API hosting for account, sync, leaderboard</td><td>United States (AWS us-east-2)</td></tr>
<tr><td>Functional Software, Inc. (Sentry)</td><td>Crash and performance reports</td><td>European Union (Germany)</td></tr>
<tr><td>PostHog Inc.</td><td>Anonymous usage statistics, only with your consent</td><td>European Union (Germany)</td></tr>
<tr><td>Resend</td><td>Delivery of support messages to our inbox</td><td>United States</td></tr>
<tr><td>Apple, Google</td><td>Optional sign-in, in-app purchases, app distribution</td><td>Worldwide</td></tr>
</table>
<p>Transfers outside the European Economic Area rely on the EU-U.S. Data Privacy Framework where the provider is certified, or on the
European Commission's Standard Contractual Clauses.</p>

<h2 id="delete-account">5. How long we keep data, and deleting your account</h2>
<p>To delete your account without the app, email <a href="mailto:${p.email}">${p.email}</a> from your account's address with the
subject "Delete my account". We delete it within 30 days and confirm by email.</p>
<ul>
<li>Account and synced data: until you delete your account. Deletion from the app (Settings › Account &amp; backup › Delete account) erases
your account, your synced data and your leaderboard entry immediately; backups roll over within 30 days.</li>
<li>Leaderboard: until you leave it or delete your account.</li>
<li>Support messages: up to 3 years. Crash reports: up to 90 days.</li>
</ul>

<h2>6. Your rights (GDPR and similar laws)</h2>
<p>You can access, correct, delete or export your data, object to processing based on legitimate interest, restrict processing, and
withdraw consent at any time. Most of this is built into the app: your data is on your device, you can leave the leaderboard and
delete your account yourself. For anything else, write to <a href="mailto:${p.email}">${p.email}</a>; we answer within one month.
If you live in the EU, you can also complain to your data protection authority (in France: the CNIL, www.cnil.fr).</p>

<h2>7. Children</h2>
<p>Tatakae is not directed at children under 13. In the EU, you must be at least the age of digital consent in your country
(between 13 and 16) to create an account or join the leaderboard, or have a parent's consent.</p>

<h2 id="us-residents">8. United States residents</h2>
<p><strong>California (CalOPPA).</strong> We do not track you across third-party websites or apps, and we do not allow third
parties to do so through Tatakae. Because there is no such tracking, the app and our servers do not change their behavior in
response to "Do Not Track" browser signals or similar mechanisms.</p>
<p>We do not sell or share your personal information for cross-context behavioral advertising, and we do not use it for
targeted advertising or profiling. The categories of data, their sources, purposes and recipients are listed in sections 2 to 4.
Whatever state you live in, you can ask to access, correct or delete your data by writing to
<a href="mailto:${p.email}">${p.email}</a>; we will not treat you differently for exercising these rights.</p>

<h2>9. Security</h2>
<p>Data in transit is encrypted (HTTPS). Sign-in tokens are kept in the device's secure storage. Our API only lets you read and
write your own data.</p>

<h2>10. Changes</h2>
<p>We will update this page when the app's data practices change, and show the new date at the top. Significant changes will be
announced in the app.</p>`,
  );
}

/** Support page: the "Support URL" App Store Connect and Google Play ask for. */
export function supportHtml(env: LegalEnv): string {
  const p = publisherOf(env);
  return page(
    'Support',
    `<h1>Tatakae Support</h1>
<p class="muted">Focus timer, quests and habits · Published by ${p.identity}</p>

<p>Need help, found a bug, or have an idea? The fastest way is from the app: <strong>Settings › Contact support</strong>. You can
also email <a href="mailto:${p.email}">${p.email}</a>. We answer within a few days.</p>

<h2>Frequently asked questions</h2>

<h3>Do I need an account?</h3>
<p>No. Tatakae works offline and without an account; everything is stored on your phone. An account is only needed to back up
your progress, use it on another device, or join the world leaderboard.</p>

<h3>How do I back up or move my progress to a new phone?</h3>
<p>Go to <strong>Settings › Account &amp; backup</strong>, create an account or sign in, then tap <strong>Back up now</strong>.
Sign in with the same account on the new phone. Without an account, deleting the app deletes your data.</p>

<h3>How do I delete my account?</h3>
<p>In <strong>Settings › Account &amp; backup › Delete account</strong>. Your account, online backup and leaderboard entry are
erased immediately; your data stays on this phone. Without the app, email us from your account's address with the subject
"Delete my account" (<a href="./privacy#delete-account">details</a>).</p>

<h3>Why does Tatakae ask for Screen Time or usage access?</h3>
<p>To show your screen time and to block distracting apps during focus sessions. On iPhone, iOS shows the minutes inside a
protected view and never shares them with Tatakae. On Android, the usage totals stay on your phone. You can refuse: the timer,
quests and statistics keep working.</p>

<h3>The app blocker does not block anything</h3>
<p>Check that Screen Time (iPhone) or usage access (Android) is allowed for Tatakae in your phone settings, then open
<strong>Settings › App Blocker</strong> and choose the apps to block.</p>

<h3>My timer stopped or I missed a notification</h3>
<p>Allow notifications for Tatakae in your phone settings. On Android, also turn off battery optimisation for Tatakae so the
system does not pause it.</p>

<h3>How do I report a player on the leaderboard?</h3>
<p>Open the player in the leaderboard and tap <strong>Report</strong>. Reported names and photos are hidden and reviewed within
24 hours.</p>

<h3>Subscriptions</h3>
<p>Legend Pass, when available, is billed by Apple or Google. Manage or cancel it in your App Store or Google Play account
settings; deleting the app does not cancel it. To restore a purchase on a new phone, use <strong>Restore purchase</strong> in
the app. Refunds are handled by Apple or Google.</p>

<h2>Legal</h2>
<p><a href="./privacy">Privacy Policy</a> · <a href="./terms">Terms of Use</a></p>`,
  );
}

export function termsHtml(env: LegalEnv): string {
  const p = publisherOf(env);
  return page(
    'Terms of Use',
    `<h1>Terms of Use</h1>
<p class="muted">Tatakae · Last updated ${LEGAL_UPDATED}</p>

<p>These terms apply to the Tatakae app, published by ${p.identity} (contact: <a href="mailto:${p.email}">${p.email}</a>).
By using the app you accept them. Our <a href="./privacy">Privacy Policy</a> explains how data is handled.</p>

<h2>1. The service</h2>
<p>Tatakae helps you focus and build habits (timer, quests, statistics, app blocking). The app works without an account. Cloud sync
and the world leaderboard are optional. Tatakae is not a medical or psychological service; its statistics and suggestions are
motivational only.</p>

<h2>2. Account</h2>
<p>You are responsible for keeping your sign-in details safe and for activity on your account. You can delete your account at any
time from the app. We may suspend an account that breaks these terms.</p>

<h2>3. Acceptable use</h2>
<p>On the leaderboard and anywhere you share content, you must not use offensive, hateful, sexual or misleading names or photos,
impersonate someone, or cheat (for example by tampering with the app or its data). Content can be reported, hidden or removed, and
players who break these rules can be banned from the leaderboard.</p>

<h2>4. Legend Pass subscription</h2>
<ul>
<li>Legend Pass is an optional paid subscription that unlocks extra features. The price, billing period and any free trial are shown
in the app before you buy.</li>
<li>Payment is charged to your Apple ID or Google Play account when you confirm the purchase, or at the end of the free trial.</li>
<li><strong>The subscription renews automatically</strong> for the same period and price unless you cancel it at least 24 hours before
the end of the current period. Your account is charged for renewal within the 24 hours before the period ends.</li>
<li>You can manage or cancel the subscription in your App Store or Google Play account settings. Deleting the app does not cancel it.
Any unused part of a free trial is lost when you buy a subscription.</li>
<li>Refunds are handled by Apple or Google under their own policies.</li>
<li><strong>EU consumers – right of withdrawal:</strong> you normally have 14 days to withdraw from a distance contract. By starting
to use the paid features immediately after purchase, you request immediate performance and acknowledge that you lose this right
once the digital content has been fully provided, as allowed by Directive 2011/83/EU. Requests during a free trial are not needed:
simply cancel before it ends.</li>
</ul>

<h2>5. Intellectual property</h2>
<p>The app, its design, artwork, sounds and texts belong to the publisher or its licensors. You keep the rights to the content you
create (quests, journal, photos). By sharing a pseudonym or photo on the leaderboard, you allow us to display it to other players
for as long as it is shared.</p>

<h2>6. Availability and liability</h2>
<p>We work to keep the app reliable but cannot guarantee it will always be available or error-free. Keep your device backed up:
without cloud sync, your data exists only on your device. To the extent permitted by law, we are not liable for indirect damages
or for loss of data you chose not to sync. Nothing in these terms limits your statutory rights as a consumer.</p>

<h2>7. Apple-specific terms</h2>
<p>If you downloaded the app from the App Store, these terms are between you and the publisher, not Apple. Apple has no obligation
to provide maintenance or support and is not responsible for claims relating to the app. Apple and its subsidiaries are third-party
beneficiaries of these terms and may enforce them. Apple's Standard Licensed Application End User License Agreement also applies
where these terms are silent.</p>

<h2>8. Changes and termination</h2>
<p>We may update these terms; the date at the top will change and significant changes will be announced in the app. You can stop
using the app at any time.</p>

<h2>9. Law and disputes</h2>
<p>These terms are governed by French law, without depriving you of the protection of the mandatory rules of your country of
residence. Before any legal action, please contact us so we can try to solve the issue. EU consumers can also use a consumer
mediator or the courts of their place of residence.</p>`,
  );
}
