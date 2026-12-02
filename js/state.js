'use strict';

/*************************************************************************
 * 3. UYGULAMA DURUMU (STATE)
 *************************************************************************/
// Varsayılan parti renklerini sıfırlama için sakla
const DEFAULT_PARTY_COLORS = Object.fromEntries(PARTIES.map((p) => [p.id, p.color]));

// Başlangıç Cumhurbaşkanlığı şablonu (js/presidential.js tarafından sağlanır)
const INITIAL_PRES_DATA =
  typeof clonePresidentialPreset === 'function'
    ? clonePresidentialPreset('preset2023')
    : { candidates: [], transfers: {}, nextCandSeq: 1 };

const state = {
  mainTab: 'studio', // 'studio' (Simülasyon Stüdyosu) | 'broadcast' (Seçim Gecesi Yayını)
  electionView: 'parliament', // Harita & detay görünümü: 'parliament' | 'presidential'
  presCandidates: INITIAL_PRES_DATA.candidates,
  presTransfers: INITIAL_PRES_DATA.transfers,
  nextPresCandSeq: INITIAL_PRES_DATA.nextCandSeq,
  presStudioOpen: false,      // CB aday & parti->aday dağıtım matrisi isteğe bağlı açılır/kapanır
  presRoundView: 1,           // 1 (1. Tur harita/tablo) | 2 (2. Tur harita/tablo)
  presRunoffShares: {},       // pairKey -> { [candId]: pctToCanonicalFirst }
  presRunoffOpen: false,      // CB 2. tur dağıtım matrisi isteğe bağlı açılır/kapanır
  presMapMode: 'winner',      // 'winner' | 'candidate'
  presMapCandId: INITIAL_PRES_DATA.candidates[0]?.id || 'cand_1',
  presDistMapMode: 'winner',  // 'winner' | 'candidate'
  presDistMapCandId: INITIAL_PRES_DATA.candidates[0]?.id || 'cand_1',
  presSim: null,
  activePartyIds: [...DEFAULT_ACTIVE_PARTY_IDS], // Aktif partiler ('diger' her zaman aktiftir)
  addPartyDrawerOpen: false,
  addPartySearch: '',
  targetVotes: { ...PRESETS.base2023 },
  selectedProvinceId: 34, // Varsayılan: İstanbul
  seatSystem: 'dhondt',   // 'dhondt' | 'milliBakiye'
  thresholdEnabled: true, // Seçim barajı açık/kapalı
  thresholdPct: 7,        // Seçim barajı (%)
  alliances: [],          // [{ id, name, color, members: ['akp', 'mhp', ...] }]
  allianceMode: 'allianceSeats', // 'thresholdOnly' (2023) | 'allianceSeats' (2018 ortak havuz)
  nextAllianceSeq: 1,
  voteGroups: [],         // [{ id, name, color, members: ['mhp', 'iyi', 'zp'] }]
  nextVoteGroupSeq: 1,
  swingSharpRatio: 50,    // 0: %100 Yumuşak Geçiş .. 50: 50-50 Karışım (varsayılan) .. 100: %100 Keskin Geçiş
  uncertaintyNational: 0, // Ulusal belirsizlik katsayısı (0: değişim yok .. 100: mutlak rastgelelik)
  uncertaintyProvince: 0, // İl bazlı belirsizlik katsayısı (0: değişim yok .. 100: mutlak rastgelelik)
  uncertaintyDistrict: 0, // İlçe bazlı belirsizlik katsayısı (0: değişim yok .. 100: mutlak rastgelelik · 81 İl / 973 İlçe)
  mapLevel: 'province',   // 'province' (81 İl) | 'district' (973 İlçe Türkiye Geneli)
  zoomedProvinceId: null, // Ana haritada tıklanarak yakınlaşılan il ID'si (yalnızca o ilin ilçeleri görünür)
  showProvinceDistrictPanel: true, // Seçili ilin ilçe verileri ve tablosu panelini göster
  selectedRegionId: null,          // Çoklu bölgeli illerde seçili seçim bölgesi ID'si (örn. '34-1')
  selectedDistrictId: null,        // Seçili ilin aktif ilçe ID'si
  districtMapMode: 'winner',       // 'winner' | 'flipped' | 'party' | 'alliance'
  districtMapPartyId: 'akp',       // Tek parti ilçe görünümünde seçili parti
  districtMapAllianceFocusId: 'all', // 'all' (kazanan ittifak/blok) | ittifak id'si
  showDistrictLabels: true,        // Yakınlaşılan ilde ilçe adlarını göster
  districtDataVersion: 0,          // CSV/JSON ile dışarıdan 2023 verisi yüklendikçe artar
  ipfEnabled: true,       // IPF (RAS) ulusal dengeleme
  simSeed: 20230514,      // Deterministik PRNG tohumu
  drawCount: 0,
  mapMode: 'winner',      // 'winner' | 'flipped' | 'party' | 'alliance'
  mapPartyId: 'akp',      // Tek parti ana haritada seçili parti
  mapAllianceFocusId: 'all', // 'all' (kazanan ittifak/blok) | ittifak id'si
  seatDotSize: 'md',      // 'off' | 'sm' | 'md' | 'lg'
  showLabels: false,
  mbTab: 'assigned',      // 'assigned' | 'deducted'
  mbPartyFilter: 'all',
  tableSearch: '',
  tableFilter: 'all',
  baseSeats: null,
  sim: null,
};


// 973 ilçenin tamamında (Tokat ve Erzurum dahil) yeni yer tutucu partiler için 0,1 baz değerini tamamla
(function hydratePlaceholderPartyDistrictBases() {
  const allDistData =
    typeof PROVINCE_DISTRICTS_DATA !== 'undefined'
      ? PROVINCE_DISTRICTS_DATA
      : typeof window !== 'undefined'
        ? window.PROVINCE_DISTRICTS_DATA
        : null;
  if (!allDistData || typeof PLACEHOLDER_PARTIES === 'undefined') return;
  for (const pk of Object.keys(allDistData)) {
    const cfg = allDistData[pk];
    for (const d of cfg.districts || []) {
      if (!d.base) continue;
      for (const pp of PLACEHOLDER_PARTIES) {
        if (d.base[pp.id] === undefined) {
          d.base[pp.id] = 0.1;
        }
      }
    }
  }
})();

function isPartyActive(pid) {
  if (pid === 'diger') return true;
  return Array.isArray(state.activePartyIds) && state.activePartyIds.includes(pid);
}

function getActivePartyIds() {
  const set = new Set(state.activePartyIds || DEFAULT_ACTIVE_PARTY_IDS);
  set.add('diger');
  return PARTIES.filter((p) => set.has(p.id)).map((p) => p.id);
}

function getActiveParties() {
  const set = new Set(state.activePartyIds || DEFAULT_ACTIVE_PARTY_IDS);
  set.add('diger');
  return PARTIES.filter((p) => set.has(p.id));
}

function getInactiveParties() {
  const set = new Set(state.activePartyIds || DEFAULT_ACTIVE_PARTY_IDS);
  set.add('diger');
  return PARTIES.filter((p) => !set.has(p.id));
}

/**
 * Herhangi bir il veya ilçe için aktif partilere göre etkin baz oy dağılımını hesaplar:
 * - Pasif olan çekirdek (2023) partilerin baz oyları 'diger' havuzuna eklenir.
 * - Pasif olan yeni yer tutucu (0,1) partiler zaten 'diger' içinde sayılır.
 * - Aktif olan yeni yer tutucu (0,1) partilerin baz oyu (varsayılan 0,1; CSV ile yüklendiyse kendi değeri)
 *   'diger' havuzundan ayrılır (diger en az %0,05 taban korur, gerekirse satır toplamı %100'e ölçeklenir).
 */
function computeEffectiveRegionBase(rawBase, activeIdsInput = null) {
  const activeIds = activeIdsInput || getActivePartyIds();
  const activeSet = new Set(activeIds);
  activeSet.add('diger');

  const out = {};
  let digerPool = Math.max(0, Number(rawBase?.diger) || 0);
  let placeholderCarve = 0;

  for (const p of PARTIES) {
    if (p.id === 'diger') continue;
    if (!p.isPlaceholder) {
      const val = Math.max(0, Number(rawBase?.[p.id]) || 0);
      if (activeSet.has(p.id)) {
        out[p.id] = val;
      } else {
        digerPool += val;
      }
    } else if (activeSet.has(p.id)) {
      const val = rawBase && rawBase[p.id] !== undefined ? Math.max(0, Number(rawBase[p.id]) || 0) : 0.1;
      out[p.id] = val;
      placeholderCarve += val;
    }
  }

  out.diger = Math.max(0.05, digerPool - placeholderCarve);

  let sum = 0;
  for (const pid of activeIds) sum += out[pid] || 0;
  if (sum > 1e-9 && Math.abs(sum - 100) > 1e-6) {
    const sc = 100 / sum;
    for (const pid of activeIds) out[pid] = (out[pid] || 0) * sc;
  }

  return out;
}

function computeEffectiveNationalBase(activeIdsInput = null) {
  const activeIds = activeIdsInput || getActivePartyIds();
  const sums = Object.fromEntries(activeIds.map((pid) => [pid, 0]));
  let totalVotes = 0;

  for (const prov of PROVINCES) {
    const eff = computeEffectiveRegionBase(prov.base, activeIds);
    totalVotes += prov.votes;
    for (const pid of activeIds) {
      sums[pid] += ((eff[pid] || 0) / 100) * prov.votes;
    }
  }

  const nat = {};
  for (const pid of activeIds) {
    nat[pid] = totalVotes > 0 ? (sums[pid] / totalVotes) * 100 : 0;
  }
  return nat;
}
