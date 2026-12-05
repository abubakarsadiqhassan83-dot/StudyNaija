# StudyNaija · Option B Accounts

This ZIP contains the complete recovered local project. It runs on your own computer with independent student accounts and a separate owner account. The default address is http://127.0.0.1:3001/.

## Start on Windows 10 with Node.js 24

1. Install Node.js 24. Extract the ZIP into a new folder and open the extracted `StudyNaija` folder in File Explorer.
2. Type `cmd` in the File Explorer address bar and press Enter.
3. Run each command below in order. The package uses built-in Node modules, so there is no dependency installation step.

```bat
node --version
npm run build
npm run setup:owner
npm start
```

Run `npm run setup:owner` once for a fresh database. Use your own email and a unique password of 12 to 128 characters. The setup prompt displays what you type. Keep the Command Prompt open while you use the site. Press Ctrl+C to stop it.

| Page | Local address |
| --- | --- |
| Home | http://127.0.0.1:3001/ |
| Student registration | http://127.0.0.1:3001/register |
| Student and owner login | http://127.0.0.1:3001/login |
| Owner administration | http://127.0.0.1:3001/admin |

Students create their own accounts on the registration page. The owner signs in through the same login page and goes straight to the administration panel. Use separate browser profiles if you want to test both roles at once.

## Keep your existing accounts

If you find an earlier Option B installation, stop its server and keep the old folder as a backup. Before starting the new copy, copy the entire `.local` folder from the old installation into the new project folder. Then skip `npm run setup:owner` and use your existing owner login. The standalone database lives at `.local/studynaija-standalone.sqlite`. Keep that folder private.

If startup reports `EADDRINUSE`, stop the old StudyNaija window with Ctrl+C or run the following in Command Prompt and use port 3002 in the addresses above.

```bat
set PORT=3002
npm start
```

## Run the tests

From the extracted project folder:

```bat
npm run build
npm test
```

The standalone tests start a loopback server on a temporary port and use a separate test database. The other suites use in-memory databases. The retained simulated-role preview script is `node scripts/dev-server.mjs` on port 3000. Use `npm start` for independent accounts.

## Recovered features and limits

- JAMB has a 25-subject catalogue, annual combination selection, sample CBT scoring and attempt history. Six subjects have practice questions.
- WAEC and NECO have objective scoring, attempt history and separate essay drafts with self-review checklists. The boards use a shared sample question bank. The source does not contain full official papers, automatic essay grading or teacher marking.
- The owner can create and revoke teacher invitation codes. A signed-in user can redeem a valid code to activate a teacher profile. The source does not contain automatic invitation emails or a teacher classroom dashboard.
- The Learning Centre includes lesson material, topic quizzes, flashcards and notes. Some preferences and practice records are device-local.
- Automated checks cover startup, sign-in, admin routing and permissions, invitation creation and redemption, examination scoring, history and drafts. Browser appearance and migration of a real account database were not verified.
- This package contains source, build output, migrations, setup scripts and tests. It excludes account records and hosted project identifiers. The standalone server listens on loopback. Payments, email verification and password recovery are unavailable.

## Direct teacher invitations

Students can open **Teachers and family**, create a one-use link, and share it privately with a teacher. The teacher signs up or logs in, provides their teaching subject, and verifies the staff email on their account. This workflow requires matching school name, city and state. Staff email verification confirms control of the inbox.

Before enabling real delivery, configure the standalone server with `STUDYNAIJA_EMAIL_KEY` (Resend API key), `STUDYNAIJA_EMAIL_FROM` (verified sender), and `STUDYNAIJA_STAFF_EMAIL_DOMAINS` (comma-separated domains reserved for staff). Keep the key out of source archives and screenshots. A link generated at `127.0.0.1` only opens on the same computer. Real recipients will need a reachable StudyNaija address. Tests use a simulated delivery function and send no email.

## Private written help

From the student dashboard, open **Teachers & Family → My Questions**. Choose a known parent, guardian, or teacher and enter their email. Copy the one-question invitation link and share it privately. The invitation expires after seven days or when you close the question.

The invited helper can create a minimal account or sign in with the invited email. They must also enter a verification code before they can read the question and send one reply. Questions and replies are accessible from the student’s own account and the matching verified invitation. The feature uses the same `STUDYNAIJA_EMAIL_KEY` and `STUDYNAIJA_EMAIL_FROM` settings as teacher verification. Local links only work on the host computer. Tests use a fixture verification code and send no real emails.
### Install StudyNaija from Chrome

For local testing, run `npm start` and open `http://127.0.0.1:3001/` in Chrome on the computer running StudyNaija. Look for Chrome’s install option in the address bar or menu.

On Android, open StudyNaija’s HTTPS address in Chrome, then choose **⋮ → Add to Home screen → Install**. This needs an HTTPS address the phone can reach. The Windows local server listens only on the computer running it.

The installed app needs an internet or server connection to sign in, study and submit practice results.

### JAMB Use of English question batch

The `question-batches/JAMB-Use-of-English.csv` file has 120 original objective questions with four choices, an answer key and explanations. In **Owner → Learning Content**, choose **JAMB** and **English**, upload the CSV under **Upload a question file**, select **Preview rows**, then **Publish batch**. The preview should show 120 ready rows. This starter batch covers comprehension, cloze, vocabulary, grammar, idioms and oral forms. It does not include questions on JAMB’s assigned reading text.

### Study Pass and JAMB countdown

The standalone server applies one free scored practice per exam each Nigeria calendar day, plus one welcome full JAMB mock per account. Timed JAMB practice counts when it starts. Untimed practice counts at marking. Issue 24-hour test passes from **Owner → Subscriptions**. Checkout is disabled.

Set `STUDYNAIJA_JAMB_DATE` to the confirmed UTME start date in YYYY-MM-DD format before running `npm start`. The countdown uses Nigeria time and is shared across students. It does not represent an individual candidate’s exam appointment.


### Password recovery

The login page links to student and helper password recovery and to separate Owner recovery. Owner recovery sends the code to the existing Owner account email. Configure STUDYNAIJA_EMAIL_KEY and STUDYNAIJA_EMAIL_FROM with a verified Resend sender before requesting a code. Codes expire in 30 minutes. A successful reset signs out previous sessions.

### Excel question uploads

Run npm install before starting a fresh copy. In Owner > Question Bank, choose the exam and subject, then drop a CSV or .xlsx file into the uploader. Excel uses the first worksheet and the same seven columns as the downloadable CSV template. Review the preview before publishing.
