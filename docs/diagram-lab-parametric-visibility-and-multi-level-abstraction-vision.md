# Diagram Lab — Parametric Visibility and Multi-Level Diagram Abstraction

**Status:** Langfristige Architekturvision (Dec 2026). **Nur Dokumentation** — keine Implementierungsfreigabe, **keine** Änderung des aktuellen Datenmodells, **keine** neuen Dependencies, **keine** Änderung der verbindlichen Implementierungsroadmap. Laufende Arbeiten an **UA1e.1** bleiben unverändert.

**Strategisches Prinzip:** **One Canonical Document – Multiple Levels of Abstraction** (Achse „Abstraktionslevel“ in [strategic vision §2.1](diagram-lab-strategic-vision.md)). Unterstützt Extreme Content Creation Efficiency ([strategic vision](diagram-lab-strategic-vision.md)).

**Related (ergänzen, nicht duplizieren):**

| Thema | Dokument |
| --- | --- |
| Strategische Schichten, Architecture First | [diagram-lab-strategic-vision.md](diagram-lab-strategic-vision.md) |
| Drei Erweiterungsdomänen, Präsentationspipeline, transienter State | [diagram-lab-parametric-graphics-and-presentation-vision.md](diagram-lab-parametric-graphics-and-presentation-vision.md) |
| Application Controller, Scopes, Visibility vs HDL (§4) | [diagram-lab-application-controllers-dataflow-and-external-io-vision.md](diagram-lab-application-controllers-dataflow-and-external-io-vision.md) |
| Command API, batch authoring | [diagram-lab-programmable-drawing-and-command-api-vision.md](diagram-lab-programmable-drawing-and-command-api-vision.md) |
| Kurse, Vorlagen, mehrere Präsentationen | [diagram-lab-programmable-educational-authoring-vision.md](diagram-lab-programmable-educational-authoring-vision.md) |
| Appearance-Slots, Style Resources, Presentation States | [diagram-lab-appearance-attribute-sets-style-resources-and-presentation-states-vision.md](diagram-lab-appearance-attribute-sets-style-resources-and-presentation-states-vision.md) |
| Semantic Presentation Recording, Lecture Replay | [diagram-lab-semantic-presentation-recording-vision.md](diagram-lab-semantic-presentation-recording-vision.md) |
| Mehrsprachige Ressourcen vs funktionale IDs | [diagram-lab-multilingual-content-and-presentation-vision.md](diagram-lab-multilingual-content-and-presentation-vision.md) |
| Hierarchische Inhalte, Presentation Viewports | [diagram-lab-hierarchical-content-and-presentation-vision.md](diagram-lab-hierarchical-content-and-presentation-vision.md) |
| Universal Selection (Design-Mode-Interaktion) | [diagram-lab-ua1e-universal-selection-architecture-review.md](diagram-lab-ua1e-universal-selection-architecture-review.md), [UA1e.1 preflight](diagram-lab-ua1e.1-universal-selection-architecture-preflight.md) |
| Animation-Runtime-Invarianten | [adr-diagram-animation-runtime.md](adr-diagram-animation-runtime.md) |
| D5e SVG Export, DLP1/DLP2 | [diagram-lab-d5e-native-svg-export-architecture.md](diagram-lab-d5e-native-svg-export-architecture.md), [diagram-lab-dlp2-viewer-proposal.md](diagram-lab-dlp2-viewer-proposal.md) |
| Wissenschaftliche Autoren-Effizienz | [diagram-lab-scientific-content-authoring-vision.md](diagram-lab-scientific-content-authoring-vision.md) |
| Erweiterbare Objekt- und Medienarchitektur | [diagram-lab-extensible-object-architecture-and-multimedia-content-vision.md](diagram-lab-extensible-object-architecture-and-multimedia-content-vision.md) |
| XR-Hosts, räumliche Panels | [diagram-lab-spatial-computing-and-xr-application-hosts-vision.md](diagram-lab-spatial-computing-and-xr-application-hosts-vision.md) |

---

## 1. Auftrag und Abgrenzung

Dieses Dokument verankert die langfristige Vision **parametrischer Sichtbarkeit** und **mehrstufiger Diagramm-Abstraktion** in der Diagram-Lab-Architekturdokumentation.

Es ist **ausschließlich** eine Architekturvision. Es autorisiert **keine** Produktarbeit, **keine** Schema-Erweiterung, **keine** Runtime-Engine und **keine** Zwischenphase auf der bindenden Roadmap.

---

## 2. Strategische Zielsetzung

Diagram-Lab soll langfristig ermöglichen, ein komplexes technisches, wissenschaftliches oder didaktisches Diagramm in **unterschiedlichen Abstraktionsstufen** darzustellen.

Ein einziges kanonisches Diagramm soll beispielsweise folgende Darstellungen ermöglichen:

- Abstrakte Systemübersicht
- Funktionale Blockdarstellung
- Detaillierte technische Darstellung
- Mathematische Beschreibung
- Darstellung interner Signalverläufe
- Simulationsergebnisse und Messdaten
- Vollständige Engineering-Darstellung

Der Benutzer soll zwischen diesen Darstellungen **interaktiv wechseln** können, ohne mehrere Kopien desselben Diagramms erstellen und pflegen zu müssen.

### 2.1 Strategische Einordnung — Dokumentdimensionen

Diese Vision ergänzt die Architektur um die Dimension **Abstraktionslevel** (Sichtbarkeit und alternative Repräsentationen). Sie lässt sich mit den bisherigen Konzepten kombinieren, ohne parallele Dokumentmodelle einzuführen.

Überblick der langfristigen **Steuerachsen** eines kanonischen Diagramms (vollständige Tabelle und North Star: [strategic vision §2.1](diagram-lab-strategic-vision.md)):

| Dimension | Kurzbedeutung |
| --- | --- |
| Raum (X, Y) | Position und geometrische Anordnung |
| Z-Order | Grafische Überlagerung |
| Hierarchie | Funktionale und organisatorische Struktur |
| Zeit | Animation und kontinuierliche Veränderungen |
| Presentation Step | Diskrete didaktische Schritte |
| **Abstraktionslevel** | **Sichtbarkeit und alternative Repräsentationen (dieses Dokument)** |
| Sprache | Mehrsprachige Inhalte und Narration |
| Parameterraum | Controller, Simulation und externe Daten |

**One Canonical Document — Multiple Representations · Multiple Applications.**

Die Achsen sollen weitgehend **unabhängig voneinander steuerbar** sein (z. B. Animation pausieren, Sprache wechseln, Detail-Level erhöhen, Simulationsparameter anpassen — im selben Diagramm). Damit nähert sich Diagram-Lab langfristig einem **interaktiven, mehrdimensionalen technischen Dokument** statt einer statischen Zeichnung oder linearen PowerPoint-Präsentation.

Konsistenz mit Parametric Graphics, Application Controllers, Multilingual Content und Semantic Recording ist beabsichtigt; die **konkrete Implementierbarkeit** einzelner Aspekte ist später am realen Datenmodell und an der Rendering-Architektur zu prüfen. **Kein** Einfluss auf den laufenden Entwicklungspfad (UA1e.1).

---

## 3. Globaler Visibility-Key

Als besonders einfache und benutzerfreundliche Anwendung kann ein **globaler numerischer Visibility-Key** bzw. Detail-Level vorgesehen werden.

Beispiel (illustrativ, **keine** verbindliche Schemaentscheidung):

| Rolle | Beispielname |
| --- | --- |
| Globaler Controller-Parameter | `detailLevel` |
| Objektbezogener Wert | `visibilityLevel` |
| Vergleichsoperator | `visibilityCondition` |

Konzeptionelle Vergleichsoperatoren: kleiner als; kleiner oder gleich; gleich; ungleich; größer oder gleich; größer als.

Beispielregel: `visible = visibilityLevel <= detailLevel`

Damit können durch Änderung eines einzigen globalen Parameters zahlreiche Objekte gleichzeitig ein- oder ausgeblendet werden.

Der Visibility-Key soll u. a. über Slider, Spinbox, Presentation Controller, Tastaturbefehle, Keyframes oder semantische Präsentationsereignisse steuerbar sein ([application controllers vision](diagram-lab-application-controllers-dataflow-and-external-io-vision.md), [semantic presentation recording](diagram-lab-semantic-presentation-recording-vision.md)).

---

## 4. Drei grundlegende Abstraktionsmechanismen

### 4.1 Progressive Disclosure

Mit zunehmendem Detail-Level werden zusätzliche Informationen sichtbar.

Beispiel:

| Level | Inhalt |
| ---: | --- |
| 1 | Systemblöcke |
| 2 | Funktionale Komponenten |
| 3 | Signalnamen und Beschriftungen |
| 4 | Mathematische Formeln |
| 5 | Technische Parameter und Signalverläufe |

### 4.2 Selective Abstraction

Bestimmte Informationen werden gezielt ausgeblendet, um komplexe Zusammenhänge verständlicher darzustellen.

Beispiele: Ausblenden sämtlicher Signalnamen; interner Verbindungen; Port-Beschriftungen; mathematischer Details; technischer Parameter; Reduktion auf ausgewählte funktionale Zusammenhänge.

### 4.3 Representation Switching

Abhängig vom Abstraktionslevel können **alternative grafische Repräsentationen** desselben funktionalen Zusammenhangs sichtbar werden (siehe §15 Pilot C — FIR-Filter).

Diese Repräsentationen können sich ergänzen oder gegenseitig ausschließen. Alternative Darstellungen dürfen **nicht** zu einer unbeabsichtigten Duplizierung der funktionalen Modellsemantik führen.

Die Integration mit hierarchischen Sub-Sheets und konzipierten **Presentation Viewports** ist langfristig zu untersuchen ([hierarchical content vision](diagram-lab-hierarchical-content-and-presentation-vision.md)).

---

## 5. Visibility ganzer Objekte und einzelner Objektteile

Visibility ist konzeptionell **nicht** auf vollständige Diagrammobjekte beschränkt.

| Ebene | Beispiele |
| --- | --- |
| Project | Projektweite Darstellungsparameter |
| Sheet | Diagrammbereiche |
| Object Group | Zusammengehörige Objektgruppen |
| Object | Block, Graphic Path, Stroke, Text, Image |
| Object Component | Blockkörper, Symbol, Formel, interne Grafik |
| Wire | Verbindungslinie, Marker |
| Label | Signalname, Net-Name, Busbreite |
| Port | Port-Symbol, Port-Beschriftung |
| Text Component | Semantische Textbestandteile |
| Presentation Viewport | Alternative oder hierarchische Darstellung |

Beispiel Block: Blockkörper/Titel Level 1; Ports und Port-Beschriftungen Level 2; mathematische Formel Level 3; technische Parameter Level 4; Frequenzgang oder interne Signalverläufe Level 5.

Langfristig ist eine **stabile Adressierbarkeit** geeigneter Objektteile erforderlich. Granularität, Identität und Speicherung bleiben **offene** Architekturentscheidungen.

**Keine** vorsorgliche Einführung von IDs für sämtliche internen Geometriepunkte oder SVG-Elemente.

---

## 6. Allgemeine Property Bindings statt isolierter Visibility Engine

Der numerische Visibility-Key ist lediglich eine **komfortable Spezialisierung** eines allgemeinen Property-Binding-Mechanismus ([parametric graphics vision §0–§5](diagram-lab-parametric-graphics-and-presentation-vision.md)).

Visibility ist konzeptionell eine **bindbare boolesche Eigenschaft**.

Mögliche Quellen: konstanter Wert; globaler oder lokal gültiger Controller-Parameter; typisierte deklarative Expression; Keyframe; Presentation State; Simulationsergebnis; externer Messwert; Signal- oder Event-Runtime.

Beispiele:

- `visible = detailLevel >= 3`
- `visible = showLabels AND detailLevel >= 2`
- `visible = showMath AND NOT simplifiedMode`
- `visible = currentStep == 5`
- `visible = measurementValue > alarmThreshold`

**Keine** separate Visibility-Scripting-Engine. **Keine** beliebige JavaScript-Ausführung.

Langfristig soll derselbe **Property Resolver** für Visibility, Appearance, Transform und weitere bindbare Eigenschaften verwendet werden können.

---

## 7. Application Controllers und Scoped Parameters

Integration mit der dokumentierten **Application-Controller-Architektur** ([application controllers vision](diagram-lab-application-controllers-dataflow-and-external-io-vision.md)).

Ein Presentation Controller könnte u. a. bereitstellen: `detailLevel`, `showLabels`, `showWires`, `showPorts`, `showMath`, `showTechnicalParameters`, `showMeasurements`, `showSimulationResults`, `simplifiedMode`, `currentStep`, `language`.

Parameter sind **unabhängig kombinierbar**; ein globaler Visibility-Key ist nicht die einzige Steuergröße.

Bekannte Scope-Ideen: Application, Project, Document, Sheet, Object Group, Object, Runtime Session. Zu untersuchen: Vererbung, lokale Overrides, Namespaces, Konfliktauflösung (z. B. Sheet mit `detailLevel = 2`, lokaler Bereich mit `detailLevel = 5`).

**Keine** endgültige Scope- oder Vererbungssemantik in diesem Dokument.

---

## 8. Trennung von funktionaler Semantik und Darstellung

**Verbindliches Architekturprinzip** (konsistent mit [application controllers §4](diagram-lab-application-controllers-dataflow-and-external-io-vision.md)):

Visibility verändert **ausschließlich die Darstellung** eines Objekts oder Objektteils.

- Unsichtbarer HDL-Block bleibt Bestandteil des funktionalen Designs.
- Unsichtbarer Wire bleibt funktionale Verbindung.
- Unsichtbarer Port bleibt Bestandteil des Interfaces.
- Unsichtbarer FIR-Filter bleibt im ausführbaren Signalverarbeitungsgraphen.
- Unsichtbares Messobjekt kann weiterhin Messdaten empfangen.
- Unsichtbare Beschriftung verändert **keinen** funktionalen Identifier.

| Eigenschaft | Bedeutung |
| --- | --- |
| `visible` | Darstellung |
| `opacity` | Visuelle Transparenz |
| `interactive` | Interaktionsfähigkeit |
| `enabled` | Anwendungsspezifische funktionale Aktivierung |
| `locked` | Editierberechtigungen ([UA1b lock](diagram-lab-ua1b-graphic-path-architecture.md)) |

Insbesondere: `visible = false` ist **nicht** Delete, Disconnect, Disable oder Exclude.

**Keine** Auswirkungen auf HDL-Netzstruktur, VHDL-Generierung, funktionale Hierarchie oder Simulationstopologie — sofern der Host keine **explizite** Elaboration-Exclude-Policy definiert (Host-Entscheidung, nicht Default).

---

## 9. Persistentes Dokument und transienter Presentation State

| Klasse | Beispiele |
| --- | --- |
| **Persistent** | Visibility-Definitionen; Property Bindings; Level-Zuordnungen; Controller-Definitionen und Defaults; alternative Repräsentationen; benannte Abstraktionsprofile |
| **Transient** | Aktueller Detail-Level; Präsentationsschritt; Controller-Werte; Presentation States; temporäre Overrides |

Änderung eines Visibility-Keys während einer Präsentation: **keine** permanente Dokumentmutation, **kein** Undo-Eintrag pro Präsentationsschritt ([parametric vision §5.1](diagram-lab-parametric-graphics-and-presentation-vision.md), [animation ADR](adr-diagram-animation-runtime.md)).

Bearbeitung einer **persistenten** Visibility-Definition: normale Dokumenthistorie.

**Keine** zweite Dokumenthistorie. **Keine** Kopie des vollständigen Diagramms pro Abstraktionsstufe.

---

## 10. Gemeinsame Presentation Pipeline

```
Canonical Document
  → Application Controller / Parameter Sources
  → Property Binding and Expression Evaluation
  → Effective Presentation State
  → Renderer / Viewer / Export
```

Effektive Visibility stammt langfristig aus derselben **Präsentationsauflösung** wie andere dynamische Eigenschaften.

Gleiche Semantik für: Diagram Editor (Presentation-Ansichten), Presentation View, Diagram-Lab Viewer ([DLP2](diagram-lab-dlp2-viewer-proposal.md)), SVG Export ([D5e](diagram-lab-d5e-native-svg-export-architecture.md)), Quarto-Publikation, Semantic Lecture Replay.

Beispiel: SVG-Export als **statischer Snapshot** des gewählten Detail-Levels; interaktiver Viewer mit **dynamischer** Auswertung derselben Definitionen.

**Keine** voneinander abweichenden Visibility-Implementierungen für Stage, Viewer und Export.

---

## 11. Design View und Presentation View

**Presentation Mode:** Ausgeblendete Elemente werden entsprechend effektiver Visibility nicht dargestellt.

**Design Mode — denkbare Authoring-Werkzeuge (später):** Show All; Ignore Visibility Conditions; Hidden as Ghosts; Highlight by Visibility Level; Level-Filter; Solo; Navigator für ausgeblendete Objekte; Bearbeitung von Visibility Bindings.

Autoren müssen ausgeblendete Objekte **wiederfinden und bearbeiten** können.

Offene Fragen (später mit **Universal Selection** und **Object Groups**):

- Hit-Testing unsichtbarer Objekte
- Selection-Chrome ausgeblendeter Objekte
- Verhalten selektierter Objekte bei Visibility-Wechsel
- Marquee und Select-All bei aktiven Visibility-Filtern
- Move, Copy, Delete, Lock
- Visibility von Gruppen und Mitgliedern
- Sichtbare Wires mit unsichtbaren Endpunkten
- Fit-to-View und Presentation Bounds

**Keine** vorzeitigen Änderungen an **UA1e.1**.

---

## 12. Visibility Authoring Efficiency

Langfristig effizient für große Diagramme, u. a.:

- Gemeinsame Zuweisung an Multi-Selection ([universal selection](diagram-lab-ua1e-universal-selection-architecture-review.md))
- Zuweisung an Object Groups (Roadmap **UA1e.2**)
- Zuweisung an Objektteile
- Selektieren aller Objekte eines Levels; Level der Selection erhöhen/reduzieren
- Kopieren von Visibility-Konfigurationen; benannte Abstraktionsprofile
- Programmatische Zuweisung über Command API ([programmable drawing vision](diagram-lab-programmable-drawing-and-command-api-vision.md))
- Automatische Zuweisung durch didaktische Generatoren ([programmable educational authoring](diagram-lab-programmable-educational-authoring-vision.md))

Integration mit [Appearance Attribute Sets](diagram-lab-appearance-attribute-sets-style-resources-and-presentation-states-vision.md) untersuchen. Visibility ist nicht zwangsläufig Teil eines Attribute Sets; gemeinsame Property-/Binding-Architektur soll konsistente Integration ermöglichen.

**Keine** endgültige Clipboard-, Preset- oder Style-Resource-Semantik hier.

---

## 13. Integration mit Animation und Presentation States

Steuerung u. a. durch: diskrete Präsentationsschritte; Keyframes; Controller-Parameter; Zustandswechsel; Simulationsergebnisse; Benutzerinteraktionen; externe Events ([path and animation vision](diagram-lab-path-and-animation-vision.md)).

Visibility ist grundsätzlich **diskret**; weiche Übergänge koordiniert über **Opacity-Animation** — semantisch getrennt von Visibility.

Übergangs-, Interpolations- und Konfliktsemantik: später festlegen.

---

## 14. Semantic Presentation Recording und Interactive Lecture Replay

Änderungen von Visibility-Parametern als **semantische Präsentationsereignisse** aufzeichnen ([semantic presentation recording](diagram-lab-semantic-presentation-recording-vision.md)).

Illustratives Beispiel:

| Zeit | Ereignis |
| --- | --- |
| 00:00 | `detailLevel = 1` |
| 02:15 | `detailLevel = 2` |
| 05:30 | `showMath = true` |
| 08:45 | `detailLevel = 4` |
| 12:00 | `showLabels = false` |

Wiedergabe: Pause; eigenen Detail-Level setzen; ausgeblendete Information untersuchen; alternative Repräsentationen; Rückkehr zum aufgezeichneten Zustand — ohne Mutation von Aufzeichnung oder kanonischem Dokument.

---

## 15. Didaktische Pilotanwendungen

Illustrative Anwendungsfälle — **keine** Roadmap-Verpflichtung.

### Pilot A — Digital Communication Systems

Abstraktionsstufen 1–5: Transmitter–Channel–Receiver → funktionale Blöcke → Signalnamen/Fluss → Mathematik → Verläufe/Simulation.

### Pilot B — Digital Logic Design

Funktionaler Block → Gatter → Boolesche Gleichungen → interne Signalnamen → Timing/Zustände.

### Pilot C — FIR Filter (Representation Switching)

Funktionsblock; Delay-Line-Struktur; Filtergleichung; Impulsantwort; Frequenzgang; Live-Simulation.

### Pilot D — HDL-Maker

Ein funktionales Design mit optionaler Darstellung von Block-/Port-Namen, Wires, Net-Labels, Busbreiten, Parametern, interner Hierarchie — **ohne** VHDL-Generierung durch Visibility zu verändern.

### Pilot E — Measurement Dashboard

Übersicht → aktuelle Werte → Historie → Sensorinfos → Alarm/Diagnose ([application controllers](diagram-lab-application-controllers-dataflow-and-external-io-vision.md)).

### Pilot F — Predict–Observe–Explain

Aufgabe sichtbar; Lösung zunächst unsichtbar; Vorhersage; Simulation sichtbar; Erklärung eingeblendet — **ohne** Diagrammduplikate pro Lernschritt.

---

## 16. Performance und Architekturgrenzen

Globaler Visibility-Key kann viele Objekte gleichzeitig betreffen. Langfristig u. a.: effiziente Property Evaluation; abhängigkeitsbasierte Invalidierung; Vermeidung unnötiger Geometry-/Connectivity-Updates; gemeinsame Auswertung gleicher Bedingungen; Batch-Updates; Rendering ausgeblendeter Teile; große hierarchische Diagramme.

Visibility-Änderungen dürfen **nicht** automatisch vollständige Neuberechnung funktionaler Netze auslösen.

**Keine** vorsorgliche Implementierung eines Dependency Graphs, Property Registry oder allgemeinen Runtime Engine **im aktuellen Entwicklungsschritt**.

---

## 17. Offene Architekturentscheidungen

Explizit offen:

- Konkretes Datenmodell für Visibility Bindings
- Stabile Adressierung von Object Components
- Visibility-Vererbung in Gruppen und Hierarchien
- Zusammenspiel mehrerer gleichzeitig aktiver Bedingungen
- Priorität von Controller-Werten und lokalen Overrides
- Design-Mode- und Presentation-Mode-Interaktionsregeln
- Visibility-Authoring-UI
- Alternative Repräsentationen und gemeinsame funktionale Identität
- Export- und Viewer-Semantik
- Unsichtbare Objekte in Geometry Bounds und Selection
- Performance- und Invalidierungsstrategie

Die Vision sichert Optionen, erzwingt aber **keine** verfrühten Implementierungsentscheidungen.

---

## 18. Synergien (Kurz)

| Bestehende Vision | Synergie |
| --- | --- |
| Parametric graphics | Gemeinsame Property-/Präsentationspipeline; transienter vs persistenter State |
| Application controllers | `detailLevel` und boolsche Flags als Parameterquellen |
| Appearance / presentation states | Neutrale oder zustandsabhängige Darstellung ohne Duplikat-Geometrie |
| Semantic recording | Timeline-Ereignisse für Controller- und Visibility-Änderungen |
| Educational authoring | Ein Dokument, viele didaktische „Ansichten“ |
| Multilingual | Sichtbare Sprache unabhängig von funktionalen IDs |
| Universal selection | Sichere Authoring- und Operationssemantik bei gefilterter Sicht |
| D5e / DLP2 | Snapshot- vs Live-Auswertung derselben Bindings |

---

## 19. Roadmap-Einordnung

**Future Capability** — langfristige Architekturvision.

Die **verbindliche Roadmap bleibt unverändert:**

1. **UA1e.1** — Universal Selection einschließlich Final Cutover (laufend)
2. **UA1d** — Professional Text Objects
3. **UA1e.2** — Persistent Object Groups
4. **D5e / DLP1** — SVG Export and Publication
5. **DLP2** — Diagram-Lab Viewer

**Keine** neue verpflichtende Zwischenphase. **Keine** Vorbedingung für UA1e.1.

Konkrete Einordnung in Meilensteine erst nach gesonderter Architekturentscheidung.

---

## 20. Dokumentstatus

| Prüfpunkt | Ergebnis |
| --- | --- |
| Produktcode geändert | **Nein** (nur Dokumentation) |
| Datenmodell geändert | **Nein** |
| Neue Dependencies | **Nein** |
| Bindende Roadmap geändert | **Nein** |