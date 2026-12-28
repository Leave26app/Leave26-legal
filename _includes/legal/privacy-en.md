Leave26 is a progress and motivation app for dart players. This Privacy Policy explains which personal data Leave26 processes, why, and what rights you have.

---

## 1. Controller and Contact

The developer of Leave26 is responsible for the processing of your data:

<address>Kevin Notter<br>Franklinstrasse 10<br>9400 Rorschach<br>Switzerland<br>E-mail: <a href="mailto:leave26@gmail.com">leave26@gmail.com</a></address>

---

## 2. Summary

- You sign in with your **Google account**. Leave26 does not offer its own passwords. You can also use the app **without an account**; your data then stays on your device only.
- Your dart progress (checkouts, history, 180s, own milestones, X01 games, training, profile) is stored in your **personal cloud account** so it is available on all your devices.
- Leave26 uses **no advertising, no analytics and no tracking**.
- Your data is **not sold** and not shared with advertisers or other third parties.
- You can **delete your account and all data** at any time in the app or by request.

---

## 3. Which Data We Process

### 3.1 Account data (Google Sign-In)

When you sign in with Google, Leave26 receives from Google:

- a unique user ID
- your e-mail address
- your name as stored in your Google account
- the URL of your Google profile picture (stored by the sign-in service, not displayed in the app)

Your first name may be used once as the default display name in your Leave26 profile. You can change it at any time.

### 3.2 App data you create

- completed checkouts
- checkout history entries (checkout number, route, date and time)
- 180 counter and 180 entries with date and time
- own milestones (personal goals)
- Cricket games (marks, legs, MPR with date and time)
- X01 games (visits, legs, average and other match statistics with date and time)
- training results (game, result, hits, date and time)
- profile settings (display name, chosen avatar)
- tournaments you create in the app (see 3.6)

### 3.3 Technical data

When the app communicates with the cloud services, technical data such as the IP address, device and app information and timestamps are processed by our service provider (see section 5) to provide and secure the service.

Leave26 additionally keeps a copy of your app data on your device so the app works quickly and offline.

---

### 3.4 Player name and friends (optional)

If you set a **player name**, it is stored uniquely. Other signed-in users can check whether a player name exists, but only if they know it **exactly**. There is no list of all player names.

For friends, a **public profile** is created containing: player name, display name, profile picture, level, rank, number of 180s, number of high finishes, highest finish, number of completed checkouts and the current week's values for the weekly leaderboard (points, number of checkouts, high finishes and 180s). Only players whose friend request you accepted (or who accepted yours) can see this profile. Your history with date and time, your routes, your own milestones, your X01 games and your training remain private.

For requests we store who requested whom, the status (pending or accepted) and both player names.

### 3.5 Website: tournament planner and prediction game

The website **leave26app.github.io/Leave26-legal** is hosted on **GitHub Pages** (GitHub Inc.). When you visit it, GitHub processes technical data such as IP address, browser and time to deliver and secure the site. Fonts are served from the site itself; there is no advertising, no analytics and no tracking cookies.

**Tournament planner:** Your tournament (player names, results, settings) is stored in your browser's storage (localStorage), not on our servers. Only if you sign in and choose *Save to your Leave26 account* is it also stored in your account in **Cloud Firestore** (see section 5) and synced with the app. Only you can read and change it. If you use *bets from the phone*, the tournament state and the bets entered (name, match, stake in sips) are stored under a random tournament ID in **Cloud Firestore** (see section 5), without sign-in and not linked to any account. Only people with the organiser's link can read them. With *matches on the phone*, the planner stores the tournament state (tournament name, player names, pairings) under a random code in **Cloud Firestore** (see section 5), without sign-in and not linked to any account; the Leave26 app reads it there with this code. The app sends the result of the match played (legs, average, 180s, highest finish) back via ntfy.sh. Both can only be reached with the code the organiser shares. For this the page loads the Firebase library from Google (gstatic.com). For the QR code the page loads a small library from **jsDelivr** (cdn.jsdelivr.net).

**Prediction game:** So that all players see the same round, the prediction game stores in **Cloud Firestore** (see section 5):

- the round (name, code, rules, matches, odds, results)
- the name you enter when joining (a nickname is enough)
- your predictions and answers to the bonus questions with a timestamp

To play, you sign in with your **Google account**, using the same Firebase account as in the app. Google provides us with the data listed in section 3.1 (user ID, email address, name, profile picture address). Other players see none of this, only the name you enter in the round yourself. Other players in your round see your predictions only once the match has started, and your bonus answers only after their deadline. Your name and points appear in your round's leaderboard. Anyone without the round's code or link sees none of this.

So that you land in your round on any device after signing in, we store a list of your rounds with your account (code, name, whether you are the organiser). Only you can read it. In your browser's storage (localStorage) the website remembers the code of the last round you opened, plus your name and profile picture for the profile button.

**Profile page:** When you are signed in, the page */profil/* shows your public profile from the app (see 3.4) and your rounds. Only you see this page with your data. If you install the prediction game as a web app on your home screen, no additional data is collected.

The prediction game is free. There are no stakes and no prizes on the site. Odds are only used for scoring.

---

### 3.6 Tournaments in the app

Tournaments you create in the app (name, player names, format, results, bets in sips) are stored on your device and, if you are signed in, in your account in **Cloud Firestore** (see section 5) so they are available on all your devices. Only you can read and change them. You enter the players' names yourself; a nickname is enough.

If you open a match from the website's tournament planner with *Tournament on the PC*, the app fetches the tournament state from Cloud Firestore and sends the result of your match back via **ntfy.sh** (see 3.5). ntfy.sh only caches these messages briefly.

## 4. Purposes and Legal Basis

We process your data only to:

- create and manage your account and sign you in
- store and synchronise your progress across devices
- provide the app's features (statistics, levels, milestones, friends)
- keep the service secure and working

Legal basis (where the EU/EEA GDPR applies): performance of the contract with you (Art. 6(1)(b) GDPR) and our legitimate interest in a secure, working service (Art. 6(1)(f) GDPR). For users in Switzerland the Swiss Federal Act on Data Protection (FADP) applies.

---

## 5. Service Providers (Google Firebase)

Leave26 uses **Google Firebase**, provided by Google Ireland Limited / Google LLC, as a processor:

- **Firebase Authentication** – sign-in with Google in the app and in the website's prediction game
- **Cloud Firestore** – storage of your app data and the prediction rounds; our database is located in **Zurich, Switzerland (europe-west6)**

Google may process data in other countries, including the USA. Such transfers are based on appropriate safeguards (e.g. the EU-U.S. and Swiss-U.S. Data Privacy Framework and/or standard contractual clauses). More information: [Firebase privacy and security](https://firebase.google.com/support/privacy).

For sign-in, the profile and the prediction game, the website loads the Firebase library from Google servers (gstatic.com). This only happens on the profile page, in the prediction game, in the tournament planner with *matches on the phone* and *bets from the phone* and, if you are signed in, on the other pages for the profile button at the top right.

Leave26 does **not** use Firebase Analytics, Google Analytics, advertising SDKs or other tracking services.

---

## 6. Sharing of Data

Your data is not sold, rented or shared with third parties for their own purposes.

With *Tournament on the PC*, the result of a match is sent back to the tournament planner via the public messaging service **ntfy.sh** (see 3.5 and 3.6). It can only be retrieved with the tournament's code; ntfy.sh stores it only briefly.

Other users only see what you choose to share: if you set a player name and confirm a friendship, that friend can see your public profile (see 3.4). You can remove friends at any time; they then no longer see your profile. You can report inappropriate names or behaviour in the app or by email to **leave26@gmail.com**.

---

## 7. Storage Period and Deletion

Your data is stored for as long as your account exists.

You can delete your account at any time:

- **In the app:** Profile → Account → *Delete account*
- **Without the app:** see [Delete your account]({{ '/delete-account/' | relative_url }})

When you delete your account, your Leave26 account and all associated app data in the cloud are deleted, including your player name, public profile and friendships, and the local copy on the device is removed. Residual copies in the service provider's technical backups are deleted according to Google's retention periods.

**Prediction game:** We delete prediction rounds no later than six months after the tournament ends. The organiser can remove players earlier, and you can leave the round yourself at any time. If you want your name and predictions deleted sooner, email **leave26@gmail.com** with the round's code and your name.

If you only sign out, your data remains in your account and is restored when you sign in again.

---

## 8. Security

Data is transmitted encrypted (TLS). Access rules ensure that each signed-in user can only read and change their own data.

---

## 9. Your Rights

Depending on applicable law you have the right to access, rectification, deletion, restriction of processing, data portability and objection. To exercise your rights, contact **leave26@gmail.com**.

You also have the right to lodge a complaint with a data protection supervisory authority – in Switzerland the Federal Data Protection and Information Commissioner (FDPIC), in the EU the authority of your country of residence.

---

## 10. Children

Leave26 is not directed at children under 13. A Google account is required to use the app; Google's own age requirements apply.

---

## 11. Changes

We may update this Privacy Policy when Leave26 changes, for example when new features are added. The date at the top shows the latest version. Significant changes will be announced in the app.
