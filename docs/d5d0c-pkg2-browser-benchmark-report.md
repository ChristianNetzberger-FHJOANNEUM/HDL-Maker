# D5d.0-C Package 2 — Browser benchmark (initial)

**Definition:** `d5d0c-pkg2-browser-v1` | **Build:** production | **Git:** `e2b83d173ffca4843a988f9fbb6c608ff5da9a9f`

| Recipe | gen ms | install ms | settle ms | segs | preview wall med | commit med | undo med |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| C/10/stubs/seed1 | 4.7 | 40.1 | 21.9 | 75 | 156.5 | 1.9 | 1.9 |
| C/25/stubs/seed1 | 8.4 | 173.8 | 42.0 | 375 | 1335.1 | 8.2 | 8.1 |
| C/50/stubs/seed1 | 33.0 | 356.9 | 48.0 | 375 | 1783.2 | 9.8 | 8.8 |
| C/75/stubs/seed1 | 25.8 | 1300.2 | 92.3 | 1125 | 7382.6 | 26.2 | 22.3 |
| C/100/stubs/seed1 | 11.6 | 1442.0 | 62.4 | 550 | 4238.0 | 16.5 | 15.4 |
| C/200/stubs/seed1 | 40.1 | 5543.4 | 217.7 | 900 | 12545.2 | 52.7 | 27.3 |
| C/250/stubs/seed1 | 81.9 | 9152.9 | 69.3 | 1875 | 30037.7 | 49.7 | 52.1 |
| A/50/stubs/seed1 | 4.2 | 201.4 | 32.6 | 100 | 326.0 | 3.2 | 3.0 |

## Limitations

- Preview steps: 60 (Package 2 initial; D5d prep target 120 for full campaign).
- Primary interactive ops use core instrumentation OFF; one diagnostic drag per recipe with instrumentation ON.
- Loads use in-process generate + openInstalled (not cold network fetch).
- Mount settle = 3× rAF after fit; includes Vue + Vue Flow + SVG paint indirectly.
- Pan/zoom measure viewport ref updates + rAF, not wheel DOM events.
- All matrix recipes completed.

## Preliminary observations

- Browser drag preview wall C/50 median≈1783.2ms vs C/100≈4238.0ms (instrumentation off).
- Browser commit-after-drag C/50 median≈9.8ms vs C/100≈16.5ms.
- Compare to Node Pkg1 moveBlock C/50≈1.1ms — browser preview wall is the UI stack, not core-only.

JSON: `C:/_Git/HDL-Maker/diagram-lab/benchmark-results/d5d0c-pkg2-browser-2026-11-29.json`
