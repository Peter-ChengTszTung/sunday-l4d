# Project Realism performance results

The [integration report](realism-integration.md) explains the controls, changes, conclusions and limitations. The 16 GB Apple M1 ran production Chromium with WebGL2 and ANGLE Metal. Tables use the median of three independent trials after warm-up. FPS counts frames over elapsed time. The 1% low uses the mean time of the slowest 1% of frames. CPU time includes PlayCanvas update and render submission. The GPU timer queries sometimes exceeded frame wall time. See the controlled pass comparisons in the report for estimated GPU costs.

Chapter cameras sample arrival, an interior and an exterior. The historical wave is in Chapter 5B. Contact is the first engagement and Crowd includes the aftermath. The replenished close test keeps approximately 96 active infected nearby. One-view squad tests use four connected clients with the other three still updating, sending actions and receiving snapshots. Four-view stress tests share one GPU. Simultaneous seat measurements use a shared clock window.

## Trial inventory

The series have different purposes.

- `original-*` uses the pre-rebase graphics client and its matching server at `0aeb7bd`. Only seven of its campaign routes share the current starting position and both camera poses. At 810p the replay covers the original wave, Chapter 4 and close combat.
- `post-fixed` and `post-sharp` are the first integrated Realism and Classic controls at `f9b4840`. `matched-start` replays that same build with the four-client driver. `glass-fixed` is an intermediate 810p build.
- `native-start` predates configurable reflections. `native-sharp` is the early 1080p control with SSR disabled. `beam-live` measures the later audio and lighting changes.
- All `final-*` rows use the same client at `53a9059`. `final-native` is the fixed target. `final-history` repeats the 810p test with High reflections. `final-paced` measures adaptive resolution. `final-steady` extends the native combat sessions. Each column in the comparisons below uses the settings listed in this inventory.

| Run                   |     Mode |   Display |         SSR | Launches | Windows | Intervals | GPU readings | GPU busy | Thermals |   Build hash |
| --------------------- | -------: | --------: | ----------: | -------: | ------: | --------: | -----------: | -------: | -------: | -----------: |
| post-fixed            |    Fixed |  1440×810 |      23 + 5 |       30 |      93 |         — |            0 |        — |        — | 643260551bbe |
| post-sharp            |  Classic |  1440×810 |           — |       27 |      87 |         — |            0 |        — |        — | 643260551bbe |
| matched-start         |    Fixed |  1440×810 |      23 + 5 |        9 |      15 |      4037 |            0 |        — |        — | 643260551bbe |
| glass-fixed           |    Fixed |  1440×810 |      23 + 5 |       15 |      39 |      9172 |           29 |  82–100% |  nominal | 68b88dfda853 |
| native-start          |    Fixed | 1920×1080 |      23 + 5 |       18 |      48 |      9571 |           45 |  95–100% |  nominal | 480616e6c44b |
| native-sharp          |    Fixed | 1920×1080 |         off |       36 |     102 |     18288 |           62 |  93–100% |  nominal | 746011af6f1e |
| beam-live             |    Fixed | 1920×1080 |         off |       15 |      33 |      7749 |           34 |  99–100% |  nominal | d9acd7747623 |
| original-1080         |    Fixed | 1920×1080 |      23 + 5 |       27 |      84 |     13328 |           71 |  99–100% |  nominal | 7ce4a4ed1651 |
| original-classic-1080 |  Classic | 1920×1080 |           — |       27 |      84 |     14402 |           84 |   41–52% |  nominal | 7ce4a4ed1651 |
| original-810          |    Fixed |  1440×810 |      23 + 5 |        9 |      30 |      5029 |           21 |  99–100% |  nominal | 7ce4a4ed1651 |
| original-classic-810  |  Classic |  1440×810 |           — |        9 |      30 |      5763 |           27 |   26–40% |  nominal | 7ce4a4ed1651 |
| final-native          |    Fixed | 1920×1080 |         off |       42 |     120 |     22975 |           86 |  92–100% |  nominal | 248fcc27e65b |
| final-high            |    Fixed | 1920×1080 |        high |       18 |      48 |      9928 |           45 |  99–100% |  nominal | 248fcc27e65b |
| final-low             |    Fixed | 1920×1080 |         low |        3 |       9 |      1440 |            6 |  99–100% |  nominal | 248fcc27e65b |
| final-medium          |    Fixed | 1920×1080 |      medium |        3 |       9 |      1440 |            6 |  99–100% |  nominal | 248fcc27e65b |
| final-ultra           |    Fixed | 1920×1080 |       ultra |        3 |       9 |      1440 |            6 |  99–100% |  nominal | 248fcc27e65b |
| final-custom          |    Fixed | 1920×1080 | custom 12+4 |        3 |       9 |      1440 |            6 |  99–100% |  nominal | 248fcc27e65b |
| final-paced           | Adaptive | 1920×1080 |         off |       36 |     102 |     19434 |           45 |  92–100% |  nominal | 248fcc27e65b |
| final-classic         |  Classic | 1920×1080 |           — |       36 |     102 |     20345 |          108 |   41–93% |  nominal | 248fcc27e65b |
| final-history         |    Fixed |  1440×810 |        high |       36 |     102 |     19701 |           79 |  77–100% |  nominal | 248fcc27e65b |
| final-steady          |    Fixed | 1920×1080 |         off |        6 |      84 |     39142 |          216 |  99–100% |  nominal | 248fcc27e65b |
| final-classic-810     |  Classic |  1440×810 |           — |       30 |      93 |     15842 |           90 |   23–41% |  nominal | 248fcc27e65b |

Build hashes identify the browser release. Early controls retained distributions before ordered frame capture was implemented. A dash marks missing or inapplicable data. GPU readings count distinct machine-wide samples inside measured windows. Commands, per-run data and raw frames are available in the [local performance directory](reviews/realism/runs/performance/).

## Historical comparison at 1440 × 810

Values are FPS. A dash means the scene was outside the recorded series.

| Scenario            | original-810 | post-fixed | matched-start | glass-fixed | final-history |
| ------------------- | -----------: | ---------: | ------------: | ----------: | ------------: |
| Arrival             |        47.52 |      44.67 |             — |       60.00 |         60.04 |
| Street              |        59.23 |      56.26 |             — |       60.01 |         60.01 |
| Surge               |        47.63 |      45.47 |             — |       60.02 |         60.03 |
| Contact             |        34.14 |      34.54 |             — |       53.66 |         57.59 |
| Crowd               |        37.06 |      36.62 |             — |       49.40 |         52.58 |
| Chapter 1 · indoor  |            — |      39.97 |             — |           — |         59.97 |
| Chapter 4 · indoor  |        37.63 |      35.30 |             — |       52.86 |         54.73 |
| Chapter 4 · outdoor |        46.98 |      45.02 |             — |       60.01 |         60.02 |
| 96 close            |        35.53 |      37.07 |             — |       50.95 |         53.14 |
| Four survivors      |            — |          — |         36.67 |       49.26 |         53.44 |
| Bell encounter      |            — |          — |         35.74 |       49.70 |         55.15 |
| 15-second skirmish  |            — |          — |         33.52 |       43.22 |         50.92 |

## Realism at 1920 × 1080

Values are FPS. A dash means the scene was outside the recorded series. Adaptive scores use the measured world sizes below.

| Scenario            | original-1080 | native-start | native-sharp | beam-live | final-high | final-native | final-paced |
| ------------------- | ------------: | -----------: | -----------: | --------: | ---------: | -----------: | ----------: |
| Arrival             |         31.51 |        47.98 |        50.09 |         — |      50.16 |        51.08 |       59.03 |
| Street              |         40.06 |        57.48 |        57.95 |         — |      60.01 |        60.03 |       60.01 |
| Surge               |         31.35 |        46.26 |        47.09 |         — |      48.89 |        49.52 |       59.38 |
| Contact             |         25.95 |        35.27 |        34.62 |         — |      37.29 |        37.41 |       48.78 |
| Crowd               |         28.86 |        37.99 |        36.55 |         — |      41.44 |        40.98 |       46.40 |
| Chapter 1 · indoor  |             — |        41.88 |        43.66 |         — |      43.68 |        44.21 |       58.69 |
| Chapter 4 · indoor  |         26.06 |        36.41 |        37.96 |     38.68 |      38.05 |        38.65 |       55.22 |
| Chapter 4 · outdoor |         33.66 |        46.38 |        46.53 |     48.02 |      47.71 |        48.11 |       60.03 |
| 96 close            |         24.25 |        33.95 |        34.12 |     35.93 |      35.66 |        36.08 |       46.47 |
| Four survivors      |             — |        34.87 |        35.18 |     38.24 |      38.16 |        38.12 |       51.41 |
| Bell encounter      |             — |        34.83 |        35.69 |     37.97 |      38.49 |        38.05 |       52.36 |
| 15-second skirmish  |             — |        30.56 |        31.99 |     36.31 |      36.88 |        36.33 |       49.11 |

## Classic at 1920 × 1080

Values are FPS. A dash means the scene was outside the recorded series.

| Scenario            | original-classic-1080 | final-classic |
| ------------------- | --------------------: | ------------: |
| Arrival             |                 60.02 |         60.02 |
| Street              |                 60.01 |         60.00 |
| Surge               |                 60.00 |         60.00 |
| Contact             |                 59.98 |         59.98 |
| Crowd               |                 60.00 |         60.02 |
| Chapter 1 · indoor  |                     — |         60.00 |
| Chapter 4 · indoor  |                 60.02 |         60.00 |
| Chapter 4 · outdoor |                 60.00 |         59.98 |
| 96 close            |                 60.00 |         60.01 |
| Four survivors      |                     — |         59.99 |
| Bell encounter      |                     — |         59.78 |
| 15-second skirmish  |                     — |         60.00 |

## Classic at 1440 × 810

Values are FPS. A dash means the scene was outside the recorded series.

| Scenario            | original-classic-810 | post-sharp | final-classic-810 |
| ------------------- | -------------------: | ---------: | ----------------: |
| Arrival             |                60.02 |      59.98 |             60.04 |
| Street              |                60.01 |      59.98 |             60.04 |
| Surge               |                60.00 |      60.01 |             60.01 |
| Contact             |                59.97 |      59.98 |             59.98 |
| Crowd               |                60.00 |      60.00 |             59.98 |
| Chapter 1 · indoor  |                    — |      60.00 |             59.99 |
| Chapter 4 · indoor  |                60.00 |      59.99 |             59.99 |
| Chapter 4 · outdoor |                60.00 |      60.00 |             60.00 |
| 96 close            |                60.02 |          — |             60.01 |

## First wave and steady rendering load

The spawn probe begins at the request for 96 infected and records the next 36 client frames. This short sample includes the first server snapshots and initial exposure. Entries give the median of the three per-run maxima. Update and render peaks may fall on different frames. The last two columns count visible bodies and the number of active infected in the post-contact Crowd sample.

| Run           | Worst interval ms | Update ms | Submission ms | Spawn peak | Crowd drawn | Crowd active |
| ------------- | ----------------: | --------: | ------------: | ---------: | ----------: | -----------: |
| original-1080 |             99.50 |      4.10 |         75.40 |      96.00 |          17 |           37 |
| native-start  |             24.20 |      3.60 |          2.90 |      96.00 |          45 |           56 |
| native-sharp  |             23.80 |      4.20 |          2.40 |      96.00 |          35 |           58 |
| final-high    |             23.20 |      4.10 |          2.50 |      96.00 |          45 |           58 |
| final-native  |             23.10 |      4.10 |          2.50 |      96.00 |          46 |           58 |
| final-paced   |             19.90 |      3.60 |          2.30 |      96.00 |          53 |           63 |
| final-classic |             18.90 |      2.00 |          1.20 |      96.00 |          73 |           73 |

Native fixed Realism after warm-up. Draws, material and shader changes are per-frame means. Triangle counts are in millions. The elapsed query is retained for diagnosis. Its readings can exceed the interval between fully rendered frames on ANGLE Metal and cannot be interpreted as isolated GPU costs.

| Scene               | Live | Drawn | Draws | Material changes | Shader changes | M tris | Update ms | Submission ms | Raw GPU query ms |
| ------------------- | ---: | ----: | ----: | ---------------: | -------------: | -----: | --------: | ------------: | ---------------: |
| Arrival             |    0 |     0 |   484 |               46 |             45 |   3.24 |      0.48 |          1.19 |            51.41 |
| Street              |    0 |     0 |   459 |               41 |             42 |   2.26 |      0.78 |          1.19 |            38.02 |
| Surge               |   96 |    96 |   491 |               47 |             48 |   4.79 |      1.95 |          1.47 |            48.32 |
| Contact             |   80 |    96 |   543 |               58 |             53 |   7.37 |      2.46 |          1.75 |            67.02 |
| Crowd               |   58 |    46 |   555 |               53 |             48 |   8.22 |      1.58 |          1.65 |            48.10 |
| Chapter 1 · indoor  |    0 |     0 |   657 |               47 |             48 |   2.68 |      0.80 |          1.77 |            58.28 |
| Chapter 4 · indoor  |    0 |     0 |   567 |               44 |             45 |   5.06 |      2.02 |          1.48 |            66.98 |
| Chapter 4 · outdoor |    1 |     0 |   708 |               45 |             46 |   6.49 |      1.99 |          1.55 |            50.44 |
| 96 close            |   96 |   114 |   555 |               59 |             52 |   8.20 |      2.72 |          1.83 |            62.96 |
| Four survivors      |    2 |    20 |   547 |               63 |             57 |   4.38 |      1.94 |          2.30 |            46.75 |
| Bell encounter      |    1 |     1 |   498 |               51 |             52 |   3.81 |      1.56 |          2.23 |            47.01 |
| 15-second skirmish  |   18 |    35 |   549 |               63 |             57 |   4.77 |      2.61 |          2.35 |            48.25 |

## All campaigns

Each cell lists arrival, indoor and outdoor FPS in that order. Adaptive uses a native display with a variable-resolution world. Both original columns use the pre-rebase release and server. The seven original maps shown here share the tested spawn, two camera poses and objective numbers with this release. Chapter 1 was rebuilt and its old positions do not correspond. Other scene changes can affect the result. The original Realism renderer has fixed High reflections and the final native series uses Off.

| Map  | original-classic-1080 |         final-classic |         original-1080 |          final-native |           final-paced |
| ---- | --------------------: | --------------------: | --------------------: | --------------------: | --------------------: |
| CH1  |             — / — / — | 60.02 / 60.00 / 59.99 |             — / — / — | 47.32 / 44.21 / 56.90 | 57.09 / 58.69 / 60.01 |
| CH2  | 60.03 / 60.00 / 60.01 | 60.01 / 60.00 / 60.00 | 34.35 / 27.76 / 36.00 | 54.01 / 54.76 / 51.24 | 59.59 / 60.02 / 60.20 |
| CH3  | 60.01 / 60.01 / 59.98 | 60.02 / 60.01 / 60.00 | 30.09 / 28.44 / 41.40 | 45.93 / 45.40 / 57.98 | 56.02 / 58.82 / 60.00 |
| CH4  | 60.01 / 60.02 / 60.00 | 60.02 / 60.00 / 59.98 | 30.33 / 26.06 / 33.66 | 43.27 / 38.65 / 48.11 | 54.95 / 55.22 / 60.03 |
| CH5A | 60.05 / 60.00 / 60.01 | 60.02 / 59.99 / 60.01 | 35.34 / 30.43 / 42.67 | 50.58 / 42.61 / 60.00 | 58.52 / 59.47 / 60.00 |
| CH5B | 59.99 / 60.01 / 59.98 | 59.97 / 60.00 / 60.00 | 31.50 / 26.75 / 34.19 | 50.84 / 51.39 / 48.52 | 58.94 / 60.00 / 59.89 |
| CH6A | 60.02 / 60.03 / 60.02 | 60.03 / 60.02 / 60.03 | 36.43 / 40.02 / 45.91 | 51.37 / 57.27 / 60.00 | 58.24 / 60.01 / 59.99 |
| CH6B | 60.02 / 60.02 / 60.01 | 60.03 / 60.01 / 60.03 | 36.16 / 34.90 / 38.09 | 49.48 / 50.69 / 55.71 | 58.59 / 58.39 / 60.04 |

## All campaigns at 1440 × 810

Arrival, interior and exterior at fixed resolution. Both Realism series use High reflections.

| Map  |            post-sharp |     final-classic-810 |            post-fixed |         final-history |
| ---- | --------------------: | --------------------: | --------------------: | --------------------: |
| CH1  | 60.01 / 60.00 / 59.99 | 60.00 / 59.99 / 59.99 | 37.28 / 39.97 / 51.84 | 60.02 / 59.97 / 60.01 |
| CH2  | 60.02 / 60.04 / 59.99 | 60.02 / 60.00 / 60.01 | 49.19 / 38.52 / 49.72 | 60.00 / 60.00 / 59.99 |
| CH3  | 60.02 / 60.00 / 60.01 | 60.00 / 59.96 / 60.01 | 42.08 / 40.15 / 59.06 | 60.02 / 59.98 / 60.01 |
| CH4  | 60.01 / 59.99 / 60.00 | 60.03 / 59.99 / 60.00 | 41.78 / 35.30 / 45.02 | 60.02 / 54.73 / 60.02 |
| CH5A | 60.01 / 60.00 / 60.00 | 60.02 / 60.01 / 59.99 | 52.30 / 41.73 / 54.31 | 60.00 / 60.03 / 59.99 |
| CH5B | 60.02 / 60.00 / 60.01 | 60.02 / 60.01 / 59.97 | 46.28 / 38.83 / 47.94 | 59.98 / 59.99 / 60.00 |
| CH6A | 60.02 / 60.00 / 60.00 | 60.02 / 60.01 / 60.01 | 54.27 / 55.49 / 59.69 | 60.03 / 60.00 / 59.99 |
| CH6B | 59.98 / 59.99 / 59.99 | 60.00 / 60.02 / 60.00 | 55.00 / 47.91 / 53.09 | 60.03 / 60.01 / 59.99 |

## Screen-Space Reflections in Chapter 4

| Run          |               Scene |   FPS | 1% low | p50 ms | p95 ms | p99 ms | CPU ms | Heap MiB | GPU MiB |
| ------------ | ------------------: | ----: | -----: | -----: | -----: | -----: | -----: | -------: | ------: |
| final-native | Chapter 4 · arrival | 43.27 |  36.43 |  23.00 |  24.40 |  25.00 |   2.08 |    72.76 |  358.22 |
| final-native |  Chapter 4 · indoor | 38.65 |  29.59 |  25.30 |  32.50 |  33.80 |   3.49 |    85.61 |  389.72 |
| final-native | Chapter 4 · outdoor | 48.11 |  36.83 |  20.90 |  26.10 |  27.10 |   3.54 |   101.11 |  457.27 |
| final-low    | Chapter 4 · arrival | 42.76 |  39.37 |  23.30 |  24.80 |  25.30 |   2.10 |   133.88 |  356.07 |
| final-low    |  Chapter 4 · indoor | 38.20 |  29.28 |  25.40 |  33.00 |  34.00 |   3.57 |    80.32 |  387.51 |
| final-low    | Chapter 4 · outdoor | 47.73 |  36.63 |  20.90 |  26.00 |  26.80 |   3.53 |    98.87 |  457.27 |
| final-medium | Chapter 4 · arrival | 42.62 |  38.91 |  23.50 |  25.00 |  25.50 |   2.07 |   136.53 |  358.22 |
| final-medium |  Chapter 4 · indoor | 38.10 |  28.99 |  25.50 |  33.00 |  34.40 |   3.56 |    79.75 |  389.61 |
| final-medium | Chapter 4 · outdoor | 47.58 |  36.23 |  20.80 |  26.20 |  27.30 |   3.56 |    99.21 |  460.00 |
| final-high   | Chapter 4 · arrival | 42.80 |  38.39 |  23.30 |  24.80 |  25.20 |   2.09 |   126.27 |  358.23 |
| final-high   |  Chapter 4 · indoor | 38.05 |  29.07 |  25.60 |  32.80 |  34.40 |   3.55 |    79.77 |  389.61 |
| final-high   | Chapter 4 · outdoor | 47.71 |  36.30 |  21.00 |  26.20 |  27.30 |   3.52 |    98.17 |  457.27 |
| final-ultra  | Chapter 4 · arrival | 42.59 |  39.22 |  23.50 |  24.80 |  25.30 |   2.11 |   133.22 |  358.23 |
| final-ultra  |  Chapter 4 · indoor | 38.06 |  28.53 |  25.40 |  32.90 |  34.50 |   3.52 |    86.11 |  389.51 |
| final-ultra  | Chapter 4 · outdoor | 47.82 |  37.11 |  21.10 |  25.90 |  26.90 |   3.51 |    85.32 |  457.17 |
| final-custom | Chapter 4 · arrival | 42.76 |  38.84 |  23.40 |  24.80 |  25.70 |   2.05 |   132.45 |  358.23 |
| final-custom |  Chapter 4 · indoor | 38.16 |  28.82 |  25.50 |  32.70 |  34.40 |   3.49 |    85.68 |  389.72 |
| final-custom | Chapter 4 · outdoor | 47.87 |  37.31 |  21.10 |  25.90 |  26.70 |   3.52 |    84.88 |  457.27 |

## Native Sharp, 4× MSAA, SSR Off

Gap is the shortfall from 60 FPS for exploration and ordinary combat, 55 for the Bell encounter, 50 for the remaining crowd and 45 for the 96-infected surge, contact and replenished close test. Gaps use the measured median before display rounding. Four-renderer stress results have no per-client target. Frame intervals and CPU are in ms. Triangles are millions per frame. Memory columns give JavaScript heap, backing storage and estimated graphics allocations in MiB. They overlap in unified memory.

| Scene                  |   FPS | Trial range |   Gap | 1% low |   p50 |   p95 |   p99 |   CPU | CPU p95 | Draws | M tris | Heap | Backing | GPU |
| ---------------------- | ----: | ----------: | ----: | -----: | ----: | ----: | ----: | ----: | ------: | ----: | -----: | ---: | ------: | --: |
| Arrival                | 51.08 | 51.02–51.26 |  8.92 |  46.51 |  19.5 |  20.8 |  21.3 |  1.65 |     2.0 |   484 |   3.24 |  145 |     303 | 418 |
| Street                 | 60.03 | 59.99–60.05 |  0.00 |  50.76 |  16.7 |  18.7 |  19.6 |  1.98 |     3.1 |   459 |   2.26 |   60 |     242 | 425 |
| Surge                  | 49.52 | 49.15–49.77 |  0.00 |  42.28 |  20.4 |  22.6 |  23.5 |  3.42 |     4.4 |   491 |   4.79 |   88 |     243 | 425 |
| Contact                | 37.41 | 37.01–38.12 |  7.59 |  27.78 |  26.4 |  33.6 |  35.5 |  4.20 |     5.8 |   543 |   7.37 |   90 |     243 | 425 |
| Crowd                  | 40.98 | 37.68–41.32 |  9.02 |  34.07 |  24.2 |  27.7 |  28.9 |  3.26 |     4.4 |   555 |   8.22 |   83 |     240 | 428 |
| Chapter 1 · arrival    | 47.32 | 47.05–47.53 | 12.68 |  43.01 |  21.0 |  22.4 |  23.1 |  1.73 |     2.1 |   391 |   2.37 |   66 |     268 | 355 |
| Chapter 1 · indoor     | 44.21 | 44.00–44.21 | 15.79 |  36.90 |  22.5 |  24.7 |  26.2 |  2.58 |     3.2 |   657 |   2.68 |   84 |     281 | 434 |
| Chapter 1 · outdoor    | 56.90 | 56.86–57.00 |  3.10 |  47.96 |  17.6 |  19.3 |  20.6 |  2.15 |     2.8 |   488 |   2.29 |   93 |     288 | 441 |
| Chapter 2 · arrival    | 54.01 | 52.50–54.33 |  5.99 |  48.08 |  18.4 |  19.5 |  20.0 |  1.30 |     1.7 |   323 |   1.58 |   62 |     247 | 405 |
| Chapter 2 · indoor     | 54.76 | 52.59–54.86 |  5.24 |  46.30 |  18.2 |  20.3 |  21.6 |  2.25 |     2.9 |   559 |   3.30 |   75 |     268 | 507 |
| Chapter 2 · outdoor    | 51.24 | 49.97–51.43 |  8.76 |  43.86 |  19.4 |  21.2 |  22.5 |  2.28 |     3.0 |   536 |   2.30 |   88 |     273 | 509 |
| Chapter 3 · arrival    | 45.93 | 44.06–46.16 | 14.07 |  40.32 |  21.8 |  23.0 |  23.8 |  1.66 |     2.1 |   468 |   2.09 |   54 |     247 | 331 |
| Chapter 3 · indoor     | 45.40 | 44.22–45.43 | 14.60 |  38.61 |  22.2 |  24.4 |  25.5 |  2.23 |     2.8 |   556 |   2.59 |   75 |     257 | 399 |
| Chapter 3 · outdoor    | 57.98 | 56.30–58.20 |  2.02 |  50.63 |  17.3 |  18.9 |  19.7 |  1.88 |     2.4 |   399 |   2.48 |   87 |     263 | 416 |
| Chapter 4 · arrival    | 43.27 | 42.04–43.48 | 16.73 |  36.43 |  23.0 |  24.4 |  25.0 |  2.08 |     2.6 |   697 |   4.61 |   73 |     231 | 358 |
| Chapter 4 · indoor     | 38.65 | 37.50–38.73 | 21.35 |  29.59 |  25.3 |  32.5 |  33.8 |  3.49 |     6.4 |   567 |   5.06 |   86 |     235 | 390 |
| Chapter 4 · outdoor    | 48.11 | 45.88–48.21 | 11.89 |  36.83 |  20.9 |  26.1 |  27.1 |  3.54 |     6.3 |   708 |   6.49 |  101 |     240 | 457 |
| Chapter 5a · arrival   | 50.58 | 49.03–50.65 |  9.42 |  47.17 |  19.8 |  20.7 |  21.2 |  1.26 |     1.6 |   244 |   2.21 |   84 |     241 | 305 |
| Chapter 5a · indoor    | 42.61 | 41.19–42.78 | 17.39 |  38.54 |  23.5 |  25.1 |  25.9 |  2.36 |     2.9 |   604 |   3.44 |   94 |     254 | 356 |
| Chapter 5a · outdoor   | 60.00 | 59.64–60.04 |  0.00 |  40.16 |  16.7 |  18.8 |  23.5 |  2.00 |     2.8 |   387 |   3.34 |  102 |     256 | 330 |
| Chapter 5b · arrival   | 50.84 | 48.82–51.25 |  9.16 |  44.64 |  19.6 |  20.9 |  21.9 |  1.69 |     2.1 |   484 |   3.23 |  132 |     305 | 422 |
| Chapter 5b · indoor    | 51.39 | 49.16–51.43 |  8.61 |  44.94 |  19.4 |  21.6 |  22.1 |  2.52 |     3.5 |   574 |   3.12 |   64 |     243 | 430 |
| Chapter 5b · outdoor   | 48.52 | 46.76–48.67 | 11.48 |  42.37 |  20.5 |  22.8 |  23.4 |  2.39 |     3.5 |   377 |   3.26 |   68 |     248 | 452 |
| Chapter 6a · arrival   | 51.37 | 49.75–51.90 |  8.63 |  43.67 |  19.5 |  20.6 |  21.2 |  1.20 |     1.5 |   232 |   1.01 |   58 |     279 | 329 |
| Chapter 6a · indoor    | 57.27 | 55.82–57.69 |  2.73 |  47.17 |  17.5 |  19.8 |  21.2 |  1.96 |     2.7 |   379 |   1.93 |  103 |     299 | 409 |
| Chapter 6a · outdoor   | 60.00 | 58.16–60.01 |  0.00 |  49.63 |  16.7 |  19.2 |  20.0 |  1.90 |     3.0 |   243 |   2.57 |  106 |     305 | 403 |
| Chapter 6b · arrival   | 49.48 | 47.83–49.75 | 10.52 |  43.76 |  20.1 |  21.4 |  21.9 |  1.19 |     1.5 |   219 |   0.89 |   66 |     310 | 334 |
| Chapter 6b · indoor    | 50.69 | 49.11–50.87 |  9.31 |  36.43 |  19.4 |  23.1 |  24.7 |  2.51 |     3.5 |   634 |   2.50 |   71 |     324 | 400 |
| Chapter 6b · outdoor   | 55.71 | 53.56–56.04 |  4.29 |  47.96 |  18.2 |  20.2 |  20.7 |  2.23 |     2.9 |   614 |   2.22 |   87 |     326 | 364 |
| 96 close               | 36.08 | 34.28–36.68 |  8.92 |  27.88 |  27.7 |  31.9 |  33.2 |  4.53 |     6.2 |   555 |   8.20 |   71 |     242 | 428 |
| Four survivors         | 38.12 | 35.49–39.07 | 21.88 |  31.61 |  26.3 |  29.6 |  30.8 |  4.23 |     6.7 |   547 |   4.38 |   99 |     268 | 431 |
| Bell encounter         | 38.05 | 34.94–39.97 | 16.95 |  28.12 |  26.2 |  30.6 |  32.7 |  3.79 |     5.9 |   498 |   3.81 |   63 |     248 | 440 |
| 15-second skirmish     | 36.33 | 32.01–36.35 | 23.67 |  29.59 |  27.5 |  30.9 |  32.8 |  4.95 |     7.2 |   549 |   4.77 |   89 |     255 | 435 |
| Four views · squad     |  7.87 |   7.63–7.97 |     — |   3.63 | 116.7 | 203.6 | 263.2 |  6.99 |    10.9 |   570 |   4.78 |   61 |     250 | 435 |
| Four views · Bell      |  8.06 |   7.95–8.24 |     — |   3.22 | 118.8 | 191.1 | 284.6 |  5.35 |     8.7 |   525 |   4.36 |   62 |     248 | 441 |
| Simultaneous 1 Classic | 33.25 | 32.97–35.95 |     — |  12.46 |  27.2 |  54.5 |  76.1 |  3.53 |     6.3 |   143 |   0.65 |   33 |     126 | 273 |
| Simultaneous 2 Realism |  7.62 |   6.96–7.86 |     — |   4.69 | 128.5 | 200.8 | 213.1 | 11.05 |    18.9 |   571 |   5.27 |   69 |     248 | 433 |
| Simultaneous 3 Classic | 33.22 | 32.74–33.86 |     — |  13.34 |  27.5 |  52.6 |  68.0 |  3.20 |     5.7 |   138 |   0.62 |   41 |     125 | 273 |
| Simultaneous 4 Realism |  8.85 |   8.11–9.63 |     — |   4.22 | 109.2 | 160.6 | 225.4 | 10.63 |    17.2 |   549 |   4.91 |   74 |     247 | 431 |

## Optional adaptive mode

World dimensions are the observed extremes across all three trials. The display and foreground stayed at 1920 × 1080. The adaptive mode targets 60 FPS. These results are excluded from native scores.

| Scene                |        World sizes |   FPS | 1% low | p50 ms | p95 ms | p99 ms | CPU ms | Changes |
| -------------------- | -----------------: | ----: | -----: | -----: | -----: | -----: | -----: | ------: |
| Arrival              | 1600×900–1813×1020 | 59.03 |  51.15 |  16.80 |  18.80 |  19.30 |   1.60 |    2.00 |
| Street               |           1600×900 | 60.01 |  52.22 |  16.70 |  18.40 |  18.80 |   2.21 |    0.00 |
| Surge                |  1493×840–1707×960 | 59.38 |  50.38 |  16.80 |  19.30 |  19.80 |   3.28 |    1.00 |
| Contact              |  1280×720–1493×840 | 48.78 |  34.25 |  19.60 |  26.70 |  28.70 |   4.08 |    2.00 |
| Crowd                |           1280×720 | 46.40 |  40.16 |  21.60 |  23.40 |  24.20 |   3.07 |    0.00 |
| Chapter 1 · arrival  | 1493×840–1813×1020 | 57.09 |  47.73 |  17.30 |  19.90 |  20.70 |   1.69 |    2.00 |
| Chapter 1 · indoor   |  1280×720–1493×840 | 58.69 |  47.62 |  17.00 |  19.10 |  20.20 |   2.38 |    2.00 |
| Chapter 1 · outdoor  |  1280×720–1387×780 | 60.01 |  51.02 |  16.60 |  18.10 |  19.30 |   1.94 |    1.00 |
| Chapter 2 · arrival  | 1707×960–1813×1020 | 59.59 |  53.76 |  16.70 |  18.30 |  18.60 |   1.27 |    1.00 |
| Chapter 2 · indoor   | 1707×960–1813×1020 | 60.02 |  52.08 |  16.60 |  18.40 |  19.10 |   1.99 |    1.00 |
| Chapter 2 · outdoor  |  1600×900–1707×960 | 60.20 |  51.95 |  16.60 |  18.30 |  19.10 |   2.00 |    0.00 |
| Chapter 3 · arrival  | 1493×840–1813×1020 | 56.02 |  46.84 |  17.60 |  20.10 |  20.90 |   1.66 |    3.00 |
| Chapter 3 · indoor   |  1493×840–1600×900 | 58.82 |  48.43 |  16.90 |  19.30 |  20.10 |   1.91 |    2.00 |
| Chapter 3 · outdoor  |           1493×840 | 60.00 |  52.91 |  16.70 |  18.00 |  18.70 |   1.93 |    0.00 |
| Chapter 4 · arrival  | 1387×780–1813×1020 | 54.95 |  43.86 |  17.90 |  20.90 |  22.60 |   2.02 |    2.00 |
| Chapter 4 · indoor   |           1280×720 | 55.22 |  40.40 |  17.80 |  23.60 |  24.40 |   3.04 |    0.00 |
| Chapter 4 · outdoor  |  1280×720–1387×780 | 60.03 |  44.05 |  16.60 |  21.60 |  22.50 |   3.34 |    1.00 |
| Chapter 5a · arrival | 1600×900–1813×1020 | 58.52 |  49.38 |  17.00 |  19.00 |  19.60 |   1.21 |    2.00 |
| Chapter 5a · indoor  |  1280×720–1387×780 | 59.47 |  50.38 |  16.70 |  18.60 |  19.50 |   2.00 |    1.00 |
| Chapter 5a · outdoor |  1280×720–1387×780 | 60.00 |  42.37 |  16.70 |  18.50 |  22.90 |   1.91 |    1.00 |
| Chapter 5b · arrival | 1600×900–1813×1020 | 58.94 |  50.12 |  16.90 |  18.50 |  19.60 |   1.62 |    2.00 |
| Chapter 5b · indoor  |  1600×900–1707×960 | 60.00 |  49.38 |  16.70 |  18.80 |  20.10 |   2.22 |    1.00 |
| Chapter 5b · outdoor |  1493×840–1600×900 | 59.89 |  49.14 |  16.60 |  19.00 |  20.00 |   2.04 |    1.00 |
| Chapter 6a · arrival | 1707×960–1813×1020 | 58.24 |  50.89 |  17.10 |  18.20 |  19.30 |   1.17 |    1.00 |
| Chapter 6a · indoor  | 1707×960–1813×1020 | 60.01 |  50.00 |  16.70 |  18.50 |  19.30 |   2.01 |    1.00 |
| Chapter 6a · outdoor | 1707×960–1920×1080 | 59.99 |  48.78 |  16.80 |  18.80 |  20.10 |   1.89 |    1.00 |
| Chapter 6b · arrival | 1600×900–1813×1020 | 58.59 |  44.15 |  17.00 |  18.80 |  20.00 |   1.18 |    2.00 |
| Chapter 6b · indoor  |  1387×780–1600×900 | 58.39 |  44.25 |  17.20 |  19.50 |  20.50 |   2.59 |    2.00 |
| Chapter 6b · outdoor |  1387×780–1493×840 | 60.04 |  51.81 |  16.70 |  18.50 |  19.30 |   2.36 |    1.00 |
| 96 close             |  1280×720–1387×780 | 46.47 |  35.66 |  21.40 |  24.80 |  26.40 |   4.16 |    1.00 |
| Four survivors       |           1280×720 | 51.41 |  39.68 |  19.40 |  22.00 |  24.50 |   3.90 |    0.00 |
| Bell encounter       |           1280×720 | 52.36 |  38.22 |  18.80 |  22.50 |  24.10 |   3.20 |    0.00 |
| 15-second skirmish   |           1280×720 | 49.11 |  37.37 |  20.30 |  23.50 |  25.40 |   4.57 |    0.00 |

## Classic at native resolution

| Scene                |   FPS | Trial range | 1% low | p50 ms | p95 ms | p99 ms | CPU ms | GPU MiB |
| -------------------- | ----: | ----------: | -----: | -----: | -----: | -----: | -----: | ------: |
| Arrival              | 60.02 | 60.01–60.05 |  52.77 |   16.6 |   18.3 |   18.8 |   1.26 |     273 |
| Street               | 60.00 | 59.99–60.01 |  49.88 |   16.6 |   18.6 |   20.0 |   1.37 |     272 |
| Surge                | 60.00 | 59.99–60.05 |  53.33 |   16.7 |   18.4 |   18.7 |   1.44 |     272 |
| Contact              | 59.98 | 59.98–60.02 |  50.76 |   16.6 |   18.3 |   19.2 |   1.47 |     272 |
| Crowd                | 60.02 | 60.01–60.03 |  53.05 |   16.6 |   18.3 |   18.7 |   1.46 |     272 |
| Chapter 1 · arrival  | 60.02 | 60.02–60.06 |  52.08 |   16.6 |   18.3 |   18.7 |   1.20 |     222 |
| Chapter 1 · indoor   | 60.00 | 59.96–60.02 |  52.49 |   16.7 |   18.4 |   18.9 |   1.44 |     301 |
| Chapter 1 · outdoor  | 59.99 | 59.97–60.00 |  51.02 |   16.7 |   18.5 |   19.2 |   1.35 |     301 |
| Chapter 2 · arrival  | 60.01 | 60.00–60.02 |  44.94 |   16.7 |   18.7 |   20.8 |   1.16 |     224 |
| Chapter 2 · indoor   | 60.00 | 60.00–60.06 |  50.63 |   16.6 |   18.6 |   19.2 |   1.21 |     305 |
| Chapter 2 · outdoor  | 60.00 | 59.99–60.01 |  50.00 |   16.6 |   18.6 |   20.0 |   1.32 |     315 |
| Chapter 3 · arrival  | 60.02 | 60.02–60.05 |  51.15 |   16.6 |   18.5 |   19.3 |   1.23 |     172 |
| Chapter 3 · indoor   | 60.01 | 59.96–60.01 |  50.89 |   16.7 |   18.6 |   19.6 |   1.32 |     222 |
| Chapter 3 · outdoor  | 60.00 | 59.98–60.06 |  50.89 |   16.6 |   18.6 |   19.3 |   1.22 |     263 |
| Chapter 4 · arrival  | 60.02 | 60.01–60.04 |  53.48 |   16.7 |   18.4 |   18.7 |   1.28 |     192 |
| Chapter 4 · indoor   | 60.00 | 60.00–60.01 |  52.49 |   16.7 |   18.5 |   19.0 |   1.43 |     250 |
| Chapter 4 · outdoor  | 59.98 | 59.98–60.00 |  52.08 |   16.7 |   18.4 |   18.9 |   1.48 |     299 |
| Chapter 5a · arrival | 60.02 | 60.02–60.03 |  47.51 |   16.7 |   18.6 |   19.5 |   1.02 |     118 |
| Chapter 5a · indoor  | 59.99 | 59.70–60.00 |  36.04 |   16.6 |   18.5 |   19.4 |   1.32 |     174 |
| Chapter 5a · outdoor | 60.01 | 60.00–60.09 |  51.02 |   16.6 |   18.6 |   19.3 |   1.29 |     140 |
| Chapter 5b · arrival | 59.97 | 59.96–60.02 |  50.89 |   16.7 |   18.4 |   19.3 |   1.27 |     273 |
| Chapter 5b · indoor  | 60.00 | 59.96–60.01 |  50.38 |   16.6 |   18.6 |   19.8 |   1.32 |     267 |
| Chapter 5b · outdoor | 60.00 | 59.99–60.00 |  50.00 |   16.7 |   18.7 |   19.8 |   1.27 |     299 |
| Chapter 6a · arrival | 60.03 | 60.02–60.03 |  51.15 |   16.7 |   18.6 |   19.3 |   1.04 |     124 |
| Chapter 6a · indoor  | 60.02 | 59.97–60.04 |  40.32 |   16.6 |   18.6 |   20.0 |   1.28 |     289 |
| Chapter 6a · outdoor | 60.03 | 59.99–60.03 |  50.76 |   16.6 |   18.6 |   19.3 |   1.08 |     242 |
| Chapter 6b · arrival | 60.03 | 60.00–60.04 |  51.95 |   16.6 |   18.6 |   19.0 |   1.07 |     136 |
| Chapter 6b · indoor  | 60.01 | 59.99–60.03 |  50.89 |   16.6 |   18.6 |   19.6 |   1.32 |     211 |
| Chapter 6b · outdoor | 60.03 | 60.01–60.07 |  51.15 |   16.7 |   18.6 |   19.2 |   1.38 |     157 |
| 96 close             | 60.01 | 60.01–60.01 |  52.12 |   16.6 |   18.3 |   19.0 |   1.60 |     272 |
| Four survivors       | 59.99 | 59.83–60.00 |  49.92 |   16.6 |   18.8 |   19.7 |   1.61 |     272 |
| Bell encounter       | 59.78 | 59.77–60.02 |  30.21 |   16.6 |   19.2 |   24.1 |   1.81 |     318 |
| 15-second skirmish   | 60.00 | 59.99–60.01 |  47.71 |   16.6 |   18.7 |   19.6 |   1.74 |     272 |

## Sustained play

Fight windows are consecutive 15-second samples in one session per trial. The debug driver replenishes the reserve and the wave of 20. Every window checks active play by all four clients, server updates and kills. The separate close test measures 15 twelve-second legs in the same room, reforming the 96-enemy wave between legs. The browser is never forced to collect garbage during these samples.

| Scene             |   FPS | 1% low | p95 ms | p99 ms | CPU ms | Live | Bodies | Heap MiB | Backing MiB | GPU MiB |
| ----------------- | ----: | -----: | -----: | -----: | -----: | ---: | -----: | -------: | ----------: | ------: |
| Fight 01          | 37.17 |  30.57 |  30.40 |  32.00 |   4.97 |   18 |     35 |       75 |         248 |     433 |
| Fight 02          | 36.34 |  27.10 |  31.30 |  33.00 |   5.00 |   18 |     36 |       92 |         248 |     433 |
| Fight 03          | 36.59 |  29.78 |  30.80 |  32.40 |   4.59 |   17 |     35 |       87 |         248 |     433 |
| Fight 04          | 36.62 |  29.85 |  30.60 |  32.10 |   4.39 |   18 |     36 |       78 |         248 |     433 |
| Fight 05          | 36.24 |  29.08 |  30.80 |  31.90 |   4.47 |   18 |     36 |       85 |         248 |     433 |
| Fight 06          | 36.25 |  30.09 |  30.80 |  32.20 |   4.56 |   18 |     36 |       88 |         248 |     433 |
| Fight 07          | 35.61 |  24.79 |  31.50 |  33.80 |   4.65 |   18 |     36 |       72 |         248 |     433 |
| Fight 08          | 36.06 |  27.88 |  30.80 |  32.40 |   4.42 |   18 |     36 |       87 |         248 |     433 |
| Fight 09          | 35.63 |  29.47 |  31.30 |  32.60 |   4.45 |   18 |     36 |       74 |         248 |     433 |
| Fight 10          | 36.01 |  29.53 |  30.90 |  32.70 |   4.48 |   18 |     36 |       85 |         248 |     433 |
| Fight 11          | 35.84 |  28.86 |  31.30 |  33.10 |   4.46 |   18 |     36 |       86 |         248 |     433 |
| Fight 12          | 34.30 |  27.84 |  32.50 |  34.40 |   4.44 |   18 |     36 |       77 |         248 |     433 |
| 96 close          | 35.68 |  27.09 |  32.30 |  34.60 |   4.65 |   96 |    114 |       78 |         242 |     433 |
| 96 close · leg 2  | 35.83 |  28.90 |  31.70 |  33.40 |   4.43 |   96 |    114 |       72 |         245 |     436 |
| 96 close · leg 3  | 35.81 |  29.43 |  31.90 |  33.10 |   4.43 |   96 |    114 |       79 |         243 |     437 |
| 96 close · leg 4  | 36.06 |  29.78 |  31.80 |  32.90 |   4.41 |   96 |    114 |       74 |         243 |     438 |
| 96 close · leg 5  | 36.15 |  29.67 |  31.80 |  33.40 |   4.29 |   96 |    114 |       82 |         244 |     438 |
| 96 close · leg 6  | 36.29 |  27.62 |  31.90 |  33.10 |   4.31 |   96 |    114 |       86 |         243 |     440 |
| 96 close · leg 7  | 35.80 |  29.27 |  31.60 |  33.30 |   4.36 |   96 |    113 |       92 |         244 |     440 |
| 96 close · leg 8  | 35.75 |  29.92 |  31.80 |  32.80 |   4.48 |   96 |    114 |       78 |         243 |     443 |
| 96 close · leg 9  | 35.96 |  28.03 |  32.20 |  33.60 |   4.38 |   96 |    113 |       73 |         243 |     443 |
| 96 close · leg 10 | 36.30 |  29.85 |  31.80 |  33.10 |   4.29 |   96 |    113 |       73 |         244 |     443 |
| 96 close · leg 11 | 36.08 |  29.12 |  31.80 |  33.60 |   4.35 |   96 |    114 |       81 |         243 |     443 |
| 96 close · leg 12 | 36.26 |  29.60 |  31.70 |  32.90 |   4.31 |   96 |    113 |       89 |         244 |     443 |
| 96 close · leg 13 | 36.13 |  29.48 |  31.50 |  33.20 |   4.33 |   96 |    113 |       82 |         243 |     445 |
| 96 close · leg 14 | 36.26 |  29.87 |  31.30 |  32.50 |   4.28 |   96 |    114 |       92 |         243 |     445 |
| 96 close · leg 15 | 35.91 |  29.80 |  31.60 |  32.90 |   4.30 |   96 |    114 |       93 |         243 |     445 |

## Whole-session frame distributions

All timed combat intervals from each fresh launch, excluding the initial arrival and setup between legs. First and last minute compare the first and last third of the sampled windows. CPU is weighted by frames. Memory columns show ranges across window samples in MiB. GPU memory uses PlayCanvas estimates. No frame time is inferred from a recording.

| Trial                    | Frames | Seconds |   FPS | First minute | Last minute | 1% low | p50 ms | p95 ms | p99 ms | Max ms | Over 50 ms |
| ------------------------ | -----: | ------: | ----: | -----------: | ----------: | -----: | -----: | -----: | -----: | -----: | ---------: |
| final-steady-endurance-1 |   6526 |  180.15 | 36.23 |        36.84 |        35.9 |  26.41 |   27.4 |   31.1 |   33.2 |  109.8 |          3 |
| final-steady-endurance-2 |   6498 |  180.14 | 36.07 |         36.5 |       35.62 |  28.11 |   27.6 |   31.2 |   33.0 |   69.1 |          1 |
| final-steady-endurance-3 |   6447 |  180.16 | 35.79 |        36.61 |       34.69 |  25.21 |   27.7 |   31.6 |   33.3 |  185.4 |          3 |
| final-steady-close-1     |   6508 |  180.18 | 36.12 |        36.19 |       36.08 |  28.91 |   27.7 |   31.7 |   33.1 |   67.5 |          1 |
| final-steady-close-2     |   6487 |  180.19 |  36.0 |        36.03 |       35.96 |  29.21 |   27.8 |   31.7 |   33.1 |   43.7 |          0 |
| final-steady-close-3     |   6316 |  180.19 | 35.05 |        33.61 |       36.39 |  24.02 |   28.3 |   33.9 |   40.0 |   45.4 |          0 |

| Trial                    | CPU ms | Snapshots | Heap MiB | Backing MiB | GPU MiB |
| ------------------------ | -----: | --------: | -------: | ----------: | ------: |
| final-steady-endurance-1 |   4.64 |      2638 |    70–94 |     248–248 | 431–431 |
| final-steady-endurance-2 |   4.47 |      2648 |    72–88 |     248–248 | 433–433 |
| final-steady-endurance-3 |   4.63 |      2646 |   65–113 |     248–256 | 435–435 |
| final-steady-close-1     |   4.37 |      2622 |   70–101 |     242–246 | 426–439 |
| final-steady-close-2     |   4.35 |      2623 |    70–95 |     243–246 | 422–444 |
| final-steady-close-3     |   4.64 |      2625 |    69–97 |     242–244 | 428–437 |
