# webOS Legacy Revival — Eski LG Smart TV'ler İçin Hızlandırma, Uydu TV ve YouTube Lite Paketi

> **English summary:** Open-source toolkit to improve responsiveness and usability on legacy LG webOS TVs (tested on LG `49UF8507-ZB` running webOS `2.2.3`). **YouTube Lite** runs completely root-free (Developer Mode / webOS Dev Manager). **Uydu TV** (which accesses LG's protected `com.webos.service.tv.broadcast` service) and the optional RAM/system optimization scripts (`system-scripts/`) require **root (Homebrew Channel + `elevate-service`)**. See [`AI-PROMPT.md`](AI-PROMPT.md) for AI-assisted setup.

Yıllar geçtikçe ağırlaşan, stok **Live TV** arayüzünde kanal geçişleri yavaşlayan ve resmi YouTube uygulaması kasan eski nesil LG webOS televizyonları (özellikle webOS 2.x / 3.x modelleri) daha akıcı ve kararlı kullanmak için hazırlanmış açık kaynaklı uygulama ve sistem optimizasyon paketi.

> **Root Gereksinimi Özeti (Net Ayrım):**  
> - **YouTube Lite (`v2.1.0`) için ROOT GEREKMEZ:** LG'nin resmi **Developer Mode** uygulaması ve **webOS Dev Manager** üzerinden doğrudan `.ipk` olarak yüklenip çalışır.  
> - **Uydu TV (`v1.4.0`) için ROOT GEREKLİDİR:** Doğrudan LG'nin korumalı dahili uydu yayın servisine (`com.webos.service.tv.broadcast/open`) bağlandığı için rootsuz cihazlarda webOS güvenlik katmanı bu çağrıyı engeller (**Homebrew Channel + `elevate-service`** gerekir).  
> - **Sistem ve RAM İyileştirme Betikleri (`system-scripts/`) için ROOT GEREKLİDİR:** İsteğe bağlı olarak TV genelinde RAM iyileştirmeleri, arka plan gereksiz servis durdurma (debloat), süreç önceliklendirme ve açılışta otomatik başlatma sağlar.

Bu pakette neler var?
- **[`youtube-lite/`](youtube-lite/) (`YouTube Lite v2.1.0` — Rootsuz `.ipk` ile kurulabilir)**: Düşük servis RAM tüketimi (boşta ~31 MB, 1080p HD ara bellekleme sırasında ~57 MB `VmRSS`), reklamsız oynatma + SponsorBlock, eski QtWebKit'i çökertmeden donanım hızlandırmalı 1080p/720p/480p/360p MPEG-DASH oynatma, otomatik 403/bağlantı yenilemeli (`VISIONOS` + `IOS_PRODUCER`) uzun süreli akış kararlılığı ve `google.com/device` üzerinden gerçek Google hesap/abonelik girişi.
- **[`uydu-tv/`](uydu-tv/) (`Uydu TV v1.4.0` — Rootlu TV + `elevate-service` gerektirir)**: Stok Live TV yerine iyileştirilmiş kanal geçişi (adaptive zapping), popüler kanalları öne alan akıllı liste düzeni, sinyal vermeyen/şifreli kanalları otomatik ayıklama, 8 renkli kategori teması, EPG önizleme, `LIST` tuşuyla sanal klavyeli kanal arama ve `BACK` tuşuyla son 2 kanal arası tek tuş geçiş.
- **[`system-scripts/`](system-scripts/) (Rootlu TV'ler için — İsteğe bağlı RAM ve sistem iyileştirmeleri)**: TV açılışında Uydu TV ve YouTube Lite süreçlerine öncelik veren, servis yetkilerini otomatik yenileyen, gereksiz arka plan telemetri/önbellek süreçlerini güvenli şekilde uyutan ve istenirse TV açılışında doğrudan Uydu TV'yi başlatan geri alınabilir betikler.

---

## Rootsuz vs Rootlu: Neler Yapılabilir?

| Özellik / Bileşen | Rootsuz TV (Developer Mode) | Rootlu TV (Homebrew Channel) |
| :--- | :--- | :--- |
| **YouTube Lite (`org.local.ytlite_2.1.0_all.ipk`)** | ✅ Doğrudan kurulur ve çalışır | ✅ Kurulur + `/var/lib/webosbrew` kalıcı OAuth & öncelik koruması |
| **Uydu TV (`org.local.uydutv_1.4.0_all.ipk`)** | ❌ Korumalı `tv.broadcast` servisine erişim yetkisi yok | ✅ `50-uydutv-elevate` (`elevate-service`) ile tam yayın hattı erişimi |
| **RAM / Bellek İyileştirmeleri (`60-system-debloat`)** | ❌ Sistem servislerini durdurma yetkisi yok | ✅ Boşta `~440–490 MB` kullanılabilir RAM, `0 MB` swap |
| **CPU / OOM Önceliklendirme (`40-uydutv-priority`)** | ❌ Root kabuğu gerektirir | ✅ Uydu TV, `tvservice`, `iepg` ve YouTube Lite süreçlerini korur |
| **Açılışta Doğrudan Uydu TV (`70-uydutv-autostart`)** | ❌ Root `init.d` gerektirir | ✅ Soğuk açılışta stok Live TV yerine Uydu TV'yi başlatır |

---

## Test Edilen Cihaz ve Donanım Özellikleri

Bu projedeki uygulamalar, bellek ölçümleri ve sistem betikleri aşağıdaki gerçek donanım üzerinde geliştirilip doğrulanmıştır:

| Özellik | Değer |
| :--- | :--- |
| **TV Modeli** | LG `49UF8507-ZB` (`UHD: true`) |
| **webOS / Firmware** | webOS TV `2.2.3` (`sdkVersion: 2.2.0`), Firmware `04.06.25` |
| **Anakart / İşlemci** | `LM15U_DVB_EU` (`monaco`) — 4 çekirdekli `ARMv7` (`armv7l`) |
| **Linux Çekirdeği** | `3.10.23-p.21.biscayne.lm15u.11` (`SMP PREEMPT`) |
| **Bellek (RAM / Swap)** | `1443 MB` kullanılabilir RAM (~1.5 GB) + `575 MB` swap |
| **Optimizasyon Sonrası Boş Bellek** | `~440–490 MB` kullanılabilir (`-/+ buffers/cache`), `0 MB` swap kullanımı |
| **Çalışma Ortamı** | `Node.js v0.10.25` (Luna servisleri) + `Qt5WebKit 5.2` (`1280x720` arayüz) |
| **Yayın Alıcısı** | Dahili DVB alıcısı (`LM15U_DVB_EU`, Uydu / DVB-S2 ile test edildi) |

> Benzer donanıma ve webOS 2.x / 3.x sürümüne sahip diğer LG televizyonlarda da aynı mimari geçerlidir; modele göre kumanda tuş kodları veya `tv.broadcast` alanları küçük farklılıklar gösterebilir.

---

## Ekran Görüntüleri

<table>
  <tr>
    <td width="50%"><strong>Uydu TV — Kategori Renkli OSD &amp; EPG</strong><br><img src="screenshots/uydu-tv-osd.png" alt="Uydu TV OSD" width="100%"></td>
    <td width="50%"><strong>Uydu TV — Kategorili Kanal Listesi &amp; Arama</strong><br><img src="screenshots/uydu-tv-list.png" alt="Uydu TV Kanal Listesi" width="100%"></td>
  </tr>
  <tr>
    <td width="50%"><strong>YouTube Lite — Hafif 720p Ana Akış</strong><br><img src="screenshots/youtube-lite-home.png" alt="YouTube Lite Ana Ekran" width="100%"></td>
    <td width="50%"><strong>YouTube Lite — Donanım HD + SponsorBlock</strong><br><img src="screenshots/youtube-lite-player.png" alt="YouTube Lite Oynatıcı" width="100%"></td>
  </tr>
</table>

---

## Yapay Zeka Asistanı ile Kurulum

Terminal komutlarıyla uğraşmak istemiyorsanız bu repoyu (`https://github.com/harbidenyazilim/webos-legacy-revival`) bilgisayarınıza indirin ve **[`AI-PROMPT.md`](AI-PROMPT.md)** içindeki **Rootsuz** veya **Rootlu** promptlardan TV'nize uygun olanı **Claude Code, Cursor, Antigravity veya GitHub Copilot** gibi bir yapay zeka asistanına yapıştırın. Sadece TV'nizin yerel IP adresini yazmanız yeterli — asistan bağlantıyı test eder, uygun yöntemi seçer, IPK'ları kurar ve sonuçları doğrular.

<details>
<summary>Hemen kopyala-yapıştır için AI Promptunu burada aç</summary>

```text
Bu repodaki (https://github.com/harbidenyazilim/webos-legacy-revival) Uydu TV (v1.4.0) ve YouTube Lite (v2.1.0) uygulamalarını LG webOS televizyonuma kurmak istiyorum.
TV IP Adresim: <TV_IP_ADRESI>

Önce TV'min rootlu (Homebrew Channel + Telnet port 23) olup olmadığını kontrol et veya bana sor:
- ROOTSUZSA: Yalnızca Developer Mode / webOS Dev Manager (`ares-install`) üzerinden `youtube-lite/org.local.ytlite_2.1.0_all.ipk` paketini kur; `uydu-tv` (rootlu servis yükseltme ister) ve `system-scripts/` yükleme, Developer Mode uygulamasını kesinlikle SİLME.
- ROOTLUYSA: Önce `com.palmdts.devmode` ve `Quick Start+` kontrolü yap, ardından `deploy.py` ile Uydu TV + YouTube Lite uygulamalarını (servis yükseltmesiyle) ve isteğim doğrultusunda `system-scripts/install.py` ile RAM/sistem iyileştirmelerini kur ve doğrula.
```

Tam sürüm (Rootsuz ve Rootlu ayrı promptlar) için: [`AI-PROMPT.md`](AI-PROMPT.md)

</details>

---

## Kurulum Rehberi (Rootsuz ve Rootlu Ayrı)

### Bölüm A — Rootsuz Kurulum (Root Gerekmez: Yalnızca YouTube Lite)

Televizyonunuzu **rootlamadan** yalnızca **YouTube Lite** uygulamasını kurmak için bu bölümü izleyin (**Uydu TV** ve `system-scripts/` için *Bölüm B*'deki rootlu kurulum gerekir):

1. **TV'de Developer Mode'u Açın:**
   - TV'nizdeki **LG Content Store**'dan **Developer Mode** uygulamasını yükleyin (LG geliştirici hesabı ile ücretsiz giriş yapılır).
   - Uygulamayı açıp **Dev Mode Status: ON** ve **Key Server: ON** yapın, TV yeniden başlayacaktır.
   - *(Önemli: Rootsuz kullanımda Developer Mode uygulamasını TV'den **SİLMEYİN**; süre sayacı azaldığında ara sıra "Extend" butonuna basmanız yeterlidir.)*
2. **Bilgisayardan Bağlanın:**
   - Bilgisayarınıza [webOS Dev Manager](https://github.com/webosbrew/dev-manager-desktop) (veya LG CLI `ares-install`) kurun ve aynı Wi-Fi/ağ üzerinden TV'nizin IP adresine bağlanın.
3. **YouTube Lite `.ipk` Paketini Yükleyin:**
   - Repodaki hazır `youtube-lite/org.local.ytlite_2.1.0_all.ipk` dosyasını TV'ye kurun (veya `python youtube-lite/build.py` ile kendiniz paketleyin) — doğrudan rootsuz çalışır.

---

### Bölüm B — Rootlu Kurulum (Uydu TV + YouTube Lite + RAM/Sistem İyileştirmeleri)

> **Kimler için?** Televizyonunda **Homebrew Channel (root + Telnet)** kurulu olan ve korumalı yayın hattına erişen **Uydu TV**'yi kurmak, ek olarak sistem **RAM iyileştirmeleri**, arka plan gereksiz servislerin uyutulması (`60-system-debloat`), süreç önceliklendirme (`40-uydutv-priority`) veya soğuk açılışta Uydu TV (`70-uydutv-autostart`) kullanmak isteyenler içindir. Bu repo root/exploit işlemi içermez. Bilgisayarınızda **Python 3** yüklü olması yeterlidir (ek kütüphane veya webOS SDK gerektirmez).

#### 0. Rootlu TV'ler İçin Kritik Kontrol (Mutlaka Yapın!)
- TV'de Root işlemini tamamladıktan sonra **LG Developer Mode (`com.palmdts.devmode`) uygulamasını TV'den silmiş/kaldırmış** olun. Aksi halde 2. yeniden başlatmada root ve tüm yüklediğiniz uygulamalar silinebilir (detaylar aşağıda *Sorun #1*'de; rootsuz kullanımda ise silinmez, yalnızca Bölüm B için geçerlidir).
- TV Ayarları > Genel > **Quick Start+ (Hızlı Başlat+)** özelliğini **Kapalı** konuma getirin.

#### 1. Repoyu İndirin
```bash
git clone https://github.com/harbidenyazilim/webos-legacy-revival.git
cd webos-legacy-revival
```

#### 2. Uygulamaları TV'ye Yükleyin ve Servisleri Yükseltin
TV'nizin IP adresini `TV Ayarları > Ağ` bölümünden öğrenip şu komutları çalıştırın (scriptler IPK'yı oluşturur, Telnet üzerinden yükler, Homebrew servis yetkilerini verir ve başlatır):

```bash
# 1) Uydu TV v1.4.0 (elevate-service ile yayın yetkisi verir)
python uydu-tv/deploy.py --host 192.168.1.XXX

# 2) YouTube Lite v2.1.0
python youtube-lite/deploy.py --host 192.168.1.XXX
```

*(Eğer `.ipk` dosyasını `deploy.py` yerine **webOS Dev Manager** ile manuel yüklediyseniz, rootlu SSH/Telnet oturumunda servis yetkisini vermek için şu komutları çalıştırmanız gerekir: `/media/developer/apps/usr/palm/services/org.webosbrew.hbchannel.service/elevate-service org.local.uydutv.service && ls-control scan-services && pkill -f org.local.uydutv.service`)*

#### 3. RAM / Sistem İyileştirme ve Otomatik Başlatma Betiklerini Yükleyin
```bash
# Tüm optimizasyonları (RAM debloat, önceliklendirme, servis yükseltme, açılışta Uydu TV) kurar:
python system-scripts/install.py --host 192.168.1.XXX
```

İsteğe bağlı bayraklar:
- Açılışta televizyonun stok Live TV ile açılmasını istiyorsanız (otomatik Uydu TV açılmasın): `--no-autostart` ekleyin.
- Arka plan RAM/debloat betiğini istemiyorsanız: `--no-debloat` ekleyin.

---

## Uygulama Özellikleri ve Kumanda Tuşları

### 1. Uydu TV (`org.local.uydutv` v1.4.0)
Stok `com.webos.app.livetv` arayüzünün ağır QML/Web katmanı yerine doğrudan `com.webos.service.tv.broadcast` Luna servisine bağlı, hafif HTML5/JS uydu alıcı arayüzü.

- **Uyarlanabilir Kanal Geçişi:** Ardışık kanal basışlarında donanım kilidini boğmamak için Luna servis tarafında kuyruk birleştirme (`tuneQueue.pending`), kullanıcı durduğunda yalnızca en son hedef kanala geçer.
- **Akıllı Kanal Sıralama ve Temizlik:**
  - Şifreli/abonelik gerektiren kanalları otomatik gizler.
  - Sinyal vermeyen veya boş kanalları otomatik tespit edip işaretler/temiz tutar (`localStorage` ile kalıcı hafıza).
  - Popüler Türk ulusal, haber, spor ve belgesel kanallarını ön sıralara alır, tüm listeyi bozmadan düzenli gösterir.
- **8 Renkli Kategori Teması:** Alt bilgi barı (OSD) ve kanal listesi aktif kanalın türüne göre dinamik renk değiştirir:
  `Ulusal` (Pembe-Kırmızı) · `Haber` (Mavi) · `Spor` (Yeşil) · `Belgesel` (Amber) · `Çocuk` (Camgöbeği) · `Müzik` (Mor) · `Yerel` (Turkuaz) · `Radyo` (İndigo).
- **Magic Remote İmleç Koruması:** Sihirli kumanda ekrandayken `OK` veya yön tuşuna bastığınızda önce imleci güvenli biçimde gizler, yanlışlıkla kanal değiştirmez.

| Kumanda Tuşu | İşlev |
| :--- | :--- |
| **CH+ / CH-** veya **Yukarı / Aşağı** | Sonraki / Önceki kanala geç (basılı/ardışık geçişte hızlı önizleme) |
| **BACK (`461`)** | Menü açıkken menüyü kapatır; **yayın izlerken son 2 kanal arasında tek tuşla gidip gelir** |
| **Kırmızı / Flashback / Sol (`403` / `1019` / `37`)** | Önceki kanala dön (liste açıkken **Kırmızı** favoriye ekler/çıkarır) |
| **OK (`13`)** veya **LIST (`1056`)** | Kanal listesini, kategori sekmelerini (`Tümü`, `Ulusal`, `Haber`, `Spor`, `Belgesel`, `Çocuk`, `Müzik`, `Yerel`, `Favori ★`, `Radyo`) aç |
| **Sarı (`405`)** | Yayın sırasında ses dilini değiştirir / Liste açıkken arama klavyesini açar |
| **Mavi / INFO (`406` / `457`)** | Detaylı program bilgisi (EPG) ve sinyal kalitesi panelini aç/kapat |
| **Sağ (`39`)** | Alt bilgi bandını (OSD + şu an/sonraki program) aç/kapat |
| **0 – 9 Rakamlar** | Numara ile doğrudan kanal açma |
| **EXIT** | Uygulamadan çık |

---

### 2. YouTube Lite (`org.local.ytlite` v2.1.0)
Eski TV'lerin 768 MB – 1.5 GB RAM sınırında kararlı çalışacak şekilde sıfırdan yazılmış hafif YouTube istemcisi:

- **Düşük Bellek Kullanımı (~31–58 MB Servis RAM'i):** Resmi uygulamadaki ağır Cobalt/WebGL arayüzü yerine sade kartlı 720p grid arayüzü. Video açıldığında arka plan kart görsellerini DOM'dan temizleyerek donanım kod çözücüye boş GPU/sistem belleği bırakır.
- **Reklamsız + SponsorBlock:** Reklamları atlar, video içi sponsor/intro/outro bölümlerini SponsorBlock API üzerinden otomatik geçer.
- **LG Donanım 1080p/720p Oynatma (Yerel Proxy + MPEG-DASH):** Video ve ses akışlarını birleştirmek için QtWebKit'in eski MSE motorunu zorlamak yerine, Node servisindeki yerleşik HTTP proxy (`maxSockets=32`, otomatik yeniden deneme + şeffaf `403` akış yenileme) üzerinden `sidx` atomlarını parse edip `SegmentList` `.mpd` manifesti üretir ve LG'ye özel `MPEG-DASH` `mediaOption` ile donanım dekoderine verir. Sorun çıkan durumlarda konum kaybetmeden akışı yeniler ve adım adım düşük DASH/MP4 kalitelerine geçer.
- **Google Hesabı Girişi:** `google.com/device` (TV OAuth) ile güvenli oturum açarak **Abonelikler**, **Ana Sayfa Önerileri** ve **Beğenilenler** akışınızı senkronize eder (`ytlite_auth.json` sadece TV içinde saklanır).

| Kumanda Tuşu (Gezinti) | İşlev |
| :--- | :--- |
| **Yön Tuşları + OK** | Kategori sekmeleri ve videolar arası gezinme / oynatma |
| **Sarı (`405`)** | Hızlı arama klavyesini aç/kapat |
| **Yeşil (`404`)** | Google hesabı giriş / hesap durumu penceresi |
| **Kırmızı (`403`)** | Seçili videoyu yerel favorilere ekle/çıkar |
| **BACK (`461`)** | 2 kez basıldığında temiz çıkış |

| Kumanda Tuşu (Video Oynarken) | İşlev |
| :--- | :--- |
| **OK / Play / Pause** | Oynat / Duraklat |
| **Sol / Sağ** | 10 saniye geri / ileri sar |
| **Yukarı** | Video bilgi çubuğunu (OSD) aç/kapat |
| **Aşağı** | İlgili/sıradaki videolar çekmecesini aç |
| **Sarı (`405`)** | SponsorBlock aç/kapat |
| **Mavi (`406`)** | Video çözünürlüğü değiştir (1080p / 720p / 480p / 360p) |
| **BACK (`461`)** | Videoyu kapatıp listeye dön |

---

## Meraklısı İçin Detaylı Teknik Mimari

### Sistem Betikleri (`system-scripts/`)
Betikler `/var/lib/webosbrew/init.d/` altına yüklenir ve sistem bölümlerine (`/usr`, `/etc`) kalıcı dokunmadan yalnızca çalışma zamanı (runtime) iyileştirmesi yapar:

| Dosya | Görev |
| :--- | :--- |
| `40-uydutv-priority` | `org.local.uydutv.service` (`nice -6`, `oom -450`), Uydu TV `QtWebProcess` (`nice -5`, `oom -400`), `org.local.ytlite.service` (`nice -4`, `oom -350`), YouTube Lite `QtWebProcess` (`nice -4`, `oom -300`), `tvservice` (`nice -5`, `oom -350`) ve `iepg` (`nice -1`, `oom -150`) süreçlerine öncelik verir; arka planda kalmış 64 MB üstü boş `QtWebProcess` süreçlerini temizler (`--watch` kilidi ile tek örnek çalışır). |
| `50-uydutv-elevate` | Her açılışta `elevate-service` + `ls-control scan-services` çalıştırarak `org.local.uydutv.service` ve `org.local.ytlite.service` servislerinin `luna://com.webos.service.tv.broadcast` gibi korumalı bus'lara erişimini korur. |
| `60-system-debloat` | Açılıştan 25 sn sonra telemetri/kullanılmayan servisleri (`rdxd`, `crashd`, `pushmanager`, `second-screen-gateway`, `miracast`, `dmr`, `alljoyn-daemon`, `sdx`, vb.) çalışma zamanında durdurur; arka plandaki ölü `browser`/`discovery`/`livetv` pencerelerini kapatır (ön planda aktifse dokunmaz!); `swappiness=60`, `vfs_cache_pressure=120`, `min_free_kbytes=16384` ayarlar ve tarayıcı geçici önbelleklerini temizler. |
| `70-uydutv-autostart` | TV soğuk açılışta stok Live TV'yi kapatıp yerine `org.local.uydutv` uygulamasını başlatır. Kullanıcı kumandadan zaten HDMI, Ayarlar veya YouTube'a geçmişse kesinlikle odak çalmaz. |

### Geri Alma / Kaldırma (Tamamen Güvenli)
Hiçbir sistem dosyası değiştirilmediği için her şeyi birkaç saniyede eski haline getirebilirsiniz:
```sh
# TV Telnet oturumunda:
rm -f /var/lib/webosbrew/init.d/40-uydutv-priority \
      /var/lib/webosbrew/init.d/50-uydutv-elevate \
      /var/lib/webosbrew/init.d/60-system-debloat \
      /var/lib/webosbrew/init.d/70-uydutv-autostart
luna-send -n 1 palm://com.webos.appInstallService/dev/remove '{"id":"org.local.uydutv","subscribe":false}'
luna-send -n 1 palm://com.webos.appInstallService/dev/remove '{"id":"org.local.ytlite","subscribe":false}'
```
Sonrasında TV'yi yeniden başlattığınızda cihaz fabrika çalışma zamanı davranışına döner.

### Eski webOS Platform Kısıtları (Geliştiriciler İçin Notlar)
- **JavaScript Motoru (Servis):** webOS 2.x üzerindeki Node.js **v0.10.x** sürümüdür. Yalnızca katı **ES5** yazın; `"use strict"` altında `if (...) { function foo() {} }` yasaktır, mutlaka `var foo = function () {}` kullanın ve `uncaughtException` + HTTP socket `error`/`EPIPE` olaylarını yakalayın.
- **Tarayıcı Motoru (UI):** **Qt5WebKit 5.2** (2014–2015 dönemi). CSS `var(--degisken)`, CSS Grid, flexbox `gap`, `fetch()`, `Promise` veya ES6 ok fonksiyonları desteklenmez. Layout için `inline-block` / `table`, API çağrıları için `PalmServiceBridge`, dinamik renklendirme için JS üzerinden doğrudan `element.style` güncellemeleri kullanın.

---

## Yaşadığımız Gerçek Sorunlar ve Çözümleri

Bu projeyi geliştirirken eski webOS cihazlarda karşılaştığımız tüm kritik hatalar ve kalıcı çözümleri:

### 1. İkinci Yeniden Başlatmada Root ve Her Şeyin Silinmesi!
- **Sorun:** Homebrew root yapıldıktan sonraki ilk yeniden başlatmada her şey çalışıyor, ancak **ikinci yeniden başlatmadan sonra** `/media/developer` tamamen temizleniyor ve tüm uygulamalar yok oluyordu.
- **Kök Neden:** TV'de **LG Developer Mode (`com.palmdts.devmode`)** uygulaması kurulu kaldığında `/etc/init/devmode.conf` ve `start-devmode.sh` devreye giriyor. Homebrew kendi root bayrağı için `/var/luna/preferences/devmode_enabled` yolunu kullanıyor; Developer Mode sunucu oturumu zaman aşımına/hataya düştüğünde `start-devmode.sh` bu bayrağı siliyor ve bir sonraki açılışta `rm -rf /media/developer` tetikleniyor! Ayrıca `Quick Start+` açıkken hızlı ardışık reboot atılması Failsafe sayacını tetikleyebiliyor.
- **Çözüm:**
  1. Homebrew root kurulduktan hemen sonra TV'den **Developer Mode uygulamasını tamamen kaldırın**.
  2. `Quick Start+` ayarını kapatın.
  3. İki yeniden başlatma arasında en az ~60 saniye bekleyin.

### 2. `Servis başlatılamadı: not permitted to send to com.webos.service.tv.broadcast` (webOS 2.x) veya `Denied method call "open" for category "/"` (webOS 3.5+)
- **Sorun:** IPK başarıyla yüklenmesine rağmen Uydu TV yayın hattını açarken webOS 2.x cihazlarda `not permitted to send to com.webos.service.tv.broadcast`, webOS 3.5+ cihazlarda (ör. LG `49SJ800V`) ise `Denied method call "open" for category "/"` yetki hatası veriyor.
- **Kök Neden:** `com.webos.service.tv.broadcast/open` LG tarafından korunan (privileged) bir sistem servisidir; rootsuz (Developer Mode) kurulumlarda bu servis dış uygulamalara kapalıdır. Rootlu sistemlerde ise `webos-service` varsayılan olarak sadece `com.palm.`, `com.lge.` ve `com.webos.` önekli servislerde özel bus (`privateHandle`) üzerinden gönderim yaptığı için ve/veya `elevate-service` henüz çalıştırılmadığı için `org.local.uydutv.service` reddedilir.
- **Çözüm (Rootlu TV gerektirir):**
  1. `service.js` başında `if (service.privateHandle) { service.sendingHandle = service.privateHandle; }` satırı zaten mevcuttur.
  2. Rootlu SSH/Telnet oturumunda `elevate-service` çalıştırılıp bus yenilenmelidir (bunu `uydu-tv/deploy.py` ve açılış betiği `50-uydutv-elevate` otomatik yapar; IPK'yı manuel yüklediyseniz el ile çalıştırın):
     ```sh
     /media/developer/apps/usr/palm/services/org.webosbrew.hbchannel.service/elevate-service org.local.uydutv.service
     ls-control scan-services
     pkill -f org.local.uydutv.service
     ```

### 3. Node.js Servisinin 5 Saniye Sonra Kapanması (`activityManager` Timeout)
- **Sorun:** Kanal değiştirme veya YouTube video proxy'si çalışırken Node servisi 5 saniye sonra kendiliğinden sonlanıyor, bağlantı kopuyordu.
- **Çözüm:** Abonelik (`keepAlive` / `watchState`) açıkken `service.activityManager.exitOnTimeout = false` yapılıp `_stopTimer()` çağrıldı; uygulama kapandığında ise bellek israfı olmaması için zamanlayıcı geri açıldı.

### 4. YouTube'da `MediaSource.addSourceBuffer` ile Siyah Ekran / `SIGABRT` Çökmesi
- **Sorun:** Standart DASH/MSE 1.0 oynatıcıları eski `QtWebProcess` üzerinde `SIGABRT` ile uygulamayı çökertiyordu.
- **Çözüm:** Tarayıcıdaki MSE motoru hiç kullanılmadı. Bunun yerine Node servisindeki yerel HTTP proxy video/ses akışlarının `sidx` indeksini okuyup **LG televizyonun yerel medya oynatıcısının beklediği** `type='application/dash+xml;mediaOption={"mediaTransportType":"MPEG-DASH"}'` uyumlu `SegmentList` `.mpd` manifestini üretir; hata veren durumlarda otomatik olarak düşük DASH kalitelerine veya mevcutsa MP4 formatına düşer.

### 5. TV Açılışında Stok Live TV'nin Tekrar Öne Çıkması (Boot Race Condition)
- **Sorun:** Açılışta Uydu TV başlatılsa bile webOS'un kendi `com.webos.app.livetv` uygulaması birkaç saniye sonra öne gelip Uydu TV'yi arkaya itiyordu.
- **Çözüm:** `70-uydutv-autostart` betiği açılışta ön plandaki uygulamayı izler (`getForegroundAppInfo`), yalnızca boş/`home`/`livetv` durumunda önce `livetv` uygulamasını kapatıp (`closeByAppId`) 1 sn sonra `org.local.uydutv` başlatır ve 3 sn sonra doğrular. Kullanıcı çoktan HDMI veya YouTube açtıysa müdahale etmeden çıkar.

### 6. Sihirli Kumanda (Magic Remote) İmleci Yüzünden İstemeden Kanal Değişmesi
- **Sorun:** Ekranda pembe imleç aktifken yön tuşuna basıldığında televizyon imleci gizlemek yerine hemen sonraki kanala atlıyordu.
- **Çözüm:** `cursorStateChange` olayı + `1536`/`1537` tuş kodları ve 450 ms'lik bir koruma penceresi (`CURSOR_DISMISS_GUARD_MS`) eklenerek imleç gizleme basışının kanal değiştirmesi engellendi.

### 7. YouTube 1–2 Dakika Sonra `"Bu video bu cihazda oynatılamadı"` Hatası & Bot Koruması
- **Sorun:** YouTube videoları ilk ~55–60 saniye sorunsuz oynuyor, ardından Google CDN (`googlevideo.com`) sonraki DASH segmentlerine ve `360p MP4` akışına `HTTP 403 Forbidden` döndürerek oynatımı kesiyordu. Ayrıca arama sonuçlarında playlist/kanal kartları karışabiliyordu.
- **Kök Neden:** `ANDROID_VR` istemci imzasından gelen akış URL'lerinin ilk ara bellek sonrası GVS PO Token doğrulamasına takılması ve Node v0.10'da varsayılan `maxSockets = 5` sınırının eşzamanlı parçalarda dar boğaz oluşturması.
- **Çözüm (v2.1.0):**
  1. Akış çözümleme birincil olarak şifresiz/PO-tokensız tam H.264+AAC DASH sunan `VISIONOS 1.02` + yedek `IOS_PRODUCER 0.147.945` istemcilerine geçirildi; her istek eşleşen `visitorData` + istemci `User-Agent` ile imzalandı.
  2. Node proxy `maxSockets = 32`, otomatik yeniden deneme ve olası `403` yanıtında akışı arka planda yenileyip (`resolvePlayerStreams`) tam kaldığı byte aralığından devam etme desteği eklendi.
  3. Oynatıcı tarafında `1080p -> 720p -> 480p -> 360p` DASH kademeli geçiş, kaldığı saniyeden akış yenileme ve düşük RAM için video açıkken arka plan kart DOM temizliği uygulandı.
  4. Aramada yalnızca videoları getiren `params: "EgIQAQ=="` filtresi korundu.

---

## Uyarılar ve Lisans
- Bu projedeki kodlar **LG 49UF8507-ZB (webOS 2.2.x)** üzerinde canlı olarak geliştirilip doğrulanmıştır; farklı LG webOS 2.x/3.x modellerinde tuş kodları veya `tv.broadcast` alanları küçük farklılıklar gösterebilir (sorun yaşarsanız `AI-PROMPT.md` ile kendi TV çıktınızı yapay zekaya inceletip kolayca uyarlayabilirsiniz).
- Tüm kullanım kullanıcı sorumluluğundadır. MIT Lisansı ile paylaşılmıştır — katkılar, issue'lar ve PR'lar açıktır.
