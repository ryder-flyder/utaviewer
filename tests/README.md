# Tests

A smoke test that opens the app in Chromium, loads sample projects, checks every language and saves a few frames.

```
npm install playwright
npx playwright install chromium
node tests/run.js
```

It prints one line per check and exits with an error if any check fails. Frames are saved to `tests/out/`.

Checks:
- the page loads with no errors
- sample .ust and .ustx projects load
- a preset applies, and undo and redo restore the settings
- the Simple and Advanced workspaces and the panel buttons
- tracks can be renamed and reordered, markers can be added and undone, two audio files mix, and a saved project reopens with the same audio files, names and markers
- each language file loads, covers the interface and has matching placeholders
- frames at three moments are saved as PNG

This does not test the desktop apps, other browsers or exported video. Check those by hand before a release.
