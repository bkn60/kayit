'use strict';

/*************************************************************************
 * 1. PARTİ TANIMLARI, ŞABLONLAR VE SABİTLER
 *************************************************************************/
const PARTIES = [
  // Varsayılan aktif (2023 bazlı) partiler
  { id: 'akp', name: 'Adalet ve Kalkınma Partisi', short: 'AKP', color: '#F59E0B', base: 35.62, defaultActive: true, isPlaceholder: false },
  { id: 'chp', name: 'YEP', short: 'YEP', color: '#E11D48', base: 25.35, defaultActive: true, isPlaceholder: false },
  { id: 'mhp', name: 'Milliyetçi Hareket Partisi', short: 'MHP', color: '#B91C1C', base: 10.07, defaultActive: true, isPlaceholder: false },
  { id: 'iyi', name: 'İYİ Parti', short: 'İYİ', color: '#0284C7', base: 9.69, defaultActive: true, isPlaceholder: false },
  { id: 'dem', name: 'DEM Parti (Yeşil Sol)', short: 'DEM', color: '#7E22CE', base: 8.82, defaultActive: true, isPlaceholder: false },
  { id: 'yrp', name: 'Yeniden Refah Partisi', short: 'YRP', color: '#059669', base: 2.80, defaultActive: true, isPlaceholder: false },
  { id: 'zp',  name: 'Zafer Partisi', short: 'ZP', color: '#334155', base: 2.23, defaultActive: true, isPlaceholder: false },
  { id: 'tip', name: 'Türkiye İşçi Partisi', short: 'TİP', color: '#DC2626', base: 1.76, defaultActive: true, isPlaceholder: false },
  { id: 'bbp', name: 'Büyük Birlik Partisi', short: 'BBP', color: '#991B1B', base: 0.97, defaultActive: true, isPlaceholder: false },

  // Eklenebilir yeni partiler (her il ve ilçede 0,1 yer tutucu baz; başlangıçta pasif / Diğer içinde)
  { id: 'chp_yeni', name: 'Cumhuriyet Halk Partisi', short: 'CHP', color: '#C8102E', base: 0.10, defaultActive: false, isPlaceholder: true },
  { id: 'hudap', name: 'HÜDA PAR', short: 'HÜDAP', color: '#15803D', base: 0.10, defaultActive: false, isPlaceholder: true },
  { id: 'dsp', name: 'Demokratik Sol Parti', short: 'DSP', color: '#0369A1', base: 0.10, defaultActive: false, isPlaceholder: true },
  { id: 'emep', name: 'Emek Partisi', short: 'EMEP', color: '#9F1239', base: 0.10, defaultActive: false, isPlaceholder: true },
  { id: 'sp', name: 'Saadet Partisi', short: 'SP', color: '#16A34A', base: 0.10, defaultActive: false, isPlaceholder: true },
  { id: 'btp', name: 'Bağımsız Türkiye Partisi', short: 'BTP', color: '#0EA5E9', base: 0.10, defaultActive: false, isPlaceholder: true },
  { id: 'sol', name: 'SOL Parti', short: 'SOL', color: '#EF4444', base: 0.10, defaultActive: false, isPlaceholder: true },
  { id: 'hkp', name: 'Halkın Kurtuluş Partisi', short: 'HKP', color: '#7F1D1D', base: 0.10, defaultActive: false, isPlaceholder: true },
  { id: 'tkp', name: 'Türkiye Komünist Partisi', short: 'TKP', color: '#BE123C', base: 0.10, defaultActive: false, isPlaceholder: true },
  { id: 'genc', name: 'Genç Parti', short: 'GENÇ', color: '#EA580C', base: 0.10, defaultActive: false, isPlaceholder: true },
  { id: 'mp', name: 'Memleket Partisi', short: 'MP', color: '#2563EB', base: 0.10, defaultActive: false, isPlaceholder: true },
  { id: 'ap', name: 'Adalet Partisi', short: 'AP', color: '#1D4ED8', base: 0.10, defaultActive: false, isPlaceholder: true },
  { id: 'deva', name: 'DEVA Partisi', short: 'DEVA', color: '#0891B2', base: 0.10, defaultActive: false, isPlaceholder: true },
  { id: 'gp', name: 'Gelecek Partisi', short: 'GP', color: '#10B981', base: 0.10, defaultActive: false, isPlaceholder: true },
  { id: 'dp', name: 'Demokrat Parti', short: 'DP', color: '#D97706', base: 0.10, defaultActive: false, isPlaceholder: true },
  { id: 'ldp', name: 'Liberal Demokrat Parti', short: 'LDP', color: '#06B6D4', base: 0.10, defaultActive: false, isPlaceholder: true },
  { id: 'hakpar', name: 'Hak ve Özgürlükler Partisi', short: 'HAKPAR', color: '#65A30D', base: 0.10, defaultActive: false, isPlaceholder: true },
  { id: 'anap', name: 'Anavatan Partisi', short: 'ANAP', color: '#CA8A04', base: 0.10, defaultActive: false, isPlaceholder: true },
  { id: 'dyp', name: 'Doğru Yol Partisi', short: 'DYP', color: '#92400E', base: 0.10, defaultActive: false, isPlaceholder: true },
  { id: 'ab', name: 'Adalet Birlik Partisi', short: 'AB', color: '#0D9488', base: 0.10, defaultActive: false, isPlaceholder: true },
  { id: 'millet', name: 'Millet Partisi', short: 'MİLLET', color: '#1E3A8A', base: 0.10, defaultActive: false, isPlaceholder: true },
  { id: 'my', name: 'Milli Yol Partisi', short: 'MY', color: '#B45309', base: 0.10, defaultActive: false, isPlaceholder: true },
  { id: 'vp', name: 'Vatan Partisi', short: 'VP', color: '#881337', base: 0.10, defaultActive: false, isPlaceholder: true },
  { id: 'tdp', name: 'Türkiye Değişim Partisi', short: 'TDP', color: '#3B82F6', base: 0.10, defaultActive: false, isPlaceholder: true },
  { id: 'b', name: 'B', short: 'B', color: '#6D28D9', base: 0.10, defaultActive: false, isPlaceholder: true },
  { id: 'a', name: 'A', short: 'A', color: '#4338CA', base: 0.10, defaultActive: false, isPlaceholder: true },
  { id: 'hdp', name: 'Halkların Demokratik Partisi', short: 'HDP', color: '#9333EA', base: 0.10, defaultActive: false, isPlaceholder: true },
  { id: 'kedi', name: 'KEDİ', short: 'KEDİ', color: '#F97316', base: 0.10, defaultActive: false, isPlaceholder: true },

  // Diğer / Bağımsızlar (her zaman aktif; pasif partiler bu havuzda sayılır)
  { id: 'diger', name: 'Diğer / Bağımsızlar', short: 'Diğer', color: '#94A3B8', base: 2.69, defaultActive: true, isPlaceholder: false, isDiger: true },
];

const PARTY_MAP = Object.fromEntries(PARTIES.map((p) => [p.id, p]));
const CORE_PARTIES = PARTIES.filter((p) => !p.isPlaceholder && p.id !== 'diger');
const PLACEHOLDER_PARTIES = PARTIES.filter((p) => p.isPlaceholder);
const DEFAULT_ACTIVE_PARTY_IDS = PARTIES.filter((p) => p.defaultActive).map((p) => p.id);

const SEAT_DOT_RADII = { sm: 2.8, md: 3.55, lg: 4.4 };

// İttifak renk paleti ve hazır 2023 ittifak şablonu
const ALLIANCE_COLORS = ['#D97706', '#E11D48', '#7E22CE', '#0284C7', '#059669', '#4F46E5', '#BE185D', '#334155'];

const ALLIANCE_PRESET_2023 = [
  { id: 'all_cumhur', name: 'Cumhur İttifakı', color: '#D97706', members: ['akp', 'mhp', 'yrp', 'bbp'] },
  { id: 'all_millet', name: 'Millet İttifakı', color: '#E11D48', members: ['chp', 'iyi'] },
  { id: 'all_emek', name: 'Emek ve Özgürlük', color: '#7E22CE', members: ['dem', 'tip'] },
];

// Oy Dağıtım Grupları (Bloklar) renk paleti ve hazır şablon
const VOTE_GROUP_COLORS = ['#0D9488', '#0284C7', '#7C3AED', '#059669', '#DB2777', '#EA580C', '#4F46E5', '#475569'];

const VOTE_GROUP_PRESET_BLOCKS = [
  { id: 'vg_muhafazakar', name: 'Muhafazakar Blok', color: '#0D9488', members: ['akp', 'yrp', 'bbp'] },
  { id: 'vg_milliyetci', name: 'Milliyetçi Blok', color: '#0284C7', members: ['mhp', 'iyi', 'zp'] },
  { id: 'vg_sol', name: 'Sol / Sosyal Demokrat', color: '#DB2777', members: ['chp', 'tip'] },
];


// Yoğun ve küçük komşu illerde daire kümelerinin üst üste binmesini azaltan hafif merkez kaydırmaları
const DOT_CENTROID_OFFSETS = {
  34: [0, -8],   // İstanbul
  41: [10, 3],   // Kocaeli
  77: [-8, 8],   // Yalova
  54: [8, 0],    // Sakarya
  81: [7, -5],   // Düzce
  79: [0, 8],    // Kilis
  80: [6, 3],    // Osmaniye
  69: [0, 4],    // Bayburt
  74: [-4, -4],  // Bartın
};

/*************************************************************************
 * 2. 81 İLİN 14 MAYIS 2023 VERİ SETİ (TOPLAM 600 MV)
 * Format: [id, name, region, mv, votes(bin), lat, lon, akp, chp, mhp, iyi, dem, yrp, zp, tip, bbp]
 * (diger = 100 - diğerlerinin toplamı)
 *************************************************************************/
const RAW_PROVINCES = [
  [1, 'Adana', 'Akdeniz', 15, 1378, 37.00, 35.32, 30.8, 28.6, 11.0, 10.7, 9.8, 1.8, 2.2, 2.0, 0.7],
  [2, 'Adıyaman', 'Güneydoğu Anadolu', 5, 318, 37.76, 38.28, 52.3, 18.8, 4.3, 1.6, 12.0, 4.8, 1.0, 0.4, 1.2],
  [3, 'Afyonkarahisar', 'Ege', 6, 466, 38.76, 30.54, 44.2, 18.8, 16.0, 12.2, 0.7, 2.9, 1.9, 0.3, 0.9],
  [4, 'Ağrı', 'Doğu Anadolu', 4, 224, 39.72, 43.05, 25.4, 11.2, 2.6, 1.7, 54.4, 1.5, 0.5, 0.2, 0.5],
  [5, 'Amasya', 'Karadeniz', 3, 226, 40.65, 35.83, 39.6, 29.7, 16.6, 7.1, 0.5, 2.4, 1.5, 0.4, 0.6],
  [6, 'Ankara', 'İç Anadolu', 36, 3788, 39.93, 32.86, 32.5, 30.6, 10.2, 12.8, 3.2, 2.6, 3.3, 1.4, 1.4],
  [7, 'Antalya', 'Akdeniz', 17, 1656, 36.88, 30.70, 29.1, 32.3, 10.0, 11.3, 4.9, 1.3, 2.6, 4.6, 0.7],
  [8, 'Artvin', 'Karadeniz', 2, 114, 41.18, 41.82, 37.1, 29.9, 9.7, 13.0, 1.2, 2.3, 1.3, 2.2, 0.6],
  [9, 'Aydın', 'Ege', 8, 766, 37.84, 27.84, 28.7, 35.6, 8.6, 12.9, 7.3, 0.9, 2.1, 1.5, 0.5],
  [10, 'Balıkesir', 'Marmara', 9, 868, 39.65, 27.89, 34.7, 31.5, 8.1, 14.6, 2.2, 2.0, 2.2, 1.4, 0.8],
  [11, 'Bilecik', 'Marmara', 2, 150, 40.14, 29.98, 37.2, 26.8, 10.3, 12.2, 2.7, 3.3, 2.1, 0.8, 2.0],
  [12, 'Bingöl', 'Doğu Anadolu', 3, 149, 38.88, 40.50, 39.0, 5.9, 13.5, 1.8, 24.3, 10.0, 0.8, 0.3, 0.8],
  [13, 'Bitlis', 'Doğu Anadolu', 3, 169, 38.40, 42.11, 37.5, 7.3, 3.9, 5.8, 40.0, 1.8, 0.6, 0.3, 0.5],
  [14, 'Bolu', 'Karadeniz', 3, 214, 40.73, 31.61, 37.0, 21.9, 23.3, 7.5, 1.1, 3.0, 2.4, 0.7, 0.7],
  [15, 'Burdur', 'Akdeniz', 3, 178, 37.72, 30.29, 36.6, 31.1, 14.0, 11.4, 0.8, 1.6, 1.6, 0.5, 0.6],
  [16, 'Bursa', 'Marmara', 20, 2116, 40.19, 29.06, 39.0, 24.4, 8.6, 11.9, 4.4, 3.5, 3.6, 1.2, 0.9],
  [17, 'Çanakkale', 'Marmara', 4, 387, 40.15, 26.41, 32.0, 35.5, 6.6, 16.4, 2.0, 1.3, 2.0, 1.5, 0.5],
  [18, 'Çankırı', 'İç Anadolu', 2, 124, 40.60, 33.61, 42.6, 7.8, 31.0, 11.1, 0.4, 2.7, 1.9, 0.3, 0.6],
  [19, 'Çorum', 'Karadeniz', 4, 352, 40.55, 34.95, 40.3, 30.8, 20.1, 1.7, 0.5, 2.7, 1.5, 0.3, 0.6],
  [20, 'Denizli', 'Ege', 7, 706, 37.77, 29.09, 33.9, 31.9, 8.4, 14.1, 2.7, 1.6, 2.5, 1.1, 1.0],
  [21, 'Diyarbakır', 'Güneydoğu Anadolu', 12, 916, 37.91, 40.24, 23.2, 8.2, 1.5, 2.3, 60.8, 1.5, 0.5, 0.4, 0.4],
  [22, 'Edirne', 'Marmara', 4, 282, 41.68, 26.56, 23.7, 39.5, 7.8, 20.5, 2.0, 0.9, 1.8, 1.5, 0.4],
  [23, 'Elazığ', 'Doğu Anadolu', 5, 358, 38.67, 39.22, 40.4, 20.7, 11.5, 2.4, 7.2, 3.6, 1.2, 0.3, 1.1],
  [24, 'Erzincan', 'Doğu Anadolu', 2, 152, 39.75, 39.49, 38.6, 36.1, 19.6, 0.8, 1.0, 1.4, 0.9, 0.2, 0.4],
  [25, 'Erzurum', 'Doğu Anadolu', 6, 434, 39.90, 41.27, 43.3, 7.0, 16.7, 9.5, 9.9, 4.9, 2.2, 0.3, 2.1],
  [26, 'Eskişehir', 'İç Anadolu', 6, 616, 39.78, 30.52, 33.2, 34.0, 7.3, 13.8, 2.1, 1.7, 3.0, 1.6, 1.3],
  [27, 'Gaziantep', 'Güneydoğu Anadolu', 14, 1179, 37.07, 37.38, 44.9, 20.3, 9.7, 5.4, 9.1, 4.1, 3.2, 0.7, 0.8],
  [28, 'Giresun', 'Karadeniz', 4, 306, 40.91, 38.39, 43.1, 20.7, 15.6, 12.7, 0.5, 2.7, 1.5, 0.5, 0.7],
  [29, 'Gümüşhane', 'Karadeniz', 2, 81, 40.46, 39.48, 47.7, 6.2, 26.2, 12.4, 0.4, 3.5, 1.5, 0.2, 0.6],
  [30, 'Hakkari', 'Doğu Anadolu', 3, 146, 37.57, 43.74, 20.5, 7.2, 3.0, 1.1, 62.3, 1.2, 0.6, 0.3, 0.5],
  [31, 'Hatay', 'Akdeniz', 11, 882, 36.20, 36.16, 33.9, 28.4, 12.2, 8.0, 3.3, 1.9, 1.4, 8.6, 0.6],
  [32, 'Isparta', 'Akdeniz', 4, 290, 37.76, 30.55, 32.7, 22.2, 20.4, 16.4, 1.0, 2.1, 2.2, 0.5, 0.7],
  [33, 'Mersin', 'Akdeniz', 13, 1222, 36.81, 34.64, 25.0, 30.9, 12.0, 11.9, 13.3, 0.9, 2.0, 1.9, 0.5],
  [34, 'İstanbul', 'Marmara', 98, 10290, 41.01, 28.98, 36.1, 28.3, 6.2, 8.1, 8.2, 3.3, 2.8, 4.0, 0.8],
  [35, 'İzmir', 'Ege', 28, 3042, 38.42, 27.14, 25.3, 40.9, 5.4, 11.4, 7.6, 0.9, 2.3, 3.6, 0.4],
  [36, 'Kars', 'Doğu Anadolu', 3, 149, 40.60, 43.10, 26.1, 16.6, 9.7, 15.0, 28.2, 1.4, 0.8, 0.3, 0.4],
  [37, 'Kastamonu', 'Karadeniz', 3, 251, 41.38, 33.78, 45.5, 21.8, 15.0, 7.6, 0.4, 4.2, 2.1, 0.3, 0.7],
  [38, 'Kayseri', 'İç Anadolu', 10, 916, 38.73, 35.49, 40.7, 17.2, 19.0, 10.0, 1.3, 3.6, 3.3, 0.4, 2.3],
  [39, 'Kırklareli', 'Marmara', 3, 258, 41.73, 27.22, 24.9, 45.4, 4.8, 15.6, 1.9, 0.9, 1.7, 2.4, 0.4],
  [40, 'Kırşehir', 'İç Anadolu', 2, 153, 39.15, 34.16, 38.9, 29.2, 14.8, 7.4, 2.9, 2.1, 2.0, 0.4, 0.6],
  [41, 'Kocaeli', 'Marmara', 14, 1384, 40.77, 29.92, 39.7, 24.0, 8.4, 9.5, 5.8, 5.7, 3.1, 1.3, 0.9],
  [42, 'Konya', 'İç Anadolu', 15, 1445, 37.87, 32.48, 48.0, 13.7, 14.3, 8.7, 2.8, 5.1, 2.8, 0.4, 1.9],
  [43, 'Kütahya', 'Ege', 5, 395, 39.42, 29.98, 46.7, 16.7, 12.9, 10.6, 0.5, 7.3, 2.2, 0.3, 0.8],
  [44, 'Malatya', 'Doğu Anadolu', 6, 428, 38.35, 38.31, 45.2, 21.6, 12.9, 3.9, 3.2, 9.4, 1.1, 0.3, 0.8],
  [45, 'Manisa', 'Ege', 10, 992, 38.61, 27.43, 31.8, 29.5, 14.1, 11.1, 5.9, 1.6, 2.2, 0.9, 0.7],
  [46, 'Kahramanmaraş', 'Akdeniz', 8, 634, 37.58, 36.94, 47.7, 16.3, 16.2, 7.1, 1.5, 5.5, 1.7, 0.4, 1.7],
  [47, 'Mardin', 'Güneydoğu Anadolu', 6, 444, 37.31, 40.73, 25.2, 7.1, 3.4, 1.2, 54.8, 1.2, 0.6, 0.3, 0.4],
  [48, 'Muğla', 'Ege', 7, 706, 37.21, 28.36, 24.5, 37.6, 6.2, 17.0, 3.5, 0.8, 1.8, 5.7, 0.4],
  [49, 'Muş', 'Doğu Anadolu', 3, 189, 38.73, 41.49, 21.3, 5.5, 16.6, 1.9, 50.4, 1.4, 0.5, 0.2, 0.4],
  [50, 'Nevşehir', 'İç Anadolu', 3, 204, 38.62, 34.71, 39.4, 17.4, 20.3, 15.8, 0.7, 2.3, 1.6, 0.3, 0.7],
  [51, 'Niğde', 'İç Anadolu', 3, 232, 37.97, 34.68, 34.1, 24.1, 22.3, 12.2, 0.7, 2.0, 2.0, 0.4, 0.7],
  [52, 'Ordu', 'Karadeniz', 6, 514, 40.98, 37.88, 45.2, 24.3, 12.7, 9.8, 0.4, 2.4, 1.5, 0.5, 0.7],
  [53, 'Rize', 'Karadeniz', 3, 234, 41.02, 40.52, 53.5, 21.5, 13.0, 1.7, 0.4, 5.1, 1.4, 0.4, 0.7],
  [54, 'Sakarya', 'Marmara', 8, 712, 40.78, 30.40, 47.4, 16.4, 12.0, 10.9, 1.8, 4.9, 2.7, 0.7, 1.1],
  [55, 'Samsun', 'Karadeniz', 9, 898, 41.29, 36.33, 42.5, 19.8, 14.3, 12.1, 0.6, 4.0, 2.2, 0.7, 1.3],
  [56, 'Siirt', 'Güneydoğu Anadolu', 3, 169, 37.93, 41.94, 36.0, 7.6, 4.1, 1.5, 46.8, 1.2, 0.6, 0.2, 0.4],
  [57, 'Sinop', 'Karadeniz', 2, 148, 42.03, 35.15, 42.7, 25.6, 9.3, 9.5, 0.5, 2.3, 1.6, 0.6, 1.6],
  [58, 'Sivas', 'İç Anadolu', 5, 416, 39.75, 37.02, 40.6, 16.4, 18.0, 7.3, 0.6, 3.0, 1.8, 0.3, 10.0],
  [59, 'Tekirdağ', 'Marmara', 8, 760, 40.98, 27.51, 30.8, 36.3, 6.4, 11.2, 6.3, 1.7, 2.6, 2.1, 0.6],
  [60, 'Tokat', 'Karadeniz', 5, 401, 40.31, 36.55, 37.4, 20.6, 22.1, 11.0, 0.5, 2.6, 1.4, 0.4, 2.2],
  [61, 'Trabzon', 'Karadeniz', 6, 542, 41.00, 39.72, 47.8, 18.0, 10.9, 12.1, 0.5, 4.5, 1.8, 0.5, 1.3],
  [62, 'Tunceli', 'Doğu Anadolu', 1, 56, 39.11, 39.55, 13.2, 31.8, 5.6, 2.2, 42.8, 0.5, 0.5, 1.5, 0.3],
  [63, 'Şanlıurfa', 'Güneydoğu Anadolu', 14, 1018, 37.16, 38.79, 43.0, 8.1, 9.4, 4.6, 24.8, 2.9, 0.8, 0.3, 0.6],
  [64, 'Uşak', 'Ege', 3, 250, 38.68, 29.41, 36.0, 29.0, 9.3, 17.5, 1.5, 1.5, 2.0, 0.6, 0.7],
  [65, 'Van', 'Doğu Anadolu', 8, 558, 38.50, 43.38, 26.1, 8.7, 5.1, 1.6, 52.8, 3.1, 0.6, 0.3, 0.5],
  [66, 'Yozgat', 'İç Anadolu', 4, 263, 39.82, 34.81, 43.5, 1.8, 23.1, 22.9, 0.5, 4.4, 1.5, 0.2, 0.8],
  [67, 'Zonguldak', 'Karadeniz', 5, 401, 41.45, 31.79, 40.0, 32.1, 8.4, 10.0, 0.6, 2.5, 1.9, 0.8, 0.7],
  [68, 'Aksaray', 'İç Anadolu', 4, 264, 38.37, 34.03, 44.1, 1.6, 21.0, 24.7, 0.9, 3.0, 2.0, 0.3, 0.8],
  [69, 'Bayburt', 'Karadeniz', 1, 51, 40.26, 40.22, 59.8, 1.5, 16.5, 16.0, 0.4, 2.8, 1.2, 0.2, 0.6],
  [70, 'Karaman', 'İç Anadolu', 3, 168, 37.18, 33.22, 41.2, 19.3, 18.1, 11.0, 0.8, 3.1, 2.1, 0.4, 1.1],
  [71, 'Kırıkkale', 'İç Anadolu', 3, 183, 39.85, 33.51, 35.7, 26.6, 21.2, 10.2, 0.6, 2.2, 1.8, 0.3, 0.6],
  [72, 'Batman', 'Güneydoğu Anadolu', 5, 326, 37.89, 41.13, 29.4, 8.6, 1.5, 1.2, 56.1, 1.0, 0.5, 0.3, 0.3],
  [73, 'Şırnak', 'Güneydoğu Anadolu', 4, 260, 37.52, 42.46, 21.4, 8.6, 2.5, 1.2, 62.6, 0.7, 0.7, 0.2, 0.4],
  [74, 'Bartın', 'Karadeniz', 2, 134, 41.63, 32.34, 36.6, 31.3, 23.6, 1.4, 0.5, 2.1, 1.6, 0.5, 0.5],
  [75, 'Ardahan', 'Doğu Anadolu', 2, 56, 41.11, 42.70, 34.7, 29.8, 3.3, 4.9, 21.4, 1.0, 0.9, 0.3, 0.4],
  [76, 'Iğdır', 'Doğu Anadolu', 2, 106, 39.92, 44.04, 35.3, 6.5, 4.7, 6.6, 43.6, 0.7, 0.8, 0.2, 0.3],
  [77, 'Yalova', 'Marmara', 3, 184, 40.66, 29.28, 34.4, 28.8, 11.4, 9.5, 5.7, 2.6, 2.9, 1.7, 0.8],
  [78, 'Karabük', 'Karadeniz', 3, 161, 41.20, 32.63, 37.7, 21.9, 16.0, 9.8, 0.5, 8.4, 2.4, 0.5, 0.8],
  [79, 'Kilis', 'Güneydoğu Anadolu', 2, 85, 36.72, 37.12, 39.7, 20.1, 26.8, 5.7, 0.9, 2.7, 1.7, 0.3, 0.6],
  [80, 'Osmaniye', 'Akdeniz', 4, 322, 37.07, 36.25, 33.1, 17.3, 28.4, 12.6, 2.3, 2.0, 1.8, 0.4, 0.7],
  [81, 'Düzce', 'Karadeniz', 3, 268, 40.84, 31.16, 49.6, 22.6, 16.2, 1.8, 1.1, 3.9, 2.1, 0.5, 0.8],
];

// 81 il objelerini oluştur ve gerçek 2023 ulusal ağırlıklı ortalamaları hesapla
const PROVINCES = RAW_PROVINCES.map((row) => {
  const [id, name, region, mv, votesK, lat, lon, akp, chp, mhp, iyi, dem, yrp, zp, tip, bbp] = row;
  const sumKnown = akp + chp + mhp + iyi + dem + yrp + zp + tip + bbp;
  const diger = Math.max(0.2, Number((100 - sumKnown).toFixed(2)));
  const total = sumKnown + diger;
  const scale = 100 / total;
  const base = {
    akp: Number((akp * scale).toFixed(2)),
    chp: Number((chp * scale).toFixed(2)),
    mhp: Number((mhp * scale).toFixed(2)),
    iyi: Number((iyi * scale).toFixed(2)),
    dem: Number((dem * scale).toFixed(2)),
    yrp: Number((yrp * scale).toFixed(2)),
    zp:  Number((zp  * scale).toFixed(2)),
    tip: Number((tip * scale).toFixed(2)),
    bbp: Number((bbp * scale).toFixed(2)),
    diger: Number((diger * scale).toFixed(2)),
  };
  for (const pp of PLACEHOLDER_PARTIES) {
    base[pp.id] = 0.1;
  }
  return {
    id,
    plate: String(id).padStart(2, '0'),
    name,
    region,
    mv,
    votes: votesK * 1000,
    lat,
    lon,
    base,
  };
});

const PROVINCE_MAP = Object.fromEntries(PROVINCES.map((p) => [p.id, p]));

// 81 ilin seçmen ağırlıklı gerçek baz oranlarını PARTIES.base üzerine senkronize et (tam tutarlılık için)
(function syncNationalBases() {
  const totalVotes = PROVINCES.reduce((acc, pr) => acc + pr.votes, 0);
  for (const p of PARTIES) {
    if (p.isPlaceholder) {
      p.base = 0.1;
      continue;
    }
    const sumV = PROVINCES.reduce((acc, pr) => acc + ((pr.base[p.id] || 0) / 100) * pr.votes, 0);
    p.base = Number(((sumV / totalVotes) * 100).toFixed(2));
  }
  // Varsayılan aktif (çekirdek + Diğer) toplamını tam 100.00 yap
  const sumCoreAndDiger = PARTIES.filter((p) => !p.isPlaceholder).reduce((a, p) => a + p.base, 0);
  PARTY_MAP.diger.base = Number((PARTY_MAP.diger.base + (100 - sumCoreAndDiger)).toFixed(2));
})();

// Hazır senaryo oy hedefleri (pasif yer tutucu partiler 0 başlar, aktif edildikçe 0.1 ile girer)
const PRESETS = {
  base2023: Object.fromEntries(PARTIES.map((p) => [p.id, p.defaultActive ? p.base : 0])),
  chpLead: { ...Object.fromEntries(PARTIES.map((p) => [p.id, 0])), akp: 30.0, chp: 34.0, mhp: 8.5, iyi: 5.5, dem: 9.0, yrp: 5.0, zp: 3.5, tip: 1.5, bbp: 0.8, diger: 2.2 },
  neckAndNeck: { ...Object.fromEntries(PARTIES.map((p) => [p.id, 0])), akp: 31.5, chp: 31.5, mhp: 9.0, iyi: 6.5, dem: 8.8, yrp: 4.5, zp: 3.2, tip: 1.8, bbp: 0.9, diger: 2.3 },
  akpStrong: { ...Object.fromEntries(PARTIES.map((p) => [p.id, 0])), akp: 39.0, chp: 24.5, mhp: 10.5, iyi: 6.5, dem: 8.5, yrp: 3.5, zp: 2.5, tip: 1.5, bbp: 1.0, diger: 2.5 },
};


/*************************************************************************
 * 2B. ÇOKLU SEÇİM BÖLGELİ İLLER (2023 YSK GERÇEK SEÇİM ÇEVRELERİ · 600 MV)
 * - İstanbul (34): 1. Bölge (35 MV), 2. Bölge (27 MV), 3. Bölge (36 MV) = 98 MV
 * - Ankara (6):    1. Bölge (13 MV), 2. Bölge (11 MV), 3. Bölge (12 MV) = 36 MV
 * - İzmir (35):    1. Bölge (14 MV), 2. Bölge (14 MV)                   = 28 MV
 * - Bursa (16):    1. Bölge (10 MV), 2. Bölge (10 MV)                   = 20 MV
 * (Diğer 77 il tek seçim çevresi = toplam 87 seçim çevresi, 600 MV)
 *************************************************************************/
const ELECTORAL_REGIONS = {
  34: [
    {
      id: '34-1',
      provId: 34,
      regionNo: 1,
      name: 'İstanbul 1. Bölge',
      shortName: '1. Bölge',
      mv: 35,
      districtIds: [
        '34-adalar', '34-ataşehir', '34-beykoz', '34-çekmeköy', '34-kadıköy',
        '34-kartal', '34-maltepe', '34-pendik', '34-sancaktepe', '34-sultanbeyli',
        '34-şile', '34-tuzla', '34-ümraniye', '34-üsküdar',
      ],
    },
    {
      id: '34-2',
      provId: 34,
      regionNo: 2,
      name: 'İstanbul 2. Bölge',
      shortName: '2. Bölge',
      mv: 27,
      districtIds: [
        '34-bayrampaşa', '34-beşiktaş', '34-beyoğlu', '34-esenler', '34-eyüpsultan',
        '34-fatih', '34-gaziosmanpaşa', '34-kağıthane', '34-sarıyer', '34-sultangazi',
        '34-şişli', '34-zeytinburnu',
      ],
    },
    {
      id: '34-3',
      provId: 34,
      regionNo: 3,
      name: 'İstanbul 3. Bölge',
      shortName: '3. Bölge',
      mv: 36,
      districtIds: [
        '34-arnavutköy', '34-avcılar', '34-bağcılar', '34-bahçelievler', '34-bakırköy',
        '34-başakşehir', '34-beylikdüzü', '34-büyükçekmece', '34-çatalca', '34-esenyurt',
        '34-güngören', '34-küçükçekmece', '34-silivri',
      ],
    },
  ],
  6: [
    {
      id: '06-1',
      provId: 6,
      regionNo: 1,
      name: 'Ankara 1. Bölge',
      shortName: '1. Bölge',
      mv: 13,
      districtIds: [
        '06-bala', '06-çankaya', '06-elmadağ', '06-evren', '06-gölbaşı',
        '06-haymana', '06-mamak', '06-polatlı', '06-şereflikoçhisar',
      ],
    },
    {
      id: '06-2',
      provId: 6,
      regionNo: 2,
      name: 'Ankara 2. Bölge',
      shortName: '2. Bölge',
      mv: 11,
      districtIds: [
        '06-akyurt', '06-altındağ', '06-çamlıdere', '06-çubuk', '06-güdül',
        '06-kahramankazan', '06-kalecik', '06-keçiören', '06-kızılcahamam', '06-pursaklar',
      ],
    },
    {
      id: '06-3',
      provId: 6,
      regionNo: 3,
      name: 'Ankara 3. Bölge',
      shortName: '3. Bölge',
      mv: 12,
      districtIds: [
        '06-ayaş', '06-beypazarı', '06-etimesgut', '06-nallıhan', '06-sincan', '06-yenimahalle',
      ],
    },
  ],
  35: [
    {
      id: '35-1',
      provId: 35,
      regionNo: 1,
      name: 'İzmir 1. Bölge',
      shortName: '1. Bölge',
      mv: 14,
      districtIds: [
        '35-balçova', '35-buca', '35-çeşme', '35-gaziemir', '35-güzelbahçe',
        '35-karabağlar', '35-karaburun', '35-konak', '35-menderes', '35-narlıdere',
        '35-seferihisar', '35-selçuk', '35-torbalı', '35-urla',
      ],
    },
    {
      id: '35-2',
      provId: 35,
      regionNo: 2,
      name: 'İzmir 2. Bölge',
      shortName: '2. Bölge',
      mv: 14,
      districtIds: [
        '35-aliağa', '35-bayındır', '35-bayraklı', '35-bergama', '35-beydağ',
        '35-bornova', '35-çiğli', '35-dikili', '35-foça', '35-karşıyaka',
        '35-kemalpaşa', '35-kınık', '35-kiraz', '35-menemen', '35-ödemiş', '35-tire',
      ],
    },
  ],
  16: [
    {
      id: '16-1',
      provId: 16,
      regionNo: 1,
      name: 'Bursa 1. Bölge',
      shortName: '1. Bölge',
      mv: 10,
      districtIds: [
        '16-büyükorhan', '16-karacabey', '16-mustafakemalpaşa', '16-nilüfer',
        '16-orhaneli', '16-osmangazi',
      ],
    },
    {
      id: '16-2',
      provId: 16,
      regionNo: 2,
      name: 'Bursa 2. Bölge',
      shortName: '2. Bölge',
      mv: 10,
      districtIds: [
        '16-gemlik', '16-gürsu', '16-harmancık', '16-inegöl', '16-iznik',
        '16-keles', '16-kestel', '16-mudanya', '16-orhangazi', '16-yenişehir', '16-yıldırım',
      ],
    },
  ],
};

const ELECTORAL_REGION_BY_ID = {};
const DISTRICT_TO_ELECTORAL_REGION = {};

(function buildElectoralRegionIndices() {
  for (const provKey of Object.keys(ELECTORAL_REGIONS)) {
    for (const reg of ELECTORAL_REGIONS[provKey]) {
      ELECTORAL_REGION_BY_ID[reg.id] = reg;
      for (const did of reg.districtIds) {
        DISTRICT_TO_ELECTORAL_REGION[did] = reg;
      }
    }
  }
})();

function getProvinceElectoralRegions(provId) {
  return ELECTORAL_REGIONS[Number(provId)] || null;
}
