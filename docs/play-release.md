# Publishing the Android app on Google Play

Everything the store needs, and the order to do it in. App id: `io.github.inigomunoz.pomodorofantasy`
(it can never change once uploaded). Version: `versionName 1.0.0`, `versionCode 1` in
`android/app/build.gradle`; every new upload needs a higher `versionCode`.

## 1. The upload key (once, by the developer)

The upload key signs every release. Keep the file and its passwords safe and backed up outside
the repository: without them no update can ever be published (Google can reset an upload key, but
it takes a support request and days).

```bash
mkdir -p ~/claves
/usr/lib/jvm/java-21-openjdk-amd64/bin/keytool -genkeypair -v \
  -keystore ~/claves/pomodoro-fantasy-upload.jks \
  -alias upload -keyalg RSA -keysize 2048 -validity 10000
```

Then create `android/keystore.properties` (git-ignored; it holds the passwords):

```properties
storeFile=/full/path/to/claves/pomodoro-fantasy-upload.jks
storePassword=...
keyAlias=upload
keyPassword=...
```

Without that file the release build is left unsigned and debug builds are unaffected.

## 2. The release bundle

```bash
source ~/.nvm/nvm.sh && nvm use 22
npm ci && npm run build:native && npx cap sync android
cd android && ANDROID_HOME=$HOME/Android/Sdk JAVA_HOME=/usr/lib/jvm/java-21-openjdk-amd64 ./gradlew bundleRelease
# → android/app/build/outputs/bundle/release/app-release.aab
```

## 3. Store assets (in `docs/play-assets/`)

- `icon-512.png`: app icon, 512×512.
- `feature-graphic.jpg`: 1024×500.
- `en/phone-*.jpg`, `es/phone-*.jpg`: 6 phone screenshots per language, 1080×2160 (title, timer, shop,
  lair, record, creature chooser), taken on the emulator with a showcase game.
- Texts: `docs/play-listing.md` (name, short and full description in English and Spanish, Console notes).
- Privacy policy URL: https://inigo-munoz.github.io/pomodoro-fantasy/privacy.html

## 4. Play Console (the developer)

1. Create the developer account (one-time 25 USD fee, identity check).
2. Create the app: name "Pomodoro Fantasy", default language, App, Free.
3. App content: privacy policy URL; ads: none; app access: all features available without login;
   content rating questionnaire; target audience (children, so the Families policy applies);
   data safety: no data collected, no data shared; news app: no.
4. Store listing: texts and assets from section 3, in English and Spanish.
5. Testing → Closed testing: upload `app-release.aab`, accept Play App Signing, add at least 12
   testers (Google accounts) and share the opt-in link. They must stay opted in for 14 days in a row.
6. After the 14 days, apply for production access and answer Google's questions about the test.

Not in this release: the Pixies and Mice families and the pet (branches `feat/pixies-and-mice` and
`feat/pet`), kept for a later update.
