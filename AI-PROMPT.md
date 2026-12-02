# Yapay Zeka Asistanı Kurulum Promptu / AI Assistant Prompt

Repo adresi: `https://github.com/harbidenyazilim/webos-legacy-revival`

Televizyonunuzda **root şartı yoktur**. İhtiyacınıza göre aşağıdaki iki seçenekten uygun olanı kopyalayıp kullandığınız yapay zeka asistanına (**Claude Code**, **Cursor**, **Antigravity**, **GitHub Copilot** veya terminal erişimli herhangi bir ajana) verin:

- **Seçenek 1 (Rootsuz Kurulum):** Yalnızca **YouTube Lite** ve **Uydu TV** uygulamalarını LG Developer Mode + webOS Dev Manager / `ares-install` ile kurar.
- **Seçenek 2 (Rootlu Kurulum — İsteğe Bağlı):** Uygulamalara ek olarak **Homebrew Channel** üzerinden sistem **RAM iyileştirmeleri**, arka plan gereksiz servis durdurma (`60-system-debloat`), süreç önceliklendirme (`40-uydutv-priority`), açılışta Uydu TV (`70-uydutv-autostart`) ve servis yetki yükseltme (`50-uydutv-elevate`) kurar.

---

## Seçenek 1: Rootsuz Kurulum Promptu (Developer Mode — Root Gerekmez)

```text
Bu repodaki (https://github.com/harbidenyazilim/webos-legacy-revival) YouTube Lite (v2.1.0) ve Uydu TV (v1.4.0) uygulamalarını ROOT OLMADAN kendi LG webOS televizyonuma kurmak istiyorum.

Televizyon bilgilerim:
- TV Yerel IP Adresi: <TV_IP_ADRESI_YAZIN> (ör. 192.168.1.50)
- TV'de LG Developer Mode açık mı?: <Evet / Nasıl açacağımı anlat>

Lütfen şu kurallara uyarak adım adım ilerle:
1. TV'yi rootlamaya veya sistem betiklerini (`system-scripts/`) yüklemeye çalışMA — root gerektirmeyen `.ipk` kurulumunu kullan.
2. Rootsuz kullanımda TV'deki Developer Mode uygulamasını KESİNLİKLE SİLMEMEM gerektiğini unutma.
3. Bilgisayarımda `ares-install` veya `webOS Dev Manager` CLI/aracı varsa onunla, yoksa bana adım adım webOS Dev Manager üzerinden şu iki hazır IPK dosyasını yüklememe rehberlik et (veya istersem `build.py` ile yeniden derle):
   - `youtube-lite/org.local.ytlite_2.1.0_all.ipk`
   - `uydu-tv/org.local.uydutv_1.4.0_all.ipk`
4. Kurulum sonrası:
   - YouTube Lite içinde Google hesabı bağlamak için Yeşil tuş (`google.com/device`),
   - Uydu TV içinde `LIST`, `BACK` (son 2 kanal arası geçiş), `INFO` ve `EXIT` kısayollarını özetle.
   - Eğer Uydu TV açılırken `not permitted to send to com.webos.service.tv.broadcast` yetki hatası verirse, bunun bazı webOS sürümlerinde yalnızca rootlu servis yükseltme (`elevate-service`) ile çözüldüğünü açıkça belirt.
```

---

## Seçenek 2: Rootlu Kurulum Promptu (Homebrew Channel + RAM ve Sistem İyileştirmeleri)

```text
Bu repodaki (https://github.com/harbidenyazilim/webos-legacy-revival) Uydu TV (v1.4.0), YouTube Lite (v2.1.0) ve rootlu RAM/sistem optimizasyon betiklerini (`system-scripts/`) kendi rootlu LG webOS televizyonuma güvenli şekilde kurmak istiyorum.

Televizyon bilgilerim:
- TV Yerel IP Adresi: <TV_IP_ADRESI_YAZIN> (ör. 192.168.1.50)
- Homebrew Channel (root + Telnet) kurulu mu?: <Evet / Kontrol et>
- Root sonrası Developer Mode uygulaması kaldırıldı mı?: <Emin değilim, kontrol et>

Lütfen şu kurallara uyarak adım adım ilerle:
1. Önce `system-scripts/tv_shell.py` veya Python ile Telnet (port 23) üzerinden TV'ye bağlan ve şunları kontrol et (değişiklik yapmadan sadece oku):
   - webOS sürümü, boş RAM (`free -m`), çalışan süreçler ve `/var/lib/webosbrew/init.d` klasörü var mı?
   - `com.palmdts.devmode` (LG Developer Mode) hala kurulu mu? EĞER KURULUYSA ve root aktifse, ikinci yeniden başlatmada `/media/developer` klasörünün silinmemesi için beni uyar ve onayım olmadan işlem yapma.
   - TV'de `Quick Start+` kapalı mı kontrol et/hatırlat.
2. Her şey uygunsa sırasıyla şunları çalıştır:
   - `python uydu-tv/deploy.py --host <TV_IP>` (veya önceden üretilmiş `org.local.uydutv_1.4.0_all.ipk` paketini kur)
   - `python youtube-lite/deploy.py --host <TV_IP>`
   - `python system-scripts/install.py --host <TV_IP>` (TV başlangıcında Uydu TV otomatik açılmasını istemezsem `--no-autostart` eklemeden önce bana sor)
3. Kurulum sonrası doğrulamaları yap:
   - `org.local.uydutv.service` ve `org.local.ytlite.service` Luna bus üzerinde yetkili (elevated) çalışıyor mu?
   - `/var/lib/webosbrew/init.d/` altındaki betikler LF satır sonuna sahip ve `chmod 755` + `sh -n` hatasız mı?
   - `free -m` ile bellek iyileştirmesini (kullanılabilir RAM ve 0 swap) ve Uydu TV'nin `luna-send` ile kanal listesini okuyabildiğini doğrula.
4. Kurulum bittikten sonra bana:
   - YouTube Lite içinde Google hesabı bağlamak için Yeşil tuş (`google.com/device`),
   - Uydu TV içinde `LIST` (kanal arama/kategori), `BACK` (son 2 kanal arası geçiş), renkli kategori alt bilgisi ve `EXIT` (çıkış) kısayollarını özetle.

Önemli kısıtlar:
- Sistem bölümlerinde (`/usr`, `/etc`) kalıcı dosya silme; sadece `/var/lib/webosbrew/init.d/` içindeki geri alınabilir betikleri kullan.
- Bana sormadan TV'yi yeniden başlatma.
- Hata alırsan `README.md` içindeki "Yaşadığımız Gerçek Sorunlar ve Çözümleri" bölümüne göre teşhis koy.
```

---

## İsteğe Bağlı Özelleştirme Promptları

Kurulumdan sonra repodaki kodu kendi TV'nize veya ülkenize göre uyarlamak isterseniz şu ek promptları da verebilirsiniz:

### 1. Kanal Sıralamasını / Kategorileri Kendi Ülkene Göre Değiştirme
```text
`uydu-tv/app/app.js` içindeki `POPULAR_KEYS` ve `CAT_THEMES` / kategori eşleştirme kurallarını incele.
Kendi TV kanal listemi bozmadan popüler kanalları şu sıraya göre başa alacak şekilde güncelle, `build.py` ile paketle ve TV'ye yeniden kur:
1. <Kanal 1>
2. <Kanal 2>
...
```

### 2. Sadece YouTube Lite veya Sadece Uydu TV Kurma
```text
TV'de sadece YouTube Lite uygulamasını (rootsuzsa sadece .ipk; rootluysa sistem bellek optimizasyonu ile birlikte) kurmak istiyorum; Uydu TV'yi ve boot autostart betiğini yükleme (`--no-autostart`).
```
