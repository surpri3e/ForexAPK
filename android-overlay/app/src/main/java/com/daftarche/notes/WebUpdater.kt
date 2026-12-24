package com.daftarche.notes

import android.content.Context
import org.json.JSONObject
import java.io.File
import java.io.InputStream
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.util.zip.ZipInputStream

/**
 * به‌روزرسانی سبک (بدون نصب دوباره‌ی APK):
 *  - فقط فایل‌های وب (www) که نسبت به نسخه‌ی نصب‌شده تغییر کرده‌اند دانلود می‌شوند؛
 *  - بقیه از خود برنامه (assets) یا نسخه‌ی قبلی کپی می‌شوند؛
 *  - اگر کد بومی (Kotlin، ویجت‌ها، مجوزها) عوض شده باشد، «نصب کامل APK» پیشنهاد می‌شود؛
 *  - اگر نسخه‌ی جدید بالا نیاید، خودکار به نسخه‌ی داخل برنامه برمی‌گردد.
 */
object WebUpdater {
    private const val REPO = "surpri3e/forexapk"
    private const val PREFS = "daftarche_ota"
    private const val CAP = "CapWebViewSettings"
    private const val CAP_KEY = "serverBasePath"

    private fun sp(c: Context) = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    private fun root(c: Context) = File(c.filesDir, "ota")

    fun nativeHash(c: Context): String = try { c.getString(R.string.native_hash) } catch (e: Exception) { "" }

    fun versionCode(c: Context): Long = try {
        val i = c.packageManager.getPackageInfo(c.packageName, 0)
        if (android.os.Build.VERSION.SDK_INT >= 28) i.longVersionCode else i.versionCode.toLong()
    } catch (e: Exception) { 0L }

    /** شماره‌ی ساخت وبِ فعال (۰ = همان نسخه‌ی داخل برنامه) */
    fun webBuild(c: Context): Long {
        val d = sp(c).getString("dir", "") ?: ""
        val b = sp(c).getLong("build", 0)
        return if (b > 0 && d.isNotEmpty() && File(d, "index.html").exists()) b else 0L
    }

    fun activeDir(c: Context): String = sp(c).getString("dir", "") ?: ""

    /** پیش از بالا آمدن کاپاسیتور صدا زده می‌شود: نسخه‌ی OTA را فعال یا در صورت خرابی/کهنگی حذف می‌کند */
    fun beforeStart(c: Context) {
        try {
            val p = sp(c)
            val dir = p.getString("dir", "") ?: ""
            if (dir.isEmpty()) return
            val build = p.getLong("build", 0)
            var drop = false
            if (versionCode(c) >= build) drop = true
            else if (!File(dir, "index.html").exists()) drop = true
            else if (p.getBoolean("pending", false)) {
                val t = p.getInt("tries", 0) + 1
                if (t >= 3) drop = true else p.edit().putInt("tries", t).apply()
            }
            if (drop) discard(c)
            else c.getSharedPreferences(CAP, Context.MODE_PRIVATE).edit().putString(CAP_KEY, dir).apply()
        } catch (e: Exception) { }
    }

    /** برنامه با موفقیت بالا آمد؛ نسخه‌ی تازه قطعی می‌شود */
    fun confirm(c: Context) {
        sp(c).edit().putBoolean("pending", false).putInt("tries", 0).apply()
    }

    fun discard(c: Context) {
        sp(c).edit().clear().apply()
        c.getSharedPreferences(CAP, Context.MODE_PRIVATE).edit().putString(CAP_KEY, "").apply()
        try { root(c).deleteRecursively() } catch (e: Exception) { }
    }

    /* ---------- شبکه و هش ---------- */
    private fun open(url: String): HttpURLConnection {
        val con = URL(url).openConnection() as HttpURLConnection
        con.connectTimeout = 15000
        con.readTimeout = 30000
        con.setRequestProperty("User-Agent", "Daftarche-App")
        con.setRequestProperty("Accept", "application/vnd.github+json, */*")
        if (con.responseCode !in 200..299) throw Exception("http " + con.responseCode)
        return con
    }

    private fun text(url: String): String {
        val con = open(url)
        try { return con.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() } } finally { con.disconnect() }
    }

    private fun download(url: String, dst: File) {
        val con = open(url)
        try {
            con.inputStream.use { ins -> dst.outputStream().use { out -> ins.copyTo(out) } }
        } finally { con.disconnect() }
    }

    private fun sha1(ins: InputStream): String {
        val md = MessageDigest.getInstance("SHA-1")
        ins.use { s ->
            val buf = ByteArray(16 * 1024)
            while (true) {
                val n = s.read(buf)
                if (n < 0) break
                md.update(buf, 0, n)
            }
        }
        return md.digest().joinToString("") { "%02x".format(it) }
    }

    private fun sha1(f: File): String = sha1(f.inputStream())

    /** منبعی محلی (نسخه‌ی OTA فعلی یا فایل‌های داخل برنامه) که هش آن با فایل مورد نظر برابر است */
    private fun localSource(c: Context, path: String, h: String): (() -> InputStream)? {
        val cur = activeDir(c)
        if (cur.isNotEmpty()) {
            val f = File(cur, path)
            try { if (f.isFile && sha1(f) == h) return { f.inputStream() } } catch (e: Exception) { }
        }
        try { if (sha1(c.assets.open("public/$path")) == h) return { c.assets.open("public/$path") } } catch (e: Exception) { }
        return null
    }

    private class Rel(val tag: String, val latest: Long, val notes: String, val apkUrl: String, val apkSize: Long, val manUrl: String, val zipUrl: String)

    private fun release(): Rel {
        val rel = JSONObject(text("https://api.github.com/repos/$REPO/releases/latest"))
        val tag = rel.optString("tag_name")
        val latest = tag.substringAfterLast('.').toLongOrNull() ?: 0L
        var apkUrl = ""; var apkSize = 0L; var man = ""; var zip = ""
        val assets = rel.optJSONArray("assets")
        if (assets != null) for (i in 0 until assets.length()) {
            val a = assets.getJSONObject(i)
            val n = a.optString("name")
            val u = a.optString("browser_download_url")
            if (n.endsWith(".apk")) { apkUrl = u; apkSize = a.optLong("size") }
            if (n == "web-manifest.json") man = u
            if (n == "web-bundle.zip") zip = u
        }
        return Rel(tag, latest, rel.optString("body"), apkUrl, apkSize, man, zip)
    }

    /* ---------- بررسی ---------- */
    fun check(c: Context): JSONObject {
        val out = JSONObject()
        val r = release()
        val cur = maxOf(versionCode(c), webBuild(c))
        out.put("tag", r.tag); out.put("latest", r.latest); out.put("current", cur); out.put("notes", r.notes)
        out.put("apkUrl", r.apkUrl); out.put("apkSize", r.apkSize)
        if (r.latest <= cur) { out.put("kind", "none"); return out }
        if (r.manUrl.isEmpty() || r.apkUrl.isEmpty() && r.zipUrl.isEmpty()) { out.put("kind", "apk"); return out }
        val man = try { JSONObject(text(r.manUrl)) } catch (e: Exception) { null }
        val nh = nativeHash(c)
        if (man == null || nh.isEmpty() || nh == "dev" || man.optString("native") != nh) { out.put("kind", "apk"); return out }
        val files = man.getJSONObject("files")
        var cnt = 0
        var bytes = 0L
        for (k in files.keys()) {
            val a = files.getJSONArray(k)
            if (localSource(c, k, a.getString(0)) == null) { cnt++; bytes += a.optLong(1) }
        }
        out.put("kind", "web"); out.put("files", cnt); out.put("bytes", bytes)
        return out
    }

    /* ---------- اعمال ---------- */
    private fun extractZip(zip: File, stage: File) {
        val base = stage.canonicalPath + File.separator
        ZipInputStream(zip.inputStream()).use { z ->
            while (true) {
                val e = z.nextEntry ?: break
                if (e.isDirectory) continue
                val f = File(stage, e.name)
                if (!f.canonicalPath.startsWith(base)) continue
                f.parentFile?.mkdirs()
                f.outputStream().use { z.copyTo(it) }
            }
        }
    }

    private fun copyMissing(c: Context, assetDir: String, rel: String, stage: File) {
        val list: Array<String>? = try { c.assets.list(assetDir) } catch (e: Exception) { null }
        if (list == null) return
        for (n in list) {
            val p = "$assetDir/$n"
            val r = if (rel.isEmpty()) n else "$rel/$n"
            val sub: Array<String>? = try { c.assets.list(p) } catch (e: Exception) { null }
            if (sub != null && sub.isNotEmpty()) copyMissing(c, p, r, stage)
            else {
                val dst = File(stage, r)
                if (!dst.exists()) try {
                    dst.parentFile?.mkdirs()
                    c.assets.open(p).use { ins -> dst.outputStream().use { ins.copyTo(it) } }
                } catch (e: Exception) { }
            }
        }
    }

    /** نسخه‌ی تازه‌ی وب را آماده و فعال می‌کند. پس از آن باید صفحه دوباره بارگذاری شود. */
    fun apply(c: Context, progress: (Int) -> Unit): Long {
        val r = release()
        if (r.manUrl.isEmpty()) throw Exception("no manifest")
        val man = JSONObject(text(r.manUrl))
        if (man.optString("native") != nativeHash(c) || nativeHash(c).isEmpty()) throw Exception("native changed")
        val build = r.latest
        val files = man.getJSONObject("files")
        val sha = man.optString("sha")
        val stage = File(root(c), "stage")
        stage.deleteRecursively()
        stage.mkdirs()
        val names = ArrayList<String>()
        for (k in files.keys()) names.add(k)
        var zipped = false
        fun fromZip() {
            if (zipped || r.zipUrl.isEmpty()) return
            val z = File(c.cacheDir, "web-bundle.zip")
            download(r.zipUrl, z)
            extractZip(z, stage)
            z.delete()
            zipped = true
        }
        var i = 0
        for (name in names) {
            val a = files.getJSONArray(name)
            val h = a.getString(0)
            val dst = File(stage, name)
            dst.parentFile?.mkdirs()
            val src = localSource(c, name, h)
            if (src != null) {
                src().use { ins -> dst.outputStream().use { ins.copyTo(it) } }
            } else {
                var ok = false
                if (man.optBoolean("rawOk", true) && sha.isNotEmpty()) {
                    try {
                        download("https://raw.githubusercontent.com/$REPO/$sha/www/$name", dst)
                        ok = sha1(dst) == h
                    } catch (e: Exception) { ok = false }
                }
                if (!ok) { dst.delete(); fromZip() }
            }
            if (!dst.isFile || sha1(dst) != h) throw Exception("hash mismatch: $name")
            i++
            progress(i * 100 / names.size)
        }
        if (!File(stage, "index.html").isFile) throw Exception("no index")
        copyMissing(c, "public", "", stage)
        val fin = File(root(c), "b$build")
        fin.deleteRecursively()
        if (!stage.renameTo(fin)) throw Exception("rename failed")
        sp(c).edit().putString("dir", fin.absolutePath).putLong("build", build).putBoolean("pending", true).putInt("tries", 0).apply()
        c.getSharedPreferences(CAP, Context.MODE_PRIVATE).edit().putString(CAP_KEY, fin.absolutePath).apply()
        root(c).listFiles()?.forEach { if (it.name != fin.name) it.deleteRecursively() }
        return build
    }
}
