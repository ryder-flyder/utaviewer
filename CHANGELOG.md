# Changelog

## UtaViewer 2.0

### Layout
- New editor layout: Media panel on the left, preview in the middle with the timecode and play controls under it, Visuals and Themes on the right, timeline at the bottom
- Simple and Advanced workspaces, switched in the top bar. Simple is the preview and an Export button. First start opens in Simple
- Export is a dialog opened from the top bar instead of a tab. If you close it during a render, the render keeps going and the button shows the progress. The dialog opens again when the file is ready
- Buttons in the top bar show or hide the Media panel, the timeline and the right panels. The choice is remembered
- Empty window shows a drop area with an Import button. The Export button stays greyed out until something is loaded
- Import takes audio as well as projects, so there is no separate Add audio button. Dropping several audio files at once loads all of them
- The Quick settings section is gone because it repeated controls from Visuals. The Editor tab is now the Media panel
- Montserrat is bundled and used for the app and the default lyric font. New dark and light themes, new logo and icons
- Hint paragraphs and long tooltips were removed from the interface. The details are in the manual

### New features
- Several audio files at once, each with its own on/off, volume (0 to 150%) and offset. They are mixed for playback and export
- Reorder tracks by dragging the grip, rename them by double-clicking. Colors, opacity, portraits and mouth images follow the name
- One video per track
- Save a set of Visuals settings as a named style (My styles)
- Timeline markers, snap to beats, and an overview strip of the whole song
- Preview zoom with the wheel, drag, double-click, pinch, corner buttons and the Z and 0 keys. It never changes the export
- Undo and redo for settings, markers, audio and track changes
- Export presets for YouTube, 4K, TikTok and Shorts, Instagram, square, transparent and green screen, plus any custom size from 64 to 4096 pixels. The dialog shows an estimated file size and warns when memory may run short
- Save timed lyrics as .lrc or .srt
- Optional pitch smoothing, off by default
- Note lyrics and the lyric box now share one Lyric style section. Each can still have its own. Old saves are converted
- Two new audio visualizers (Area and Ring) and four ways to arrange several portraits
- Seven languages: Japanese, Spanish, Portuguese (Brazil), Chinese (Simplified), Korean, French and Russian. The translations are first drafts

### Other changes
- Keyboard shortcuts can be changed under More, Shortcuts
- Screen reader labels on sliders and the timeline, arrow keys between tabs, a keyboard-reachable timeline and visible focus rings
- The help text in the app was replaced by a PDF manual under More, Manual
- `node tests/run.js` checks sample projects, undo, presets, tracks, markers, audio mixing, saved projects, the two workspaces, preview zoom and every language
- The code is split into one file per area instead of one large file
- Smaller Windows download

## UtaViewer 1.7.0

### Major features
- Project files (.utav): save your whole session, with the notes and pitch curves, audio, background, portraits, mouth images and every setting, then open it later to carry on exactly where you left off. Save button or Ctrl+S. In the desktop apps you can also open a .utav straight from your file manager
- Import tracks now accepts .utav files too
- Exact frames for transparent video: saved as a transparent .mov (Animation or ProRes 4444) with every frame drawn at its own moment, so the frame rate is true. Works in every browser and the desktop apps. Long videos use a lot of memory, so keep transparent clips to a minute or two, or use live recording for longer ones

### Minor additions
- Playhead opacity slider (0 hides the line)
- Fix: the desktop apps were missing a file needed for saving projects

## UtaViewer 1.6.0

### Major features
- Import tracks: bring tracks from another file into the project you already have, instead of replacing everything. Pick which tracks to add (Editor tab, Import tracks)

### Minor additions
- Portrait and lip sync placement: Zoom (20-400%), X and Y sliders for each character, with a reset button
- Linux AppImage: a single file that runs on any distro (the .tar.gz is still there)
- Desktop apps: graphics acceleration on (GPU drawing, and VA-API video encoding on Linux), the window opens without a white flash, English-only language files for a smaller download, and a covered or minimized window no longer slows a render
- Fix: 60 fps renders in Firefox could come out at about half the frame rate. Dropped frames are now detected, other encoder settings are tried, and you are told if the browser still drops frames

## UtaViewer 1.5.1

### Major features
- VOCALOID 7 support (.vprx)
- Pencil-drawn pitch now shows for VOCALOID 6.5 and 7 projects

### Minor additions
- GitHub link in the top bar
- Shorter labels and fewer, merged sections

## UtaViewer 1.5.0

### Major features
- Exact frame rendering: every frame is drawn at its own moment and encoded directly (WebCodecs), so a 60 fps video really is 60 fps even on a slow computer, instead of whatever the computer managed to record. It also works with the tab in the background. Live recording is still there as a choice, and is used automatically in Firefox and for transparent video
- NEUTRINO projects (zip the project folder): notes, pitch curve and the rendered vocals as audio
- MusicXML files (.musicxml, .mxl)
- Lip sync tab: a set of mouth images (A, I, U, E, O, N and Silent) for each track that follows the vowel of the note being sung
- MP4 in every browser: browsers that only record WebM get a Convert to MP4 button (H.264 and AAC) in the Export tab, or leave the automatic option on. It runs in the page with a bundled copy of ffmpeg, so nothing is uploaded
- Experimental macOS and Linux desktop apps next to the Windows one, built automatically for each release. All desktop apps now have an icon and run from their own secure address instead of file://

### Minor additions
- Breaths and pauses in NEUTRINO and MusicXML files show as rests, and closures ("cl") are not shown as lyrics
- Fix length button for recordings
- Export range shows the exact start, end and length, and a Whole project button clears it
- Soft fades on buttons, tabs and panels (off when the system asks for reduced motion)

### Fixes
- Recorded WebM files had no length stored, so players showed a start time but no end time and could not skip ahead. Convert to MP4 or Fix length repairs this
- The MP4 converter now works when index.html is opened straight from disk (it failed to load there), and its files are compressed to about 13 MB in total (no file over 7 MB), well inside GitHub's upload limits. Load errors now say which step failed
- Windows: recording could produce an empty 0 MB MP4. The H.264 level now matches the video size and frame rate, and if a recording still comes out empty the app switches to WebM by itself (and converts it to MP4)
- The second song in a render queue could save as an empty file when it had no audio
- An end time before the start now says so instead of silently recording the whole project

## UtaViewer 1.4.0

### Major features
- VSQ support (VOCALOID 2)
- Color themes (black or white, in ten colors)
- Two sidebars and the timeline can all be resized by dragging (double-click to reset): Editor on the left, Effects, Look and Export on the right
- Editor tab with files, portraits, background, lyric box and the most-used settings (replaces the Visuals tab)
- Text styles for the lyrics on the notes and the lyric box (font, weight, italic, case, spacing, color, outline, shadow, alignment, panel)
- Edit the lyric box text note by note
- Karaoke styles for the lyric box: sweep, underline or pop, and how faint unsung words are

### Minor additions
- Per-track opacity
- Separate Kagamine Rin and Len themes
- Full names for all character themes
- Themes menu split into dropdown groups
- Drag the audio on the timeline to move it, with snapping to beats and notes (hold Alt to move freely)
- Audio visualizers can be made smaller and moved anywhere in the view
- Lighter on the computer when idle, and no hitch the first time you press play
- Preview speed settings: quality (automatic by default, so the preview is drawn at the size it is shown), 30 fps cap and a lighter effects mode. Recorded video is always full quality
- UST and USTX lyrics show only the sung syllable: VCV and CVVC parts, breaths, arrows, pitch suffixes and symbols are hidden (can be turned off in Effects)
- Setting for how far apart notes can be and still share a pitch line
- Hover tips on every setting, switched on or off with the Tips button

### Fixes
- Pitch lines no longer break at note edges or hide behind the next note
- VSQX files start at the first bar instead of the empty count-in bar
- Synthesizer V vibrato set in note properties now shows in the pitch curve

## UtaViewer 1.3.0

### Major features
- Audio visualizer: scope line, spectrum bars or piano-key spectrum
- Character themes (dark and light)
- Theme files
- Transparent export
- Render queue

### Minor additions
- Viewer light/dark toggle
- Per-track note colors
- Romaji lyric line
- Loop region
- 4:3 export shape

### Fixes
- Synthesizer V Studio 2 files
- MIDI files opening as audio in Chrome
- Clearer errors for damaged files

## UtaViewer 1.2.0
- Theme toggle
- Portraits and lyric box
- Background image/video
- Export range
- Saving Looks
- Shortcuts
- Misc. fixes
