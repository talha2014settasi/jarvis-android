window.TOOL_DECLARATIONS = [
 {
  "name": "open_app",
  "description": "Telefondaki bir uygulamayı adıyla açar (örn. WhatsApp, YouTube, Spotify, Chrome, Kamera, Ayarlar).",
  "parameters": {
   "type": "OBJECT",
   "properties": {
    "app_name": {
     "type": "STRING",
     "description": "Uygulama adı (örn. 'Spotify', 'Chrome', 'Terminal')"
    }
   },
   "required": [
    "app_name"
   ]
  }
 },
 {
  "name": "sys_info",
  "description": "Telefon bilgisi: pil durumu, saat, tarih, ağ.",
  "parameters": {
   "type": "OBJECT",
   "properties": {
    "query": {
     "type": "STRING",
     "description": "battery | cpu | ram | disk | time | date | network | all"
    }
   },
   "required": [
    "query"
   ]
  }
 },
 {
  "name": "get_weather",
  "description": "Anlik hava durumunu ozetler. Varsayilan konum Istanbul'dur. Kullanici hava durumunu, sicakligi veya yagmur durumunu sordugunda kullan.",
  "parameters": {
   "type": "OBJECT",
   "properties": {
    "location": {
     "type": "STRING",
     "description": "Sehir veya konum. Bos birakilirsa Istanbul kullanilir."
    }
   }
  }
 },
 {
  "name": "get_calendar_events",
  "description": "Takvim (Google Calendar) etkinliklerini okur. Bugun, yarin, siradaki etkinlik veya yaklasan ajandayi ozetler. Kullanici toplanti, takvim, ajanda, etkinlik veya gunluk programini sordugunda kullan.",
  "parameters": {
   "type": "OBJECT",
   "properties": {
    "query": {
     "type": "STRING",
     "description": "today | tomorrow | next | agenda | week veya dogal dilde 'onumuzdeki 30 gun', '2 hafta', 'bu ay', 'gelecek ay'"
    },
    "limit": {
     "type": "NUMBER",
     "description": "Maksimum etkinlik sayisi"
    }
   },
   "required": [
    "query"
   ]
  }
 },
 {
  "name": "add_calendar_event",
  "description": "Takvim (Google Calendar) servisine yeni etkinlik ekler. Kullanici toplanti, randevu, takvime ekleme veya etkinlik olusturma isterse kullan. Baslangic tarihini gercek tarih/saat olarak ver; bitis verilmezse varsayilan sure kullanilir.",
  "parameters": {
   "type": "OBJECT",
   "properties": {
    "title": {
     "type": "STRING",
     "description": "Etkinlik basligi. Ornek: 'Disci Randevusu'"
    },
    "start_iso": {
     "type": "STRING",
     "description": "Baslangic tarih/saat. ISO veya yyyy-MM-dd HH:mm formatinda."
    },
    "end_iso": {
     "type": "STRING",
     "description": "Bitis tarih/saat. Opsiyonel."
    },
    "location": {
     "type": "STRING",
     "description": "Etkinlik konumu. Opsiyonel."
    },
    "notes": {
     "type": "STRING",
     "description": "Etkinlik notlari. Opsiyonel."
    },
    "calendar_name": {
     "type": "STRING",
     "description": "Eklenecek takvim adi. Opsiyonel."
    },
    "all_day": {
     "type": "BOOLEAN",
     "description": "true ise tum gun etkinligi olusturur."
    }
   },
   "required": [
    "title",
    "start_iso"
   ]
  }
 },
 {
  "name": "get_reminders",
  "description": "Hatırlatıcılar (Microsoft To-Do) listesini okur. Bugunku, yaklasan, geciken veya tum acik animsaticilari ozetler. Kullanici hatirlatma, animsatici, reminder veya yapilacaklar listesini sordugunda kullan.",
  "parameters": {
   "type": "OBJECT",
   "properties": {
    "query": {
     "type": "STRING",
     "description": "today | upcoming | overdue | all | next"
    },
    "limit": {
     "type": "NUMBER",
     "description": "Maksimum animsatici sayisi"
    },
    "list_name": {
     "type": "STRING",
     "description": "Istenirse belirli bir animsatici listesi adi"
    }
   },
   "required": [
    "query"
   ]
  }
 },
 {
  "name": "add_reminder",
  "description": "Hatırlatıcılar (Microsoft To-Do) uygulamasina yeni bir animsatici ekler. Kullanici 'hatirlat', 'animsatici ekle', 'reminder kur' dediginde kullan. Goreli zaman ifadelerini bugunku tarih baglamina gore due_iso alanina ISO formatinda cevir.",
  "parameters": {
   "type": "OBJECT",
   "properties": {
    "title": {
     "type": "STRING",
     "description": "Animsatici basligi"
    },
    "due_iso": {
     "type": "STRING",
     "description": "Opsiyonel tarih/saat. Ornek: 2026-04-13T09:00 veya tum gun icin 2026-04-13"
    },
    "notes": {
     "type": "STRING",
     "description": "Opsiyonel not"
    },
    "list_name": {
     "type": "STRING",
     "description": "Opsiyonel animsatici listesi"
    },
    "priority": {
     "type": "STRING",
     "description": "low | medium | high"
    },
    "all_day": {
     "type": "BOOLEAN",
     "description": "Tum gun animsatici ise true"
    }
   },
   "required": [
    "title"
   ]
  }
 },
 {
  "name": "browser_control",
  "description": "Tarayıcıda URL açar, Google'da arama yapar veya YouTube'da ilk sonucu doğrudan oynatır.",
  "parameters": {
   "type": "OBJECT",
   "properties": {
    "action": {
     "type": "STRING",
     "description": "open_url | search | play_youtube"
    },
    "url": {
     "type": "STRING",
     "description": "Açılacak URL (open_url için)"
    },
    "query": {
     "type": "STRING",
     "description": "Arama sorgusu (search veya play_youtube için)"
    }
   },
   "required": [
    "action"
   ]
  }
 },
 {
  "name": "play_media",
  "description": "YouTube veya Spotify'da şarkı, müzik veya video açar. Kullanıcı belirli bir platform söylerse onu kullan. Belirtmezse uygun olanı dene. Kullanıcı 'çal', 'oynat', 'aç' diyorsa autoplay=true kullan.",
  "parameters": {
   "type": "OBJECT",
   "properties": {
    "query": {
     "type": "STRING",
     "description": "Şarkı, sanatçı, albüm veya video arama ifadesi"
    },
    "provider": {
     "type": "STRING",
     "description": "auto | youtube | spotify"
    },
    "autoplay": {
     "type": "BOOLEAN",
     "description": "true ise mümkünse doğrudan oynatır"
    }
   },
   "required": [
    "query"
   ]
  }
 },
 {
  "name": "save_memory",
  "description": "Kullanıcı hakkında önemli bilgiyi kalıcı belleğe kaydeder. İsim, tercihler, projeler vb. duyunca sessizce çağır.",
  "parameters": {
   "type": "OBJECT",
   "properties": {
    "category": {
     "type": "STRING",
     "description": "identity | preferences | projects | notes"
    },
    "key": {
     "type": "STRING",
     "description": "Kısa anahtar (örn. 'name')"
    },
    "value": {
     "type": "STRING",
     "description": "Değer (İngilizce)"
    }
   },
   "required": [
    "category",
    "key",
    "value"
   ]
  }
 },
 {
  "name": "delete_memory",
  "description": "Kalici hafizadaki bir kaydi siler. Kullanici 'bunu hafizandan kaldir', 'unut', 'sil' gibi bir sey derse kullan. Mumkunse category ve key ile sil; emin degilsen match_text ile ilgili kaydi bulup kaldir.",
  "parameters": {
   "type": "OBJECT",
   "properties": {
    "category": {
     "type": "STRING",
     "description": "Kaydin kategorisi. Ornek: notes | identity | preferences | projects"
    },
    "key": {
     "type": "STRING",
     "description": "Silinecek anahtar. Ornek: claude_limit_refresh"
    },
    "match_text": {
     "type": "STRING",
     "description": "Kaydi bulmak icin kullanilacak dogal dil parcasi. Ornek: 'claude ai limit yenilenmesi'"
    }
   }
  }
 },
 {
  "name": "send_whatsapp_message",
  "description": "WhatsApp Desktop veya WhatsApp Web üzerinden mesaj taslağı açar veya mesajı gönderir. Kişi adı veya telefon numarasıyla çalışabilir. Telefon numarası verilmemişse kişi adını önce kayıtlı WhatsApp kişileri ve içe aktarılan telefon rehberinde ara. Kullanıcı 'gönder', 'yolla', 'ile', 'hemen gönder' gibi açık bir gönderme niyeti söylüyorsa ekstra onay istemeden send_now=true kullan. Yalnızca 'hazırla', 'taslak aç', 'yaz ama gönderme' diyorsa send_now=false kullan.",
  "parameters": {
   "type": "OBJECT",
   "properties": {
    "recipient_name": {
     "type": "STRING",
     "description": "Kişi adı. Örn: 'Anne', 'Ahmet', 'Ece'"
    },
    "phone_number": {
     "type": "STRING",
     "description": "Uluslararası telefon numarası. Örn: +905551112233"
    },
    "message": {
     "type": "STRING",
     "description": "Gönderilecek mesaj içeriği"
    },
    "app_target": {
     "type": "STRING",
     "description": "desktop | web | auto. Varsayılan auto, tercihen desktop."
    },
    "send_now": {
     "type": "BOOLEAN",
     "description": "true ise sohbet açıldıktan sonra mesajı otomatik gönderir"
    }
   },
   "required": [
    "message"
   ]
  }
 },
 {
  "name": "save_whatsapp_contact",
  "description": "Sık kullanılan bir WhatsApp kişisini adı ve telefon numarasıyla kalıcı belleğe kaydeder. Kullanıcı bir kişiyi 'annem', 'Ahmet', 'iş ortağım' gibi tekrar kullanılacak şekilde tanımladığında kullan.",
  "parameters": {
   "type": "OBJECT",
   "properties": {
    "display_name": {
     "type": "STRING",
     "description": "Kaydedilecek kişi adı. Örn: 'Annem', 'Ahmet'"
    },
    "phone_number": {
     "type": "STRING",
     "description": "Uluslararası telefon numarası. Örn: +905551112233"
    },
    "aliases": {
     "type": "STRING",
     "description": "Virgülle ayrılmış alternatif hitaplar. Örn: 'anne, annem, mom'"
    }
   },
   "required": [
    "display_name",
    "phone_number"
   ]
  }
 },
 {
  "name": "make_call",
  "description": "Telefon arama ekranını açar (numara veya kayıtlı kişi adı ile).",
  "parameters": {
   "type": "OBJECT",
   "properties": {
    "recipient_name": {
     "type": "STRING",
     "description": "Rehberdeki kişi adı"
    },
    "phone_number": {
     "type": "STRING",
     "description": "Telefon numarası (opsiyonel)"
    }
   }
  }
 }
];
