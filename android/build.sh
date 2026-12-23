#!/bin/bash
# Builds an unsigned, aligned APK with the plain SDK tools (no Gradle).
set -euo pipefail; cd "$(dirname "$0")"
BT=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1); JAR=$(ls -d "$ANDROID_HOME"/platforms/android-3[5-9]*/android.jar | sort -V | head -1); echo "$BT $JAR"
rm -rf out; mkdir -p out/gen out/cls
"$BT/aapt2" compile --dir res -o out/res.zip
"$BT/aapt2" link -o out/base.apk -I "$JAR" --manifest AndroidManifest.xml --java out/gen out/res.zip
javac -encoding UTF-8 -source 11 -target 11 -classpath "$JAR" -d out/cls $(find src out/gen -name '*.java')
"$BT/d8" --release --min-api 24 --lib "$JAR" --output out $(find out/cls -name '*.class')
(cd out && zip -q -X base.apk classes.dex)
"$BT/zipalign" -f -p 4 out/base.apk out/rubezh-unsigned.apk
"$BT/aapt2" dump badging out/rubezh-unsigned.apk | head -5
