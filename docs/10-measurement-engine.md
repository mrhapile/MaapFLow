# Measurement engine

Initial supported item: rectangular RCC slab.

`volume_m3 = length_m × width_m × thickness_m`

Inputs must be finite positive Decimal values with an explicit unit. Convert to canonical metres before multiplication; preserve entered value/unit and conversion evidence. Do not use binary floating point for stored or approval values. Define display rounding separately from calculation precision and retain the unrounded result in revision snapshots.

Example: `14.5 m × 3 m × 0.15 m = 6.525 m³`.

Reject zero/negative dimensions, unsupported units, missing units, and values outside agreed sensible limits. Limits and rounding policy remain open configuration decisions.
