#!/usr/bin/env bash
# ساخت کلید امضای release (فقط یک‌بار!). نیاز: Java (keytool)
# اجرا:  bash scripts/make-keystore.sh
set -e
command -v keytool >/dev/null || { echo "keytool نصب نیست (JDK لازم است)."; exit 1; }
read -rp "نام مستعار کلید (alias) [daftarche]: " ALIAS; ALIAS=${ALIAS:-daftarche}
read -rsp "رمز keystore (حداقل ۶ نویسه): " PASS; echo
KS=daftarche-release.jks
keytool -genkeypair -v -keystore "$KS" -alias "$ALIAS" -keyalg RSA -keysize 2048 -validity 10000 \
  -storepass "$PASS" -keypass "$PASS" -dname "CN=Daftarche, O=Daftarche, C=IR"
base64 -w0 "$KS" > keystore.b64 2>/dev/null || base64 "$KS" | tr -d '\n' > keystore.b64
cat <<MSG

✅ ساخته شد: $KS  (از آن چند نسخه‌ی پشتیبان امن بگیرید؛ گم‌شدنش = غیرممکن‌شدن آپدیت)
حالا در گیت‌هاب: Settings ▸ Secrets and variables ▸ Actions ▸ New repository secret
  ANDROID_KEYSTORE_BASE64 = محتوای فایل keystore.b64
  ANDROID_KS_PASS         = رمزی که وارد کردید
  ANDROID_KEY_ALIAS       = $ALIAS
  ANDROID_KEY_PASS        = همان رمز
هرگز $KS و keystore.b64 را در گیت commit نکنید (در .gitignore هستند).
MSG
