#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_SRC="$PROJECT_DIR/app/src/main"
BUILD_DIR="$PROJECT_DIR/build-cli"
SDK_DIR="${ANDROID_HOME:-/opt/android-sdk}"
BUILD_TOOLS="$SDK_DIR/build-tools/35.0.0"
ANDROID_JAR="$SDK_DIR/platforms/android-35/android.jar"
KOTLIN_HOME="/opt/kotlinc"
KOTLINC="$KOTLIN_HOME/bin/kotlinc"
KEYSTORE="$PROJECT_DIR/imran-signing.keystore"
OUT_APK="$PROJECT_DIR/imran-ai-assistant.apk"

rm -rf "$BUILD_DIR"
mkdir -p "$BUILD_DIR/compiled-res" "$BUILD_DIR/gen" "$BUILD_DIR/classes" "$BUILD_DIR/dex" "$HOME/.android"

echo "[1/6] Compile Android resources (aapt2 compile)..."
"$BUILD_TOOLS/aapt2" compile --dir "$APP_SRC/res" -o "$BUILD_DIR/compiled-res/resources.zip"

echo "[2/6] Link manifest & resources (aapt2 link)..."
"$BUILD_TOOLS/aapt2" link \
  -o "$BUILD_DIR/base-unsigned.apk" \
  -I "$ANDROID_JAR" \
  --manifest "$APP_SRC/AndroidManifest.xml" \
  --java "$BUILD_DIR/gen" \
  --auto-add-overlay \
  "$BUILD_DIR/compiled-res/resources.zip"

echo "[3/6] Compile Kotlin & generated R.java sources..."
mapfile -t KT_FILES < <(find "$APP_SRC/java" -name "*.kt" | sort)
mapfile -t JAVA_FILES < <(find "$BUILD_DIR/gen" -name "*.java" | sort)

if [ "${#JAVA_FILES[@]}" -gt 0 ]; then
  javac -source 17 -target 17 -cp "$ANDROID_JAR" -d "$BUILD_DIR/classes" "${JAVA_FILES[@]}"
fi

"$KOTLINC" \
  -jvm-target 17 \
  -cp "$ANDROID_JAR:$BUILD_DIR/classes" \
  -d "$BUILD_DIR/classes" \
  "${KT_FILES[@]}"

echo "[4/6] Convert bytecode + kotlin-stdlib to classes.dex (d8)..."
"$BUILD_TOOLS/d8" \
  --lib "$ANDROID_JAR" \
  --min-api 29 \
  --output "$BUILD_DIR/dex" \
  $(find "$BUILD_DIR/classes" -name "*.class" | sort) \
  "$KOTLIN_HOME/lib/kotlin-stdlib.jar"

echo "[5/6] Package classes.dex & align APK (zipalign)..."
cp "$BUILD_DIR/base-unsigned.apk" "$BUILD_DIR/unaligned.apk"
python3 - "$BUILD_DIR/unaligned.apk" "$BUILD_DIR/dex" <<'PYEOF'
import glob, os, sys, zipfile
apk_path, dex_dir = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(apk_path, "a", compression=zipfile.ZIP_DEFLATED) as zf:
    for dex in sorted(glob.glob(os.path.join(dex_dir, "classes*.dex"))):
        zf.write(dex, arcname=os.path.basename(dex))
PYEOF
"$BUILD_TOOLS/zipalign" -f 4 "$BUILD_DIR/unaligned.apk" "$BUILD_DIR/aligned.apk"

echo "[6/6] Sign APK (apksigner v1/v2/v3)..."
if [ ! -f "$KEYSTORE" ]; then
  keytool -genkeypair -v \
    -keystore "$KEYSTORE" \
    -storepass android \
    -alias androiddebugkey \
    -keypass android \
    -keyalg RSA \
    -keysize 2048 \
    -validity 10000 \
    -dname "CN=IMRAN AI Debug,O=IMRAN AI,C=MY" >/dev/null 2>&1
fi

"$BUILD_TOOLS/apksigner" sign \
  --v1-signing-enabled true \
  --v2-signing-enabled true \
  --v3-signing-enabled true \
  --ks "$KEYSTORE" \
  --ks-pass pass:android \
  --ks-key-alias androiddebugkey \
  --key-pass pass:android \
  --out "$OUT_APK" \
  "$BUILD_DIR/aligned.apk"

echo "APK_BUILT: $OUT_APK"
ls -lh "$OUT_APK"
