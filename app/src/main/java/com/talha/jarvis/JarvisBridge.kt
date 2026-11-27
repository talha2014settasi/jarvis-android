package com.talha.jarvis

import android.Manifest
import android.app.Activity
import android.content.ContentUris
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.net.Uri
import android.os.BatteryManager
import android.provider.AlarmClock
import android.provider.CalendarContract
import android.provider.ContactsContract
import android.webkit.JavascriptInterface
import org.json.JSONArray
import org.json.JSONObject
import java.util.Locale

/**
 * JS tarafındaki `Android.xxx()` çağrılarının karşılığı.
 * Tüm fonksiyonlar kısa bir Türkçe sonuç metni döndürür; model bunu kullanıcıya aktarır.
 */
class JarvisBridge(private val act: Activity) {

    private fun norm(s: String) =
        s.lowercase(Locale.ROOT).filter { it.isLetterOrDigit() }

    private fun launch(intent: Intent): Boolean = try {
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        act.startActivity(intent)
        true
    } catch (e: Exception) {
        false
    }

    private fun has(p: String) =
        act.checkSelfPermission(p) == PackageManager.PERMISSION_GRANTED

    // ── Uygulama açma ───────────────────────────────────────────────────────
    @JavascriptInterface
    fun openApp(name: String): String {
        val pm = act.packageManager
        val main = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
        val apps = pm.queryIntentActivities(main, 0)
        val q = norm(name)
        if (q.isEmpty()) return "Uygulama adı boş."
        val hit = apps.firstOrNull { norm(it.loadLabel(pm).toString()) == q }
            ?: apps.firstOrNull {
                val l = norm(it.loadLabel(pm).toString())
                l.contains(q) || q.contains(l)
            }
            ?: return "'$name' adlı bir uygulama bulunamadı."
        val i = pm.getLaunchIntentForPackage(hit.activityInfo.packageName)
            ?: return "Uygulama açılamadı."
        return if (launch(i)) "${hit.loadLabel(pm)} açıldı." else "Uygulama açılamadı."
    }

    // ── Pil / ağ ────────────────────────────────────────────────────────────
    @JavascriptInterface
    fun battery(): String {
        val i = act.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
            ?: return "Pil bilgisi alınamadı."
        val level = i.getIntExtra(BatteryManager.EXTRA_LEVEL, -1)
        val scale = i.getIntExtra(BatteryManager.EXTRA_SCALE, 100)
        val status = i.getIntExtra(BatteryManager.EXTRA_STATUS, -1)
        val charging = status == BatteryManager.BATTERY_STATUS_CHARGING ||
            status == BatteryManager.BATTERY_STATUS_FULL
        val pct = if (level >= 0 && scale > 0) level * 100 / scale else -1
        return "Pil yüzde $pct" + if (charging) ", şarj oluyor." else "."
    }

    // ── Tarayıcı / medya ────────────────────────────────────────────────────
    @JavascriptInterface
    fun openUrl(url: String): String {
        var u = url.trim()
        if (!u.startsWith("http")) u = "https://$u"
        return if (launch(Intent(Intent.ACTION_VIEW, Uri.parse(u)))) "$u açıldı." else "Bağlantı açılamadı."
    }

    @JavascriptInterface
    fun webSearch(query: String): String {
        val u = "https://www.google.com/search?q=" + Uri.encode(query)
        return if (launch(Intent(Intent.ACTION_VIEW, Uri.parse(u)))) "'$query' için arama açıldı." else "Arama açılamadı."
    }

    @JavascriptInterface
    fun playYoutube(query: String): String {
        val i = Intent(Intent.ACTION_SEARCH).setPackage("com.google.android.youtube")
            .putExtra("query", query)
        if (launch(i)) return "YouTube'da '$query' araması açıldı."
        val u = "https://www.youtube.com/results?search_query=" + Uri.encode(query)
        return if (launch(Intent(Intent.ACTION_VIEW, Uri.parse(u)))) "YouTube'da '$query' araması açıldı." else "YouTube açılamadı."
    }

    @JavascriptInterface
    fun playSpotify(query: String): String {
        val i = Intent(Intent.ACTION_VIEW, Uri.parse("spotify:search:" + Uri.encode(query)))
        return if (launch(i)) "Spotify'da '$query' araması açıldı." else "Spotify yüklü değil veya açılamadı."
    }

    // ── Telefon / WhatsApp / Rehber ─────────────────────────────────────────
    /** Rehberde isim arar. JSON dizi: [{name, number}] */
    @JavascriptInterface
    fun findContact(name: String): String {
        if (!has(Manifest.permission.READ_CONTACTS)) return "[]"
        val out = JSONArray()
        try {
            act.contentResolver.query(
                ContactsContract.CommonDataKinds.Phone.CONTENT_URI,
                arrayOf(
                    ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME,
                    ContactsContract.CommonDataKinds.Phone.NUMBER
                ),
                ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME + " LIKE ?",
                arrayOf("%$name%"),
                null
            )?.use { c ->
                while (c.moveToNext() && out.length() < 5) {
                    out.put(JSONObject().put("name", c.getString(0)).put("number", c.getString(1)))
                }
            }
        } catch (_: Exception) {
        }
        return out.toString()
    }

    @JavascriptInterface
    fun dial(number: String): String {
        val n = number.filter { it.isDigit() || it == '+' }
        if (n.isEmpty()) return "Geçerli bir numara yok."
        return if (launch(Intent(Intent.ACTION_DIAL, Uri.parse("tel:$n")))) "$n için arama ekranı açıldı." else "Arama ekranı açılamadı."
    }

    /** WhatsApp mesaj taslağını açar. Android güvenlik gereği gönder tuşuna kullanıcı basar. */
    @JavascriptInterface
    fun whatsapp(number: String, message: String): String {
        val n = number.filter { it.isDigit() }
        if (n.isEmpty()) return "Geçerli bir telefon numarası yok."
        val u = "https://wa.me/$n?text=" + Uri.encode(message)
        return if (launch(Intent(Intent.ACTION_VIEW, Uri.parse(u))))
            "WhatsApp açıldı, mesaj hazır. Göndermek için gönder tuşuna basman gerekiyor."
        else "WhatsApp açılamadı."
    }

    // ── Takvim ──────────────────────────────────────────────────────────────
    @JavascriptInterface
    fun addCalendarEvent(title: String, startMs: Double, endMs: Double, location: String, notes: String): String {
        val i = Intent(Intent.ACTION_INSERT).setData(CalendarContract.Events.CONTENT_URI)
            .putExtra(CalendarContract.Events.TITLE, title)
            .putExtra(CalendarContract.EXTRA_EVENT_BEGIN_TIME, startMs.toLong())
            .putExtra(CalendarContract.EXTRA_EVENT_END_TIME, endMs.toLong())
            .putExtra(CalendarContract.Events.EVENT_LOCATION, location)
            .putExtra(CalendarContract.Events.DESCRIPTION, notes)
        return if (launch(i)) "Takvim etkinliği hazırlandı: '$title'. Kaydet'e basarak onaylaman gerekiyor."
        else "Takvim uygulaması açılamadı."
    }

    @JavascriptInterface
    fun getCalendarEvents(startMs: Double, endMs: Double, limit: Int): String {
        if (!has(Manifest.permission.READ_CALENDAR)) return "Takvim izni verilmemiş. Ayarlardan izin ver."
        val b = CalendarContract.Instances.CONTENT_URI.buildUpon()
        ContentUris.appendId(b, startMs.toLong())
        ContentUris.appendId(b, endMs.toLong())
        val lines = ArrayList<String>()
        try {
            act.contentResolver.query(
                b.build(),
                arrayOf(
                    CalendarContract.Instances.TITLE,
                    CalendarContract.Instances.BEGIN,
                    CalendarContract.Instances.EVENT_LOCATION
                ),
                null, null, CalendarContract.Instances.BEGIN + " ASC"
            )?.use { c ->
                val f = java.text.SimpleDateFormat("d MMMM EEEE HH:mm", Locale("tr"))
                while (c.moveToNext() && lines.size < limit.coerceIn(1, 30)) {
                    val loc = c.getString(2).orEmpty()
                    lines.add(f.format(java.util.Date(c.getLong(1))) + " — " + c.getString(0) +
                        if (loc.isNotBlank()) " ($loc)" else "")
                }
            }
        } catch (e: Exception) {
            return "Takvim okunamadı."
        }
        return if (lines.isEmpty()) "Bu aralıkta etkinlik yok." else lines.joinToString("\n")
    }

    // ── Alarm (yakın hatırlatıcılar için) ───────────────────────────────────
    @JavascriptInterface
    fun setAlarm(hour: Int, minute: Int, message: String): String {
        val i = Intent(AlarmClock.ACTION_SET_ALARM)
            .putExtra(AlarmClock.EXTRA_HOUR, hour)
            .putExtra(AlarmClock.EXTRA_MINUTES, minute)
            .putExtra(AlarmClock.EXTRA_MESSAGE, message)
            .putExtra(AlarmClock.EXTRA_SKIP_UI, true)
        return if (launch(i)) "Alarm kuruldu: %02d:%02d — %s".format(hour, minute, message) else "Alarm kurulamadı."
    }

    @JavascriptInterface
    fun openAppSettings(): String {
        val i = Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
            Uri.parse("package:" + act.packageName))
        return if (launch(i)) "Ayarlar açıldı." else "Ayarlar açılamadı."
    }
}
