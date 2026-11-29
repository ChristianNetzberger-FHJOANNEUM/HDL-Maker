# D5d.0-B Package 1 — Node Diagram Core baseline

**Definition:** `d5d0b-pkg1-node-v1` | **Generator:** d5d0a-5 | **Git:** `e2b83d173ffca4843a988f9fbb6c608ff5da9a9f` (dirty working tree)

**Methodology:** warmup 5, samples 20 (Node). Instrumentation default **on** for geometry ops; 5-sample off probe where listed as `preparationMs`.

## Executed recipes

### C/10/seed1/stubs
Hash: `dd59b02605f64149…` | blocks 10 | segments 75 | bytes 46819

| Operation | median ms | p95 ms | max ms | refreshAll calls | refreshSegment calls |
| --- | ---: | ---: | ---: | ---: | ---: |
| generate | 1.435 | 1.694 | 1.694 | — | — |
| parseLoad | 0.160 | 0.171 | 0.186 | — | — |
| serialize | 0.243 | 0.353 | 0.607 | — | — |
| refreshAll | 0.250 | 0.359 | 0.383 | 1 | 75 |
| refreshSegment | 0.166 | 0.182 | 0.423 | — | — |
| moveBlock | 0.279 | 0.328 | 0.353 | 1 | 75 |
| resizeBlock | 0.273 | 0.351 | 0.375 | 1 | — |
| placePort | 0.241 | 0.274 | 0.336 | 1 | — |
| historyTransact | 0.196 | 0.272 | 0.302 | — | — |
| undo | 0.251 | 0.499 | 0.571 | — | — |
| redo | 0.246 | 0.445 | 0.529 | — | — |
| historyTransactProject | 1.542 | 1.876 | 1.998 | — | — |

### C/25/seed1/stubs
Hash: `5ffaca86d50f3202…` | blocks 25 | segments 375 | bytes 174134

| Operation | median ms | p95 ms | max ms | refreshAll calls | refreshSegment calls |
| --- | ---: | ---: | ---: | ---: | ---: |
| generate | 5.420 | 5.995 | 6.313 | — | — |
| parseLoad | 0.623 | 0.766 | 0.867 | — | — |
| serialize | 0.965 | 1.241 | 1.907 | — | — |
| refreshAll | 0.813 | 0.938 | 1.038 | 1 | 375 |
| refreshSegment | 0.612 | 0.632 | 0.684 | — | — |
| moveBlock | 0.896 | 1.016 | 1.016 | 1 | 375 |
| resizeBlock | 0.936 | 1.072 | 1.278 | 1 | — |
| placePort | 0.806 | 0.917 | 1.307 | 1 | — |
| historyTransact | 0.600 | 0.634 | 0.667 | — | — |
| undo | 0.984 | 1.075 | 1.183 | — | — |
| redo | 0.955 | 1.091 | 2.196 | — | — |
| historyTransactProject | 6.299 | 6.725 | 7.998 | — | — |

### C/50/seed1/stubs
Hash: `85c987a88d0951c0…` | blocks 50 | segments 375 | bytes 223285

| Operation | median ms | p95 ms | max ms | refreshAll calls | refreshSegment calls |
| --- | ---: | ---: | ---: | ---: | ---: |
| generate | 3.766 | 4.366 | 6.180 | — | — |
| parseLoad | 0.764 | 0.950 | 1.001 | — | — |
| serialize | 1.190 | 1.303 | 2.905 | — | — |
| refreshAll | 1.092 | 1.174 | 1.189 | 1 | 375 |
| refreshSegment | 0.764 | 0.949 | 1.795 | — | — |
| moveBlock | 1.139 | 1.288 | 1.318 | 1 | 375 |
| resizeBlock | 1.145 | 1.301 | 1.630 | 1 | — |
| placePort | 1.095 | 1.256 | 1.390 | 1 | — |
| historyTransact | 0.781 | 0.859 | 1.049 | — | — |
| undo | 1.204 | 1.312 | 1.366 | — | — |
| redo | 1.188 | 1.274 | 1.276 | — | — |
| historyTransactProject | 7.708 | 9.857 | 10.064 | — | — |

### C/75/seed1/stubs
Hash: `260263736a4b4f95…` | blocks 75 | segments 1125 | bytes 520386

| Operation | median ms | p95 ms | max ms | refreshAll calls | refreshSegment calls |
| --- | ---: | ---: | ---: | ---: | ---: |
| generate | 10.976 | 12.580 | 13.495 | — | — |
| parseLoad | 1.808 | 2.222 | 3.023 | — | — |
| serialize | 2.846 | 3.215 | 4.454 | — | — |
| refreshAll | 3.287 | 4.108 | 4.346 | 1 | 1125 |
| refreshSegment | 1.818 | 2.009 | 2.053 | — | — |
| moveBlock | 3.478 | 3.778 | 3.955 | 1 | 1125 |
| resizeBlock | 3.519 | 3.666 | 4.025 | 1 | — |
| placePort | 3.446 | 3.718 | 4.076 | 1 | — |
| historyTransact | 2.696 | 2.895 | 3.081 | — | — |
| undo | 3.165 | 3.704 | 5.704 | — | — |
| redo | 2.945 | 3.187 | 4.920 | — | — |
| historyTransactProject | 19.676 | 20.319 | 28.389 | — | — |

### C/100/seed1/stubs
Hash: `ad0e502d39a3b2b1…` | blocks 100 | segments 550 | bytes 378860

| Operation | median ms | p95 ms | max ms | refreshAll calls | refreshSegment calls |
| --- | ---: | ---: | ---: | ---: | ---: |
| generate | 7.346 | 8.426 | 11.268 | — | — |
| parseLoad | 1.277 | 1.470 | 1.551 | — | — |
| serialize | 2.007 | 2.310 | 2.354 | — | — |
| refreshAll | 2.263 | 2.411 | 4.239 | 1 | 550 |
| refreshSegment | 1.344 | 1.456 | 1.471 | — | — |
| moveBlock | 2.320 | 2.434 | 2.463 | 1 | 550 |
| resizeBlock | 2.310 | 2.422 | 3.502 | 1 | — |
| placePort | 2.311 | 2.818 | 4.217 | 1 | — |
| historyTransact | 1.717 | 2.142 | 2.233 | — | — |
| undo | 2.106 | 2.275 | 2.379 | — | — |
| redo | 2.021 | 2.157 | 2.240 | — | — |
| historyTransactProject | 13.377 | 16.949 | 17.704 | — | — |

### C/200/seed1/stubs
Hash: `0a6c78e16015507f…` | blocks 200 | segments 900 | bytes 694560

| Operation | median ms | p95 ms | max ms | refreshAll calls | refreshSegment calls |
| --- | ---: | ---: | ---: | ---: | ---: |
| generate | 14.859 | 15.752 | 16.989 | — | — |
| parseLoad | 2.315 | 2.433 | 4.702 | — | — |
| serialize | 3.722 | 3.905 | 3.958 | — | — |
| refreshAll | 5.074 | 5.398 | 6.760 | 1 | 900 |
| refreshSegment | 2.325 | 2.538 | 2.573 | — | — |
| moveBlock | 5.236 | 5.453 | 5.522 | 1 | 900 |
| resizeBlock | 5.255 | 5.508 | 5.940 | 1 | — |
| placePort | 5.163 | 5.365 | 6.027 | 1 | — |
| historyTransact | 4.340 | 4.600 | 4.751 | — | — |
| undo | 3.850 | 4.028 | 4.073 | — | — |
| redo | 3.761 | 4.032 | 6.597 | — | — |
| historyTransactProject | 25.960 | 28.567 | 29.443 | — | — |

### C/250/seed1/stubs
Hash: `d97a288f67d908ff…` | blocks 250 | segments 1875 | bytes 1122340

| Operation | median ms | p95 ms | max ms | refreshAll calls | refreshSegment calls |
| --- | ---: | ---: | ---: | ---: | ---: |
| generate | 27.680 | 30.696 | 35.050 | — | — |
| parseLoad | 3.836 | 4.099 | 5.555 | — | — |
| serialize | 6.352 | 6.749 | 6.794 | — | — |
| refreshAll | 11.535 | 12.007 | 12.324 | 1 | 1875 |
| refreshSegment | 3.827 | 4.052 | 4.808 | — | — |
| moveBlock | 11.775 | 12.408 | 12.526 | 1 | 1875 |
| resizeBlock | 11.738 | 12.681 | 13.266 | 1 | — |
| placePort | 11.434 | 11.705 | 12.641 | 1 | — |
| historyTransact | 10.275 | 10.662 | 10.713 | — | — |
| undo | 6.601 | 7.008 | 8.665 | — | — |
| redo | 6.336 | 8.139 | 8.763 | — | — |
| historyTransactProject | 46.229 | 48.894 | 49.066 | — | — |

### C/500/seed1/stubs
Hash: `376a653129887303…` | blocks 500 | segments 2750 | bytes 1917356

| Operation | median ms | p95 ms | max ms | refreshAll calls | refreshSegment calls |
| --- | ---: | ---: | ---: | ---: | ---: |
| generate | 59.933 | 61.433 | 61.999 | — | — |
| parseLoad | 5.951 | 6.082 | 8.302 | — | — |
| serialize | 9.958 | 10.625 | 11.665 | — | — |
| refreshAll | 32.222 | 33.820 | 34.854 | 1 | 2750 |
| refreshSegment | 5.938 | 6.231 | 7.216 | — | — |
| moveBlock | 32.679 | 33.505 | 33.802 | 1 | 2750 |
| resizeBlock | 32.536 | 33.550 | 35.079 | 1 | — |
| placePort | 32.367 | 33.225 | 33.990 | 1 | — |
| historyTransact | 29.923 | 30.288 | 30.803 | — | — |
| undo | 10.539 | 12.776 | 13.702 | — | — |
| redo | 9.946 | 10.721 | 12.583 | — | — |
| historyTransactProject | 86.690 | 90.450 | 96.681 | — | — |

### C/1000/seed1/stubs
Hash: `977ab8039974b19e…` | blocks 1000 | segments 4500 | bytes 3508195

| Operation | median ms | p95 ms | max ms | refreshAll calls | refreshSegment calls |
| --- | ---: | ---: | ---: | ---: | ---: |
| generate | 183.274 | 209.688 | 217.840 | — | — |
| parseLoad | 10.944 | 11.843 | 13.632 | — | — |
| serialize | 18.268 | 18.942 | 20.516 | — | — |
| refreshAll | 105.192 | 106.225 | 106.460 | 1 | 4500 |
| refreshSegment | 11.034 | 13.001 | 13.182 | — | — |
| moveBlock | 105.273 | 106.960 | 107.383 | 1 | 4500 |
| resizeBlock | 106.034 | 107.913 | 114.842 | 1 | — |
| placePort | 105.316 | 108.251 | 111.748 | 1 | — |
| historyTransact | 101.137 | 103.328 | 104.190 | — | — |
| undo | 18.543 | 19.026 | 19.035 | — | — |
| redo | 18.292 | 21.547 | 33.273 | — | — |
| historyTransactProject | 209.058 | 229.639 | 234.360 | — | — |

### A/50/seed1/stubs
Hash: `6cddd75cc640f86c…` | blocks 50 | segments 100 | bytes 94176

| Operation | median ms | p95 ms | max ms | refreshAll calls | refreshSegment calls |
| --- | ---: | ---: | ---: | ---: | ---: |
| generate | 1.433 | 1.946 | 2.406 | — | — |
| parseLoad | 0.268 | 0.275 | 0.281 | — | — |
| serialize | 0.427 | 0.474 | 0.542 | — | — |
| refreshAll | 0.330 | 0.340 | 0.341 | 1 | 100 |
| refreshSegment | 0.269 | 0.279 | 0.280 | — | — |
| moveBlock | 0.345 | 0.366 | 0.379 | 1 | 100 |
| resizeBlock | 0.345 | 0.371 | 0.496 | 1 | — |
| placePort | 0.336 | 0.351 | 0.372 | 1 | — |
| historyTransact | 0.232 | 0.260 | 0.263 | — | — |
| undo | 0.434 | 0.496 | 0.518 | — | — |
| redo | 0.428 | 0.447 | 0.477 | — | — |
| historyTransactProject | 2.664 | 2.861 | 3.055 | — | — |

## Preliminary observations (not confirmed root cause)

- Node refreshAll median C/50≈1.09ms vs C/1000≈105.19ms (preliminary; instrumentation on).
- Serialized doc bytes grow C/50→C/100: 223285→378860 (not heap usage).
- C/1000 generated and parsed in Node — browser load failure (if any) is not reproduced here.
- Compare instrumented durationMs vs preparationMs before attributing cost to instrumentation.
- Package 2 candidate: browser harness (D5d.0-C) on same matrix subset 25–100.

Machine-readable: `C:/_Git/HDL-Maker/diagram-lab/benchmark-results/d5d0b-pkg1-node-2026-11-28.json`

**Stop line:** Await review before D5d.0-C browser harness or Benchmark Center.
