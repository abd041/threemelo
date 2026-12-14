# UI/UX and accessibility audit

## Before and after

The one-line control card and three size/color presets are replaced by a responsive studio with project toolbar, eight settings sections, a large model workspace and an inspector. The design keeps ThreeMelo’s violet accents and existing light/dark themes. All controls are native labeled inputs, buttons, selects, checkboxes or details; templates use a native modal dialog with cancel, apply, focus containment and return focus.

Implemented: three text lines, search/filter visual font browser, 32 editable templates and original generated thumbnails, template search/category/favorites, preview-before-apply, 12 shapes, lettering and mounting controls, original icons/local SVG, local fonts, colors, printer/material settings, undo/redo, autosave, JSON save/import and confirmation before replacement. Numeric inputs show units and restore the last valid value if an invalid draft is left. State distinguishes not validated, validating, passed applicable checks, warnings, blocked and unavailable.

The preview offers orbit/zoom/pan, seven views, fit, keyboard-operable zoom, orthographic/perspective, wireframe, grid, build plate, bounds, background/alpha, fullscreen and body visibility. Model edits preserve the camera. Separate part visibility affects preview/PNG, not the complete print export. PNG hides helpers. There is no continuously running render loop.

## Browser evidence

`.audit/nameplate/browser/report.json` records the complete Chromium workflow: text/font/three lines; shape/dimensions; undo/redo; icon placement; screw holes; engraving; nozzle settings; autosave/reload; invalid and valid JSON imports; template preview/apply/favorite; actual STL, ZIP, 3MF, GLB and PNG downloads; camera/projection/display controls; unsupported-glyph blocking/recovery; SEO and link checks.

Actual text editing and camera control passed at 320, 375, 390, 768, 1024, 1440 and 1920 pixels, with no horizontal overflow. At mobile widths, settings stack below the preview and controls remain full-width where needed. Camera buttons and form inputs use at least 44px height on mobile. This is automated browser interaction evidence, not a claim of testing on every physical phone.

Axe WCAG 2/2.1/2.2 applicable A/AA tags: zero reported violations in dark and light themes in the recorded Chromium run. No page errors, console errors or external requests in that workflow. Automated checks do not certify complete WCAG 2.2 AA compliance; screen-reader use, cognition and broader manual keyboard testing remain limited.

WebKit: generation, edits and WebGL preview passed. Firefox initially crashed while opening a page inside the restricted process sandbox. An explicit local rerun outside that process restriction passed generation, editing, WebGL preview and an actual STL download (`.audit/nameplate/firefox.json`). This is narrower than the complete Chromium workflow; the original crash remains recorded.

The edge suite additionally verifies a real local TTF, project file containing that font, filled SVG holes, rejection of script-bearing SVG, native confirmation/Escape/focus restoration, undo after replacement, invalid numeric drafts, corrupt/unavailable/quota-failing storage, and WebGL-unavailable fallback with working STL export. Evidence: `.audit/nameplate/edge/report.json`.

Long-element screenshot capture produced an empty WebGL area in some full-height captures. Targeted visible-viewport captures before/after scrolling showed the actual model; see `preview-top.png` and `preview-scroll.png`. This does not establish a rendering failure in normal visible interaction. Cookie-consent overlays remain governed by the shared site mechanism.

## Limits and deferred polish

No direct on-canvas object selection or dragging; positions use numeric controls. No arbitrary letter bevels or variable-font axis editor. Conservative text fitting can leave extra whitespace on curved shapes. Bounds are a box with numeric dimensions rather than CAD-style measurement arrows. Stability is a warning, not a simulated physical test. Fullscreen availability depends on browser support. Performance measurements and their deviations are reported separately.
