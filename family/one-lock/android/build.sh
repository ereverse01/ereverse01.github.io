#!/usr/bin/env bash
# 서명 전 APK를 만든다: build/unsigned.apk  (ANDROID_HOME과 JDK 17 필요)
set -euo pipefail
cd "$(dirname "$0")"
BT=$(ls -d "$ANDROID_HOME"/build-tools/3[5-9]* | sort -V | tail -1)
JAR="$ANDROID_HOME/platforms/android-35/android.jar"
VERSION=1

rm -rf build && mkdir -p build/gen build/classes
"$BT/aapt2" compile --dir res -o build/res.zip
"$BT/aapt2" link -I "$JAR" --manifest AndroidManifest.xml --java build/gen \
  --min-sdk-version 28 --target-sdk-version 35 \
  --version-code $VERSION --version-name 1.0 -o build/raw.apk build/res.zip
javac -encoding UTF-8 -source 11 -target 11 -Xlint:-options -cp "$JAR" -d build/classes \
  $(find src build/gen -name '*.java')
"$BT/d8" --release --min-api 28 --lib "$JAR" --output build $(find build/classes -name '*.class')
(cd build && zip -q raw.apk classes.dex)
"$BT/zipalign" -f 4 build/raw.apk build/unsigned.apk
