# JARVIS Android

Windows JARVIS projesinin Android uyarlaması: WebView + Kotlin köprüsü, Gemini Live (ses) ile.

## APK nasıl çıkar (GitHub Actions)
1. GitHub'da yeni bir repo aç, bu klasörün içeriğini yükle (`site/` dahil olabilir).
2. Actions sekmesi → "Build JARVIS APK" otomatik çalışır (ya da Run workflow).
3. Bitince Releases bölümünde `jarvis.apk` oluşur. Doğrudan link:
   `https://github.com/KULLANICI/REPO/releases/latest/download/jarvis.apk`

## Yerelde derleme
Android Studio ile klasörü aç → Build → Build APK(s). Ya da: `gradle assembleDebug`

## Site
`site/index.html` + `site/jarvis.apk` aynı klasöre koyup herhangi bir statik hostinge (GitHub Pages, Netlify, Cloudflare Pages) yükle.
Butonun linkini GitHub release linkine çevirmek istersen `index.html` içindeki `href="jarvis.apk"` değerini değiştir.

## Güvenlik
API anahtarı APK içinde değil; kullanıcı uygulamada Ayarlar'a kendi anahtarını girer ve sadece cihazda saklanır.
