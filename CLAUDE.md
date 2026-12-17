@AGENTS.md

## Notes for whoever works here next
- npm update drops the glibc/musl markers from package-lock.json; restore them before committing (order o1037).
- next build stops every other run with an upgrade notice; run it again (order o1037).
- npm 10.9 here ignores min-release-age in .npmrc; check each new version's release date by hand before a lock bump (order o1204).
