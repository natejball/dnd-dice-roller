# Roll checks for every size from d2 through d100

December 25, 2026 · Chrome 159.0.8154.113

The first full run of the [browser benchmark](https://natejball.github.io/dnd-dice-roller/fairness.html) produced **no flags in 299 checks**. The test sampled a million results for each of the 99 die sizes and a million for each d20 mode, advantage and disadvantage, for 101 million results overall.

## Reading the results

Each ordinary die had three checks for face frequencies, ordered pairs and runs of high or low results. The two d20 modes had one check each against the theoretical distribution of a maximum or minimum of two d20s. The [original test design](fairness-results.md) describes the methods. The runs test alone skips the middle face on every odd-sided die.

We kept the 1% overall significance level. Before sampling, we divided 0.01 by the 299 planned tests to get a per-test threshold of approximately 0.00003344. The smallest p-value observed was 0.002965 for d38 face frequencies. The numbers below are unadjusted p-values rounded to four significant figures. These tests do not certify randomness or rule out every possible bias.

## Rendering checks

The model tests selected the matching numbered face for all 5,049 potential results across d2 through d100. The d65 through d100 geometry tests checked that each edge joins two faces and each model has a closed surface. Chrome also drew the 36 new sizes in motion and at rest, with the highest roll supplied to each one.

With a 1440 × 900 viewport, the local Chrome test observed about 60 animation frame callbacks per second for both one d100 and six d100s over 950 ms. This measures browser frame scheduling on the test machine. Rendering speed varies by device.

## Sample p-values

| Die | Faces | Ordered pairs | Runs |
| --- | ---: | ---: | ---: |
| d2 | 0.3964 | 0.4962 | 0.4047 |
| d3 | 0.5385 | 0.09573 | 0.03594 |
| d4 | 0.4509 | 0.4016 | 0.007376 |
| d5 | 0.9892 | 0.02887 | 0.7841 |
| d6 | 0.5822 | 0.9472 | 0.09975 |
| d7 | 0.7312 | 0.6901 | 0.2002 |
| d8 | 0.2407 | 0.1668 | 0.8228 |
| d9 | 0.3323 | 0.8438 | 0.9285 |
| d10 | 0.1916 | 0.5680 | 0.2989 |
| d11 | 0.5761 | 0.4531 | 0.3594 |
| d12 | 0.3456 | 0.1635 | 0.7129 |
| d13 | 0.2016 | 0.1542 | 0.6164 |
| d14 | 0.2009 | 0.2348 | 0.9075 |
| d15 | 0.1373 | 0.01298 | 0.5127 |
| d16 | 0.9916 | 0.9897 | 0.8103 |
| d17 | 0.3998 | 0.03454 | 0.6990 |
| d18 | 0.7269 | 0.8811 | 0.2163 |
| d19 | 0.6524 | 0.6039 | 0.7754 |
| d20 | 0.8901 | 0.7711 | 0.1506 |
| d21 | 0.1759 | 0.9865 | 0.7496 |
| d22 | 0.3591 | 0.8660 | 0.01511 |
| d23 | 0.1214 | 0.05534 | 0.9812 |
| d24 | 0.2193 | 0.2802 | 0.1367 |
| d25 | 0.6609 | 0.9528 | 0.7656 |
| d26 | 0.9857 | 0.9611 | 0.7595 |
| d27 | 0.9733 | 0.1953 | 0.4490 |
| d28 | 0.9401 | 0.9718 | 0.04457 |
| d29 | 0.2277 | 0.9372 | 0.8891 |
| d30 | 0.9789 | 0.8094 | 0.4546 |
| d31 | 0.03597 | 0.8255 | 0.3622 |
| d32 | 0.3078 | 0.1751 | 0.7436 |
| d33 | 0.7208 | 0.9279 | 0.7880 |
| d34 | 0.7208 | 0.4425 | 0.2266 |
| d35 | 0.6203 | 0.2588 | 0.2088 |
| d36 | 0.2442 | 0.8030 | 0.8897 |
| d37 | 0.7056 | 0.6580 | 0.1459 |
| d38 | 0.002965 | 0.8789 | 0.5917 |
| d39 | 0.8819 | 0.4925 | 0.9699 |
| d40 | 0.3123 | 0.2356 | 0.4133 |
| d41 | 0.1507 | 0.7936 | 0.04245 |
| d42 | 0.7088 | 0.04614 | 0.3524 |
| d43 | 0.8822 | 0.6351 | 0.2918 |
| d44 | 0.8275 | 0.4343 | 0.6101 |
| d45 | 0.8804 | 0.9491 | 0.5741 |
| d46 | 0.5208 | 0.07053 | 0.3547 |
| d47 | 0.7895 | 0.7337 | 0.04105 |
| d48 | 0.9443 | 0.2142 | 0.5029 |
| d49 | 0.3281 | 0.9280 | 0.8053 |
| d50 | 0.2947 | 0.4897 | 0.5571 |
| d51 | 0.8557 | 0.9258 | 0.006170 |
| d52 | 0.7276 | 0.5398 | 0.7505 |
| d53 | 0.7920 | 0.6780 | 0.03090 |
| d54 | 0.8595 | 0.06784 | 0.8843 |
| d55 | 0.6168 | 0.006853 | 0.6549 |
| d56 | 0.9273 | 0.6051 | 0.4911 |
| d57 | 0.5525 | 0.9147 | 0.9743 |
| d58 | 0.04700 | 0.9482 | 0.9057 |
| d59 | 0.4255 | 0.8983 | 0.4741 |
| d60 | 0.4277 | 0.4107 | 0.08948 |
| d61 | 0.6279 | 0.9641 | 0.3475 |
| d62 | 0.6985 | 0.1315 | 0.2106 |
| d63 | 0.1500 | 0.6210 | 0.2866 |
| d64 | 0.3896 | 0.006765 | 0.3320 |
| d65 | 0.5177 | 0.8208 | 0.5115 |
| d66 | 0.2537 | 0.9087 | 0.9586 |
| d67 | 0.9299 | 0.3857 | 0.3167 |
| d68 | 0.7627 | 0.4073 | 0.3019 |
| d69 | 0.1489 | 0.9447 | 0.4963 |
| d70 | 0.2684 | 0.8152 | 0.2107 |
| d71 | 0.4861 | 0.2123 | 0.2413 |
| d72 | 0.6110 | 0.8004 | 0.2156 |
| d73 | 0.8767 | 0.2389 | 0.1580 |
| d74 | 0.2960 | 0.4534 | 0.8682 |
| d75 | 0.6013 | 0.8259 | 0.04672 |
| d76 | 0.3048 | 0.2180 | 0.06061 |
| d77 | 0.2614 | 0.8207 | 0.6207 |
| d78 | 0.2931 | 0.8492 | 0.6636 |
| d79 | 0.9337 | 0.09084 | 0.3867 |
| d80 | 0.4211 | 0.4729 | 0.2831 |
| d81 | 0.7280 | 0.6804 | 0.3802 |
| d82 | 0.07648 | 0.5130 | 0.9377 |
| d83 | 0.08020 | 0.5705 | 0.04103 |
| d84 | 0.2244 | 0.8697 | 0.9881 |
| d85 | 0.2405 | 0.3461 | 0.5362 |
| d86 | 0.9382 | 0.7473 | 0.006897 |
| d87 | 0.4424 | 0.2198 | 0.5402 |
| d88 | 0.7289 | 0.1549 | 0.8597 |
| d89 | 0.5227 | 0.3162 | 0.6522 |
| d90 | 0.6258 | 0.02583 | 0.4279 |
| d91 | 0.4861 | 0.1968 | 0.5173 |
| d92 | 0.5401 | 0.4231 | 0.1326 |
| d93 | 0.5918 | 0.7725 | 0.7514 |
| d94 | 0.03599 | 0.3045 | 0.5657 |
| d95 | 0.004578 | 0.5699 | 0.6363 |
| d96 | 0.2146 | 0.2236 | 0.2763 |
| d97 | 0.4979 | 0.1937 | 0.02016 |
| d98 | 0.7105 | 0.2966 | 0.7934 |
| d99 | 0.9235 | 0.5616 | 0.2539 |
| d100 | 0.1262 | 0.1486 | 0.5195 |
| d20 advantage | 0.4205 | — | — |
| d20 disadvantage | 0.3873 | — | — |
