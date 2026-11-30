# Admin-Bereich

Unter **/admin** gibt es einen eigenen, passwortgeschützten Bereich. Er ist nur über die Adresse erreichbar (z. B. `https://<deine-domain>/admin`), in der App gibt es keinen Link dorthin.

- **Übersicht:** Statistik pro Mitbewohner (erledigt / zugeteilt, überfällig, zuletzt erledigt) und alle Aufgaben dieser Woche plus überfällige
- **Eingreifen:** Aufgabe einer anderen Person geben, als erledigt markieren oder wieder öffnen, löschen, manuell vergeben, die ganze Woche neu verteilen, überfällige Aufgaben einer Person erlassen
- **Statistik zurücksetzen:** löscht alle erledigten Aufgaben aus früheren Wochen (die Zähler starten neu). Aktuelle Woche und offene Aufgaben bleiben.
- **Protokoll leeren:** löscht alle Protokolleinträge (ein Eintrag über das Leeren bleibt stehen)
- **Protokoll:** Alles, was passiert, mit Zeit und Person: Logins (auch fehlgeschlagene), Registrierungen, erledigte Aufgaben, „Spontan abwesend“, Abwesenheiten, Änderungen an Aufgabenvorlagen, Wochenverteilung und alle Admin-Aktionen. Einträge werden nach 365 Tagen gelöscht.

## Passwort einrichten

Das Admin-Passwort ist **kein** Mitbewohner-Passwort. Es wird als Secret in Cloudflare hinterlegt:

1. Cloudflare Dashboard → Workers & Pages → `wg-putzplan` → Settings → Variables and Secrets
2. **Secret** `ADMIN_PASSWORD` anlegen (für Production) → speichern → neu deployen

Ohne dieses Secret ist der Admin-Bereich gesperrt.

Lokal testen: In `.dev.vars` die Zeile `ADMIN_PASSWORD=...` ergänzen.

## Sicherheit

- Die Admin-Anmeldung gilt 12 Stunden und nur im aktuellen Browser-Tab. Abmelden beendet sie sofort.
- Nach 5 falschen Passwörtern innerhalb von 15 Minuten ist die Anmeldung für 15 Minuten gesperrt.
- Alle `/api/admin/*`-Endpunkte sind nur mit gültiger Admin-Anmeldung erreichbar. Der frühere offene Endpunkt `/api/admin/logs` wurde entfernt.
