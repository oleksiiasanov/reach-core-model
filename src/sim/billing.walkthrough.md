# Billing Walkthrough: Single Scope Example

## Scenario
- **Daily Budget**: $10.00
- **Price per Impression**: $0.50
- **Simulation Period**: 1 hour (starting at 00:00:00)
- **Hard Overspend Tolerance**: 20% (0.2)
- **Cooldown Period**: 60 minutes
- **Time Progress Calculation**: 1 hour / 24 hours = 0.04167 (4.17% of day)

## Timeline Walkthrough

### T=0:00 (Start of Day)
- **Initial State**:
  - `remaining_budget_today`: $10.00
  - `actual_spend_today`: $0.00
  - `paused_until`: null
  - `exhausted`: false
  
- **Time Progress**: 0% (0.0000)
- **Expected Spend**: $10.00 × 0.0000 = $0.00
- **Max Allowed Spend**: $0.00 × 1.20 = $0.00
- **Status**: ✅ Eligible (no spend yet, within limits)

---

### T=0:05 (5 minutes = 0.35% of day)
**Time Progress**: 0.00347 (0.347%)
**Expected Spend**: $10.00 × 0.00347 = $0.0347
**Max Allowed Spend**: $0.0347 × 1.20 = $0.0416

- **Before Billing**:
  - Remaining: $10.00
  - Spent: $0.00
  
- **Bill 1 impression** ($0.50):
  - `billImpression()`: 
    - Remaining: $10.00 - $0.50 = $9.50
    - Spent: $0.00 + $0.50 = $0.50
    
- **Check Overspend**:
  - Actual spend ($0.50) > Max allowed ($0.0416)? **YES**
  - **PAUSE TRIGGERED**: `paused_until = 00:05 + 60min = 01:05`
  
- **After**:
  - Remaining: $9.50
  - Spent: $0.50
  - Paused until: 01:05
  - Status: ⏸️ **PAUSED** (overspend detected)

---

### T=0:10 to T=1:00 (Paused Period)
- **Status**: ⏸️ **PAUSED**
- Scope is ineligible for auctions (checked in `isScopeEligible()`)
- No billing occurs during pause period
- Budget remains: $9.50
- Spend remains: $0.50

---

### T=1:05 (Resume After Cooldown)
**Time Progress**: 0.0729 (7.29% of day)
**Expected Spend**: $10.00 × 0.0729 = $0.729
**Max Allowed Spend**: $0.729 × 1.20 = $0.875

- **Before Billing**:
  - Remaining: $9.50
  - Spent: $0.50
  - Paused until: 01:05 (now >= paused_until, so resume)
  
- **Resume**: Clear pause (paused_until = null)
  
- **Bill 1 impression** ($0.50):
  - Remaining: $9.50 - $0.50 = $9.00
  - Spent: $0.50 + $0.50 = $1.00
  
- **Check Overspend**:
  - Actual spend ($1.00) > Max allowed ($0.875)? **YES**
  - **PAUSE TRIGGERED AGAIN**: `paused_until = 01:05 + 60min = 02:05`
  
- **After**:
  - Remaining: $9.00
  - Spent: $1.00
  - Paused until: 02:05
  - Status: ⏸️ **PAUSED** (overspend again)

---

### T=2:05 to T=20:00 (Multiple Pause/Resume Cycles)
The scope continues to overspend and get paused repeatedly because:
- Each impression costs $0.50
- Expected spend grows slowly with time (4.17% per hour)
- But we're billing $0.50 per impression, which quickly exceeds the slowly growing max allowed spend

After several cycles, the budget will eventually be exhausted.

---

### T=20:00 (Budget Exhaustion Example)
**Time Progress**: 0.8333 (83.33% of day)
**Expected Spend**: $10.00 × 0.8333 = $8.33
**Max Allowed Spend**: $8.33 × 1.20 = $10.00

- **Before Final Billing**:
  - Remaining: $0.60
  - Spent: $9.40
  
- **Bill 1 impression** ($0.50):
  - `billImpression()`:
    - Remaining: $0.60 - $0.50 = $0.10
    - Spent: $9.40 + $0.50 = $9.90
    
- **Check Overspend**:
  - Actual spend ($9.90) > Max allowed ($10.00)? No
  - No pause triggered
  
- **After**:
  - Remaining: $0.10
  - Spent: $9.90
  - Status: ✅ Active (within limits now)

---

### T=20:05 (Final Impression - Exhaustion)
**Time Progress**: 0.8403 (84.03% of day)

- **Before Final Billing**:
  - Remaining: $0.10
  - Spent: $9.90
  
- **Bill 1 impression** ($0.50):
  - `billImpression()`:
    - Price clamped: min($0.50, $0.10) = $0.10 (only charge remaining budget)
    - Remaining: $0.10 - $0.10 = $0.00
    - Spent: $9.90 + $0.10 = $10.00
    
- **Check Exhaustion**:
  - `isScopeExhausted()`: remaining ($0.00) <= epsilon (0.0001)? **YES**
  - Status: ❌ **EXHAUSTED**
  
- **After**:
  - Remaining: $0.00
  - Spent: $10.00
  - Status: ❌ **EXHAUSTED** (no further billing)
  - Scope becomes ineligible for auctions

---

## Key Observations

1. **Early Overspend**: Even a single $0.50 impression at 5 minutes triggers pause because expected spend ($0.03) is tiny, but we're spending $0.50 (way over the 20% tolerance).

2. **Pause/Resume Cycle**: The scope repeatedly pauses and resumes because each time it resumes, it overspends again relative to the slowly growing expected spend.

3. **Budget Clamping**: When remaining budget is less than the price, we only charge what's left (never go negative).

4. **Exhaustion**: Scope is exhausted when `remaining_budget_today <= epsilon` (0.0001), not when it's exactly zero (handles floating-point rounding).

5. **Total Spend**: Final spend is exactly $10.00 (the daily budget), within epsilon.

6. **Eligibility**: Paused and exhausted scopes are filtered out in `isScopeEligible()` before auction ranking.

