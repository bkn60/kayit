# Türkiye Seçim Simülasyonu — v11 (81 İl & 973 İlçe Deneme Sürümü)

Bu deneme sürümü, önceki tüm özellikleri (2023 Bazlı Kayıp-Paylaşım Swing, 2 Aşamalı Oy Dağıtım Grupları, Dirichlet Belirsizlik + IPF/RAS, İttifak Yönetimi, D'Hondt & 4 Aşamalı SPFA Milli Bakiye) korurken **tüm Türkiye (81 il · 973 ilçe)** ilçe haritası ve ilçe simülasyonu katmanını ekler.

## Yeni Özellikler (v11 Deneme)

1. **Çift Düzeyli Ana Harita (`81 İl` ↔ `973 İlçe (TR)`):**
   - Harita üst çubuğundan tek tıkla 81 İl haritası ile 973 İlçeli Türkiye Geneli haritası arasında geçiş yapılır.
   - 973 ilçe görünümünde 81 ilin dış sınırları üst katmanda net biçimde çizilir; fare tekerleği ve `+ / − / ↺` düğmeleriyle yakınlaştırma/kaydırma yapılabilir.
   - Haritanın altında 973 ilçe için ülke geneli parti birincilikleri ve el değiştiren ilçe özeti gösterilir.
2. **Tüm 81 İl İçin Seçili İl İlçe Haritası ve Verileri Paneli:**
   - Haritada veya 81 il tablosunda herhangi bir ile (veya 973 ilçe modunda bir ilçeye) tıklandığında o ilin yakınlaştırılabilir ilçe haritası, seçili ilçe detay tablosu ve ilçe-il IPF doğrulama tablosu açılır.
   - İstenirse üst çubuktaki **İlçe Paneli** kutucuğundan veya kartın sağ üstünden açılıp kapatılabilir.
3. **Gerçek 2023 İlçe Verileri (81 İl · 973 İlçe):**
   - Tüm ilçeler 14 Mayıs 2023 28. Dönem Milletvekili Genel Seçimi yurt içi ilçe sonuçlarıyla (geçerli oy ve oy oranları) çalışır.
   - Varsayılan partiler (AKP, CHP, MHP, İYİ, YSP/DEM, YRP, ZP, TİP, BBP) gerçek oy oranlarını alır; yalnız ittifaka verilen oylar ilçede ittifak üyelerine kendi oyları oranında dağıtılır. Kalan tüm oylar (bağımsızlar dahil) **Diğer** içindedir; eklenebilir partiler her ilçede **0,1** yer tutucu bazla başlar.
   - Kaynak: YSK açık veri ilçe agregesi, [Türkiye Seçim Tarihi Atlası](https://hamikumbasar.github.io/turkiye-secim-haritasi/) üzerinden (CC BY-SA 4.0). Asıl kaynaklar: YSK, TÜİK.
   - **📥 2023 Veri Yükle (CSV/JSON)** ve **📄 Şablon CSV** düğmeleriyle ilçe verileri tarayıcıdan değiştirilebilir.

## Çalıştırma

Klasör yapısını koruyarak (`index.html`, `css/style.css`, `js/*.js`) doğrudan tarayıcıda açabilir veya GitHub Pages'te ayrı bir dal/repo olarak yayınlayabilirsiniz.
