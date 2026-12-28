Leave26 ist eine Fortschritts- und Motivations-App für Dartspieler. Diese Datenschutzerklärung erklärt, welche Personendaten Leave26 bearbeitet, wozu und welche Rechte du hast.

## 1. Verantwortlicher und Kontakt

Verantwortlich für die Bearbeitung deiner Daten ist der Entwickler von Leave26:

<address>Kevin Notter<br>Franklinstrasse 10<br>9400 Rorschach<br>Schweiz<br>E-Mail: <a href="mailto:leave26@gmail.com">leave26@gmail.com</a></address>

## 2. Das Wichtigste in Kürze

- Du meldest dich mit deinem **Google-Konto** an. Leave26 hat keine eigenen Passwörter. Du kannst die App auch **ohne Konto** nutzen; dann bleiben deine Daten nur auf deinem Gerät.
- Dein Dart-Fortschritt (Checkouts, Verlauf, 180er, eigene Meilensteine, X01-Spiele, Training, Profil) wird in deinem **persönlichen Cloud-Konto** gespeichert, damit er auf all deinen Geräten verfügbar ist.
- Leave26 verwendet **keine Werbung, keine Analyse-Tools und kein Tracking**.
- Deine Daten werden **nicht verkauft** und nicht an Werbetreibende oder andere Dritte weitergegeben.
- Du kannst **dein Konto und alle Daten** jederzeit in der App oder auf Anfrage **löschen**.

## 3. Welche Daten wir bearbeiten

### 3.1 Kontodaten (Anmeldung mit Google)

Wenn du dich mit Google anmeldest, erhält Leave26 von Google:

- eine eindeutige Benutzer-ID
- deine E-Mail-Adresse
- deinen Namen, wie er in deinem Google-Konto hinterlegt ist
- die Adresse deines Google-Profilbilds (vom Anmeldedienst gespeichert, in der App nicht angezeigt)

Dein Vorname kann einmalig als Standard-Anzeigename in deinem Leave26-Profil verwendet werden. Du kannst ihn jederzeit ändern.

### 3.2 App-Daten, die du erstellst

- geschaffte Checkouts
- Einträge im Checkout-Verlauf (Checkout-Zahl, Weg, Datum und Uhrzeit)
- 180er-Zähler und 180er-Einträge mit Datum und Uhrzeit
- eigene Meilensteine (persönliche Ziele)
- Cricket-Spiele (Marks, Legs, MPR mit Datum und Uhrzeit)
- X01-Spiele (Aufnahmen, Legs, Average und weitere Spielstatistik mit Datum und Uhrzeit)
- Trainingsergebnisse (Spiel, Ergebnis, Treffer, Datum und Uhrzeit)
- Profileinstellungen (Anzeigename, gewählter Avatar)
- Turniere, die du in der App anlegst (siehe 3.6)

### 3.3 Technische Daten

Wenn die App mit den Cloud-Diensten kommuniziert, bearbeitet unser Dienstleister (siehe Abschnitt 5) technische Daten wie IP-Adresse, Geräte- und App-Informationen sowie Zeitstempel, um den Dienst bereitzustellen und abzusichern.

Zusätzlich speichert Leave26 eine Kopie deiner App-Daten auf deinem Gerät, damit die App schnell und auch offline funktioniert.

### 3.4 Spielername und Freunde (freiwillig)

Wenn du einen **Spielernamen** festlegst, wird er eindeutig gespeichert. Andere angemeldete Nutzer können prüfen, ob es einen Spielernamen gibt, aber nur, wenn sie ihn **genau kennen**. Eine Liste aller Namen gibt es nicht.

Für Freunde wird ein **öffentliches Profil** angelegt mit: Spielername, Anzeigename, Profilbild, Level, Rang, Anzahl 180er, Anzahl High Finishes, höchstes Finish, Anzahl geschaffter Checkouts sowie die Werte der aktuellen Woche für die Wochen-Rangliste (Punkte, Anzahl Checkouts, High Finishes und 180er). Dieses Profil sehen **nur Spieler, deren Freundschaftsanfrage du angenommen hast** (bzw. die deine angenommen haben). Dein Verlauf mit Datum und Uhrzeit, deine Wege, deine eigenen Meilensteine, deine X01-Spiele und dein Training bleiben privat.

Für Anfragen speichern wir, wer wen angefragt hat, den Status (offen oder angenommen) und die Spielernamen beider Seiten.

### 3.5 Webseite: Turnier-Planer und Tippspiel

Die Webseite **leave26app.github.io/Leave26-legal** wird über **GitHub Pages** (GitHub Inc.) bereitgestellt. Beim Aufruf bearbeitet GitHub technische Daten wie IP-Adresse, Browser und Zeitpunkt, um die Seite auszuliefern und abzusichern. Die Schriften liegen auf der Seite selbst; es gibt keine Werbung, keine Analyse-Tools und keine Cookies zu Tracking-Zwecken.

**Turnier-Planer:** Dein Turnier (Spielernamen, Ergebnisse, Einstellungen) wird im Speicher deines Browsers (localStorage) abgelegt, nicht auf unseren Servern. Nur wenn du dich anmeldest und *Im Leave26-Konto speichern* wählst, wird es zusätzlich in deinem Konto in **Cloud Firestore** gespeichert (siehe Abschnitt 5) und mit der App abgeglichen. Lesen und ändern kannst es nur du. Nutzt du die Funktion *Wetten vom Handy*, werden der Spielstand und die eingegebenen Wetten (Name, Spiel, Einsatz in Schlucken) unter einer zufälligen Turnier-ID in **Cloud Firestore** abgelegt (siehe Abschnitt 5), ohne Anmeldung und ohne Bezug zu einem Konto. Lesen kann sie nur, wer den Link des Turnierleiters hat. Bei *Spiele per Handy* legt der Planer den Spielstand (Turniername, Spielernamen, Paarungen) unter einem zufälligen Code in **Cloud Firestore** ab (siehe Abschnitt 5), ohne Anmeldung und ohne Bezug zu einem Konto; die Leave26-App liest ihn dort mit diesem Code. Die App schickt das Ergebnis des gespielten Spiels (Legs, Average, 180er, höchstes Finish) über ntfy.sh zurück. Beides ist nur mit dem Code erreichbar, den der Turnierleiter weitergibt. Dafür lädt die Seite die Firebase-Programmbibliothek von Google (gstatic.com). Für den QR-Code lädt die Seite eine kleine Programmbibliothek von **jsDelivr** (cdn.jsdelivr.net).

**Tippspiel:** Damit alle Mitspieler dieselbe Tipprunde sehen, speichert das Tippspiel in **Cloud Firestore** (siehe Abschnitt 5):

- die Tipprunde (Name, Code, Regeln, Partien, Quoten, Ergebnisse)
- den Namen, den du beim Mitspielen eingibst (ein Spitzname genügt)
- deine Tipps und Antworten auf die Zusatzfragen mit Zeitpunkt

Zum Mitspielen meldest du dich mit deinem **Google-Konto** an, über dasselbe Firebase-Konto wie in der App. Dabei erhalten wir von Google die Angaben aus Abschnitt 3.1 (Benutzer-ID, E-Mail-Adresse, Name, Adresse des Profilbilds). Die anderen Mitspieler sehen davon nichts, nur den Namen, den du in der Tipprunde selbst eingibst. Deine Tipps sehen die anderen Mitspieler deiner Tipprunde erst ab Spielbeginn, deine Antworten auf die Zusatzfragen ab deren Tippschluss. Name und Punkte erscheinen in der Rangliste deiner Tipprunde. Wer den Code oder Link der Tipprunde nicht hat, sieht nichts davon.

Damit du nach der Anmeldung auf jedem Gerät direkt in deiner Tipprunde bist, speichern wir zu deinem Konto eine Liste deiner Tipprunden (Code, Name, ob du Spielleiter bist). Nur du kannst sie lesen. Im Speicher deines Browsers (localStorage) merkt sich die Webseite den Code der zuletzt geöffneten Tipprunde sowie Name und Profilbild für den Profil-Knopf.

**Profilseite:** Bist du angemeldet, zeigt die Seite */profil/* dein öffentliches Profil aus der App (siehe 3.4) und deine Tipprunden. Nur du siehst diese Seite mit deinen Daten. Installierst du das Tippspiel als Web-App auf dem Startbildschirm, werden dabei keine zusätzlichen Daten erhoben.

Das Tippspiel ist kostenlos. Es gibt keinen Geldeinsatz und keine Preise über die Seite. Quoten dienen nur der Punktewertung.

### 3.6 Turniere in der App

Turniere, die du in der App anlegst (Name, Spielernamen, Format, Ergebnisse, Wetten in Schlucken), werden auf deinem Gerät gespeichert und, wenn du angemeldet bist, in deinem Konto in **Cloud Firestore** (siehe Abschnitt 5), damit sie auf allen deinen Geräten verfügbar sind. Nur du kannst sie lesen und ändern. Die Namen der Mitspieler gibst du selbst ein; ein Spitzname genügt.

Öffnest du mit *Turnier am PC* ein Spiel aus dem Turnier-Planer der Webseite, holt die App den Spielstand aus Cloud Firestore und schickt das Ergebnis deines Spiels über **ntfy.sh** zurück (siehe 3.5). ntfy.sh speichert diese Nachrichten nur kurz zwischen.

## 4. Zwecke und Rechtsgrundlage

Wir bearbeiten deine Daten nur, um:

- dein Konto zu erstellen, zu verwalten und dich anzumelden
- deinen Fortschritt zu speichern und zwischen Geräten zu synchronisieren
- die Funktionen der App bereitzustellen (Statistiken, Level, Meilensteine, Freunde)
- den Dienst sicher und funktionsfähig zu halten

Rechtsgrundlage (soweit die EU-DSGVO gilt): Erfüllung des Vertrags mit dir (Art. 6 Abs. 1 lit. b DSGVO) und unser berechtigtes Interesse an einem sicheren, funktionierenden Dienst (Art. 6 Abs. 1 lit. f DSGVO). Für Nutzerinnen und Nutzer in der Schweiz gilt das Bundesgesetz über den Datenschutz (DSG).

## 5. Dienstleister (Google Firebase)

Leave26 nutzt **Google Firebase** von Google Ireland Limited / Google LLC als Auftragsbearbeiter:

- **Firebase Authentication**: Anmeldung mit Google in der App und im Tippspiel der Webseite
- **Cloud Firestore**: Speicherung deiner App-Daten, der Tipprunden und der Spielstände von *Spiele per Handy*; unsere Datenbank liegt in **Zürich, Schweiz (europe-west6)**

Google kann Daten auch in anderen Ländern bearbeiten, einschliesslich der USA. Solche Übermittlungen stützen sich auf geeignete Garantien (z. B. das EU-U.S. und das Swiss-U.S. Data Privacy Framework und/oder Standardvertragsklauseln). Mehr dazu: [Datenschutz und Sicherheit bei Firebase](https://firebase.google.com/support/privacy).

Für die Anmeldung, das Profil und das Tippspiel lädt die Webseite die Firebase-Programmbibliothek von Servern von Google (gstatic.com). Das geschieht nur auf der Profilseite, im Tippspiel, im Turnier-Planer bei *Spiele per Handy* und *Wetten vom Handy* und, wenn du angemeldet bist, auf den übrigen Seiten für den Profil-Knopf oben rechts.

Leave26 verwendet **kein** Firebase Analytics, kein Google Analytics, keine Werbe-SDKs und keine anderen Tracking-Dienste.

## 6. Weitergabe von Daten

Deine Daten werden weder verkauft noch vermietet noch für eigene Zwecke an Dritte weitergegeben.

Bei *Turnier am PC* läuft das Ergebnis eines Spiels über den öffentlichen Nachrichtendienst **ntfy.sh** an den Turnier-Planer zurück (siehe 3.5 und 3.6). Abrufbar ist es nur mit dem Code des Turniers; ntfy.sh speichert es nur kurz zwischen.

Andere Nutzer sehen von dir nur, was du selbst freigibst: Hast du einen Spielernamen festgelegt und eine Freundschaft bestätigt, sieht dieser Freund dein öffentliches Profil (siehe 3.4). Du kannst Freunde jederzeit entfernen; danach sehen sie dein Profil nicht mehr. Unangemessene Namen oder Verhalten kannst du in der App melden oder an **leave26@gmail.com** schreiben.

## 7. Speicherdauer und Löschung

Deine Daten werden gespeichert, solange dein Konto besteht.

Du kannst dein Konto jederzeit löschen:

- **In der App:** Profil → Konto → *Konto löschen*
- **Ohne App:** siehe [Konto löschen]({{ '/delete-account/' | relative_url }})

Wenn du dein Konto löschst, werden dein Leave26-Konto und alle zugehörigen App-Daten in der Cloud gelöscht, einschliesslich Spielername, öffentlichem Profil und Freundschaften, und die lokale Kopie auf dem Gerät entfernt. Reste in technischen Backups des Dienstleisters werden nach den Aufbewahrungsfristen von Google gelöscht.

**Tippspiel:** Tipprunden löschen wir spätestens sechs Monate nach Ende des Turniers. Der Spielleiter kann Mitspieler vorher entfernen, und du kannst die Tipprunde jederzeit selbst verlassen. Möchtest du, dass dein Name und deine Tipps früher gelöscht werden, schreib an **leave26@gmail.com** und nenne den Code der Tipprunde und deinen Namen.

Wenn du dich nur abmeldest, bleiben deine Daten in deinem Konto und werden bei der nächsten Anmeldung wiederhergestellt.

## 8. Sicherheit

Daten werden verschlüsselt übertragen (TLS). Zugriffsregeln stellen sicher, dass jeder angemeldete Nutzer nur seine eigenen Daten lesen und ändern kann.

## 9. Deine Rechte

Je nach anwendbarem Recht hast du das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung der Bearbeitung, Datenübertragbarkeit und Widerspruch. Um deine Rechte auszuüben, schreib an **leave26@gmail.com**.

Du hast ausserdem das Recht, dich bei einer Datenschutz-Aufsichtsbehörde zu beschweren: in der Schweiz beim Eidgenössischen Datenschutz- und Öffentlichkeitsbeauftragten (EDÖB), in der EU bei der Behörde deines Wohnsitzlandes.

## 10. Kinder

Leave26 richtet sich nicht an Kinder unter 13 Jahren. Für die Nutzung ist ein Google-Konto nötig; es gelten die Altersvorgaben von Google.

## 11. Änderungen

Wir können diese Datenschutzerklärung anpassen, wenn sich Leave26 ändert, zum Beispiel bei neuen Funktionen. Das Datum oben zeigt die aktuelle Version. Wesentliche Änderungen kündigen wir in der App an.
