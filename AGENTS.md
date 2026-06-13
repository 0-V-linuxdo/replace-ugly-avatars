# Agent Notes

## Browser: Arc, Zen, Firefox Nightly, Dia, Tabbit

- Do not use `javascript:` bookmarklets for page inspection or verification.
- Do not use `osascript`.
- Use DevTools for browser/page inspection.

## Repair Log: 2026-06-13

### Replace Ugly Avatars Plus - [20260613] v1.0.0

- Problem observed in Tabbit with Violentmonkey BETA 2.41.1:
  - The settings panel could not open.
  - Avatar hover controls did not appear.
- Root cause:
  - The Plus userscript changed the DOM helper to call `GM_addElement(null, tagName, attributes)`.
  - In Tabbit/Violentmonkey this can return `null` instead of throwing, so the fallback path is skipped.
  - The settings panel then crashes at `footer.innerHTML` because `addElement2()` returned `null`.
  - The hover popup also fails because `#rua_container`, quick buttons, advanced buttons, and menu nodes are created through the same helper.
- Correct helper behavior:
  - Split unsafe/post-set attributes into a second group: `on*`, `innerHTML`, `class`, and `data-*`.
  - Call `GM_addElement(tagName, attributes1 || {})`.
  - Append the returned element to the intended parent.
  - Fall back to `addElement(parentNode, tagName, originalAttributes)` if `GM_addElement` throws or returns a falsy value.
- Files repaired:
  - `build/userscript-prod/replace-ugly-avatars.user.js`
  - local workspace copies: `Replace Ugly Avatars Plus - [20260508] v1.0.0.user.js` and `Replace Ugly Avatars.fork.js`
- Verification performed:
  - `rg "GM_addElement\\(null, tagName, attributes\\)"` returned no matches.
  - `node --check` passed for the repaired userscripts.
  - `git diff --check` passed.
  - Tabbit settings panel opened successfully and rendered the full `送你个头像吧` panel.
- GitHub update:
  - Branch: `plus`
  - Commit: `0cecab6`
