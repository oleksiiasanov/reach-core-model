# Task 06 — Contacts Model

## Goal
Implement contact probability calculation and simulation based on position decay and quality scores.

## Scope
- Calculate contact probability per impression
- Apply position decay functions
- Simulate contacts using RNG
- Track contacts per impression (paid vs organic)

## Deliverables

### 1. Contacts Module (`src/sim/contacts.ts`)
Functions:
- `calculateContactProbability(baseContactRate: number, qualityScore: number, positionIndex: number, decayMode: string, decayParam: number): number`
- `simulateContact(probability: number, rng: SeededRNG): boolean`
- `applyPositionDecay(positionIndex: number, mode: string, param: number): number`

### 2. Position Decay Modes
Support common decay modes (document others as future):
- Linear: `1 - (positionIndex * param)` (clamped to 0-1)
- Exponential: `exp(-positionIndex * param)`
- Power: `1 / (1 + positionIndex)^param`
- Default to linear if mode not recognized

### 3. Contact Probability Formula
- `p_contact = base_contact_rate * quality_score * position_decay(position_index)`
- Clamp result to [0, 1] range
- Use seeded RNG for deterministic simulation

### 4. Integration
- Track contacts per impression in feed assembly
- Store contact flag with each impression
- Aggregate contacts for reporting (Task 07)

## Acceptance Checks
- Contact probability calculated correctly per formula
- Position decay functions produce valid [0,1] multipliers
- Contacts simulated deterministically with seeded RNG
- Contacts tracked per impression (paid/organic distinction)
- Contact probability decreases with position index
- Quality score affects contact probability linearly
- Base contact rate scales probability correctly

