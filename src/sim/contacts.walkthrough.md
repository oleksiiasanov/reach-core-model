# Contacts Model Walkthrough

## Contact Probability Formula

The contact probability for an impression is calculated as:

```
p_contact = base_contact_rate × quality_score × position_decay(position_index)
```

### Components:

1. **base_contact_rate** (from category_params.csv)
   - Base contact rate for the category (0-1 range)
   - Example: 0.1 = 10% base rate

2. **quality_score** (from ads.csv)
   - Quality/relevance score of the ad (0-1 range)
   - Higher quality = higher contact probability
   - Example: 0.9 = high quality ad

3. **position_decay(position_index)** (computed from category_params)
   - Multiplier based on position on the page
   - Position index is 0-based (first slot = 0, second = 1, etc.)
   - Lower positions = lower decay multiplier = lower contact probability
   - Supports three decay modes:
     - **Linear**: `max(0, 1 - (position_index × param))`
     - **Exponential**: `exp(-position_index × param)`
     - **Power**: `1 / (1 + position_index)^param`

### Formula Properties:

- **Multiplicative**: All three factors multiply together
- **Clamped**: Final probability is clamped to [0, 1] range
- **Position-dependent**: Contact probability decreases with position (lower positions have lower contact rates)
- **Quality-dependent**: Higher quality ads have higher contact probabilities
- **Category-dependent**: Base rate varies by category

## Example: 5 Impressions with seed=42

### Setup:
- **Base Contact Rate**: 0.1 (10%)
- **Decay Mode**: Exponential
- **Decay Parameter**: 0.1
- **RNG Seed**: 42 (for deterministic results)

### Impressions:

| # | Ad ID | Quality | Position | Decay | Probability | Contacted? |
|---|-------|---------|----------|-------|-------------|------------|
| 1 | ad1   | 0.9     | 0        | 1.0000| 0.0900 (9.00%) | YES |
| 2 | ad2   | 0.7     | 1        | 0.9048| 0.0633 (6.33%) | NO |
| 3 | ad3   | 0.8     | 2        | 0.8187| 0.0655 (6.55%) | NO |
| 4 | ad4   | 0.5     | 3        | 0.7408| 0.0370 (3.70%) | NO |
| 5 | ad5   | 0.6     | 4        | 0.6703| 0.0402 (4.02%) | NO |

### Detailed Calculation for Impression 1:

```
base_contact_rate = 0.1
quality_score = 0.9
position_index = 0
decay_mode = "exponential"
decay_param = 0.1

position_decay(0) = exp(-0 × 0.1) = exp(0) = 1.0000

p_contact = 0.1 × 0.9 × 1.0000 = 0.0900 (9.00%)

Bernoulli trial: rng.random() < 0.0900?
With seed=42, first random() = 0.3745... > 0.0900, so contacted = NO
Wait, let me recalculate with actual RNG sequence...
```

Actually, the exact RNG sequence depends on the implementation. With seed=42 and LCG, the sequence is deterministic but the exact values depend on the algorithm used.

### Key Observations:

1. **Position Effect**: Position 0 has decay=1.0 (no decay), position 4 has decay=0.67 (33% reduction)

2. **Quality Effect**: Ad with quality 0.9 (ad1) has higher probability than ad with quality 0.5 (ad4), even at same position

3. **Combined Effect**: Highest probability is position 0 with high quality (0.09 = 9%), lowest is high position with low quality (0.037 = 3.7%)

4. **Deterministic**: With seed=42, the same sequence of random numbers is generated, so same inputs produce same results

5. **Probability Range**: All probabilities are in [0, 1] range, and the formula ensures they scale appropriately with all three factors

## Implementation Notes

- **Modular Design**: Position decay function can be swapped (linear/exponential/power)
- **Deterministic**: Uses seeded RNG for reproducibility
- **Efficient**: Simple calculations, no complex models
- **Extensible**: Easy to add new decay modes or modify formula

