@AGENTS.md

## Notes for whoever works here next
- npm update drops the glibc/musl markers from package-lock.json; restore them before committing (order o1037).
- next build stops every other run with an upgrade notice; run it again (order o1037).
