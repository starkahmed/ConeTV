#!/usr/bin/env bash
# Builds a debug-signed APK. Needs ANDROID_HOME (platform 35 + build-tools) and a JDK.
set -euo pipefail
cd "$(dirname "$0")/.."

BT="$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)"
JAR="$ANDROID_HOME/platforms/android-35/android.jar"
OUT=android/build
rm -rf "$OUT"
mkdir -p "$OUT/assets/www" "$OUT/classes" "$OUT/dex"

# Web player, served by the app from assets/www
cp -r index.html manifest.json icon.png css js assets "$OUT/assets/www/"

"$BT/aapt2" compile --dir android/res -o "$OUT/res.zip"
"$BT/aapt2" link -I "$JAR" --manifest android/AndroidManifest.xml \
    -A "$OUT/assets" -o "$OUT/unsigned.apk" "$OUT/res.zip"

javac -source 8 -target 8 -classpath "$JAR" -d "$OUT/classes" $(find android/src -name '*.java')
"$BT/d8" --release --min-api 24 --lib "$JAR" --output "$OUT/dex" $(find "$OUT/classes" -name '*.class')
(cd "$OUT/dex" && zip -q ../unsigned.apk classes*.dex)

"$BT/zipalign" -f 4 "$OUT/unsigned.apk" "$OUT/aligned.apk"
keytool -genkeypair -keystore "$OUT/debug.keystore" -storepass android -keypass android \
    -alias androiddebugkey -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Android Debug"
"$BT/apksigner" sign --ks "$OUT/debug.keystore" --ks-pass pass:android \
    --out "$OUT/ConeTV-debug.apk" "$OUT/aligned.apk"
"$BT/apksigner" verify "$OUT/ConeTV-debug.apk"
echo "Built $OUT/ConeTV-debug.apk"
