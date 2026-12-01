# D5d.0-OPT-4.1c.2 — Matched checkpoint performance comparison

**Datum:** 1. Dez. 2026  
**Checkpoints:** OPT-4.1a `202919c45208416276518bbfe5a17a3213155cc7` · OPT-4.1b `0f356469878d672a010d212786e07589459cfb8b`  
**Konsolidiert:** [`d5d0opt41c2-checkpoint-comparison-2026-12-01.json`](../diagram-lab/benchmark-results/d5d0opt41c2-checkpoint-comparison-2026-12-01.json)  
**Rohdaten:**  
[`d5d0opt41c2-checkpoint-0f35646-2026-12-01.json`](../diagram-lab/benchmark-results/d5d0opt41c2-checkpoint-0f35646-2026-12-01.json) (4.1b, main)  
[`d5d0opt41c2-checkpoint-202919c-2026-12-01.json`](../diagram-lab/benchmark-results/d5d0opt41c2-checkpoint-202919c-2026-12-01.json) (4.1a, Worktree)

**Reproduktion:**

```text
# 4.1b (main, Port 4173)
cd diagram-lab
npm run build
$env:OPT41C2_CHECKPOINT='0f35646'; $env:OPT41C2_PORT='4173'
npx tsx scripts/d5d0opt41c2-runner.ts

# 4.1a (Worktree, Port 4174)
node scripts/opt41c2-apply-diagnostic-overlay.mjs ..\.worktrees\opt41a
cd ..\.worktrees\opt41a\diagram-lab
npm ci   # einmalig
npm run build
$env:OPT41C2_CHECKPOINT='202919c'; $env:OPT41C2_PORT='4174'
npx tsx scripts/d5d0opt41c2-runner.ts

# Merge (ohne erneute Messung)
node scripts/d5d0opt41c2-merge-artifacts.mjs
```

Alternativ: `npm run bench:opt41c2-checkpoint` (führt beide Builds + Läufe aus; Dauer ~30+ Min.).

---

## 1. Ziel und Methodik

Abgeglichener Vergleich der **Produktionspfade** beider Checkpoints unter **gleicher Diagnose-Instrumentierung** (S1 synchron, S2 paced mit korrigierter rAF-Intervalbuchführung wie OPT-4.1c.1-T, S3 Pointer C75 ×3). Initialisierung (Preview 1) ist von **Steady-State** (Previews 2–10) getrennt ausgewieset.

| Umgebung | Wert |
| --- | --- |
| Build | Production (`vite build`) |
| Browser | Playwright Chromium headless |
| Viewport | 1440×900, DPR 1 |
| Rezept | C / seed 1 / simple / stubs |
| S1/S2 | 1 Warm-up-Lauf + 3 Messläufe, 10 Schritte |
| Displacement | `+7px` / `+4px` pro Schritt (Treiber) |

**Pfadnachweis (S3, C75):** beide Checkpoints `scoped: false` am DOM-Flag; `rebindDuringPreview: 1` im Pointer-Lauf (Counters nicht pro-Preview segmentiert). Bench-Suite: 4.1b mit aktivem scoped publish + Capture-Phasen in `DiagramStage`; 4.1a mit `rebindAfterProject()` je Preview.

**Diagnose-Overlay (nur Messung, kein Produktionsverhalten in 4.1a):** `previewAttributionTiming`, `blockNodeAttribution`, `presentationPublicationInstrumentation` (Zähler), Bench-Suite `opt41c2Comparison.ts`, angepasstes `DiagramStage` (4.1a: `preview.syncTotal`; 4.1b: volle Capture-Phasen), Net-Arrow-Timing via `buildNetArrowAnalyses`-Wrapper (41a). **Kein** Kopieren von `geometry.ts` / `scopedPresentationPublish` in den 4.1a-Worktree.

**Instrumentierungs-Overhead (Control C75, Suite-Ende):** Median pro synchronem Schritt ~**64 ms** (leicht über voll instrumentiertem Lauf — Qualifikation: kleine Stichprobe).

---

## 2. Konsolidierte Ergebnisse (Mediane, ms)

Steady = Median der Preview-Schritte **2–10** (S1 bzw. S2). Init = synchroner Wall des **ersten** Preview-Schritts im instrumentierten S2-Lauf.

### C25

| Metrik | OPT-4.1a | OPT-4.1b | Δ (4.1b − 4.1a) |
| --- | ---: | ---: | ---: |
| Init (Schritt 1, sync) | 156 | 149 | −7 |
| Presentation capture (4.1b only) | — | 136 | — |
| Steady sync S1 | 12.7 | 13.1 | +0.4 |
| Net arrow steady | 6.0 | 6.3 | +0.3 |
| Paced wall steady S2 | 57 | 63 | +6 |
| Wait-to-rAF steady | 45 | 49 | +4 |
| Commit | 8 | 9 | +1 |

### C50

| Metrik | OPT-4.1a | OPT-4.1b | Δ |
| --- | ---: | ---: | ---: |
| Init | 245 | 231 | −14 |
| Capture | — | 211 | — |
| Steady sync S1 | 18.7 | 19.7 | +1.0 |
| Net arrow steady | 13.4 | 13.6 | +0.2 |
| Paced wall S2 | 148 | 142 | −6 |
| Wait-to-rAF | 131 | 122 | −9 |
| Commit | 9 | 10 | ~0 |

### C75 (Primärszenario)

| Metrik | OPT-4.1a | OPT-4.1b | Δ (4.1b − 4.1a) | Rel. |
| --- | ---: | ---: | ---: | ---: |
| **Init (Schritt 1, sync)** | **1296** | **1345** | **+49** | +3.8 % |
| **Presentation capture** | n/a* | **1277** | — | — |
| **Steady sync S1** | **59.5** | **65.6** | **+6.1** | +10 % |
| **Net arrow steady** | **44.2** | **49.4** | **+5.2** | +12 % |
| **Paced sync S2** | 60.8 | 69.3 | +8.5 | — |
| **Wait-to-rAF steady** | **267** | **266** | **−1** | ~0 |
| **Paced wall steady S2** | **327** | **334** | **+7** | +2 % |
| **Commit** | 22 | 21 | −1 | — |

\* 4.1a hat keinen scoped Capture-Pfad; ein indirekt gemeldeter `presentation.capture`-Wert spiegelt **nicht** dieselbe Phase wie 4.1b und wird hier **nicht** verglichen.

**Dom-Fingerabdruck C75 (identisch):** 1125 segments/ports/labels, 75 Flow-Nodes, blk_0 mit 15 Stub-Segmenten.

---

## 3. S3 — Pointer C75 (3 Wiederholungen)

| Checkpoint | Wall (exkl. Hold, ms) | Previews | BlockNode updates |
| --- | ---: | ---: | ---: |
| OPT-4.1a | 7142 / 7339 / 7633 | 12 | 236 |
| OPT-4.1b | 6386 / 6753 / 6551 | 12 | 236 |

Subjektiv erwartbare Latenzdominanz durch post-preview-Intervalle bleibt; 4.1b zeigt in dieser Serie **leicht niedrigere** Pointer-Wall-Zeit, liegt aber weiterhin im **Multi-Sekunden**-Bereich (reales UI + 10× settle).

---

## 4. Gestenlängen-Modell

Explizites Modell (Analytik, nicht identisch mit Pointer-Wall):

\[
T(N) = T_{\mathrm{init}} + N \cdot T_{\mathrm{paced\_wall}} + T_{\mathrm{commit}}
\]

Mit \(N = 9\) steady Previews (Schritte 2–10), C75-Medianen:

| Checkpoint | \(T_{\mathrm{init}}\) | \(T_{\mathrm{paced\_wall}}\) | \(T_{\mathrm{commit}}\) | **\(T(9)\)** |
| --- | ---: | ---: | ---: | ---: |
| OPT-4.1a | 1296 ms | 327 ms | 22 ms | **~4259 ms** |
| OPT-4.1b | 1345 ms | 334 ms | 21 ms | **~4373 ms** |

**Break-even (paced wall):** In dieser Messung **kein** Break-even zugunsten 4.1b — Init leicht höher, steady paced wall leicht höher (Varianz bei 3 Läufen). Das erklärt, warum 4.1b **subjektiv kaum schneller** wirkt: der erwartete Steady-State-Gewinn durch scoped publish **tritt in diesem Vergleich nicht zuverlässig auf**, während **Capture/Init** weiterhin ~**1,28 s** (4.1b, scoped) bzw. vergleichbar hoher erster Sync (4.1a, Rebind) dominiert.

**Hinweis:** OPT-4.1c.1-T zeigte ~850 ms **reine** Capture-Eval (labels/wires/nodes) bei 4.1b — hier ~1277 ms `presentation.capture` im ersten Schritt inkl. Attribution und Umgebungsdifferenzen; Größenordnung bleibt konsistent.

---

## 5. Befund zu OPT-4.1b

Unter matched instrumentation:

1. **Kein messbarer Nettogewinn** auf C75 für Init + steady paced wall gegenüber 4.1a.
2. **Net-Arrow-Kosten** bleiben die dominante synchrone Steady-Komponente (~**44–49 ms** / Preview).
3. **Deferred Arbeit** (~**266 ms** wait-to-rAF) ist **checkpoint-unabhängig** und dominiert S2.
4. Scoped publish **reduziert Rebinds** im Produktionspfad (4.1b), verschiebt aber Kosten in **Capture + scoped patch** — im aggregierten Bild **keine Win-Win-Kurve** für typische kurze Gesten (~10 Previews).

---

## 6. Handoff OPT-4.1c.3

| Paket | Baseline (C75 steady, diese Messung) | Empfehlung |
| --- | --- | --- |
| **4.1c.3-A Net arrow** | **~49 ms** (4.1b) / **~44 ms** (4.1a) pro synchronem Steady-Preview | **Zuerst** — semantisch abgrenzbar, geringeres Architekturrisiko |
| **4.1c.3-B Presentation init** | Capture **~1277 ms** (4.1b Schritt 1); 4.1a Init sync **~1296 ms** — volle Rebind/Eval, **nicht** Clone | Invalidation / Capture-Timing in Geste untersuchen |
| **4.1c.3-C Deferred / Rendering** | wait-to-rAF **~266 ms** / Schritt | Manuelles Chrome-Performance-Profil optional; kein weiterer CDP-Trace-Campaign |

---

## 7. Limitationen

1. Kleine Stichprobe (3 Messläufe, 9 steady-Paired-Samples für S2-Mediane).
2. Suite-Zähler `presentation.*` am Recipe-Ende **akkumulieren** über die Suite — Pfadfelder `scopedPublicationCalls` in Roh-JSON **nicht** als isolierter 4.1a/4.1b-Nachweis verwenden (S3/Quellpfad maßgeblich).
3. Erste fehlgeschlagene 4.1a-Läufe (falscher Build-Pfad / fehlendes `node_modules` im Worktree) verworfen.
4. Kein Layout/Paint-Split.
5. Arbeitende Kopie `main` bleibt uncommitted (Diagnose + 4.1c.2 Harness).

---

## 8. Qualitäts-Gates (main, nach Wiederherstellung 4.1b + Diagnose)

Auszuführen vor Optimierungspaketen:

```text
npm run check
npm run selfcheck
npm run bench:correctness
npm run verify:bpsk2-ref
```

| Gate | Ergebnis |
| --- | --- |
| `npm run check` | pass |
| `npm run selfcheck` | pass |
| `npm run bench:correctness` | pass (13+/4−) |
| `npm run verify:bpsk2-ref` | pass |

---

## 9. Nächste Schritte

Diagnose **OPT-4.1c.x** vorläufig abschließen; mit **OPT-4.1c.3-A** (Semantic Net Arrow Reuse) beginnen. Kein weiterer separater Protokoll-Freigabe-Schritt für reine Messwiederholungen, sofern keine Architektur-Abweichung festgestellt wird.