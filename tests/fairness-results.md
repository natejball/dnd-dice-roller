# Realm Dice roll checks

December 25, 2026 · Chrome 159.0.8154.113 · 12 million results

The first sample from the [check page](https://natejball.github.io/dnd-dice-roller/fairness.html) produced **no flags across 32 checks**. The smallest p-value was 0.007247 for d30 face frequencies. This falls below 0.01 considered in isolation and above the preselected cutoff of 0.0003125 for this set of tests. Individual results should be interpreted in the context of all 32 checks.

## Sample

Each row contains one million results from the production JavaScript dice engine in Chrome. Each ordinary result uses one die. Advantage and disadvantage each use two d20 rolls per result. The entries below are unadjusted p-values, rounded to four significant figures.

| Die | Faces | Ordered pairs | Runs |
| --- | ---: | ---: | ---: |
| d2 | 0.6936 | 0.1425 | 0.06262 |
| d4 | 0.7762 | 0.5322 | 0.9314 |
| d6 | 0.3636 | 0.06153 | 0.3453 |
| d8 | 0.8978 | 0.4310 | 0.2857 |
| d10 | 0.6804 | 0.1255 | 0.1169 |
| d12 | 0.9412 | 0.6649 | 0.9936 |
| d20 | 0.7446 | 0.8453 | 0.07910 |
| d30 | 0.007247 | 0.1907 | 0.1211 |
| d41 | 0.6555 | 0.7568 | 0.5449 |
| d100 | 0.9592 | 0.3421 | 0.6233 |
| d20 advantage | 0.3411 | — | — |
| d20 disadvantage | 0.5730 | — | — |

## Method

- **Faces.** Pearson's chi-square goodness-of-fit test compares counts to equal probabilities for every numbered face. For advantage, the probability of keeping value k is (2k − 1)/400. For disadvantage it is (41 − 2k)/400.
- **Pairs.** The same test compares 500,000 disjoint consecutive pairs to the uniform distribution over all ordered pairs. Even on a d100 the expected count is 50 per pair.
- **Runs.** A two-sided large-sample runs test checks alternation above and below the die's midpoint. The test omits 21 for d41. Face and pair tests include every value.
- **Decision.** Ten ordinary dice receive three checks each and the two d20 modes receive one check each. A Bonferroni adjustment divides a 1% family significance level by 32. The sample size and level are project choices. A flag prompts investigation. Repeating until all checks look favorable would invalidate this interpretation.

These tests can detect some deviations from expected game outcomes. They cannot establish every form of independence, prove perfect randomness or certify a random number generator. The tests operate on displayed-value distributions. They do not modify outcomes or reroll streaks.

## References

- NIST/SEMATECH [Chi-square goodness-of-fit test](https://www.itl.nist.gov/div898/handbook/eda/section3/eda35f.htm), [runs test](https://www.itl.nist.gov/div898/handbook/eda/section3/eda35d.htm), [chi-square critical values](https://www.itl.nist.gov/div898/handbook/eda/section3/eda3674.htm) and [Bonferroni's method](https://www.itl.nist.gov/div898/handbook/prc/section4/prc473.htm).
- The checks use these statistical methods for tabletop dice. No regulatory approval or third-party certification is claimed.
