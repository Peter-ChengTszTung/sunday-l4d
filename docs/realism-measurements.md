# Project Realism performance results

The [integration report](realism-integration.md) explains the controls, changes, conclusions and limitations. The 16 GB Apple M1 ran production Chromium with WebGL2 and ANGLE Metal. Tables use the median of three independent trials after warm-up. FPS counts frames over elapsed time. The 1% low uses the mean time of the slowest 1% of frames. CPU time includes PlayCanvas update and render submission. The GPU timer queries sometimes exceeded frame wall time. See the controlled pass comparisons in the report for estimated GPU costs.

Chapter cameras sample arrival, an interior and an exterior. The historical wave is in Chapter 5B. Contact is the first engagement and Crowd includes the aftermath. The replenished close test keeps approximately 96 active infected nearby. One-view squad tests use four connected clients with the other three still updating, sending actions and receiving snapshots. Four-view stress tests share one GPU. Simultaneous seat measurements use a shared clock window.

## Trial inventory

| Run           |    Mode |   Display |         SSR | Launches | Windows | Intervals | GPU readings | GPU busy | Thermals |   Build hash |
| ------------- | ------: | --------: | ----------: | -------: | ------: | --------: | -----------: | -------: | -------: | -----------: |
| post-fixed    |   Fixed |  1440×810 |      23 + 5 |       30 |      93 |         — |            0 |        — |        — | 643260551bbe |
| post-sharp    | Classic |  1440×810 |           — |       27 |      87 |         — |            0 |        — |        — | 643260551bbe |
| matched-start |   Fixed |  1440×810 |      23 + 5 |        9 |      15 |      4037 |            0 |        — |        — | 643260551bbe |
| glass-fixed   |   Fixed |  1440×810 |      23 + 5 |       15 |      39 |      9172 |           29 |  82–100% |  nominal | 68b88dfda853 |
| native-start  |   Fixed | 1920×1080 |      23 + 5 |       18 |      48 |      9571 |           45 |  95–100% |  nominal | 480616e6c44b |
| native-sharp  |   Fixed | 1920×1080 |         off |       36 |     102 |     18288 |           62 |  93–100% |  nominal | 746011af6f1e |
| beam-live     |   Fixed | 1920×1080 |         off |       15 |      33 |      7749 |           34 |  99–100% |  nominal | d9acd7747623 |
| final-native  |   Fixed | 1920×1080 |         off |       42 |     120 |     22975 |           86 |  92–100% |  nominal | 248fcc27e65b |
| final-high    |   Fixed | 1920×1080 |        high |       18 |      48 |      9928 |           45 |  99–100% |  nominal | 248fcc27e65b |
| final-low     |   Fixed | 1920×1080 |         low |        3 |       9 |      1440 |            6 |  99–100% |  nominal | 248fcc27e65b |
| final-medium  |   Fixed | 1920×1080 |      medium |        3 |       9 |      1440 |            6 |  99–100% |  nominal | 248fcc27e65b |
| final-ultra   |   Fixed | 1920×1080 |       ultra |        3 |       9 |      1440 |            6 |  99–100% |  nominal | 248fcc27e65b |
| final-custom  |   Fixed | 1920×1080 | custom 12+4 |        3 |       9 |      1440 |            6 |  99–100% |  nominal | 248fcc27e65b |

Build hashes identify the browser release. Early controls retained distributions before ordered frame capture was implemented. A dash marks missing or inapplicable data. GPU readings count distinct machine-wide samples inside measured windows. Commands, per-run data and raw frames are available in the [local performance directory](reviews/realism/runs/performance/).

## Historical comparison at 1440 × 810

Values are FPS. Changes to the maps, including the rebuilt Chapter 1, also affect these comparisons. Adaptive scores use the measured world sizes below.

| Scenario            | post-fixed | matched-start | glass-fixed |
| ------------------- | ---------: | ------------: | ----------: |
| Arrival             |      44.67 |             — |       60.00 |
| Street              |      56.26 |             — |       60.01 |
| Surge               |      45.47 |             — |       60.02 |
| Contact             |      34.54 |             — |       53.66 |
| Crowd               |      36.62 |             — |       49.40 |
| Chapter 1 · indoor  |      39.97 |             — |           — |
| Chapter 4 · indoor  |      35.30 |             — |       52.86 |
| Chapter 4 · outdoor |      45.02 |             — |       60.01 |
| 96 close            |      37.07 |             — |       50.95 |
| Four survivors      |          — |         36.67 |       49.26 |
| Bell encounter      |          — |         35.74 |       49.70 |
| Sustained skirmish  |          — |         33.52 |       43.22 |

## Realism at 1920 × 1080

Values are FPS. Changes to the maps, including the rebuilt Chapter 1, also affect these comparisons. Adaptive scores use the measured world sizes below.

| Scenario            | native-start | native-sharp | beam-live | final-high | final-native |
| ------------------- | -----------: | -----------: | --------: | ---------: | -----------: |
| Arrival             |        47.98 |        50.09 |         — |      50.16 |        51.08 |
| Street              |        57.48 |        57.95 |         — |      60.01 |        60.03 |
| Surge               |        46.26 |        47.09 |         — |      48.89 |        49.52 |
| Contact             |        35.27 |        34.62 |         — |      37.29 |        37.41 |
| Crowd               |        37.99 |        36.55 |         — |      41.44 |        40.98 |
| Chapter 1 · indoor  |        41.88 |        43.66 |         — |      43.68 |        44.21 |
| Chapter 4 · indoor  |        36.41 |        37.96 |     38.68 |      38.05 |        38.65 |
| Chapter 4 · outdoor |        46.38 |        46.53 |     48.02 |      47.71 |        48.11 |
| 96 close            |        33.95 |        34.12 |     35.93 |      35.66 |        36.08 |
| Four survivors      |        34.87 |        35.18 |     38.24 |      38.16 |        38.12 |
| Bell encounter      |        34.83 |        35.69 |     37.97 |      38.49 |        38.05 |
| Sustained skirmish  |        30.56 |        31.99 |     36.31 |      36.88 |        36.33 |

## First wave and steady rendering load

The spawn probe begins at the request for 96 infected and records the next 36 client frames. This short sample includes the first server snapshots and initial exposure. Entries give the median of the three per-run maxima. Update and render peaks may fall on different frames. The last two columns count visible bodies and the number of active infected in the post-contact Crowd sample.

| Run          | Worst interval ms | Update ms | Submission ms | Spawn peak | Crowd drawn | Crowd active |
| ------------ | ----------------: | --------: | ------------: | ---------: | ----------: | -----------: |
| native-start |             24.20 |      3.60 |          2.90 |      96.00 |          45 |           56 |
| native-sharp |             23.80 |      4.20 |          2.40 |      96.00 |          35 |           58 |
| final-high   |             23.20 |      4.10 |          2.50 |      96.00 |          45 |           58 |
| final-native |             23.10 |      4.10 |          2.50 |      96.00 |          46 |           58 |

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
| Sustained skirmish  |   18 |    35 |   549 |               63 |             57 |   4.77 |      2.61 |          2.35 |            48.25 |

## All campaigns

Each cell lists arrival, indoor and outdoor FPS in that order. Adaptive uses a native display with a variable-resolution world.

| Map  |          final-native |
| ---- | --------------------: |
| CH1  | 47.32 / 44.21 / 56.90 |
| CH2  | 54.01 / 54.76 / 51.24 |
| CH3  | 45.93 / 45.40 / 57.98 |
| CH4  | 43.27 / 38.65 / 48.11 |
| CH5A | 50.58 / 42.61 / 60.00 |
| CH5B | 50.84 / 51.39 / 48.52 |
| CH6A | 51.37 / 57.27 / 60.00 |
| CH6B | 49.48 / 50.69 / 55.71 |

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

| Scene                  |   FPS | Trial range |   Gap | 1% low |   p50 |   p95 |   p99 |  CPU | CPU p95 | Draws | M tris | Heap | Backing | GPU |
| ---------------------- | ----: | ----------: | ----: | -----: | ----: | ----: | ----: | ---: | ------: | ----: | -----: | ---: | ------: | --: |
| Arrival                | 51.08 | 51.02–51.26 |  8.92 |   46.5 |  19.5 |  20.8 |  21.3 |  1.6 |     2.0 |   484 |   3.24 |  145 |     303 | 418 |
| Street                 | 60.03 | 59.99–60.05 |  0.00 |   50.8 |  16.7 |  18.7 |  19.6 |  2.0 |     3.1 |   459 |   2.26 |   60 |     242 | 425 |
| Surge                  | 49.52 | 49.15–49.77 |  0.00 |   42.3 |  20.4 |  22.6 |  23.5 |  3.4 |     4.4 |   491 |   4.79 |   88 |     243 | 425 |
| Contact                | 37.41 | 37.01–38.12 |  7.59 |   27.8 |  26.4 |  33.6 |  35.5 |  4.2 |     5.8 |   543 |   7.37 |   90 |     243 | 425 |
| Crowd                  | 40.98 | 37.68–41.32 |  9.02 |   34.1 |  24.2 |  27.7 |  28.9 |  3.3 |     4.4 |   555 |   8.22 |   83 |     240 | 428 |
| Chapter 1 · arrival    | 47.32 | 47.05–47.53 | 12.68 |   43.0 |  21.0 |  22.4 |  23.1 |  1.7 |     2.1 |   391 |   2.37 |   66 |     268 | 355 |
| Chapter 1 · indoor     | 44.21 | 44.00–44.21 | 15.79 |   36.9 |  22.5 |  24.7 |  26.2 |  2.6 |     3.2 |   657 |   2.68 |   84 |     281 | 434 |
| Chapter 1 · outdoor    | 56.90 | 56.86–57.00 |  3.10 |   48.0 |  17.6 |  19.3 |  20.6 |  2.2 |     2.8 |   488 |   2.29 |   93 |     288 | 441 |
| Chapter 2 · arrival    | 54.01 | 52.50–54.33 |  5.99 |   48.1 |  18.4 |  19.5 |  20.0 |  1.3 |     1.7 |   323 |   1.58 |   62 |     247 | 405 |
| Chapter 2 · indoor     | 54.76 | 52.59–54.86 |  5.24 |   46.3 |  18.2 |  20.3 |  21.6 |  2.2 |     2.9 |   559 |   3.30 |   75 |     268 | 507 |
| Chapter 2 · outdoor    | 51.24 | 49.97–51.43 |  8.76 |   43.9 |  19.4 |  21.2 |  22.5 |  2.3 |     3.0 |   536 |   2.30 |   88 |     273 | 509 |
| Chapter 3 · arrival    | 45.93 | 44.06–46.16 | 14.07 |   40.3 |  21.8 |  23.0 |  23.8 |  1.7 |     2.1 |   468 |   2.09 |   54 |     247 | 331 |
| Chapter 3 · indoor     | 45.40 | 44.22–45.43 | 14.60 |   38.6 |  22.2 |  24.4 |  25.5 |  2.2 |     2.8 |   556 |   2.59 |   75 |     257 | 399 |
| Chapter 3 · outdoor    | 57.98 | 56.30–58.20 |  2.02 |   50.6 |  17.3 |  18.9 |  19.7 |  1.9 |     2.4 |   399 |   2.48 |   87 |     263 | 416 |
| Chapter 4 · arrival    | 43.27 | 42.04–43.48 | 16.73 |   36.4 |  23.0 |  24.4 |  25.0 |  2.1 |     2.6 |   697 |   4.61 |   73 |     231 | 358 |
| Chapter 4 · indoor     | 38.65 | 37.50–38.73 | 21.35 |   29.6 |  25.3 |  32.5 |  33.8 |  3.5 |     6.4 |   567 |   5.06 |   86 |     235 | 390 |
| Chapter 4 · outdoor    | 48.11 | 45.88–48.21 | 11.89 |   36.8 |  20.9 |  26.1 |  27.1 |  3.5 |     6.3 |   708 |   6.49 |  101 |     240 | 457 |
| Chapter 5a · arrival   | 50.58 | 49.03–50.65 |  9.42 |   47.2 |  19.8 |  20.7 |  21.2 |  1.3 |     1.6 |   244 |   2.21 |   84 |     241 | 305 |
| Chapter 5a · indoor    | 42.61 | 41.19–42.78 | 17.39 |   38.5 |  23.5 |  25.1 |  25.9 |  2.4 |     2.9 |   604 |   3.44 |   94 |     254 | 356 |
| Chapter 5a · outdoor   | 60.00 | 59.64–60.04 |  0.00 |   40.2 |  16.7 |  18.8 |  23.5 |  2.0 |     2.8 |   387 |   3.34 |  102 |     256 | 330 |
| Chapter 5b · arrival   | 50.84 | 48.82–51.25 |  9.16 |   44.6 |  19.6 |  20.9 |  21.9 |  1.7 |     2.1 |   484 |   3.23 |  132 |     305 | 422 |
| Chapter 5b · indoor    | 51.39 | 49.16–51.43 |  8.61 |   44.9 |  19.4 |  21.6 |  22.1 |  2.5 |     3.5 |   574 |   3.12 |   64 |     243 | 430 |
| Chapter 5b · outdoor   | 48.52 | 46.76–48.67 | 11.48 |   42.4 |  20.5 |  22.8 |  23.4 |  2.4 |     3.5 |   377 |   3.26 |   68 |     248 | 452 |
| Chapter 6a · arrival   | 51.37 | 49.75–51.90 |  8.63 |   43.7 |  19.5 |  20.6 |  21.2 |  1.2 |     1.5 |   232 |   1.01 |   58 |     279 | 329 |
| Chapter 6a · indoor    | 57.27 | 55.82–57.69 |  2.73 |   47.2 |  17.5 |  19.8 |  21.2 |  2.0 |     2.7 |   379 |   1.93 |  103 |     299 | 409 |
| Chapter 6a · outdoor   | 60.00 | 58.16–60.01 |  0.00 |   49.6 |  16.7 |  19.2 |  20.0 |  1.9 |     3.0 |   243 |   2.57 |  106 |     305 | 403 |
| Chapter 6b · arrival   | 49.48 | 47.83–49.75 | 10.52 |   43.8 |  20.1 |  21.4 |  21.9 |  1.2 |     1.5 |   219 |   0.89 |   66 |     310 | 334 |
| Chapter 6b · indoor    | 50.69 | 49.11–50.87 |  9.31 |   36.4 |  19.4 |  23.1 |  24.7 |  2.5 |     3.5 |   634 |   2.50 |   71 |     324 | 400 |
| Chapter 6b · outdoor   | 55.71 | 53.56–56.04 |  4.29 |   48.0 |  18.2 |  20.2 |  20.7 |  2.2 |     2.9 |   614 |   2.22 |   87 |     326 | 364 |
| 96 close               | 36.08 | 34.28–36.68 |  8.92 |   27.9 |  27.7 |  31.9 |  33.2 |  4.5 |     6.2 |   555 |   8.20 |   71 |     242 | 428 |
| Four survivors         | 38.12 | 35.49–39.07 | 21.88 |   31.6 |  26.3 |  29.6 |  30.8 |  4.2 |     6.7 |   547 |   4.38 |   99 |     268 | 431 |
| Bell encounter         | 38.05 | 34.94–39.97 | 16.95 |   28.1 |  26.2 |  30.6 |  32.7 |  3.8 |     5.9 |   498 |   3.81 |   63 |     248 | 440 |
| Sustained skirmish     | 36.33 | 32.01–36.35 | 23.67 |   29.6 |  27.5 |  30.9 |  32.8 |  4.9 |     7.2 |   549 |   4.77 |   89 |     255 | 435 |
| Four views · squad     |  7.87 |   7.63–7.97 |     — |    3.6 | 116.7 | 203.6 | 263.2 |  7.0 |    10.9 |   570 |   4.78 |   61 |     250 | 435 |
| Four views · Bell      |  8.06 |   7.95–8.24 |     — |    3.2 | 118.8 | 191.1 | 284.6 |  5.3 |     8.7 |   525 |   4.36 |   62 |     248 | 441 |
| Simultaneous 1 Classic | 33.25 | 32.97–35.95 |     — |   12.5 |  27.2 |  54.5 |  76.1 |  3.5 |     6.3 |   143 |   0.65 |   33 |     126 | 273 |
| Simultaneous 2 Realism |  7.62 |   6.96–7.86 |     — |    4.7 | 128.5 | 200.8 | 213.1 | 11.1 |    18.9 |   571 |   5.27 |   69 |     248 | 433 |
| Simultaneous 3 Classic | 33.22 | 32.74–33.86 |     — |   13.3 |  27.5 |  52.6 |  68.0 |  3.2 |     5.7 |   138 |   0.62 |   41 |     125 | 273 |
| Simultaneous 4 Realism |  8.85 |   8.11–9.63 |     — |    4.2 | 109.2 | 160.6 | 225.4 | 10.6 |    17.2 |   549 |   4.91 |   74 |     247 | 431 |
