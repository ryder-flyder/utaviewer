# UtaViewer

https://ryder-flyder.github.io/utaviewer/

Piano roll viewer and video exporter for vocal synth projects. Runs in the browser; files stay on your computer.

Manual: [docs/UtaViewer-Manual.pdf](docs/UtaViewer-Manual.pdf)

## Desktop apps

Downloads for Windows, macOS and Linux are on the Releases page.

## Build the desktop apps

```
cd desktop
npm install
npm run build
```

Set `UV_PLATFORM` and `UV_ARCH` to build for another system.

## Source

The app is plain JavaScript loaded by `index.html`, one file per area (`core.js`, `files.js`, `draw.js` and so on, in the order listed there). `parsers.js` reads project formats, `lyrics.js` builds lyric lines, `project.js` packs `.utav` files and `i18n.js` loads the language files.

## Tests

See `tests/README.md`.

## Languages

Japanese, Spanish, Portuguese (Brazil), Chinese (Simplified), Korean, French and Russian. Language files are in `lang/`. To add one, copy `lang/en.json`, translate the values, and add the code and name to `LANGS` in `i18n.js`. The translations are first drafts.

## License

MIT. Third-party licenses are in `vendor/`.
