# Testing and acceptance criteria

Use Vitest for units/services and Playwright for role-separated end-to-end flows. Use fixtures for audio/transcripts and a fake adapter in automated tests; never require live paid providers in CI.

Must cover: role and project denial; text/Wispr/audio capture contracts; English/Hinglish extraction; missing-unit prompt; conversion and Decimal volume; corrections/revision immutability; independent approval; return reason; export filtering; offline recovery; duplicate submissions; RLS/handler access denial; accessibility of status and controls.

Release gate: the complete engineer-to-approved-CSV path passes, blocked states cannot bypass review, and no demo fixture appears in production configuration.
