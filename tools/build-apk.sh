#!/usr/bin/env bash
# Builds build/SixerStorm.apk from www/ + android/ using the Android SDK + JDK bundled with Unity.
# Run from Git Bash:  bash tools/build-apk.sh
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
AP="${UNITY_ANDROID:-/c/Program Files/Unity/Hub/Editor/2022.3.41f1/Editor/Data/PlaybackEngines/AndroidPlayer}"
BT="$AP/SDK/build-tools/32.0.0"
JAR="$AP/SDK/platforms/android-34/android.jar"
JB="$AP/OpenJDK/bin"
A="$ROOT/android"; O="$ROOT/build/tmp"; OUT="${APK_OUT:-$ROOT/build/SixerStorm.apk}"
w() { cygpath -w "$1"; }

rm -rf "$O"; mkdir -p "$O/gen" "$O/classes" "$O/dex" "$O/assets"
cp -r "$ROOT/www" "$O/assets/www"
rm -rf "$O/assets/www/_t" "$O/assets/www/_cap.html"   # the headless test harness stays out of the app
if [ -n "${LITE:-}" ]; then "$ROOT/tools/.venv/Scripts/python" "$ROOT/tools/lite_assets.py" "$O/assets/www/assets"; fi   # LITE=1: a smaller APK to send (lite_assets.py)

echo "== resources"
"$BT/aapt2.exe" compile --dir "$(w "$A/res")" -o "$(w "$O/res.zip")"
"$BT/aapt2.exe" link -o "$(w "$O/base.apk")" -I "$(w "$JAR")" --manifest "$(w "$A/AndroidManifest.xml")" \
  --java "$(w "$O/gen")" --min-sdk-version 24 --target-sdk-version 34 "$(w "$O/res.zip")"

echo "== compile"
cp -r "$A/src" "$O/src"; (cd "$O" && find src gen -name "*.java" > sources.txt)
cd "$O"; "$JB/javac.exe" -source 8 -target 8 -nowarn -classpath "$(w "$JAR")" -d classes @sources.txt 2>&1 | grep -v "bootstrap class path\|^1 warning" || true

echo "== dex"
find classes -name "*.class" > classes.txt
"$JB/java.exe" -cp "$(w "$BT/lib/d8.jar")" com.android.tools.r8.D8 --release --min-api 24 --lib "$(w "$JAR")" --output dex @classes.txt
(cd "$O/dex" && "$BT/aapt.exe" add "$(w "$O/base.apk")" classes.dex > /dev/null)
(cd "$O" && "$BT/aapt.exe" add base.apk $(find assets -type f) > /dev/null)

echo "== align + sign"
"$BT/zipalign.exe" -f 4 "$(w "$O/base.apk")" "$(w "$O/aligned.apk")"
KS="$A/debug.keystore"
[ -f "$KS" ] || "$JB/keytool.exe" -genkeypair -keystore "$(w "$KS")" -storepass android -keypass android -alias androiddebugkey \
  -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Android Debug,O=Android,C=US" > /dev/null 2>&1
"$JB/java.exe" -jar "$(w "$BT/lib/apksigner.jar")" sign --ks "$(w "$KS")" --ks-pass pass:android --key-pass pass:android --out "$(w "$OUT")" "$(w "$O/aligned.apk")"
"$JB/java.exe" -jar "$(w "$BT/lib/apksigner.jar")" verify --verbose "$(w "$OUT")" | head -4
rm -f "$OUT.idsig"
ls -la "$OUT"
