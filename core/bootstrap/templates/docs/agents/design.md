# Design Instructions for This Project

Use these instructions before any user-interface work. Do not apply a design skill without showing it to the user and asking for approval first, unless the user explicitly requested it.

## Choosing the primary skill

- **New interface, page, site, or visual identity:** `design-taste-frontend` is the primary skill for visual direction, implementation, and visual verification.
- **Existing product UI, or review/critique/audit/polish/design system:** `impeccable` is the primary skill.
- **Motion and interaction detail:** `emil-design-eng` for new motion, `choreograph` for multiple elements moving together, `gestures` for gestures, and `animate-expo` for React Native/Expo. To review or improve existing motion, use `improve-animations` in the appropriate mode: `review`, `audit`, `find`, `remove`, `interrupt`, or `performance`.
- **Copy:** `taste-copywriting` for new text (headings, navigation, buttons, messages), and `impeccable clarify` for improving existing text inside a design review.
- **Interface research and inspiration:** `ui-research`.
- **Several design variants for comparison:** the installed `prototype`.
- **Choosing an interface library:** `pick-ui-library`.
- **Testing extreme cases, mobile, and layout shifts:** `break-ui`, `mobile-native`, and `fix-layout-shift`.

## Rules for avoiding overlap

- One primary design skill per pass. Do not use `design-taste-frontend` and `impeccable` as primaries in the same pass; the second may be a review only after user approval.
- Do not use multiple design skills merely because they are available. Choose according to the stage and goal, and state why.
- `impeccable` is the primary owner of `PRODUCT.md`, `DESIGN.md`, and `.impeccable/` when they exist. `learn-taste` may add rules to `DESIGN.md` only after they are shown to the user and approved.
- New visual ideas from `design-taste-frontend` do not mean destroying the existing system. Keep the project's identity unless the user explicitly requests a redesign.
- The old names `animate`, `animation-performance`, `find-animation-opportunities`, `remove-animations`, `review-animations`, and `interrupt-ui` are retired. Use `emil-design-eng` and `improve-animations` in the appropriate mode instead.

## Product context and language

- Read `PRODUCT.md` and `DESIGN.md` when they exist before any interface change. If they are missing, propose the appropriate skill to create them and wait for approval.
- Interface language and direction follow the project's locale; support RTL where needed. When using `design-taste-frontend` or `taste-copywriting`, apply visual and editorial principles suited to the project's language and market; do not apply English or German instructions literally when they conflict with the project's language.
- Verify the result visually at real viewport sizes, and test contrast, focus, keyboard access, and empty/error states before declaring completion.

## Prohibited

- Claiming design, accessibility, or performance without verification.
- Installing interface libraries without a reason, or changing the project's identity without a request.
- Running multiple conflicting design skills in the same pass.
