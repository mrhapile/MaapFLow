# Measurement engine

Initial supported item: rectangular RCC slab.

`volume_m3 = length_m × width_m × thickness_m`

Inputs must be finite positive Decimal values with an explicit unit. Convert to canonical metres before multiplication; preserve entered value/unit and conversion evidence. Do not use binary floating point for stored or approval values. Phase 2 recomputes volume on the server from validated draft inputs. Round the display to three decimal places, half up, and show the exact value when it differs. The Phase 3 workflow migration snapshots inputs and exact volume on submission; authenticated release verification of that migration remains pending.

Example: `14.5 m × 3 m × 0.15 m = 6.525 m³`.

Reject zero/negative dimensions, unsupported units, missing units, and values outside agreed sensible limits. Ruleset `rcc-slab-v1` supports m, cm, mm, ft, and in. It accepts positive values with up to 12 integer and 12 fractional digits. Length and width must be at most 1,000 m, and thickness at most 10 m. Missing or conflicting fields require correction before confirmation. Each correction appends evidence and clears confirmation. A version check rejects updates based on a stale draft.
