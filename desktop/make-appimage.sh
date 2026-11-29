set -e
# usage: mk.sh <packaged dir> <icon.png> <out.AppImage> <appimagetool>
SRC="$1"; ICON="$2"; OUT="$3"; TOOL="$4"
rm -rf AppDir; mkdir -p AppDir/usr/lib/utaviewer
cp -a "$SRC"/. AppDir/usr/lib/utaviewer/
cp "$ICON" AppDir/utaviewer.png
cat > AppDir/utaviewer.desktop <<D
[Desktop Entry]
Type=Application
Name=UtaViewer
Comment=Piano roll viewer for vocal synth projects
Exec=UtaViewer
Icon=utaviewer
Categories=AudioVideo;Audio;
Terminal=false
D
printf '#!/bin/sh\nHERE="$(dirname "$(readlink -f "$0")")"\nexec "$HERE/usr/lib/utaviewer/UtaViewer" --no-sandbox "$@"\n' > AppDir/AppRun
chmod +x AppDir/AppRun
ARCH=x86_64 "$TOOL" --appimage-extract-and-run AppDir "$OUT"
