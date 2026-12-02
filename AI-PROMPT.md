# Yapay Zeka Asistanı Kurulum Promptu / AI Assistant Prompt

Repo adresi: `https://github.com/harbidenyazilim/webos-legacy-revival`

Aşağıdaki metni kopyalayıp kullandığınız yapay zeka asistanına (**Claude Code**, **Cursor**, **Antigravity**, **GitHub Copilot** veya terminal erişimli herhangi bir ajana) verin ve `<TV_IP_ADRESI_YAZIN>` kısmına kendi televizyonunuzun yerel ağ IP adresini yazın.

---

```text
Bu repodaki (https://github.com/harbidenyazilim/webos-legacy-revival) Uydu TV (v1.4.0), YouTube Lite (v2.1.0) ve sistem optimizasyon betiklerini kendi LG webOS televizyonuma güvenli şekilde kurmak istiyorum.

Televizyon bilgilerim:
- TV Yerel IP Adresi: <TV_IP_ADRESI_YAZIN> (ör. 192.168.1.50)
- Homebrew Channel kurulu mu?: <Evet / Kontrol et>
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
   - `free -m` ile bellek durumunu ve Uydu TV'nin `luna-send` ile kanal listesini okuyabildiğini doğrula.
4. Kurulum bittikten sonra bana:
   - YouTube Lite içinde Google hesabı bağlamak için Yeşil tuş (`google.com/device`),
   - Uydu TV içinde `LIST` (kanal arama/kategori), `BACK` (son 2 kanal arası geçiş), renkli kategori alt bilgisi ve `EXIT` (çıkış) kısayollarını özetle.

Önemli kısıtlar:
- Sistem bölümlerinde (`/usr`, `/etc`) kalıcı dosya silme; sadece `/var/lib/webosbrew/init.d/` içindeki geri alınabilir betikleri kullan.
- Bana sormadan TV'yi yeniden başlatma.
- Hata alırsan `README.md` içindeki "Yaşanan Sorunlar ve Çözümleri" bölümüne göre teşhis koy.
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
TV'de sadece YouTube Lite uygulamasını ve sistem bellek optimizasyonunu kurmak istiyorum; Uydu TV'yi ve boot autostart betiğini yükleme (`--no-autostart`).
```
