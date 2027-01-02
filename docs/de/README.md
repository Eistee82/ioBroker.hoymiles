![Logo](../../admin/hoymiles.png)

# ioBroker.hoymiles — Hoymiles HMS-Mikrowechselrichter und HAT-Hybrid-Wechselrichter

## Unterstützte Wechselrichter

Dieser Adapter ist für **Hoymiles HMS Mikrowechselrichter mit integrierter WiFi- (oder WiFi+Bluetooth-) DTU** (DTUBI) konzipiert.

**Lokal (TCP)** = direkte TCP/Protobuf-Verbindung auf Port 10081 (WiFi-Modelle). **Lokal (BLE)** = lokal über Bluetooth via [ESPHome Bluetooth Proxy](https://esphome.io/projects/?type=bluetooth) (WB-Serie). **Cloud** = S-Miles Cloud API — automatische Erkennung, Echtzeitdaten (schneller Burst-Kanal ~1,5–3 s), Energie-Aggregate, Netzprofil, Wechselrichter ein/aus + Neustart, DTU-Neustart.

| Modell | Strings | Lokal (TCP) | Lokal (BLE)² | Cloud | Status |
|--------|:---:|:---:|:---:|:---:|--------|
| HMS-300W-1T | 1 | ✅ | — | ✅ | Ungetestet |
| HMS-350W-1T | 1 | ✅ | — | ✅ | Ungetestet |
| HMS-400W-1T | 1 | ✅ | — | ✅ | **Getestet** (Lokal + Cloud-Relay, DTU-Firmware V01.01.01) |
| HMS-450W-1T | 1 | ✅ | — | ✅ | Ungetestet |
| HMS-500W-1T | 1 | ✅ | — | ✅ | Ungetestet |
| HMS-600W-2T | 2 | ✅ | — | ✅ | Ungetestet |
| HMS-700W-2T | 2 | ✅ | — | ✅ | Ungetestet |
| HMS-800W-2T | 2 | ✅ | — | ✅ | **Getestet** (Lokal + Cloud; lokal + Cloud-Relay auch mit DTU-Firmware V01.01.01) |
| HMS-900W-2T | 2 | ✅ | — | ✅ | Ungetestet |
| HMS-1000W-2T | 2 | ✅ | — | ✅ | **Getestet** (Lokal) |
| HMS-1600DW-4T | 4 | ✅ | — | ✅ | Ungetestet |
| HMS-1800DW-4T | 4 | ✅ | — | ✅ | Ungetestet |
| HMS-2000DW-4T | 4 | ✅ | — | ✅ | Ungetestet |
| HMS-600-2WB | 2 | ❌¹ | ✅ | ✅ | Ungetestet |
| HMS-700-2WB | 2 | ❌¹ | ✅ | ✅ | Ungetestet |
| HMS-800-2WB | 2 | ❌¹ | ✅ | ✅ | **Getestet** (Cloud; BLE-Gateway-Pfad im Test) |
| HMS-900-2WB | 2 | ❌¹ | ✅ | ✅ | Ungetestet |
| HMS-1000-2WB | 2 | ❌¹ | ✅ | ✅ | Ungetestet |
| HMS-1600-4WB | 4 | ❌¹ | ✅ | ✅ | Ungetestet |
| HMS-1800-4WB | 4 | ❌¹ | ✅ | ✅ | Ungetestet |
| HMS-2000-4WB | 4 | ❌¹ | ✅ | ✅ | Ungetestet |

¹ Die **WB-Serie** (vermarktet als **„HiFlow Pro"**) hat keinen lokalen TCP-Port — der einzige lokale Kanal ist Bluetooth LE. Auslesen entweder **lokal über Bluetooth** (Spalte *Lokal (BLE)*) oder über die **Cloud**. Alle WB-Modelle nutzen dieselbe Plattform; getestet ist bisher nur die HMS-800-2WB.

² **Lokal (BLE)** benötigt einen [ESPHome Bluetooth Proxy](https://esphome.io/projects/?type=bluetooth) (ein günstiger ESP32) im Netzwerk oder Bluetooth im ioBroker-Host, geteilt über den Adapter [ble-gateway](https://github.com/ioBroker/ioBroker.ble-gateway) — der Adapter liest und steuert den Wechselrichter dann lokal über Bluetooth, ohne Cloud. Siehe [BLE-Gateway (ESPHome)](#ble-gateway-esphome) und [Bluetooth des ioBroker-Hosts](#bluetooth-des-iobroker-hosts-ble-gateway). WiFi-(T-)Modelle brauchen das nicht; sie nutzen den lokalen TCP-Weg.

**Cloud-only-Betrieb:** Jeder unterstützte Wechselrichter im S-Miles-Konto funktioniert auch ganz ohne lokale Verbindung — der Adapter erkennt ihn automatisch und liefert über die Cloud Echtzeitleistung (Burst-Kanal), Energie-Aggregate, das Netzprofil sowie die Befehle Wechselrichter ein/aus + Neustart (`inverter.active` / `inverter.reboot`) und DTU-Neustart (`dtu.reboot`). Die übrigen Befehle (Leistungslimit, Sperren, Warnungen quittieren, …) erfordern die lokale TCP-Verbindung.

### Hybrid-Wechselrichter mit Batterie (HAT-Serie) — Cloud, nur lesend, experimentell

Ein Hoymiles-**Hybrid-Wechselrichter** im S-Miles-Konto — Referenzanlage: **HAT-6.0HV-EUG1** mit Batterie **HB-(10-23)S-G2**, dreiphasigem Netzzähler und DTS-WIFI-G1 — wird **über die Cloud** ausgelesen: dreiphasige AC-Werte, Notstrom-Ausgang (EPS), PV-Eingänge, die Batterie im Detail (Lade- und Gesundheitszustand, Zell- und Modul-Extremwerte), dazu der Energiefluss der Anlage und ihre Energiebilanz für heute, diesen Monat, dieses Jahr und gesamt — Netzbezug und -einspeisung, direkt genutzter PV-Strom, Verbrauch, Batterieladung und -entladung sowie die Autarkie, mit den Zahlen des Reiters „Ertrag & Verbrauch“ der S-Miles-App — und die Einnahmen und Kosten, wie die Cloud sie abrechnet. Unter dem Wechselrichter stehen außerdem die heutigen Verläufe von AC-Leistung, Batterieleistung und Ladezustand, die Alarmliste der Cloud und, auf Anforderung vom Gerät gelesen, die Batterie- und Trockenkontakt-(Relais-)Einstellungen. Die States stehen unter [Hybrid-Wechselrichter](#dtuserial--hybrid-wechselrichter-mit-batterie-hat-serie-cloud-dynamisch). Auch die **Messpunkte** der Anlage — Netzzähler, Verbraucher, ein PV-Zähler an einem Fremd-Wechselrichter, ein Generator — werden gelesen und erscheinen unterhalb der Station; siehe [Messpunkte der Anlage](#station-id--messpunkte-netzzähler-verbraucher-pv-zähler-generator-cloud-dynamisch). Das funktioniert für jede Anlage, für die die Cloud sie meldet, nicht nur für Hybrid-Wechselrichter.

- **Lesen, nicht steuern.** Betriebsmodus und Batterie-Einstellungen werden angezeigt (`<dtuSerial>.battery.*`), lassen sich aber nicht ändern — der Adapter hat keinen Datenpunkt, der die Arbeitsweise des Speichersystems verändert. Das Auslesen des Netzprofils, ein für Mikro-Wechselrichter gebauter Befehl, wird an einen Hybrid-Wechselrichter nicht gesendet.
- **Die drei bestehenden Befehle arbeiten so, wie das S-Miles-Portal sie sendet.** Die Gerätewartung des Portals bietet für einen HAT-Wechselrichter genau *Einschalten*, *Abschaltung* und *Neustart* an, für seine DTU einen *Neustart* — das sind `inverter.active`, `inverter.reboot` und `dtu.reboot` des Adapters. Bei einer Speicheranlage gehen sie mit dem Gerätetyp des Wechselrichters und der Speicher-Variante des DTU-Neustarts hinaus, genau wie im Portal. Sie wurden gegen den Code des Portals geprüft, aber **nicht an echter Hardware ausgeführt** — das Abschalten eines Speicher-Wechselrichters nimmt auch den Notstrom-Ausgang vom Netz, also bewusst einsetzen.
- **Benötigt ein Installateur-Konto** (eines, das sich auf global.hoymiles.com anmelden kann). Für die S-Miles-Home-API ist der zugehörige Endpunkt nicht bekannt.
- **Aktualisierungsrate:** Der schnelle Echtzeitkanal funktioniert auch bei einer Speicheranlage, auch im reinen Cloud-Betrieb: PV-, Netz-, Last- und Batterieleistung (`station-<id>.grid.*`) sowie der Ladezustand der Batterie (`<dtuSerial>.battery.soc`) kommen etwa alle 10 s — an der Referenzanlage gemessen liefert das Gerät wirklich in diesem Takt, schnelleres Abfragen bringt nichts Neueres. Anders als bei Mikro-Wechselrichtern hat der Kanal für eine Speicheranlage keinen Geräte-Modus; alles Übrige (Phasen, EPS, PV-Eingänge, Batterie-Details, Zähler) folgt deshalb dem normalen Upload des Geräts in die Cloud, etwa alle 5 Minuten.
- **Welche Werte schnell sind und welche nicht.** Live (etwa alle 10 s) kommen genau fünf Werte: `station-<id>.grid.power` (PV), `grid.gridPower`, `grid.loadPower`, `grid.batteryPower` und `<dtuSerial>.battery.soc`. `grid.gridPower` *ist* der Live-Wert des Netzzählers. Alles andere — auch die phasenweisen Werte unter `gridMeter.*`, `load.*` und `pvMeter.*` — ist nur so frisch wie der letzte Upload des Geräts in die Cloud (etwa alle 5 Minuten); schneller bietet die Cloud sie nicht an, auch dem Portal nicht.
- **Vorzeichen.** `grid.gridPower` ist +Bezug/−Einspeisung und `grid.batteryPower` +Entladen/−Laden, jeweils aus dem Energiefluss-Graphen der Cloud. Die Geräte- und Zählerwerte werden so durchgereicht, wie die Cloud sie liefert — dabei meldet der Netz*zähler* Bezug als **negative** Wirkleistung (`gridMeter.power` stand auf −284 W, während `grid.gridPower` +278 W zeigte).
- Gebaut anhand einer einzigen Anlage, ausgelesen über das Cloud-Konto ihres Besitzers (danke an BastiBerlin) — Rückmeldungen von anderen Anlagen sind willkommen.

> Dieser Adapter funktioniert **NICHT** mit: HMS-1600/1800/2000-4T ohne "DW", HM-Serie, MI-Serie, externen DTU-Sticks oder HMT-Dreiphasenmodellen.

## Konfiguration

Öffne die Adapter-Konfiguration in der ioBroker Admin-Oberfläche.

### Lokale Verbindung (TCP)

| Einstellung | Standard | Beschreibung |
|-------------|----------|--------------|
| **Lokal aktivieren** | an | Direkte TCP/Protobuf-Verbindung aktivieren. Der Adapter hält eine persistente TCP-Verbindung mit Protobuf-Heartbeat. |
| **DTU-Geräte** | (leer) | Tabelle mit DTU IP-Adressen/Hostnamen. Pro DTU eine Zeile hinzufügen. |
| **Datenabfrage-Intervall** | 5s | Sekunden zwischen Datenanfragen (0-300). 0 = schnellstmöglich (~1s pro Zyklus). |
| **Config/Alarm Abfragefaktor** | 6 | Config und Alarme werden nur bei jedem X-ten Datenzyklus abgefragt. |
| **Totzone Leistungslimit** | 1 % | Kleinere Änderungen des Leistungslimits werden nicht an das Gerät gesendet. Jedes Setzen beschreibt zwei Flash-Sektoren. 0 = aus. |
| **Mindestabstand Leistungslimit** | 60 s | Kürzester Abstand zwischen zwei Schreibvorgängen von Leistungslimit, Leistungsfaktor oder Blindleistung — sie teilen sich eine Speicherzelle, der Abstand gilt deshalb für alle drei zusammen. 0 = aus. |
| **Cloud-Relay** | an | Echtzeitdaten im Namen der DTU an die Hoymiles Cloud weiterleiten. Ohne diese Option blockiert die lokale TCP-Verbindung den Cloud-Upload der DTU. |

> **DTU-Firmware ab V01.01.01 verschlüsselt die lokale Verbindung.** Der Adapter erkennt das an der ersten Antwort der DTU und schaltet von selbst auf AES-128-GCM um — nichts einzustellen. Eine solche DTU spricht auch mit der Cloud per TLS (Port 10083), und das Cloud-Relay zieht mit: Es verbindet sich immer mit dem Server und Port, die in der DTU selbst konfiguriert sind (`config.serverDomain` / `config.serverPort`), auf Port 10083 per TLS, auf Port 10081 per Klartext-TCP. Ältere Firmware (bis V01.00.07) funktioniert unverändert weiter.

### Cloud-Verbindung (S-Miles)

| Einstellung | Standard | Beschreibung |
|-------------|----------|--------------|
| **Cloud aktivieren** | aus | Hoymiles S-Miles Cloud-API aktivieren |
| **S-Miles E-Mail** | — | E-Mail-Adresse des S-Miles Kontos |
| **S-Miles Passwort** | — | Passwort des S-Miles Kontos (verschlüsselt gespeichert) |
| **Schnelle Echtzeitdaten (Cloud)** | ein | Schnelle Sekunden-Leistungsdaten aus der Cloud abrufen (derselbe „Burst"-Kanal, den die Live-Ansicht der S-Miles-App nutzt). Für Wechselrichter **ohne** lokale Verbindung werden damit `grid.power` und `pvN.power` etwa alle 1,5–3 s aktualisiert (servergesteuert) statt nur alle ~80 s; lokal verbundene Wechselrichter behalten ihre direkten lokalen Echtzeitdaten. Die **Stations**-Summen unter `station-<id>.grid.*` kommen in jedem Setup aus diesem Kanal, auch in einem rein lokalen — eine stationsweite Summe kann keine lokale Verbindung liefern, deshalb fallen sie ohne diese Option auf den langsamen Cloud-Poll zurück und hinken der Summe der einzelnen Wechselrichter sichtbar hinterher. |

Alle Wechselrichter im Cloud-Account werden automatisch erkannt. Keine manuelle Seriennummer-Konfiguration nötig.

Beide Verbindungen können gleichzeitig aktiv sein. Lokale Daten haben Vorrang — Cloud-Daten werden eingetragen wenn die DTU offline ist (z.B. nachts).

#### Account-Typen — S-Miles Installer / Enduser / Home

Der Adapter akzeptiert Accounts aus allen drei offiziellen Hoymiles-Apps:

- **S-Miles Installer** (`com.hm.hemaiInstall1`)
- **S-Miles Enduser** (`com.hm.hemaiClient1`)
- **S-Miles Home** (`com.hm.balcony`)

Login ist ein einzelner v3-Flow plus anschließender Profil-Probe (`region_c → pre-insp → login → probe`):

- **pre-insp + login** entscheiden die Auth-Variante. Hoymiles hat 2026 alle Konten auf Argon2id (`v=3 + Salt`) vereinheitlicht — Installer-, Enduser- und Home-Konten nutzen heute dieselbe Argon2id-Challenge (Parameter aus der S-Miles-Home-Android-App: `t=3, m=32 MiB, p=1, hashLen=32, V13`). `v` ist damit kein Profil-Signal mehr. Die klassische `md5hex(password).sha256base64(password)`-Challenge bleibt als Fallback für Regionen, die noch `v=2` ausliefern.
- **probe** (`/pvm/.../select_by_page`) entscheidet anschließend, welche Daten-API der Server für dieses Konto freigibt:
  - probe akzeptiert → **installer**-Profil — das Konto funktioniert auf `global.hoymiles.com` und nutzt die volle `/pvm/...`-Web-API inkl. `latitude`/`longitude`/`address`/`local_time`/`status`/`warn_data` und Firmware-Versionsstrings.
  - probe abgelehnt (Server: *„can only be used for logging in to the S-Miles Home app"*) → **home**-Profil — vom Server auf `/pvmc/.../*_c` beschränkt. Diese Surface liefert die obigen Felder nicht, dafür aber Rückspeise-/Eigenverbrauchs-Energie und Strom-Tarif. Für die fehlenden Felder legt der Adapter **keine** States an — sie erscheinen nur, wenn die jeweilige Antwort den Wert tatsächlich enthält. `latitude` / `longitude` / `address` werden für Home-Konten zusätzlich über den `pvm-ext/station-ak/find`-Endpoint nachgeladen, den auch die S-Miles-Home-App selbst nutzt — damit funktioniert die Wetter-Abfrage.

> **Hinweis:** `dataeu.hoymiles.com:10081` (Klartext, ältere Firmware) und `dataeu.hoymiles.com:10083` (TLS, Firmware ab V01.01.01) sind die EU-Cloud-Relay-Server, an die DTUs ihre Daten pushen — **keine** User-Login-Server. Der Adapter regelt das Cloud-Relay automatisch (siehe *Cloud-Relay*).

#### Cloud-Login testen

Wenn unsicher: Knopf **Cloud-Login testen** neben dem Passwortfeld klicken. Er läuft die vier Phasen einmal mit den aktuellen Zugangsdaten durch (`region_c`, `pre-insp`, `login`, `probe`) und meldet `v` und Salt-Vorhandensein aus pre-insp, ob der Login einen Token produziert hat und welches Profil die Probe zuweist (`installer` / `home`). Das Ergebnis steht im Adapter-Log — gut für Forum-Bug-Reports. Der Test speichert keinen Token und ändert keinen Adapter-Zustand.

### BLE-Gateway (ESPHome)

Manche Wechselrichter — die **WB-Serie** (z. B. HMS-800-2WB) — sind nur über **Bluetooth** erreichbar, nicht über dein normales Netzwerk. Um sie ohne Cloud zu nutzen, hängst du eine kleine, günstige Bluetooth-Brücke ins Netzwerk (einen **ESPHome Bluetooth Proxy**). Der Adapter erreicht deinen Wechselrichter dann darüber.

**1. Bluetooth-Brücke einrichten.** Einen unterstützten ESP32 mit der fertigen Firmware flashen — nutze den Link **Bluetooth-Proxy flashen** in den Einstellungen oder <https://esphome.io/projects/?type=bluetooth>. In wenigen Metern Abstand zum Wechselrichter einstecken. Nichts zu konfigurieren.

**2. Wechselrichter hinzufügen.** In den Adaptereinstellungen den **BLE**-Tab öffnen, **BLE-Gateway aktivieren** einschalten und speichern. Solange der Wechselrichter eingeschaltet ist, auf **Erkannte Wechselrichter übernehmen** klicken — dein Wechselrichter erscheint in der Tabelle, Seriennummer und Adresse sind schon ausgefüllt. Die **PIN** eintragen (die, die du am Wechselrichter vergeben hast), **Aktiv** anhaken und speichern. Fertig — der Adapter verbindet.

**Gut zu wissen**

- Du wählst keine Brücke aus. Hast du mehrere, nutzt der Adapter automatisch die mit dem besten Signal.
- Findet **Erkannte Wechselrichter übernehmen** nichts, ist kein Wechselrichter in Bluetooth-Reichweite einer Brücke.
- Eine falsche PIN schaltet das Gerät wieder ab; der Grund steht im State `info.bleLastError`. PIN korrigieren und speichern, um es erneut zu versuchen. Jede falsche PIN kostet einen der 5 Versuche der DTU (geteilt mit der S-Miles-App); danach sperrt sich die DTU eine Zeit lang. Solange sie gesperrt ist, meldet der Adapter das einmal, sendet keine PIN und versucht es später erneut.
- Schaltet der Wechselrichter abends ab, endet die Bluetooth-Verbindung — die States werden als veraltet markiert (`info.connected` = `false`). Am Morgen verbindet der Adapter von selbst wieder. Klappt Bluetooth einmal nicht, liefert bei aktivierter Cloud-Verbindung die Cloud die Werte, bis Bluetooth wieder steht.

### Bluetooth des ioBroker-Hosts (ble-gateway)

Hat der Rechner, auf dem ioBroker läuft, selbst Bluetooth (eingebaut oder als USB-Bluetooth-Stick) und steht er in Reichweite des Wechselrichters, braucht es keinen ESPHome-Proxy. Einen Bluetooth-Controller kann immer nur ein Programm belegen; deshalb übernimmt ihn der Adapter [ble-gateway](https://github.com/ioBroker/ioBroker.ble-gateway) und teilt ihn über ioBroker mit allen anderen Bluetooth-Adaptern — dieser Adapter nutzt ihn gemeinsam mit ihnen.

**1. ble-gateway einrichten.** Den Adapter **ble-gateway** installieren, in seinen Einstellungen den Bluetooth-Controller wählen und ihn starten (Voraussetzungen wie BlueZ und die Rechte für den Bluetooth-Socket stehen in seiner Dokumentation).

**2. Hier einschalten.** In den Adaptereinstellungen den Tab **Bluetooth (BLE)** öffnen, **Bluetooth des ioBroker-Hosts (Adapter ble-gateway)** einschalten, die **ble-gateway-Instanz** wählen (normalerweise `ble-gateway.0`) und speichern. Danach den Wechselrichter wie oben hinzufügen: **Erkannte Wechselrichter übernehmen**, **PIN** eintragen, **Aktiv** anhaken, speichern.

**Gut zu wissen**

- ESPHome-Proxys und das Bluetooth des Hosts lassen sich zusammen nutzen. Das ble-gateway zählt als ein weiteres Gateway: Jeder Wechselrichter wird über das verbunden, das ihn am besten empfängt.
- Über ble-gateway bekommt der Adapter nur die Advertisements von Hoymiles-Wechselrichtern und der eingetragenen Adressen; `info.bleDiscovered` listet deshalb nur diese (ein ESPHome-Proxy zeigt auch alle anderen Bluetooth-Geräte in der Nähe). Das ble-gateway selbst steht dort mit Port `0`.
- `info.bleConnected` ist `true`, solange ble-gateway läuft und das Abonnement des Adapters angenommen hat. Stoppt oder startet ble-gateway neu, enden die Verbindungen zu den Wechselrichtern und kommen von selbst wieder.
- Jeder Frame geht als ein einziger Bluetooth-Schreibvorgang an den Wechselrichter. ble-gateway fordert beim Wechselrichter eine Paketgröße (MTU) von 256 Byte an, meldet aber nicht, was vereinbart wurde; die Frames des Adapters (höchstens etwa 160 Byte) passen. Ein Frame über 253 Byte wird mit einer Warnung im Log abgelehnt, statt unterwegs verloren zu gehen.

### Energiezähler anschließen (Shelly / ecotracker)

Ein per Bluetooth angebundener Wechselrichter (WB-Serie) kann einen **Energiezähler** mitbenutzen.
Damit siehst du nicht nur die Erzeugung, sondern auch, was gerade aus dem Netz kommt oder hineingeht
— und auf Wunsch regelt der Wechselrichter sich selbst so weit herunter, dass **nichts eingespeist**
wird (Nulleinspeisung).

**Voraussetzung:** Der Zähler muss im selben Netzwerk hängen und sich dort per mDNS ankündigen —
darüber löst der Wechselrichter die eingegebene MAC-Adresse auf.

**So geht's:** Im *Konfig-Manager* beim Wechselrichter das Zähler-Symbol anklicken, die MAC-Adresse
des Zählers eingeben (12 Hex-Ziffern, z. B. aus der Shelly-App oder dem Router; bereits an den
Wechselrichter gebundene Zähler stehen zur Auswahl) und die Betriebsart festlegen:

| Betriebsart | Wirkung |
| --- | --- |
| **Aus** | Im Dialog nicht angeboten. `meter.mode` auf `0` zu setzen sendet nichts — ein gebundener Zähler bleibt gebunden. |
| **Nur Zähler** | Der Wechselrichter liest den Zähler aus. Die Werte erscheinen unter `<Seriennummer>.meter.*`, geregelt wird nichts. |
| **Nulleinspeisung** | Zusätzlich behandelt der Wechselrichter den Zähler als Netzzähler und regelt seine Leistung selbst herunter, sobald Überschuss ins Netz ginge. |

Die Regelung läuft **im Wechselrichter selbst** — der Adapter stellt sie nur ein und schaut zu. Er
muss dafür nicht laufen. `inverter.powerLimit` gilt dabei weiter als Obergrenze: Die Regelung stellt
nie mehr ein als das Limit.

> **Wichtig:** Der Zähler muss sich im Netzwerk **per mDNS ankündigen**. Findet der Wechselrichter
> ihn dort nicht, nimmt er die Einstellung zwar an, holt aber nie Daten ab. Bei einem echten Shelly
> ist das ab Werk der Fall; bei einem Emulator (z. B. uni-meter) muss dessen mDNS-Dienst laufen.

**Gut zu wissen**

- `meter.gridPower` ist der Netzaustausch: positiv = Bezug, negativ = Einspeisung. Daneben rechnet
  der Wechselrichter `pvPower`, `loadPower` (= Netz + `plugPower` − `storagePower`), `plugPower` —
  seine eigene AC-Leistung — und `storagePower` — die Summe der gebundenen Shelly-Steckdosen (deren
  Vorzeichen ist nicht belegt).
- Je Phase gibt es `meter.l1Voltage`/`l1Current`/`l1Power` (entsprechend für L2 und L3) sowie
  `meter.frequency`. Die Leistung ist vorzeichenbehaftet: negativ heißt, dass diese Phase gerade
  einspeist.
- `meter.connected` zeigt, ob der Wechselrichter gerade aktuelle Daten vom Zähler hat. Er nimmt
  einen Zähler 20 s nach dessen letzter Meldung heraus und verbindet sich selbst neu. So lange
  behalten Netzaustausch, Verbrauch und die Phasenwerte ihren letzten Wert, markiert als nicht
  aktuell (`q = 0x42`).
- Den Zähler im Dialog erneut zu wählen ist nicht kostenlos: Jedes Binden schreibt die Zählerliste
  des Wechselrichters neu in seinen Flash-Speicher und ersetzt einen vorher gebundenen Zähler. Der
  Dialog sendet deshalb nur, wenn sich Zähler oder Betriebsart geändert haben.
- Nur die WB-Serie kann das. Die WiFi-Modelle (T-Serie) haben weder einen Zählereingang noch eine
  Regelung dafür; dort erscheint das Symbol gar nicht.

## Konfig-Manager

Der Adapter ist in den ioBroker-**Konfig-Manager** eingebunden: Jeder Wechselrichter und jede Cloud-Station erscheint als Kachel im *Konfig-Manager*-Tab der Admin-Oberfläche — mit Live-Status, Bedienelementen und einem Einstellungsdialog, ohne dass du eine eigene VIS-Ansicht bauen musst.

**Was angezeigt wird**

- Jede **DTU/Wechselrichter** (`<dtuSerial>`) und jede **Cloud-Station** (`station-<id>`), die der Adapter angelegt hat.
- Eine Live-**Verbindungsanzeige** (grün/rot) und bei lokal verbundenen DTUs die **WLAN-Signalqualität in Prozent** (0–100 %). Der Kacheltitel nutzt den Namen der Anlage, zu der der Wechselrichter gehört — den Namen, den du in der S-Miles-App vergeben hast — plus die DTU-Seriennummer (z. B. `Zuhause · 4143A01CEDE4`), wodurch jeder Wechselrichter eindeutig bleibt; ohne Anlage wird auf den Modellnamen oder die Seriennummer zurückgegriffen.
- **Live-Werte direkt auf der Kachel:** aktuelle Leistung (W), Tagesenergie (kWh), die Leistung jedes tatsächlich vorhandenen PV-Strangs (eine Zeile pro Strang) und die Wechselrichter-Temperatur — alles automatisch aktualisiert. Stationen zeigen die aggregierte Leistung, die **PV-Auslastung in Prozent**, Tages-, Jahres- und Gesamtenergie sowie Tages- und Gesamtertrag in der Währung der Anlage (die Ertragszeilen erscheinen nur, wenn in der Cloud ein Strompreis hinterlegt ist).
- Ein **Geräte-Icon** je Typ — flacher Mikro-Wechselrichter, hochkant dreiphasiger Wechselrichter (HMT-Reihe) oder Anlage/Station. Dieselben Icons werden auch für die Geräte-Objekte im Objektbaum verwendet.
- Ein **Firmware-Update-Hinweis**, wenn die Cloud eines meldet (aus `dtu.fwUpdateAvailable`).
- Der **„Mehr"**-Knopf öffnet eine schreibgeschützte Detailansicht, gegliedert in **Wechselrichter** (Modell, Seriennummer, Hardware-/Software-Version), **DTU / Firmware** (Seriennummer, Firmware-Stände, WLAN-Version, Update-Hinweis), **Netzwerk** (verbundene Adresse, Signalqualität, SSID, IP- und MAC-Adressen, DNS) und **Cloud-Server** (Domain, Port). Die Netzwerk- und Server-Abschnitte erscheinen nur bei lokal verbundenen Geräten, weil diese Werte ausschließlich über die lokale Verbindung kommen.

> **Warum dort nicht alle Netzwerkfelder auftauchen:** Die Konfigurationsnachricht der DTU ist für die **gesamte Hoymiles-DTU-Familie** gedacht und enthält neben den WLAN-Feldern auch einen Satz für **Kabel-Netzwerk** (IP, MAC, Subnetzmaske, Gateway, DHCP-Schalter) sowie Felder für **Mobilfunk** (APN, GPRS) und Sub-1-GHz-Funk. Die DTU füllt den Kabel-Satz nie (firmware-belegt für HMS-800-2WB und HMS-800W-2T), die Felder bleiben deshalb dauerhaft auf `0.0.0.0`, `00:00:00:00:00:00` bzw. `0`. Der Adapter blendet jedes Feld aus, für das das Gerät keinen echten Wert meldet — sonst stünde dort eine Adresse, die es gar nicht gibt — und zeigt keine DHCP-Zeile, weil ihre `0` wie „DHCP aus" aussähe. Stationen zeigen Leistung, Status und Standort.

**Steuern und Einstellungen — getrennt nach Persistenz**

Die Kachel spiegelt die schreibbaren Datenpunkte, ein Klick läuft also über den normalen Befehlsweg (lokaler TCP-Link bevorzugt, Cloud als Fallback). Die beiden Dialoge sind strikt danach getrennt, **was das Gerät behält**:

> ⚠️ Die Aufteilung folgt der Persistenz, firmware-belegt (`_fwanalysis/POWER_LIMIT_CHAIN_2T.md`): `inverter.powerLimit` (Prozent) wird im Flash der DTU und im EEPROM des Wechselrichters gespeichert und kostet pro Änderung zwei 4-KB-Flash-Sektoren, ist also eine Einstellung. `inverter.powerLimitWatt` (Watt, nur HMS-800W-2T-Familie über lokales TCP) bleibt auf beiden Seiten im RAM und ist nach einem Neustart des Wechselrichters weg, ist also ein Steuerelement.

**Steuern** (Regler-Symbol) — nichts davon übersteht einen Neustart der DTU:

- **Betrieb (Schalter):** Wechselrichter ein/aus, Wechselrichter sperren.
- **Laufzeit:** Leistungslimit in Watt (nur HMS-800W-2T-Familie über lokales TCP) und Cloud-Sendeintervall. Beide sind mit dem Hinweis versehen, dass das Gerät sie beim Neustart vergisst.

Über jedem Schieberegler steht der aktuelle Wert mit Einheit, da der Schieber selbst ihn nur während des Ziehens anzeigt.

**Einstellungen** (Zahnrad-Symbol, nur lokale Geräte) — alles, was die DTU dauerhaft behält:

- Leistungslimit, Leistungsfaktor-Limit, Blindleistungs-Limit.
- Jedes Feld trägt den Hinweis, dass häufiges Ändern den Speicher des Geräts verschleißt. Der Dialog schreibt **nur das Feld, das du tatsächlich geändert hast** — ein unverändertes Feld wird nicht neu geschrieben.
- Die drei teilen sich im Gerät eine Speicherzelle und überschreiben sich gegenseitig, deshalb sendet der Dialog **eine Änderung auf einmal**. Änderst du mehr als ein Feld, sendet er nichts und sagt dir das.

**Knöpfe auf der Kachel** (mit Bestätigung): Wechselrichter neustarten, DTU neustarten sowie — **nur wenn es etwas zu quittieren gibt** — Warnungen quittieren und Erdungsfehler quittieren. Der Warnungs-Knopf erscheint, solange `alarms.hasActive` gesetzt ist; der Erdungs-Knopf nur, solange die Alarmliste einen aktiven Eintrag mit dem Erdungs-Alarmcode (182) enthält. Solange die Alarmliste noch nicht gelesen wurde, bleiben beide aus.

> Auf der **WB-Serie** erscheint der Erdungs-Knopf grundsätzlich nicht: die Firmware nimmt den Befehl zwar an, führt ihn aber nachweislich nicht aus (leerer Zweig, Rückmeldung „kein Fehler"). Ein Knopf, der Erfolg meldet und nichts tut, ist irreführend. Auf der T-Serie wird der Befehl ausgeführt.

> **Hinweis zur Admin-Version:** Die Kachel nutzt bewusst nur Anzeigemittel, die auch ältere Admin-Versionen beherrschen. Der Admin 7.8.x bringt die Device-Manager-Oberfläche in der Fassung `dm-utils 3.0.x` mit, die eigene Status-Symbole (`indicators`) noch nicht kennt und kommentarlos verwirft — deshalb stehen WLAN-Qualität und PV-Auslastung dort, wo jede Version sie darstellt, und die Quittier-Symbole liegen in der Größe vor, in der sie erscheinen sollen (der Admin skaliert sie nicht).

Bei **reinen Cloud**-Wechselrichtern (keine lokale Verbindung, z. B. HMS-800-2WB) werden nur die Aktionen gezeigt, die die Cloud ausführen kann — Wechselrichter ein/aus, Wechselrichter neustarten, DTU neustarten —, weil die übrigen Befehle nur lokal möglich sind. Stationen zeigen nur Status und Details (keine Bedienelemente).

**Instanz-Aktionen** (über der Geräteliste): **Netzwerk durchsuchen** sucht im LAN nach DTUs und meldet die Funde, und **Cloud-Login testen** führt die Login-Diagnose aus. (Zum Neuladen der Liste dient der eingebaute Aktualisieren-Button des Konfig-Managers.)

> **Hinweis:** Erst später über die Cloud entdeckte Geräte (bis ~60 s nach dem Start) erscheinen nach einem Klick auf **Aktualisieren** oder beim erneuten Öffnen des Tabs; der Live-Status bereits gelisteter Geräte aktualisiert sich von selbst.

## Verbindungsmodi

Der Adapter unterstützt verschiedene Verbindungsmodi je nach Konfiguration:

| | Nur Lokal | Lokal + Relay | Nur Cloud | Lokal + Cloud | Lokal + Relay + Cloud |
|---|---|---|---|---|---|
| **TCP-Polling** | ja | ja | — | ja | ja |
| **Reconnect** | Backoff 1–60s | Backoff 1–60s | — | Backoff 1–60s | Backoff 1–60s |
| **Cloud-Relay** | — | HB 60s, Daten alle `serverSendTime` | — | — | HB 60s, Daten alle `serverSendTime` |
| **Cloud beim Start** | — | — | Komplett-Fetch | Komplett-Fetch | Komplett-Fetch |
| **Cloud (WR online)** | — | — | Alle 5min | Alle `serverSendTime` | 30s nach Relay-Send |
| **Cloud (WR offline)** | — | — | Alle 5min | Nur Wetter + FW | Nur Wetter + FW |

Die Relay-Spalten setzen mindestens ein TCP-Gerät voraus. Mit Bluetooth-Geräten (HMS-800-2WB)
allein gibt es kein Relay; die Cloud wird dann mit eigenem Takt abgefragt, alle `serverSendTime`,
unabhängig von der Relay-Einstellung. Ein verbundener Bluetooth-Wechselrichter zählt als lokale
Verbindung: Solange einer verbunden ist, fällt die Cloud-Abfrage nicht in den Nachttakt.

### Automatischer Reconnect

Der Wechselrichter (DTU) ist nur erreichbar wenn er Strom produziert (Sonne scheint). Der Adapter verbindet sich automatisch mit exponentiellem Backoff (1s, 2s, 4s, ... max 60s). Bei erfolgreicher Verbindung wird der Backoff auf 1s zurückgesetzt.

BLE-Geräte (HMS-800-2WB) arbeiten nach demselben Prinzip, aber in gröberen Stufen, weil jeder Versuch eine komplette GATT-Runde über den Bluetooth-Proxy ist: 5s, 10s, 20s, ... max 5min, Reset sobald das Pairing steht. Fehlversuche in der Nacht landen im `debug`-Log; nur der erste Fehlschlag einer Serie erscheint als Warnung.

### Cloud-Downlinks (Server → Adapter)

> **Das Relay betrifft nur die TCP-Geräte** (HMS-*-xT). Dort bedient die DTU einen einzigen
> Socket auf Port 10081: solange der Adapter lokal verbunden ist, kommt das Gerät selbst nicht
> in die Cloud — deshalb lädt der Adapter für es hoch. Ein per BLE angebundenes Gerät
> (HMS-800-2WB) hat keinen lokalen TCP-Port; der Adapter nimmt ihm seine Cloud-Verbindung nie
> weg, es lädt weiterhin selbst hoch. Für BLE-Geräte startet der Adapter deshalb **kein**
> Relay — es würde einen zweiten Datenstrom unter derselben Seriennummer erzeugen.
>
> Das Relay verbindet sich mit dem Server und Port aus der Konfiguration der DTU. Auf Port 10083
> (Standard der Firmware ab V01.01.01) spricht es TLS und prüft den Server gegen die Hoymiles-eigene
> CA, genau wie die DTU; auf Port 10081 spricht es Klartext-HM wie ältere Firmware. Die Rahmen darin
> sind in beiden Fällen dieselben — die DTU weist sich der Cloud gegenüber allein über ihre
> Seriennummer aus, nicht über ein Zertifikat.

Solange das Relay läuft, antwortet der Cloud-Server auf die Uploads und schickt gelegentlich
Befehle. Der Adapter ordnet **jede** dieser Nachrichten ihrem Firmware-Namen zu:

| Art | Beispiele | Verhalten |
|-----|-----------|-----------|
| Quittungen auf eigene Uploads | `InfoDataRes`, `HBRes`, `RealRes`, `HistoryRes` | Serverzeit und Zeitzonen-Offset werden gelesen; lehnt der Server einen Upload ab (`error_code ≠ 0`), erscheint eine Warnung im Log |
| Befehle | `CommandRes` (action) | werden über die lokale Verbindung an das Gerät weitergereicht, der Server bekommt Bestätigung und Status |
| Datenanfragen | Netzprofil (action 41), Version (action 4) | werden aus den lokal gelesenen Daten beantwortet |
| Nicht ausgeführt | OTA-Download (action 2/15), Konfigurationsschreiben (action 52–54 und 56/57) | werden **bewusst abgelehnt** und protokolliert — ein Firmware-Update oder eine Server-Umleitung wird nie unbeaufsichtigt ausgeführt |

Nachrichten, für die noch kein belegtes Verhalten feststeht, werden mit Namen und Länge
protokolliert statt verworfen. Ein nicht umgesetzter Downlink ist damit im Log erkennbar und
nicht mehr von „gar kein Downlink" zu unterscheiden.

### Nachtmodus

Wenn die lokale Verbindung abbricht (typischerweise bei Sonnenuntergang), wechselt der Adapter in den **Nachtmodus**:
- Das Cloud-Relay pausiert (sendet einmalig die letzten Daten, dann Trennung)
- Cloud-API reduziert sich auf Wetter-Updates und Firmware-Checks (keine Echtzeitdaten, da sich nichts ändert)
- Bei Wiederherstellung der lokalen Verbindung (Sonnenaufgang) verlässt der Adapter den Nachtmodus und nimmt den Normalbetrieb wieder auf

### State Quality

Der Adapter nutzt das ioBroker State-Quality-Attribut (`q`), um die Zuverlässigkeit und Herkunft der Datenwerte anzuzeigen:

| Quality | Wert | Bedeutung | Wann |
|---------|------|-----------|------|
| Gut | `0x00` (0) | Frische, lokale Daten | Normalbetrieb — Daten direkt von der DTU via TCP empfangen |
| Ersatzwert | `0x40` (64) | Cloud-Daten als Fallback | Wechselrichter-Daten von der Hoymiles Cloud-API statt lokal (Cloud-only Geräte) |
| Gerät nicht verbunden | `0x42` (66) | Veraltete Daten, Gerät offline | DTU-Verbindung verloren — Werte sind die letzten bekannten Messwerte vor dem Disconnect. Wird auch bei Cloud-Station-`grid.*` gesetzt, wenn der letzte Cloud-Upload der Station älter als ~20 min ist (DTU sendet nicht). |

**Betroffene Datenpunkte:** `grid.*`, `pv*.*`, `inverter.temperature`, `inverter.active`, `inverter.warnCount`, `inverter.warnMessage`, `inverter.activePowerLimit`, `inverter.powerLimitWatt`, `meter.*` außer den Einstellungen `meter.mode`, `meter.deviceId` und `meter.detected` — sowie die Cloud-Station-Messwerte `station-<id>.grid.*` (mit `0x42` markiert, solange die Station offline/veraltet ist).

Info-States (`info.*`), Config-States (`config.*`) und statische Cloud-Stationsdaten (Name, Adresse, Koordinaten, Warn-Flags) werden **nicht** von Quality-Änderungen betroffen.

**Automatischer Reset:** Wenn die lokale DTU-Verbindung wiederhergestellt wird, setzt die nächste erfolgreiche Datenantwort alle betroffenen States automatisch auf Quality `0x00` (gut) zurück. Ebenso: sobald eine Cloud-Station wieder Daten sendet, geht die `grid.*`-Quality auf `0x00` zurück und der Adapter führt sofort einen vollständigen Refresh durch (Details, Geräte, Firmware, Warnungen), bevor er zum normalen Poll-Zyklus zurückkehrt.

Das Quality-Attribut kann in Skripten und Visualisierungen genutzt werden, um zwischen aktuellen und veralteten Daten zu unterscheiden, z.B. durch Ausgrauen von Werten mit `q > 0`.

## Mehrere Wechselrichter

Dieser Adapter unterstützt mehrere Wechselrichter in einer einzigen Instanz:

- **Lokal:** Mehrere DTU IP-Adressen in der Gerätetabelle eintragen
- **Cloud:** Alle Wechselrichter und Stationen im Account werden automatisch erkannt

Jede DTU erstellt einen Geräteknoten mit der Seriennummer als ID:
```
hoymiles.0.4143A01CEDE4.grid.power
hoymiles.0.4143A01CEDE4.inverter.*
hoymiles.0.4143A01CEDE4.dtu.*
hoymiles.0.4143A01CEDE4.pv0.*
```

Cloud-Stationen erstellen aggregierte Geräteknoten:
```
hoymiles.0.station-12345.grid.power      ← Summe aller Wechselrichter
hoymiles.0.station-12345.grid.totalEnergy
hoymiles.0.station-12345.info.stationName
```

## Datenpunkte

Jedes Gerät und jede Anlage ist in diese Channels gegliedert. Ein Channel erscheint nur dort, wo es seine Daten gibt — die Abschnitte darunter führen die Datenpunkte jedes Channels auf.

| Channel | Name im Objektbaum | Wo |
|---------|--------------------|----|
| `<dtuSerial>.info` | Geräteinformationen | jede DTU |
| `<dtuSerial>.grid` | Netzeinspeisung | jede DTU |
| `<dtuSerial>.pv0` … `<dtuSerial>.pv3` | PV-Eingang 0 … 3 | je vorhandenem PV-Eingang des Wechselrichters |
| `<dtuSerial>.inverter` | Wechselrichter | jede DTU |
| `<dtuSerial>.dtu` | DTU | jede DTU |
| `<dtuSerial>.alarms` | Alarme & Warnungen | lokale Geräte |
| `<dtuSerial>.config` | DTU-Konfiguration | lokale Geräte |
| `<dtuSerial>.gridProfile` | Netzprofil | jede DTU (lokal gelesen, bei reinen Cloud-Geräten über die Cloud) |
| `<dtuSerial>.history` | Leistungsverlauf | lokale Tageskurve; bei Hybrid-Wechselrichtern zusätzlich die Cloud-Kurven |
| `<dtuSerial>.meter` | Energiezähler / Shelly-Zähler | erst wenn ein kabelgebundener oder Netzwerk-Zähler Daten liefert |
| `<dtuSerial>.eps` | Notstrom-Ausgang (EPS) | Hybrid-Wechselrichter (HAT-Serie, Cloud) |
| `<dtuSerial>.battery` | Batterie | Hybrid-Wechselrichter mit Batterie (Cloud) |
| `<dtuSerial>.dryContact` | Trockenkontakte (Relais) | Hybrid-Wechselrichter mit Relais-Hardware (Cloud) |
| `station-<id>.info` | Anlagen-Info | jede Cloud-Anlage |
| `station-<id>.grid` | Anlagen-Netzeinspeisung | jede Cloud-Anlage |
| `station-<id>.weather` | Wetter am Standort | jede Cloud-Anlage |
| `station-<id>.warn` | Anlagen-Warnungen | jede Cloud-Anlage |
| `station-<id>.gridMeter` | Netzzähler | Anlagen, für die die Cloud einen Netzzähler meldet |
| `station-<id>.load` | Verbraucher | Anlagen, für die die Cloud Verbraucher meldet |
| `station-<id>.pvMeter` | PV-Zähler (Fremd-Wechselrichter) | Anlagen, für die die Cloud einen PV-Zähler meldet |
| `station-<id>.generator` | Generator | Anlagen, für die die Cloud einen Generator meldet |

### `<dtuSerial>.grid.*` — Netzeinspeisung (pro DTU)

| Datenpunkt | Typ | Einheit | Beschreibung |
|------------|-----|---------|--------------|
| `grid.power` | number | W | Netzleistung |
| `grid.voltage` | number | V | Netzspannung |
| `grid.current` | number | A | Netzstrom |
| `grid.frequency` | number | Hz | Netzfrequenz |
| `grid.reactivePower` | number | var | Blindleistung |
| `grid.powerFactor` | number | — | Leistungsfaktor |
| `grid.dailyEnergy` | number | kWh | Tagesenergie |

### `<dtuSerial>.info.*` — Geräteinformation (pro DTU)

| Datenpunkt | Typ | Beschreibung |
|------------|-----|--------------|
| `info.connected` | boolean | Gerät verbunden (lokal oder Cloud) |
| `info.lastResponse` | number | Zeitpunkt der letzten Live-Daten-Antwort des Geräts (Unix-Timestamp in Millisekunden, nur lokal) |

### `<dtuSerial>.pv0.*` / `pv1.*` / … — PV-Eingänge (pro DTU)

PV-Channels werden dynamisch je nach Anzahl der Eingänge des Wechselrichters erstellt (`pv0` … `pv11`, maximal 12).

Die Anzahl ermittelt der Adapter in dieser Reihenfolge:

1. **Lokal:** aus der Geräteinformation des Wechselrichters selbst.
2. **Cloud:** aus dem Regelwörterbuch von Hoymiles, nachgeschlagen über das Präfix der Wechselrichter-Seriennummer — dieselbe Quelle, die auch die S-Miles-App verwendet. Damit werden alle Baureihen korrekt erkannt, auch `…-2WB` / `…-4WB`.
3. **Ersatzweise:** aus dem Modellnamen (`…-2T`, `…-4WB`, …) bzw. aus der Anzahl der Strings, die in den Live-Daten tatsächlich auftauchen.

| Datenpunkt | Typ | Einheit | Beschreibung |
|------------|-----|---------|--------------|
| `pvX.power` | number | W | Panel-Leistung |
| `pvX.voltage` | number | V | Panel-Spannung |
| `pvX.current` | number | A | Panel-Strom |
| `pvX.dailyEnergy` | number | kWh | Tagesenergie (nur lokal) |
| `pvX.totalEnergy` | number | kWh | Gesamtenergie (nur lokal) |

### `<dtuSerial>.inverter.*` — Wechselrichter-Status & Steuerung (pro DTU)

| Datenpunkt | Typ | Einheit | Schreibbar | Beschreibung |
|------------|-----|---------|------------|--------------|
| `inverter.serialNumber` | string | — | nein | Seriennummer |
| `inverter.model` | string | — | nein | Modell (Cloud) |
| `inverter.hwVersion` | string | — | nein | Hardware-Version |
| `inverter.swVersion` | string | — | nein | Software-Version |
| `inverter.temperature` | number | °C | nein | Temperatur |
| `inverter.powerLimit` | number | % | **ja** | Leistungslimit, 2–100 %, lokal. **Persistent:** die DTU speichert es in ihrem Flash und der Wechselrichter in seinem EEPROM, es ist also auch der Wert, mit dem der Wechselrichter jeden Morgen startet (bei der WB-Serie am Gerät noch nicht bestätigt). Es teilt sich in der DTU eine Speicherzelle mit `inverter.powerFactorLimit` und `inverter.reactivePowerLimit`: Wer einen dieser beiden schreibt, überschreibt das gespeicherte Limit. ⚠️ Jedes Setzen beschreibt Flash in beiden (siehe Warnung unten) — der Adapter drosselt es deshalb mit Totzone und Mindestabstand. Für eine schnelle Nulleinspeisungs-Regelung bei der HMS-800W-2T-Familie stattdessen `inverter.powerLimitWatt` verwenden. Über lokales TCP wird der Datenpunkt durch das Echo der DTU bestätigt (siehe unten) |
| `inverter.powerLimitWatt` | number | W | **ja** | Laufzeit-Leistungslimit in Watt, 0,1–3276,7 W in Schritten von 0,1 W. **Nur HMS-800W-2T-Familie über lokales TCP** — die WB-Serie kennt dieses Kommando nicht, dort wird der Datenpunkt nicht angelegt. Wirkt sofort und schreibt **weder den Flash der DTU noch das EEPROM des Wechselrichters** (action 211, firmware-belegt und live getestet), braucht also keine Drosselung und eignet sich für eine Nulleinspeisungs-Regelung. **Geht beim Neustart des Wechselrichters verloren** (jede Nacht) — danach gilt wieder `inverter.powerLimit`; der Adapter sendet es nicht erneut. Unterhalb von etwa 2 % der Nennleistung greift die eigene 2-%-Untergrenze des Wechselrichters. Bestätigung durch das Echo der DTU; Qualität `0x42` nach einem Verbindungsabbruch |
| `inverter.activePowerLimit` | number | % | nein | Aktives Leistungslimit in Prozent (live, lokal). Solange ein Watt-Limit (`inverter.powerLimitWatt`) gilt, wird es nicht aktualisiert — die DTU meldet dann Watt, das stattdessen in `inverter.powerLimitWatt` bestätigt wird |
| `inverter.active` | boolean | — | **ja** | Wechselrichter ein/aus (lokal; bei reinen Cloud-Geräten über die Cloud). Bei einem Hybrid-Wechselrichter wird der Wert aus der Cloud zurückgelesen: ein, solange die Cloud ihn als verbunden und im Netzbetrieb („On-grid Mode“) oder mit AC-Leistungsfluss meldet, aus bei getrennter Verbindung |
| `inverter.reboot` | boolean | — | **ja** | Wechselrichter neustarten (lokal; bei reinen Cloud-Geräten über die Cloud) |
| `inverter.powerFactorLimit` | number | — | **ja** | Leistungsfaktor-Limit (-1,0 bis -0,8 oder 0,8 bis 1,0, lokal). Wirkt nur, wenn das Netzprofil des Wechselrichters einen festen Leistungsfaktor freigibt — sonst lehnt der Wechselrichter ab, während die DTU trotzdem Erfolg meldet. ⚠️ Überschreibt das in der DTU gespeicherte Leistungslimit (dieselbe Speicherzelle) und beschreibt Flash wie dieses (action 47) — zusammen mit dem Leistungslimit gedrosselt |
| `inverter.reactivePowerLimit` | number | % | **ja** | Blindleistungs-Sollwert (-50 bis +50 %, lokal). Der Wechselrichter verwendet ihn als einfaches Verhältnis (Wert / 100) — die früher angezeigte Einheit Grad war falsch. Wirkt nur, wenn das Netzprofil des Wechselrichters eine feste Blindleistung freigibt — sonst lehnt der Wechselrichter ab, während die DTU trotzdem Erfolg meldet. ⚠️ Überschreibt das in der DTU gespeicherte Leistungslimit (dieselbe Speicherzelle) und beschreibt Flash wie dieses (action 48) — zusammen mit dem Leistungslimit gedrosselt |
| `inverter.cleanWarnings` | boolean | — | **ja** | Warnungen quittieren (lokal). Funktioniert auf beiden Geräteserien |
| `inverter.cleanGroundingFault` | boolean | — | **ja** | Erdungsfehler quittieren (lokal). ⚠️ **Auf der WB-Serie wirkungslos** — die Firmware nimmt den Befehl an, führt ihn aber nicht aus und meldet trotzdem Erfolg (firmware-belegt). Auf der T-Serie wird er ausgeführt |
| `inverter.lock` | boolean | — | **ja** | Wechselrichter sperren/entsperren (lokal) |
| `inverter.warnCount` | number | — | nein | SGSMO-Feld `warning_number`, Rohwert (lokal) — kein dokumentierter Warn-Code |
| `inverter.warnMessage` | string | — | nein | Aktive Warnungsmeldung aus der WCode-Alarmliste (lokal) |
| `inverter.linkStatus` | number | — | nein | Verbindungsstatus |

> **Bestätigung der beiden Leistungslimits (lokales TCP).** Die DTU meldet das zuletzt übernommene Limit in ihren Live-Daten zurück — nach `inverter.powerLimit` als Prozent, nach `inverter.powerLimitWatt` in Watt (live geprüft). Der Adapter bestätigt diese beiden Datenpunkte deshalb erst, wenn dieses Echo eintrifft, und zwar mit dem Wert, den die DTU meldet — nicht schon beim Senden. Ein unbestätigter Datenpunkt heißt also: die DTU hat ihn noch nicht übernommen. Das Echo enthält nur das **letzte** Kommando; es gilt also immer das zuletzt gesetzte der beiden Limits. Bei der WB-Serie und über die Cloud werden die Datenpunkte wie bisher beim Senden bestätigt (dort enthält das Feld die Stellgröße der Energieverwaltung, nicht das Kommando).

### `<dtuSerial>.dtu.*` — DTU-Information (pro DTU, nur lokal außer `dtu.reboot`)

| Datenpunkt | Typ | Einheit | Beschreibung |
|------------|-----|---------|--------------|
| `dtu.serialNumber` | string | — | DTU Seriennummer |
| `dtu.swVersion` | string | — | Software-Version |
| `dtu.hwVersion` | string | — | Hardware-Version |
| `dtu.signalQuality` | number | % | WLAN-Signalqualität (0–100, **kein dBm** — die DTU meldet dieselbe abgeleitete Qualität wie `config.wifiSignalQuality`) |
| `dtu.reboot` | boolean | — | DTU neustarten (**schreibbar**). Wird über die lokale Verbindung (TCP oder Bluetooth) gesendet, falls verbunden, sonst über die Cloud für cloud-only-Geräte |
| `dtu.wifiVersion` | string | — | WLAN-Version |
| `dtu.fwUpdateAvailable` | boolean | — | Firmware-Update verfügbar (1x täglich via Cloud geprüft) |
| `dtu.stepTime` | number | min | Cloud-Upload-Intervall — derselbe Wert wie `config.serverSendTime` (die DTU liest für beide dasselbe RAM-Byte). Frühere Versionen zeigten die Einheit Sekunden, das war falsch |
| `dtu.accessModel` | number | — | Netzwerk-Zugangsart (0=GPRS, 1=WiFi, 2=Ethernet). HMS-800-2WB und HMS-800W-2T melden immer 1 |
| `dtu.communicationTime` | number | — | Letzte Kommunikation (Unix-Timestamp) |
| `dtu.connState` | number | — | DTU Fehlercode (0=OK). HMS-800-2WB und HMS-800W-2T melden immer 0 — kein Statusanzeiger |

### `station-<id>.grid.*` — Stations-Aggregate (Cloud)

| Datenpunkt | Typ | Einheit | Beschreibung |
|------------|-----|---------|--------------|
| `grid.power` | number | W | Gesamtleistung der Station (live in ~1,5–3 s über den Burst-Kanal — auch in einem rein lokalen Setup; nur ~80 s, wenn der Burst abgeschaltet ist) |
| `grid.gridPower` | number | W | Netzaustauschleistung (Echtzeit, +Bezug/−Einspeisung) — nur bei Anlagen mit Zähler ≠ 0 |
| `grid.loadPower` | number | W | Last-/Verbrauchsleistung (Echtzeit) |
| `grid.batteryPower` | number | W | Batterieleistung (Echtzeit) — nur bei Batteriesystemen. Bei einer Speicheranlage: +Entladen/−Laden, wie in den Diagrammen des S-Miles-Portals; die Richtung stammt aus dem Energiefluss-Graphen der Cloud, so wie es auch das Portal macht |
| `grid.pvUtilization` | number | % | PV-Auslastung (Echtzeit) |
| `grid.dailyEnergy` | number | kWh | Tagesenergie |
| `grid.gridImportToday`, `grid.gridImportMonth`, `grid.gridImportYear`, `grid.gridImportTotal` | number | kWh | Von der Last aus dem Netz bezogene Energie heute / diesen Monat / dieses Jahr / gesamt — nur bei Anlagen mit Batterie oder Netzzähler; Quelle: Reiter „Ertrag & Verbrauch“ der S-Miles-App |
| `grid.gridExportToday`, `grid.gridExportMonth`, `grid.gridExportYear`, `grid.gridExportTotal` | number | kWh | Ins Netz eingespeiste PV-Energie heute / diesen Monat / dieses Jahr / gesamt — nur bei Anlagen mit Batterie oder Netzzähler; Quelle: Reiter „Ertrag & Verbrauch“ der S-Miles-App |
| `grid.pvToLoadToday`, `grid.pvToLoadMonth`, `grid.pvToLoadYear`, `grid.pvToLoadTotal` | number | kWh | Direkt von der Last genutzte PV-Energie heute / diesen Monat / dieses Jahr / gesamt — nur bei Anlagen mit Batterie oder Netzzähler; Quelle: Reiter „Ertrag & Verbrauch“ der S-Miles-App |
| `grid.consumptionToday`, `grid.consumptionMonth`, `grid.consumptionYear`, `grid.consumptionTotal` | number | kWh | Verbrauch heute / diesen Monat / dieses Jahr / gesamt (Last aus PV + Batterie + Netz) — nur bei Anlagen mit Batterie oder Netzzähler; Quelle: Reiter „Ertrag & Verbrauch“ der S-Miles-App |
| `grid.selfSufficiencyToday`, `grid.selfSufficiencyMonth`, `grid.selfSufficiencyYear`, `grid.selfSufficiencyTotal` | number | % | Autarkie heute / diesen Monat / dieses Jahr / gesamt: Anteil des Verbrauchs, der nicht aus dem Netz kam, eine Nachkommastelle, 0 solange nichts verbraucht wurde — berechnet wie in der App — nur bei Anlagen mit Batterie oder Netzzähler; Quelle: Reiter „Ertrag & Verbrauch“ der S-Miles-App |
| `grid.batteryChargeToday`, `grid.batteryChargeMonth`, `grid.batteryChargeYear`, `grid.batteryChargeTotal` | number | kWh | Aus PV in die Batterie geladene Energie heute / diesen Monat / dieses Jahr / gesamt — nur bei Batteriesystemen |
| `grid.batteryDischargeToday`, `grid.batteryDischargeMonth`, `grid.batteryDischargeYear`, `grid.batteryDischargeTotal` | number | kWh | Von der Last aus der Batterie bezogene Energie heute / diesen Monat / dieses Jahr / gesamt — nur bei Batteriesystemen |
| `grid.monthEnergy` | number | kWh | Monatsenergie |
| `grid.yearEnergy` | number | kWh | Jahresenergie |
| `grid.totalEnergy` | number | kWh | Gesamtenergie |
| `grid.co2Saved` | number | kg | CO2-Einsparung |
| `grid.treesPlanted` | number | — | Bäume-Äquivalent |
| `grid.electricityPrice` | number | /kWh | Strompreis |
| `grid.currency` | string | — | Währungscode |
| `grid.isBalance` | boolean | — | Nulleinspeisung aktiv |
| `grid.isReflux` | boolean | — | Rückspeisung aktiv |
| `grid.todayIncome`, `grid.monthIncome`, `grid.yearIncome`, `grid.totalIncome` | number | — | Ertrag heute / diesen Monat / dieses Jahr / gesamt. Wo die Cloud eine eigene Abrechnung führt (Anlagen mit Tarif), werden deren Zahlen verwendet; sonst werden heute/gesamt als Ertrag × Preis geschätzt |
| `grid.todayCost`, `grid.monthCost`, `grid.yearCost`, `grid.totalCost` | number | — | Stromkosten heute / diesen Monat / dieses Jahr / gesamt aus der Abrechnung der Cloud — nur bei Anlagen mit Tarif |

### `station-<id>.info.*` — Stationsinformation (Cloud)

| Datenpunkt | Typ | Beschreibung |
|------------|-----|--------------|
| `info.stationName` | string | Anlagenname |
| `info.stationId` | number | Anlagen-ID |
| `info.systemCapacity` | number | Anlagenleistung (kWp) |
| `info.address` | string | Anlagenstandort |
| `info.latitude` | number | GPS-Breitengrad |
| `info.longitude` | number | GPS-Längengrad |
| `info.stationStatus` | number | Anlagenstatus |
| `info.installedAt` | number | Installationsdatum |
| `info.timezone` | string | Zeitzone |
| `info.lastCloudUpdate` | number | Letztes Cloud-Update |
| `info.lastDataTime` | number | Letzte DTU-Datenzeit |

### `station-<id>.weather.*` — Wetter am Standort (Cloud)

| Datenpunkt | Typ | Einheit | Beschreibung |
|------------|-----|---------|--------------|
| `weather.icon` | string | — | Wetter-Icon-Code ([OpenWeatherMap](https://openweathermap.org/weather-conditions)) |
| `weather.description` | string | — | Wetterbeschreibung (z.B. "Klarer Himmel", "Regen", "Schnee") |
| `weather.temperature` | number | °C | Aktuelle Temperatur am Anlagenstandort |
| `weather.sunrise` | number | — | Sonnenaufgang (Unix-Timestamp ms) |
| `weather.sunset` | number | — | Sonnenuntergang (Unix-Timestamp ms) |

> **Wetter-Icon-Codes:** Die Codes folgen der [OpenWeatherMap-Konvention](https://openweathermap.org/weather-conditions). Um das Icon als Bild anzuzeigen: `https://openweathermap.org/img/wn/{icon}@2x.png`

### `station-<id>.warn.*` — Anlagen-Warnungen (Cloud)

Netz- und Zähler-Warnflags aus dem Cloud-Datensatz `station/find`. Alle boolesch — `true` bedeutet, die Bedingung ist gerade aktiv. Bei Installer-Konten kommen die Flags aus `station/find`; bei S-Miles-Home-Konten (wo `find_c` sie auslässt) fällt der Adapter auf die `realtime_c`-Antwort zurück. Dieser Fallback-Block trägt sechs der Flags — aber **nicht** `warn.powerLimited`, das es nur im Installer-Datensatz `station/find` gibt — daher bleibt `warn.powerLimited` bei Home-Konten auch bei aktiver Drosselung `false`. Die States erscheinen erst, sobald die Cloud aus einer der beiden Quellen einen `warn_data`-Block liefert.

| State | Typ | Beschreibung |
|-------|-----|--------------|
| `warn.stationOffline` | boolean | Anlage offline / Netzspannung weg. Wird gegen die Daten-Frische gegengeprüft: eine Anlage, die noch aktuelle Daten hochlädt, wird nie als offline gemeldet — auch wenn die Cloud kurzzeitig `s_uoff` setzt (z.B. während das Cloud-Relay beim Adapter-Start die DTU-Verbindung übernimmt) |
| `warn.gridUnstable` | boolean | Netzspannung instabil |
| `warn.gridFault` | boolean | Netzfehler / Netz-Anomalie |
| `warn.deviceAlarm` | boolean | Wechselrichter-Alarm — ein Wechselrichter hat eine aktive Störung (z. B. „PVx kein Eingang", wenn ein DC-Strang gezogen wird). Dieselbe Bedingung erscheint lokal und schneller unter `alarms.lastCode`/`alarms.lastMessage` |
| `warn.deviceIdWarning` | boolean | Geräte-ID-Warnung (ID-Konflikt / Diebstahlschutz) |
| `warn.meterFault` | boolean | Zählerfehler / Zähler-Warnung |
| `warn.powerLimited` | boolean | Leistungsreduktion aktiv (Drosselung / Leistungslimit). **Nur Installer-Konten** — bei Home-Konten nicht geliefert |

### `<dtuSerial>.history.*` — Tagesleistungskurve (pro DTU, lokal)

Der Wechselrichter führt seine eigene Tagesleistungskurve mit und legt sie im Flash ab. Der Adapter
holt sie im Slow-Poll (`0xa315`) — **ohne Cloud**, auf dem TCP- wie auf dem BLE-Weg.

Das Gerät teilt den Tag in Seiten zu höchstens 200 Messpunkten auf und meldet die Seitenzahl mit.
Der Adapter holt alle Seiten und veröffentlicht die Kurve erst, wenn der ganze Tag beisammen ist —
Seite 0 allein endet am Vormittag.

Gemessen an einem HMS-800W-2T: 903 Messpunkte im Minutentakt über 15 h, Tagesmaximum 602 W um
14:06 Uhr. Der HMS-800-2WB liefert dieselbe Kurve mit 300 s Schrittweite ab Mitternacht.

> **Zur Einheit:** Die Firmware nennt sie nicht — das Feld wird ohne Umrechnung aus dem
> Flash-Datensatz kopiert. Der Faktor 0,1 W ist deshalb **gemessen, nicht aus dem Code abgelesen**:
> integriert man die Kurve über den Tag, ergibt sie **4495 Wh** gegenüber den vom Gerät selbst
> gemeldeten **4500 Wh** — 0,12 % Abweichung. Ein Faktor 1 oder 0,01 läge um eine Zehnerpotenz
> daneben.

| Datenpunkt | Typ | Einheit | Schreibbar | Beschreibung |
|------------|-----|---------|------------|--------------|
| `history.powerJson` | string | W | nein | Tagesleistungskurve als JSON-Array, ein Wert je Zeitschritt |
| `history.startTime` | number | ms | nein | Zeitpunkt des **ersten** Messpunkts der Kurve |
| `history.stepTime` | number | s | nein | Sekunden zwischen zwei Messpunkten (2T: 60, 2WB: 300) |
| `history.dailyEnergy` | number | Wh | nein | Tagesenergie laut Gerät |
| `history.totalEnergy` | number | kWh | nein | Gesamtenergie laut Gerät |

Zeitstempel eines Punktes: `history.startTime + index * history.stepTime * 1000`.

### `<dtuSerial>.alarms.*` — Alarmdaten (pro DTU, lokal)

Gelesen beim Konfigurations-/Alarm-Poll. Über TCP fragt der Adapter mit dem Warnlisten-Befehl; diesen beantwortet die WB-Serie über Bluetooth nicht, dort fordert der Adapter die Warnliste deshalb direkt an, wie die S-Miles-App.

| Datenpunkt | Typ | Beschreibung |
|------------|-----|--------------|
| `alarms.count` | number | Gesamtzahl Alarme |
| `alarms.activeCount` | number | Aktive (ungelöste) Alarme |
| `alarms.hasActive` | boolean | Hat aktive Alarme |
| `alarms.json` | string | Vollständige Alarmliste als JSON |
| `alarms.lastCode` | number | Letzter Alarm-Code |
| `alarms.lastStartTime` | number | Letzter Alarm Startzeit |
| `alarms.lastEndTime` | number | Letzter Alarm Endzeit |
| `alarms.lastMessage` | string | Letzte Alarmmeldung (in der ioBroker-Systemsprache, sonst Englisch) |
| `alarms.lastData1` | number | Letzter Alarm Daten 1 (Rohwert Sensor) |
| `alarms.lastData2` | number | Letzter Alarm Daten 2 (Rohwert Sensor) |

### `<dtuSerial>.config.*` — DTU-Konfiguration (pro DTU, lokal)

> ⚠️ **WARNUNG — jedes Setzen eines Leistungslimits beschreibt Flash im Gerät.**
>
> Betroffen sind **`inverter.powerLimit`, `inverter.powerFactorLimit` und
> `inverter.reactivePowerLimit`** — die drei laufen über denselben Erfolgspfad (actions 8, 47
> und 48). **Nicht** betroffen ist `inverter.powerLimitWatt` (action 211), das im RAM bleibt.
> Der Wechselrichter schreibt bei jedem dieser Kommandos zusätzlich sein EEPROM neu (34 Wörter,
> jedes zurückgelesen). Die Firmware ruft am Ende des erfolgreichen Kommandos den Konfigurations-Serialisierer
> auf, der **zwei 4-KB-Flash-Sektoren löscht und neu schreibt** (HMS-800W-2T: `0x4080d642` →
> erase + write für Region 3 und Region 0xe; HMS-800-2WB: `sys_cfg_write` führt
> `nv_erase`+`nv_write` zweimal aus). Flash hat eine begrenzte Lebensdauer von einigen zehntausend
> Zyklen — eine sekündliche Nulleinspeisungs-Schleife nutzt ihn ab und kann das **Gerät dauerhaft
> zerstören**.
>
> **Die drei sind für die DTU ein einziger Befehl.** Sie legen ihren Wert in **derselben
> Speicherzelle** samt Flash-Kopie ab und nutzen einen gemeinsamen Befehlsplatz zum Wechselrichter
> (HMS-800-2WB `0x4080aa90`, HMS-800W-2T `0x40813492`). Wer den Leistungsfaktor oder die
> Blindleistung schreibt, **überschreibt deshalb das gespeicherte Leistungslimit** — auch dann, wenn
> der Wechselrichter den Wert anschließend ablehnt. Wird das Limit danach gebraucht, muss es neu
> gesendet werden.
>
> **Der Adapter schützt davor:** in den Einstellungen (Reiter *Lokal*) gibt es eine **Totzone**
> (Standard 1 %) und einen **Mindestabstand** (Standard 60 s). Änderungen unterhalb der Totzone
> oder zu kurz nach dem letzten Schreibvorgang eines der drei Werte werden nicht gesendet; der
> Datenpunkt wird mit dem zuletzt geschriebenen Wert bestätigt — dem, der noch im Gerät steht —, und
> im Log steht der Grund. Ist dieser Wert unbekannt (dazwischen wurde einer der anderen beiden
> geschrieben), bleibt der Datenpunkt unbestätigt. Beide Werte lassen sich anpassen oder mit 0 abschalten —
> wer bewusst schneller regeln will, kann das tun und trägt den Verschleiß.
>
> **Für eine Nulleinspeisung bei der HMS-800W-2T-Familie `inverter.powerLimitWatt` verwenden:** es
> wirkt sofort, in Watt, und schreibt weder den Flash der DTU noch das EEPROM des Wechselrichters.
> Es geht beim Neustart des Wechselrichters verloren — jede Nacht, weil er ohne Sonne abschaltet —
> danach gilt wieder der Prozentwert aus `inverter.powerLimit`. Die WB-Serie kennt dieses Kommando
> nicht: dort ist `inverter.powerLimit` das einzige Limit, mit dem oben beschriebenen Verschleiß. Mit
> einem angebundenen Zähler (`meter.mode`) regelt der Wechselrichter die Nulleinspeisung selbst, und
> `inverter.powerLimit` bleibt dabei die Obergrenze.

> ⚠️ **Konfiguration schreiben — der Adapter liest immer zuerst.**
>
> Die DTU übernimmt **jedes** Feld einer Konfigurationsnachricht, auch die, die das Protokoll wegen
> ihres Standardwerts gar nicht überträgt. Wer nur ein Feld schickt, löscht damit alle übrigen.
> Firmware-belegt für den HMS-800W-2T: `server_domain_name`, `serverport`, `limit_power_mypower`,
> `server_send_time`, `lock_password` und `lock_time` werden ungeprüft überschrieben. Am 2WB hat
> genau das in einem Live-Test die Server-Adresse, den Port und das Leistungslimit zerstört.
>
> Der Adapter schreibt deshalb **nie einen Teilsatz**: er liest die Konfiguration **unmittelbar vor
> dem Schreiben** vom Gerät, ändert darin nur das gewünschte Feld, schickt alles zurück und liest
> zur Bestätigung noch einmal. Ein Stand aus der regelmäßigen Abfrage könnte Minuten alt sein — ein
> dazwischen gesendetes Leistungslimit, ein Leistungsfaktor oder eine Blindleistung würde dann auf
> den alten Wert zurückgesetzt. Antwortet das Gerät nicht auf das Lesen, wird der Schreibvorgang
> **abgelehnt** und der Grund protokolliert — lieber nicht schreiben als unvollständig schreiben.
>
> Zwei Felder liefert das Gerät in anderer Byte-Reihenfolge, als es sie speichert (`lock_password`,
> `lock_time`: gelesen big-endian, geschrieben little-endian — beim 2T wie beim 2WB). Der Adapter
> rechnet sie vor dem Senden um, damit ein Schreibvorgang sie unverändert lässt.
>
> Die WLAN-Zugangsdaten rührt der Adapter dabei nicht an: das Gerät übernimmt sie nur, wenn ein
> zusätzliches Feld gesetzt ist, das der Adapter bewusst leer lässt.

| Datenpunkt | Typ | Einheit | Schreibbar | Beschreibung |
|------------|-----|---------|------------|--------------|
| `config.serverDomain` | string | — | nein | Cloud-Server Domain |
| `config.serverPort` | number | — | nein | Cloud-Server Port |
| `config.serverSendTime` | number | min | **ja** | Cloud-Sendeintervall (ganze Minuten, **5 bis 15** — der Bereich, auf den der Cloud-Weg der DTU selbst begrenzt; das Gerät übernimmt nur das untere Byte, 256 würde also ignoriert und aus 300 würde 44). Der Datenpunkt wird erst bestätigt, wenn das Gerät den neuen Wert meldet; behält es den alten, steht das im Log. ⚠️ **Nicht persistent und ohne Flash-Schreibvorgang** (firmware-belegt): SetConfig Feld 10 landet nur im RAM (2T V01.01.01 `gp-110092`, HMS-800-2WB `0x73820`); beim 2T schreibt der SetConfig-Weg Flash ausschließlich im WLAN-/AP-Passwort-Zweig, beim 2WB kann ein späteres Schreiben der Netz- oder Cloud-Einstellungen den Wert mitspeichern. Frühere Fassungen dieser Doku nannten es „Persistent (DTU-Flash)" — das war falsch. Nach einem Geräteneustart neu setzen |
| `config.wifiSsid` | string | — | nein | WLAN SSID |
| `config.wifiSignalQuality` | number | % | nein | WLAN-**Signalqualität 0–100**, trotz des Feldnamens **keine dBm**. Die Firmware rechnet sie aus dem rohen RSSI als `clamp(2*(95 - |rssi|), 0, 100)` und benennt beide Werte in ihrer eigenen Debug-Ausgabe `rssi` (roh) und `wifi_rssi` (dieser Wert). 46 entspricht etwa −72 dBm. Frühere Fassungen dieser Doku nannten es „echtes dBm, z. B. −65“ — das war falsch. Der rohe dBm-Wert liegt im Nachbarbyte und ist über keine vom Adapter genutzte Nachricht erreichbar. Dieselbe Größe führt das Gerät in der NetworkInfo-Nachricht als `csq` — dasselbe Byte, ein separater State wäre ein Duplikat |
| `config.invType` | number | — | nein | Wechselrichter-Typ. Der HMS-800-2WB meldet immer 0 |
| `config.netmodeSelect` | number | — | nein | Netzwerkmodus (0=GPRS, 1=WiFi, 2=Ethernet). HMS-800-2WB und HMS-800W-2T melden immer 1 |
| `config.netDhcpSwitch` | number | — | nein | DHCP-Schalter der Kabel-Schnittstelle. Von HMS-Wechselrichtern nie gefüllt (immer 0) — bedeutet nicht „DHCP aus" |
| `config.wifiIpAddress` | string | — | nein | WLAN IP-Adresse |
| `config.wifiMacAddress` | string | — | nein | WLAN MAC-Adresse |
| `config.dtuApSsid` | string | — | nein | DTU Access-Point SSID |
| `config.ipAddress` | string | — | nein | IP-Adresse der Kabel-Schnittstelle. Von HMS-Wechselrichtern nie gefüllt (immer 0.0.0.0) |
| `config.subnetMask` | string | — | nein | Subnetzmaske der Kabel-Schnittstelle. Von HMS-Wechselrichtern nie gefüllt (immer 0.0.0.0) |
| `config.gateway` | string | — | nein | Standard-Gateway der Kabel-Schnittstelle. Von HMS-Wechselrichtern nie gefüllt (immer 0.0.0.0) |
| `config.dnsServer` | string | — | nein | Standard-DNS-Server der DTU (typisch 1.1.1.1). Die DTU stellt ihn anstelle des DNS-Servers ein, den der Router vergibt |
| `config.macAddress` | string | — | nein | MAC-Adresse der Kabel-Schnittstelle. Von HMS-Wechselrichtern nie gefüllt (immer 00:00:00:00:00:00) |
| `config.meterKind` | string | — | nein | Konfigurierter Zählertyp. Leer bei Geräten ohne Zählereingang — der HMS-800W-2T hat keinen (firmware-belegt), dort ist ein leerer Wert die richtige Antwort. Der HMS-800-2WB meldet hier und in `config.meterInterface` denselben Text (typisch `NONE`), auch mit gebundenem Shelly-Zähler — ob ein Zähler gebunden ist, zeigt `meter.mode` |
| `config.meterInterface` | string | — | nein | Schnittstelle, an der der Zähler hängt |
| `config.zeroExportEnable` | number | — | nein | Nulleinspeisungs-Flag, wie von der DTU gemeldet. Von HMS-Wechselrichtern nie gefüllt (immer 0) — Nulleinspeisung mit Zähler zeigt `meter.mode` |
| `config.zeroExport433Addr` | number | — | nein | Nulleinspeisung 433-MHz-Adresse. Von HMS-Wechselrichtern nie gefüllt (immer 0) |
| `config.lockTime` | number | — | nein | Rohwert des Sperrzeit-Felds, so wie die DTU ihn meldet (vier Bytes, big-endian). Beim HMS-800-2WB ist das unterste Byte eines, das der Leistungslimit-Befehl schreibt (`0x7204b`), deshalb zeigt ein Gerät ohne Sperre z. B. 16777217. Was die Bytes als Sperrdauer bedeuten, ist nicht belegt |

### `<dtuSerial>.gridProfile.*` — Netzprofil (pro DTU, lokal — bei reinen Cloud-Geräten über die Cloud gelesen)

Das Netz-Anschlussprofil des Wechselrichters (Netz-/Sicherheitsparameter), lokal über DevConfigFetch gelesen. Alle nur lesbar. Spannungs-/Frequenzwerte richten sich nach der aktiven Netznorm (z. B. `DE_VDE4105_2018`). Funktions-Flags sind boolesch (`true` = Funktion aktiv).

| State | Typ | Einheit | Schreibbar | Beschreibung |
|-------|-----|---------|------------|--------------|
| `gridProfile.standard` | string | — | nein | Netznorm-Name (z. B. DE_VDE4105_2018) |
| `gridProfile.countryStdCode` | number | — | nein | Ländernorm-Code |
| `gridProfile.version` | number | — | nein | Netzprofil-Version |
| `gridProfile.nominalVoltage` | number | V | nein | Nennspannung |
| `gridProfile.lowVoltage1` | number | V | nein | Unterspannung 1 (LV1) |
| `gridProfile.lowVoltage1TripTime` | number | s | nein | LV1 max. Auslösezeit |
| `gridProfile.highVoltage1` | number | V | nein | Überspannung 1 (HV1) |
| `gridProfile.highVoltage1TripTime` | number | s | nein | HV1 max. Auslösezeit |
| `gridProfile.lowVoltage2` | number | V | nein | Unterspannung 2 (LV2) |
| `gridProfile.lowVoltage2TripTime` | number | s | nein | LV2 max. Auslösezeit |
| `gridProfile.avgHighVoltage10min` | number | V | nein | 10-Min-Mittel Überspannung |
| `gridProfile.nominalFrequency` | number | Hz | nein | Nennfrequenz |
| `gridProfile.lowFrequency1` | number | Hz | nein | Unterfrequenz 1 (LF1) |
| `gridProfile.lowFrequency1TripTime` | number | s | nein | LF1 max. Auslösezeit |
| `gridProfile.highFrequency1` | number | Hz | nein | Überfrequenz 1 (HF1) |
| `gridProfile.highFrequency1TripTime` | number | s | nein | HF1 max. Auslösezeit |
| `gridProfile.islandingDetection` | boolean | — | nein | Inselerkennung aktiv |
| `gridProfile.reconnectTime` | number | s | nein | Wiederzuschaltzeit |
| `gridProfile.reconnectHighVoltage` | number | V | nein | Wiederzuschalt-Überspannung |
| `gridProfile.reconnectLowVoltage` | number | V | nein | Wiederzuschalt-Unterspannung |
| `gridProfile.reconnectHighFrequency` | number | Hz | nein | Wiederzuschalt-Überfrequenz |
| `gridProfile.reconnectLowFrequency` | number | Hz | nein | Wiederzuschalt-Unterfrequenz |
| `gridProfile.rampUpRateNormal` | number | %/s | nein | Normale Hochlaufrate |
| `gridProfile.rampUpRateSoftStart` | number | %/s | nein | Soft-Start-Hochlaufrate |
| `gridProfile.freqWattActive` | boolean | — | nein | Frequenz-Watt aktiv |
| `gridProfile.freqWattStart` | number | Hz | nein | Frequenz-Watt Start (Fstart) |
| `gridProfile.freqWattDroopSlope` | number | %Pn/Hz | nein | Frequenz-Watt Droop-Steigung |
| `gridProfile.recoveryRampRate` | number | %Pn/s | nein | Wiederanlauf-Rampe |
| `gridProfile.recoveryHighFrequency` | number | Hz | nein | Wiederanlauf-Überfrequenz |
| `gridProfile.recoveryLowFrequency` | number | Hz | nein | Wiederanlauf-Unterfrequenz |
| `gridProfile.activePowerControlActive` | boolean | — | nein | Wirkleistungssteuerung aktiv |
| `gridProfile.powerRampRate` | number | %Pn/s | nein | Leistungs-Rampe |
| `gridProfile.voltVarActive` | boolean | — | nein | Volt-Var aktiv |
| `gridProfile.voltVarV1` | number | V | nein | Volt-Var Sollwert V1 |
| `gridProfile.voltVarQ1` | number | %Pn | nein | Volt-Var Sollwert Q1 |
| `gridProfile.voltVarV2` | number | V | nein | Volt-Var Sollwert V2 |
| `gridProfile.voltVarV3` | number | V | nein | Volt-Var Sollwert V3 |
| `gridProfile.voltVarV4` | number | V | nein | Volt-Var Sollwert V4 |
| `gridProfile.voltVarQ4` | number | %Pn | nein | Volt-Var Sollwert Q4 |
| `gridProfile.specifiedPowerFactorActive` | boolean | — | nein | Fester Leistungsfaktor aktiv |
| `gridProfile.powerFactor` | number | — | nein | Leistungsfaktor (cos φ) |
| `gridProfile.wattPowerFactorActive` | boolean | — | nein | Watt-Leistungsfaktor aktiv |
| `gridProfile.wattPowerFactorStart` | number | %Pn | nein | Watt-PF Startleistung |
| `gridProfile.powerFactorAtRatedPower` | number | — | nein | Leistungsfaktor bei Nennleistung |
| `gridProfile.reactivePowerControlActive` | boolean | — | nein | Blindleistungssteuerung aktiv |
| `gridProfile.reactivePower` | number | %Sn | nein | Blindleistung (VAR) |

### `<dtuSerial>.meter.*` — Verkabelter Energiezähler (pro DTU, lokal, dynamisch)

Meter-States werden automatisch erstellt wenn erstmals Zählerdaten von der DTU empfangen werden. Nur verfügbar wenn ein kompatibler verkabelter Energiezähler (DTU-Pro-Art, Modbus) angeschlossen ist.

| Datenpunkt | Typ | Einheit | Beschreibung |
|------------|-----|---------|--------------|
| `meter.totalPower` | number | W | Gesamtleistung (alle Phasen) |
| `meter.phaseAPower` | number | W | Phase A Leistung |
| `meter.phaseBPower` | number | W | Phase B Leistung |
| `meter.phaseCPower` | number | W | Phase C Leistung |
| `meter.powerFactorTotal` | number | — | Leistungsfaktor gesamt |
| `meter.energyTotalExport` | number | kWh | Gesamtenergie Export (Einspeisung) |
| `meter.energyTotalImport` | number | kWh | Gesamtenergie Import (Verbrauch) |
| `meter.voltagePhaseA` | number | V | Spannung Phase A |
| `meter.voltagePhaseB` | number | V | Spannung Phase B |
| `meter.voltagePhaseC` | number | V | Spannung Phase C |
| `meter.currentPhaseA` | number | A | Strom Phase A |
| `meter.currentPhaseB` | number | A | Strom Phase B |
| `meter.currentPhaseC` | number | A | Strom Phase C |
| `meter.energyPhaseAExport` | number | kWh | Phase A Energie Export |
| `meter.energyPhaseBExport` | number | kWh | Phase B Energie Export |
| `meter.energyPhaseCExport` | number | kWh | Phase C Energie Export |
| `meter.energyPhaseAImport` | number | kWh | Phase A Energie Import |
| `meter.energyPhaseBImport` | number | kWh | Phase B Energie Import |
| `meter.energyPhaseCImport` | number | kWh | Phase C Energie Import |
| `meter.powerFactorPhaseA` | number | — | Leistungsfaktor Phase A |
| `meter.powerFactorPhaseB` | number | — | Leistungsfaktor Phase B |
| `meter.powerFactorPhaseC` | number | — | Leistungsfaktor Phase C |
| `meter.faultCode` | number | — | Zähler-Fehlercode |

### `<dtuSerial>.meter.*` — Netzwerk-Energiezähler (Shelly / ecotracker, BLE-Serie, lokal, dynamisch)

Wird bei einem Wechselrichter der WB-Serie angelegt, sobald im *Config Manager* ein Zähler
gekoppelt wurde — siehe [Energiezähler anschließen](#energiezähler-anschließen-shelly--ecotracker).
Die T-Serie hat weder einen Zählereingang noch eine Regelung dafür, dort erscheinen diese
Datenpunkte nie.

| Datenpunkt | Typ | Einheit | Schreibbar | Beschreibung |
|------------|-----|---------|------------|--------------|
| `meter.mode` | number | — | **ja** | Betriebsart: `0` = nichts gesendet (Startwert, kein Befehl — ein gebundener Zähler bleibt gebunden), `1` = nur auslesen, `2` = Netzzähler für Nulleinspeisung. Jedes `1`/`2` schreibt die Bindungsliste des Wechselrichters neu in den Flash |
| `meter.deviceId` | string | — | **ja** | MAC des zu koppelnden Zählers, reines Hex oder mit Trennzeichen. Ist ein Zähler gekoppelt, überschreibt das Gerät den Wert mit der gemeldeten MAC, 12 Hex-Ziffern einschließlich führender Nullen |
| `meter.detected` | string | — | nein | An den Wechselrichter gebundene Zähler als MAC-Adressen (JSON-Liste). Das ist die Bindungsliste des Wechselrichters, keine Netzwerksuche: Vor dem ersten Binden ist sie leer, und nach einem Geräteneustart wurde sie leer beobachtet |
| `meter.connected` | boolean | — | nein | Ob der Wechselrichter gerade aktuelle Daten vom Zähler hat (20 s nach der letzten Meldung herausgenommen). Shelly-Steckdosen zählen nicht |
| `meter.lastData` | number | — | nein | Zeitstempel der letzten Zählermessung |
| `meter.gridPower` | number | W | nein | Netzaustausch: positiv = Bezug, negativ = Einspeisung. Als nicht aktuell markiert, solange der Zähler nicht liefert |
| `meter.pvPower` | number | W | nein | Vom Wechselrichter errechneter PV-Anteil |
| `meter.loadPower` | number | W | nein | Vom Wechselrichter errechneter Hausverbrauch (Netz + `plugPower` − `storagePower`). Als nicht aktuell markiert, solange der Zähler nicht liefert |
| `meter.storagePower` | number | W | nein | Summe der gebundenen Shelly-Steckdosen (der Name ist historisch; Vorzeichen nicht belegt) |
| `meter.plugPower` | number | W | nein | Eigene AC-Leistung des Wechselrichters, wie der Energiefluss sie verwendet (der Name ist historisch) |
| `meter.frequency` | number | Hz | nein | Netzfrequenz am Zähler |
| `meter.l1Voltage` | number | V | nein | Spannung L1 |
| `meter.l1Current` | number | A | nein | Strom L1 |
| `meter.l1Power` | number | W | nein | Leistung L1 (vorzeichenbehaftet: negativ = Einspeisung) |
| `meter.l2Voltage` | number | V | nein | Spannung L2 |
| `meter.l2Current` | number | A | nein | Strom L2 |
| `meter.l2Power` | number | W | nein | Leistung L2 (vorzeichenbehaftet) |
| `meter.l3Voltage` | number | V | nein | Spannung L3 |
| `meter.l3Current` | number | A | nein | Strom L3 |
| `meter.l3Power` | number | W | nein | Leistung L3 (vorzeichenbehaftet) |

### `<dtuSerial>.*` — Hybrid-Wechselrichter mit Batterie (HAT-Serie, Cloud, dynamisch)

Wird nur angelegt, wenn die Cloud unter der DTU einen Hybrid-Wechselrichter meldet; alle States sind nur lesbar und kommen aus der Cloud. Die Summenwerte des Wechselrichters nutzen die States, die jedes Gerät hat: `grid.power` (kombinierte Wirkleistung), `grid.frequency`, `inverter.temperature` (interne Umgebungstemperatur), `inverter.model` / `serialNumber` / `swVersion` sowie `pv0.*` / `pv1.*` (`power`, `voltage`, `current` und `dailyEnergy`, wenn die Cloud es liefert) für die PV-Eingänge — nur wenn am Hybrid-Wechselrichter wirklich PV angeschlossen ist; bei einer AC-gekoppelten Anlage, deren PV aus einem separaten Wechselrichter hinter einem PV-Zähler kommt (`station-<id>.pvMeter.*`), kennzeichnet die Cloud die Eingänge als unbenutzt, und es entstehen keine `pvN`-States. `battery.*` entsteht, sobald unter dem Wechselrichter eine Batterie hängt — es ist der eine Ort für alles zur Batterie; bei der Station stehen nur Energiefluss und Energiebilanz der Anlage (`grid.batteryPower`, `grid.batteryCharge*`, `grid.batteryDischarge*` für heute, Monat, Jahr und gesamt). Mit ⁺ markierte Zeilen gehören zum Wortschatz der Cloud für diese Geräte, wurden von der Referenzanlage aber nicht geliefert — sie erscheinen nur, wenn das eigene Gerät sie meldet.

| Datenpunkt | Typ | Einheit | Beschreibung |
|------------|-----|---------|--------------|
| `grid.l1Voltage`, `grid.l2Voltage`, `grid.l3Voltage` | number | V | AC-Spannung des Wechselrichters je Phase |
| `grid.l1Current`, `grid.l2Current`, `grid.l3Current` | number | A | AC-Strom des Wechselrichters je Phase |
| `grid.l1Power`, `grid.l2Power`, `grid.l3Power` | number | W | Wirkleistung des Wechselrichters je Phase |
| `grid.l1ReactivePower`, `grid.l2ReactivePower`, `grid.l3ReactivePower` | number | var | Blindleistung des Wechselrichters je Phase |
| `inverter.operatingState` | number | — | Betriebsstatus als Zahl (beobachtet: 3 = netzgebunden; die vollständige Werteliste ist noch nicht bekannt) |
| `inverter.operatingStateText` | string | — | Betriebsstatus im Wortlaut der Cloud |
| `inverter.busVoltage` | number | V | Zwischenkreisspannung |
| `inverter.drmMode` | number | — | DRM-Modus (Demand Response) |
| `inverter.pvPower` | number | W | PV-Leistung aller Eingänge zusammen |
| `inverter.pvEnergyToday` ⁺ | number | kWh | PV-Energie aller Eingänge heute |
| `inverter.pvHeatsinkTemperature`, `inverter.heatsinkTemperature`, `inverter.batteryHeatsinkTemperature` ⁺ | number | °C | Kühlkörpertemperaturen von PV-, Wechselrichter- und Batteriestufe |
| `inverter.powerFaultCode`, `inverter.safetyFaultCode` ⁺ | string | — | Fehlercodes des Leistungs- und des Sicherheits-Controllers |
| `eps.l1Voltage`, `eps.l2Voltage`, `eps.l3Voltage` | number | V | Spannung am Notstrom-Ausgang (EPS) je Phase |
| `eps.l1Current`, `eps.l2Current`, `eps.l3Current` | number | A | Strom am Notstrom-Ausgang (EPS) je Phase |
| `eps.l1Power`, `eps.l2Power`, `eps.l3Power` | number | W | Wirkleistung am Notstrom-Ausgang (EPS) je Phase |
| `battery.serialNumber`, `battery.model`, `battery.swVersion`, `battery.hwVersion` | string | — | Batterie-Stammdaten aus der Geräteliste der Cloud |
| `battery.capacity` | number | kWh | Installierte Batteriekapazität |
| `battery.connected` | boolean | — | Batterie laut Cloud online |
| `battery.type` | string | — | Batterietyp im Wortlaut der Cloud (z. B. `Li-Ion`) |
| `battery.soc` | number | % | Ladezustand — etwa alle 10 s über den schnellen Echtzeitkanal, sonst zusammen mit den übrigen Batteriewerten |
| `battery.soh` | number | % | Gesundheitszustand |
| `battery.state` | number | — | Batteriestatus als Zahl (beobachtet: 2 = Entladen) |
| `battery.stateText` | string | — | Batteriestatus im Wortlaut der Cloud |
| `battery.faultCode` | string | — | Fehlercode der Batterie (`0` = keiner) |
| `battery.voltage`, `battery.current`, `battery.power` | number | V / A / W | Messwerte aus dem Batteriemanagementsystem |
| `battery.cycles` ⁺ | number | — | Ladezyklen |
| `battery.heating`, `battery.heatingText` ⁺ | number / string | — | Heizstatus der Batterie, als Zahl und im Wortlaut der Cloud |
| `battery.workMode` | number | — | Betriebsmodus: 1 = Selbstverbrauch, 2 = Sparmodus, 3 = Backup, 4 = netzunabhängig, 5 = erzwungenes Laden, 6 = erzwungenes Entladen, 7 = Spitzendeckung, 8 = Nutzungszeit. Kommt mit der normalen Stationsabfrage — dafür wird nichts an das Gerät gesendet |
| `battery.readSettings` | boolean (Button) | — | Liest die Batterie-Einstellungen vom Gerät. **Liest nur** — die Anfrage geht aber bis zum Gerät hinunter und dauert einige Sekunden; sie läuft deshalb einmal pro Adapterstart und danach nur auf Knopfdruck |
| `battery.reserveSoc` | number | % | Reservierter Ladezustand des aktiven Betriebsmodus (aus dem Einstellungs-Abruf) |
| `battery.settingsJson` | string (JSON) | — | Die kompletten Einstellungen, wie das Gerät sie meldet: aktiver Modus plus die Parameter aller Modi (`k_1`…`k_8`: Reserve-SoC, Leistungsgrenzen, Zeitfenster, Tarife). Unverändert durchgereicht — die Parameter tragen keine Einheiten und unterscheiden sich je Modus |
| `battery.settingsUpdated` | number | — | Zeitpunkt des letzten Einstellungs-Abrufs |
| `dryContact.readSettings` | boolean (Button) | — | Liest die Trockenkontakt-(Relais-)Einstellungen vom Gerät — Generator-Start/Stopp-Schwellen, Lastregelungs-Zeitfenster, SoC-Grenzen. **Liest nur**; geht wie die Batterie-Einstellungen bis zum Gerät hinunter, läuft deshalb einmal pro Adapterstart und danach über diesen Button. Eine Anlage, deren Relais-Hardware keinen der bekannten Aktionscodes beantwortet, wird in Ruhe gelassen |
| `dryContact.mode` | number | — | Relaismodus (0 = aus) |
| `dryContact.settingsJson` | string (JSON) | — | Die kompletten Relais-Einstellungen, wie das Gerät sie meldet, unverändert |
| `dryContact.settingsUpdated` | number | — | Zeitpunkt des letzten Relais-Abrufs |
| `alarms.cloudActiveCount`, `alarms.cloudActiveJson` | number / string (JSON) | — | Aktive Alarme des Wechselrichters und seiner DTU, wie die Cloud sie listet (`code`, `time`, `source`, Rohdatenworte), beim Slow-Poll aktualisiert |
| `history.powerJson`, `history.batteryPowerJson`, `history.socJson`, `history.pvPowerJson` | string (JSON) | W / W / % / W | Tageskurven von AC-Leistung, Batterieleistung, Ladezustand und — bei PV am Wechselrichter — PV-Leistung, ein Wert je 5 Minuten; `history.startTime` (ms) und `history.stepTime` (s) wie bei der lokalen Kurve. Beim Slow-Poll aktualisiert |
| `battery.maxChargeCurrent`, `battery.maxDischargeCurrent` | number | A | Stromgrenzen, die die Batterie zulässt |
| `battery.chargeCutoffVoltage`, `battery.dischargeCutoffVoltage` | number | V | Spannungsgrenzen der Batterie |
| `battery.cellTempMax`, `battery.cellTempMin` | number | °C | Wärmste / kälteste Zelle |
| `battery.moduleTempMax`, `battery.moduleTempMin` | number | °C | Wärmstes / kältestes Modul |
| `battery.cellVoltageMax`, `battery.cellVoltageMin` | number | V | Höchste / niedrigste Zellspannung |
| `battery.moduleVoltageMax`, `battery.moduleVoltageMin` | number | V | Höchste / niedrigste Modulspannung |
| `battery.inverterVoltage`, `battery.inverterCurrent`, `battery.inverterPower` | number | V / A / W | Dieselbe Batterie, wie der Wechselrichter sie an seinen Klemmen misst |

### `station-<id>.*` — Messpunkte: Netzzähler, Verbraucher, PV-Zähler, Generator (Cloud, dynamisch)

Wird für jede Anlage aus der Cloud gelesen, die solche Messpunkte hat — der Adapter fragt nur ab, was die Cloud als vorhanden kennzeichnet. Eine Anlage ohne diese Messpunkte verursacht also keine zusätzliche Anfrage und bekommt keine zusätzlichen States. Alles nur lesbar; benötigt ein Installateur-Konto. Die Werte folgen dem Upload des Geräts in die Cloud (etwa alle 5 Minuten). Vorzeichen werden so durchgereicht, wie sie geliefert werden. Mit ⁺ markierte Zeilen wurden von der Referenzanlage nicht geliefert und erscheinen nur, wenn die eigene Anlage sie meldet.

| Datenpunkt | Typ | Einheit | Beschreibung |
|------------|-----|---------|--------------|
| `gridMeter.connected` | boolean | — | Netzzähler laut Cloud online |
| `gridMeter.power`, `gridMeter.reactivePower`, `gridMeter.powerFactor`, `gridMeter.frequency` | number | W / var / — / Hz | Summenwerte am Netzanschluss |
| `gridMeter.l1Voltage`, `gridMeter.l1Current`, `gridMeter.l1Power`, `gridMeter.l1ReactivePower`, `gridMeter.l1PowerFactor`, `gridMeter.l2Voltage`, `gridMeter.l2Current`, `gridMeter.l2Power`, `gridMeter.l2ReactivePower`, `gridMeter.l2PowerFactor`, `gridMeter.l3Voltage`, `gridMeter.l3Current`, `gridMeter.l3Power`, `gridMeter.l3ReactivePower`, `gridMeter.l3PowerFactor` | number | V / A / W / var / — | Messwerte des Netzzählers je Phase |
| `gridMeter.importToday`, `gridMeter.exportToday`, `gridMeter.l1ImportToday`, `gridMeter.l1ExportToday`, `gridMeter.l2ImportToday`, `gridMeter.l2ExportToday`, `gridMeter.l3ImportToday`, `gridMeter.l3ExportToday` ⁺ | number | kWh | Heute aus dem Netz bezogene / ins Netz eingespeiste Energie |
| `load.l1Voltage`, `load.l1Power`, `load.l2Voltage`, `load.l2Power`, `load.l3Voltage`, `load.l3Power` | number | V / W | Spannung und Wirkleistung auf der Verbraucherseite |
| `load.energyToday`, `load.l1EnergyToday`, `load.l2EnergyToday`, `load.l3EnergyToday` ⁺ | number | kWh | Heute verbrauchte Energie |
| `load.mode`, `load.modeText` ⁺ | number / string | — | Lastmodus, als Zahl und im Wortlaut der Cloud |
| `pvMeter.connected` | boolean | — | PV-Zähler laut Cloud online (ein Zähler an einem Fremd-PV-Wechselrichter) |
| `pvMeter.power`, `pvMeter.reactivePower`, `pvMeter.frequency` | number | W / var / Hz | Summenwerte des gemessenen PV-Wechselrichters |
| `pvMeter.l1Voltage`, `pvMeter.l1Current`, `pvMeter.l1Power`, `pvMeter.l1ReactivePower`, `pvMeter.l2Voltage`, `pvMeter.l2Current`, `pvMeter.l2Power`, `pvMeter.l2ReactivePower`, `pvMeter.l3Voltage`, `pvMeter.l3Current`, `pvMeter.l3Power`, `pvMeter.l3ReactivePower` | number | V / A / W / var | Messwerte des PV-Zählers je Phase |
| `pvMeter.energyToday`, `pvMeter.l1EnergyToday`, `pvMeter.l2EnergyToday`, `pvMeter.l3EnergyToday` ⁺ | number | kWh | Energie des gemessenen PV-Wechselrichters heute |
| `generator.state`, `generator.stateText` ⁺ | number / string | — | Generatorstatus |
| `generator.power`, `generator.reactivePower`, `generator.frequency` ⁺ | number | W / var / Hz | Summenwerte des Generators |
| `generator.l1Voltage`, `generator.l1Current`, `generator.l1Power`, `generator.l1ReactivePower`, `generator.l2Voltage`, `generator.l2Current`, `generator.l2Power`, `generator.l2ReactivePower`, `generator.l3Voltage`, `generator.l3Current`, `generator.l3Power`, `generator.l3ReactivePower` ⁺ | number | V / A / W / var | Messwerte des Generators je Phase |
| `generator.energyToday`, `generator.l1EnergyToday`, `generator.l2EnergyToday`, `generator.l3EnergyToday` ⁺ | number | kWh | Energie des Generators heute |

### Adapter-Ebene

| Datenpunkt | Typ | Beschreibung |
|------------|-----|--------------|
| `info.connection` | boolean | Mindestens ein Gerät verbunden (lokal oder Cloud) |
| `info.cloudConnected` | boolean | Cloud-API verbunden |
| `info.cloudLastError` | string | Letzter permanenter Cloud-Anmeldefehler (leer bei OK). Nicht-leere Werte pausieren automatische Wiederholungsversuche bis die Zugangsdaten korrigiert sind. |

## Protokoll

### Lokal (TCP/Protobuf)

- **Transport:** TCP Port 10081
- **Kodierung:** Protocol Buffers (Protobuf)
- **Frame:** 10-Byte Header (`HM` Magic + Command-ID + CRC16 + Länge) + Protobuf-Payload, mit Sequenznummern (0-60000)
- **Authentifizierung:** Keine (nur lokales Netzwerk)
- **Verschlüsselung:** keine bis DTU-Firmware V01.00.x. Ab V01.01.01 setzt die DTU in ihrer InfoData-Antwort Bit 25 von `dfs` und erwartet für alle anderen lokalen Rahmen **AES-128-GCM** — Schlüssel und Nonce werden aus dem 16-Byte-`enc_rand` abgeleitet, das sie im Klartext mitschickt, das 16-Byte-Authentifizierungs-Tag folgt dem Chiffretext hinter der Rahmenlänge. Der Adapter erkennt das an der ersten Antwort und stellt selbst um. Nur InfoData-Anfrage und -Antwort bleiben Klartext.
- **Heartbeat:** ein Protobuf-Heartbeat nach 20 s ohne Verkehr hält die persistente Verbindung offen
- **Reconnect:** nach 5 Minuten ohne Daten und nach jedem Verbindungsabbruch, mit exponentiellem Backoff von 1 s bis 5 Minuten

### Cloud (S-Miles API)

- **Base-URL:** `https://neapi.hoymiles.com`; Anlagen im EU-Rechenzentrum liefert `https://euapi.hoymiles.com`, der Adapter wählt den Host pro Anlage
- **Authentifizierung:** Challenge-Login; Argon2id, wenn der Server ein Salt liefert (S-Miles Home), sonst der klassische MD5/SHA-256-Hash, den auch das Web-Portal sendet
- **Daten:** Stations-Echtzeit und -Details, Gerätebaum, Echtzeit-Indikatoren je Gerät (Hybrid-Wechselrichter, Batterie, Zähler), der schnelle Echtzeit-Burst-Kanal, Tagesverläufe, die Energiestatistik (Tag, Monat, Jahr, gesamt), Einnahmen und Kosten, Alarmlisten sowie Geräte-Aufträge (Einstellungen lesen, Ein/Aus, Neustart)
- **Cloud-Relay:** der Adapter reicht die Daten der DTU an den Server und Port weiter, die in der DTU eingestellt sind — Klartext-TCP auf Port 10081 bei älterer Firmware, TLS auf Port 10083 (geprüft gegen die eigene Root-CA von Hoymiles) ab Firmware V01.01.01
- **Passwort:** Verschlüsselt in der ioBroker-Konfiguration gespeichert

### Danksagung

Community-Projekte, die die ersten Schritte möglich gemacht haben:
- [hoymiles-wifi](https://github.com/suaveolent/hoymiles-wifi) — Python-Bibliothek
- [dtuGateway](https://github.com/ohAnd/dtuGateway) — ESP32-Gateway
- [Hoymiles-DTU-Proto](https://github.com/henkwiedig/Hoymiles-DTU-Proto) — originale Protobuf-Definitionen

Heute wird das Protokoll direkt an der S-Miles-App sowie an der Firmware von DTU und Wechselrichter geprüft.

Dank an die Nutzer, die ihre Anlagen zur Verfügung gestellt haben:
- **BastiBerlin** — Zugang zu einer HAT-6.0HV-EUG1-Hybridanlage mit Batterie, der Referenz für die Hybrid-Unterstützung
- **akwf1927** — erster Test der DTU-Firmware V01.01.01 an einem HMS-400W-1T und einem HMS-800W-2T, lokal und über den TLS-Cloud-Relay

## Fehlerbehebung

### Adapter kann keine Verbindung herstellen
- Prüfe ob die DTU IP-Adresse korrekt ist (DHCP-Tabelle des Routers prüfen)
- Stelle sicher, dass keine andere Anwendung auf Port 10081 verbunden ist
- Wenn das dtuGateway ESP32 noch läuft, stoppe es zuerst

### Keine Daten nach Verbindung
- Prüfe das Adapter-Log auf Protobuf-Dekodierfehler
- `Decryption failed: ... wrong final block length` oder `bad decrypt` bei einer DTU mit Firmware V01.01.01 bedeutet: es läuft eine Adapter-Version ohne Unterstützung für das verschlüsselte Protokoll. Aktuelle Version installieren und die Instanz neu starten; im Log steht dann `DTU requires encrypted communication (firmware V01.01.01+)`
- Leistungslimit, Ein/Aus, Neustart oder Einstellungsänderungen wirken bei einer DTU mit Firmware V01.01.01 nicht, obwohl im Log `Setting power limit to …` und eine Kommando-Antwort stehen: Adapter-Versionen bis 0.5.0 haben Kommandos an eine solche DTU unverschlüsselt gesendet. Die DTU antwortet zwar, kann das Kommando aber nicht entschlüsseln und führt es mit leerem Inhalt aus. Adapter aktualisieren
- Log-Warnung `The DTU clock is … s off the host clock`: Die DTU (WB-Serie über Bluetooth sowie die HMS-800W-2T ab Firmware V01.01.01) ignoriert Anfragen still, deren Zeit mehr als 60 s von ihrer eigenen Uhr abweicht — über Bluetooth trennt sie zusätzlich die Verbindung. Der Adapter stempelt seine Anfragen deshalb mit der Uhr der DTU, die er aus deren Info-Antwort liest, und warnt einmal. Uhrzeit des ioBroker-Hosts (NTP) prüfen; eine DTU ohne Cloud-Verbindung kann auch selbst eine falsche Zeit haben

### Cloud-Login fehlgeschlagen
- Prüfe E-Mail und Passwort des S-Miles Kontos
- Stelle sicher, dass du dich unter https://global.hoymiles.com/website/login einloggen kannst
- Bei einem dauerhaften Authentifizierungsfehler (falsche Zugangsdaten, gesperrtes Konto) stoppt der Adapter den Wiederholungs-Loop, um weitere Kontosperren zu vermeiden. Der Fehler wird nach `info.cloudLastError` geschrieben und eine ioBroker-Alert-Notification (Scope `hoymiles`, Kategorie `cloudAuth`) ausgelöst. Korrigiere die Zugangsdaten und speichere die Konfiguration, um den State zu löschen und Wiederholungsversuche fortzusetzen.

### Einen Fehler melden

Damit aus „geht nicht" etwas Behebbares wird, erzeugt der Adapter ein gezieltes, **anonymisiertes** Diagnose-Log:

1. Öffne im ioBroker-Admin die Instanz-Einstellungen des Adapters und setze das **Log-Level** auf `debug`.
2. Starte die Instanz neu und lass sie ein paar Minuten laufen (ein bis zwei Cloud-Poll-Zyklen).
3. Exportiere das Log und filtere die Zeilen mit der Markierung `[diag]` heraus.

Die `[diag]`-Zeilen enthalten die rohen Cloud-API-Antworten (Login-Ablauf, Anlagenliste/-details, Gerätebaum, Echtzeit, Firmware) sowie die Entscheidungs-Ergebnisse des Adapters. DTU-/Wechselrichter-Seriennummern und die Konto-E-Mail werden durch stabile Hash-Tokens ersetzt, GPS-Koordinaten / Adresse / Anlagenname werden geschwärzt — die `[diag]`-Zeilen sind also gefahrlos in einem öffentlichen Forum-Bugreport postbar. (Andere, nicht mit `[diag]` markierte Debug-Zeilen können weiterhin die echte Seriennummer enthalten — schick daher gezielt die `[diag]`-Zeilen.)
