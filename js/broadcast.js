'use strict';

/*************************************************************************
 * 16. TV TARZI SEÇİM GECESİ CANLI YAYIN STÜDYOSU (BROADCAST ENGINE)
 * - Simülasyon Stüdyosu'ndaki 973 ilçe final sonuçlarını %100 hedef alır.
 * - S-Eğrisi (Lojistik) sandık açılış temposuyla 973 ilçeden yukarıya
 *   (İlçe -> 87 Seçim Çevresi -> 81 İl -> Türkiye Geneli -> 600 MV)
 *   anlık toplulaştırma yapar ve %100'de stüdyo sonucuyla birebir örtüşür.
 *************************************************************************/

const broadcastState = {
  initialized: false,
  hasStarted: false,
  setupOpen: true,

  // Yayın ayarları
  mode: 'both',           // 'both' (Çift Harita MV + CB) | 'mv' | 'cb'
  durationSec: 60,        // Varsayılan 60 sn (manuel olarak 1 - 86400 sn arası girilebilir)
  durationUnit: 'sec',    // 'sec' | 'min'
  seatSystem: 'dhondt',   // 'dhondt' | 'milliBakiye'
  cbRound: 1,             // 1 | 2
  playbackSpeed: 1,       // 0.5 | 1 | 2 | 4

  // Zaman & oynatma durumu
  isPlaying: false,
  elapsedSec: 0,
  progress: 0,            // 0.0 .. 1.0
  broadcastSeed: 20260514,

  // Stüdyodan alınan dondurulmuş senaryo anlık görüntüsü (snapshot)
  snapshot: null,
  activeSignature: '',
  pendingSignature: '',
  pendingStudioChanges: false,

  // 973 ilçe S-eğrisi modelleri & kilometre taşları
  districtModels: [],
  totalTurkeyBoxes: 191884,
  milestones: [],
  currentFrame: null,

  // Harita ve denetçi seçim durumu
  mvMapLevel: 'province', // 'province' | 'district'
  mvMapMode: 'winner',    // 'winner' | 'alliance'
  cbMapLevel: 'province', // 'province' | 'district'
  zoomedProvinceId: null,
  selectedProvinceId: 34, // Varsayılan: İstanbul
  selectedRegionId: null,
  selectedDistrictId: null,

  // D3 harita bağlamları
  mvMapCtx: null,
  cbMapCtx: null,

  // Animasyon zamanlayıcıları
  rafId: null,
  lastFrameTs: 0,
  lastVisualRenderTs: 0,

  // Ekran yakalama ile MP4 video kaydı durumu
  recording: {
    isRecording: false,
    isFinalizing: false,
    stream: null,
    recorder: null,
    chunks: [],
    mimeType: '',
    startedAtMs: 0,
    timerInterval: null,
    autoStopTimer: null,
  },
};

function bcClamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function bcFormatClock(totalSeconds) {
  const sec = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) {
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function bcFormatInt(num) {
  return Math.round(Number(num) || 0).toLocaleString('tr-TR');
}

function bcCreateRng(seed) {
  let s = (Number(seed) || 20260514) >>> 0;
  return function next() {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Cumhurbaşkanlığı simülasyon verisini (state.presSim / state.presidential)
 * tüm olası veri şemalarına uyumlu biçimde normalize ederek çıkarır.
 * Aday listesi, renkler, il ve ilçe bazlı final oy oranları hiçbir zaman boş kalmaz.
 */
function extractPresidentialBroadcastData(cbRound = 1, forceRecompute = false) {
  if (state.sim && typeof runPresidentialSimulation === 'function' && (forceRecompute || !state.presSim)) {
    state.presSim = runPresidentialSimulation(state.sim);
  }

  const root = state.presSim || {};
  const wantRound2 = Number(cbRound) === 2;

  if (wantRound2 && state.sim && typeof runPresidentialRunoff === 'function' && !root.runoff && !root.round2 && !root.secondRound) {
    try {
      const r2Res = runPresidentialRunoff(state.sim, root);
      if (r2Res) root.runoff = r2Res;
    } catch (_) {}
  }

  const r1Obj = root.round1 || root.r1 || root.firstRound || root;
  const explicitR2Obj = wantRound2 ? (root.runoff || root.round2 || root.r2 || root.secondRound || root.runoffSim || null) : null;
  const activeRoundObj = explicitR2Obj || r1Obj || {};

  // 1. Aday üst verilerini (id, ad, renk, directPartyId) tüm kaynaklardan topla
  const candMetaMap = {};
  const registerCandMeta = (item, fallbackId = null, idx = 0) => {
    if (!item || typeof item !== 'object') return;
    const raw = item.cand && typeof item.cand === 'object' ? { ...item.cand, ...item } : item;
    const cid = raw.id || raw.candId || raw.candidateId || fallbackId;
    if (!cid) return;
    const prev = candMetaMap[cid] || {};
    const fallbackColor =
      (typeof PRESIDENTIAL_COLOR_PALETTE !== 'undefined' && Array.isArray(PRESIDENTIAL_COLOR_PALETTE)
        ? PRESIDENTIAL_COLOR_PALETTE[idx % PRESIDENTIAL_COLOR_PALETTE.length]
        : null) || '#7c3aed';
    candMetaMap[cid] = {
      id: cid,
      name: raw.name || raw.fullName || raw.label || raw.shortName || raw.short || prev.name || `Aday ${idx + 1}`,
      color: raw.color || raw.hex || raw.fill || prev.color || fallbackColor,
      directPartyId: raw.directPartyId || prev.directPartyId || null,
    };
  };

  if (Array.isArray(state.presidential?.candidates)) {
    state.presidential.candidates.forEach((c, i) => registerCandMeta(c, c?.id, i));
  }
  if (Array.isArray(root.candidates)) {
    root.candidates.forEach((c, i) => registerCandMeta(c, c?.id, i));
  }
  if (root.candById && typeof root.candById === 'object') {
    Object.entries(root.candById).forEach(([cid, c], i) => registerCandMeta(c, cid, i));
  }
  if (Array.isArray(activeRoundObj.candidates)) {
    activeRoundObj.candidates.forEach((c, i) => registerCandMeta(c, c?.id, i));
  }
  if (activeRoundObj.candById && typeof activeRoundObj.candById === 'object') {
    Object.entries(activeRoundObj.candById).forEach(([cid, c], i) => registerCandMeta(c, cid, i));
  }

  const extractRankedFromRound = (rndObj) => {
    if (!rndObj || typeof rndObj !== 'object') return [];
    const arrSources = [
      rndObj.nationalRanked,
      rndObj.ranked,
      rndObj.nationalResults,
      rndObj.candidateResults,
      rndObj.results,
    ];
    for (const arr of arrSources) {
      if (Array.isArray(arr) && arr.length > 0) {
        return arr
          .map((item, idx) => {
            if (!item || typeof item !== 'object') return null;
            registerCandMeta(item, item.id || item.candId || item.candidateId, idx);
            const cid = item.id || item.candId || item.candidateId || item.cand?.id;
            if (!cid) return null;
            const pct = Number(item.pct ?? item.share ?? item.votePct ?? item.percent ?? item.finalPct ?? 0);
            const meta = candMetaMap[cid] || { id: cid, name: `Aday ${idx + 1}`, color: '#7c3aed', directPartyId: null };
            return { ...meta, finalPct: Number.isFinite(pct) ? pct : 0 };
          })
          .filter(Boolean);
      }
    }

    const mapSources = [
      rndObj.nationalPct,
      rndObj.weightedNational,
      rndObj.nationalVotes,
      rndObj.national,
      rndObj.candPct,
      rndObj.votesPct,
    ];
    for (const mp of mapSources) {
      if (mp && typeof mp === 'object' && !Array.isArray(mp)) {
        const entries = Object.entries(mp).filter(([, v]) => typeof v === 'number' && Number.isFinite(v));
        if (entries.length > 0) {
          return entries
            .map(([cid, val], idx) => {
              registerCandMeta({ id: cid }, cid, idx);
              const meta = candMetaMap[cid] || { id: cid, name: `Aday ${idx + 1}`, color: '#7c3aed', directPartyId: null };
              return { ...meta, finalPct: Number(val) || 0 };
            })
            .sort((a, b) => b.finalPct - a.finalPct);
        }
      }
    }

    return [];
  };

  let cbCandidates = extractRankedFromRound(activeRoundObj);

  // Eğer 1. tur verisi var ama 2. tur nesnesi ayrıca üretilmemişse ilk 2 adaydan otomatik 2. tur türet
  let synthesizeRunoffPair = null;
  if (wantRound2 && (!explicitR2Obj || cbCandidates.length === 0)) {
    const r1List = extractRankedFromRound(r1Obj);
    const configuredPair = Array.isArray(state.presidential?.runoffPair) ? state.presidential.runoffPair : null;
    let finalists = [];
    if (configuredPair && configuredPair.length === 2) {
      finalists = configuredPair
        .map((cid) => r1List.find((x) => x.id === cid) || candMetaMap[cid])
        .filter(Boolean);
    }
    if (finalists.length < 2) {
      finalists = r1List.slice(0, 2);
    }
    if (finalists.length >= 2) {
      const sum2 = (finalists[0].finalPct || 0) + (finalists[1].finalPct || 0);
      synthesizeRunoffPair = [finalists[0].id, finalists[1].id];
      cbCandidates = finalists.map((f, i) => ({
        ...f,
        finalPct: sum2 > 1e-6 ? ((f.finalPct || 0) / sum2) * 100 : i === 0 ? 50 : 50,
      }));
    }
  }

  // Son yedek: state.presidential.candidates tanımlıysa doğrudan parti oranlarından türet
  if (cbCandidates.length === 0 && Object.keys(candMetaMap).length > 0) {
    const natMv = state.sim?.weightedNational || {};
    const rawList = Object.values(candMetaMap).map((meta) => ({
      ...meta,
      finalPct: meta.directPartyId ? Math.max(0, Number(natMv[meta.directPartyId]) || 0) : 0,
    }));
    const tot = rawList.reduce((acc, x) => acc + x.finalPct, 0);
    cbCandidates = rawList
      .map((x) => ({
        ...x,
        finalPct: tot > 1e-6 ? (x.finalPct / tot) * 100 : 100 / Math.max(1, rawList.length),
      }))
      .sort((a, b) => b.finalPct - a.finalPct);
  }

  const candIds = cbCandidates.map((c) => c.id);
  const nationalFallbackMap = Object.fromEntries(cbCandidates.map((c) => [c.id, c.finalPct]));

  const readVoteObject = (rec) => {
    if (!rec || typeof rec !== 'object') return null;
    const candidateMaps = [
      rec.simVotes,
      rec.candVotes,
      rec.pcts,
      rec.shares,
      rec.results,
      rec.candPct,
      typeof rec.votes === 'object' && rec.votes !== null && !Array.isArray(rec.votes) ? rec.votes : null,
      rec,
    ];
    for (const mp of candidateMaps) {
      if (!mp || typeof mp !== 'object') continue;
      let hasAny = false;
      const out = {};
      for (const cid of candIds) {
        if (typeof mp[cid] === 'number' && Number.isFinite(mp[cid])) {
          out[cid] = Math.max(0, mp[cid]);
          hasAny = true;
        }
      }
      if (hasAny) {
        if (synthesizeRunoffPair && synthesizeRunoffPair.length === 2) {
          const [c1, c2] = synthesizeRunoffPair;
          const v1 = out[c1] || 0;
          const v2 = out[c2] || 0;
          const s = v1 + v2;
          return {
            [c1]: s > 1e-6 ? (v1 / s) * 100 : 50,
            [c2]: s > 1e-6 ? (v2 / s) * 100 : 50,
          };
        }
        const sum = candIds.reduce((acc, cid) => acc + (out[cid] || 0), 0);
        if (sum > 1e-6) {
          const norm = {};
          for (const cid of candIds) norm[cid] = ((out[cid] || 0) / sum) * 100;
          return norm;
        }
      }
    }
    return null;
  };

  const getProvinceCbVotes = (provId) => {
    if (candIds.length === 0) return {};
    const pRec =
      activeRoundObj.provinceResults?.[provId] ||
      activeRoundObj.provResults?.[provId] ||
      activeRoundObj.provinces?.[provId] ||
      r1Obj.provinceResults?.[provId] ||
      root.provinceResults?.[provId];
    return readVoteObject(pRec) || { ...nationalFallbackMap };
  };

  const getDistrictCbVotes = (provId, distId, provFallback) => {
    if (candIds.length === 0) return {};
    const dRec =
      activeRoundObj.districtDemos?.[provId]?.districtResults?.[distId] ||
      activeRoundObj.districtResults?.[provId]?.[distId] ||
      activeRoundObj.districtResults?.[distId] ||
      activeRoundObj.districts?.[distId] ||
      r1Obj.districtDemos?.[provId]?.districtResults?.[distId] ||
      r1Obj.districtResults?.[provId]?.[distId] ||
      root.districtDemos?.[provId]?.districtResults?.[distId];
    return readVoteObject(dRec) || provFallback || { ...nationalFallbackMap };
  };

  return {
    cbCandidates,
    getProvinceCbVotes,
    getDistrictCbVotes,
  };
}

/**
 * Stüdyodaki aktif simülasyon durumunun parmak izini üretir.
 * Kullanıcı Stüdyo sekmesine geçip değişiklik yaparsa yayın sekmesine döndüğünde
 * otomatik senkronizasyon uyarısı göstermek için kullanılır.
 */
function computeCurrentSimSignature() {
  if (!state.sim) return '';
  const activeIds = typeof getActivePartyIds === 'function' ? getActivePartyIds() : [];
  const partyPart = activeIds
    .map((pid) => `${pid}:${Number(state.sim.weightedNational?.[pid] || 0).toFixed(3)}`)
    .join('|');
  const allPart = (state.alliances || [])
    .map((a) => `${a.id}:${a.name}:${(a.members || []).join('+')}`)
    .join(';');

  const cbR1 = extractPresidentialBroadcastData(1, false);
  const cbPart = cbR1.cbCandidates
    .map((c) => `${c.id}:${c.name}:${c.color}:${Number(c.finalPct || 0).toFixed(3)}`)
    .join('|');

  const cbR2 = extractPresidentialBroadcastData(2, false);
  const r2Part = cbR2.cbCandidates
    .map((c) => `${c.id}:${Number(c.finalPct || 0).toFixed(3)}`)
    .join('|');

  return [
    state.seatSystem,
    state.thresholdEnabled ? '1' : '0',
    Number(getThresholdPct()).toFixed(2),
    state.allianceMode,
    state.simSeed,
    state.drawCount,
    partyPart,
    allPart,
    cbPart,
    r2Part,
  ].join('##');
}

function onStudioSimulationUpdated() {
  if (!broadcastState.initialized) return;
  const newSig = computeCurrentSimSignature();
  broadcastState.pendingSignature = newSig;

  if (!broadcastState.hasStarted) {
    broadcastState.activeSignature = newSig;
    broadcastState.pendingStudioChanges = false;
    updateBroadcastSetupSummary();
    return;
  }

  if (newSig && newSig !== broadcastState.activeSignature) {
    broadcastState.pendingStudioChanges = true;
    const badge = document.getElementById('broadcastTabSyncBadge');
    if (badge) badge.classList.remove('hidden');
    if (state.mainTab === 'broadcast') {
      const banner = document.getElementById('broadcastSyncBanner');
      if (banner) banner.classList.remove('hidden');
    }
  }
}

/*************************************************************************
 * 16A. ANA SEKME GEÇİŞİ (SİMÜLASYON STÜDYOSU <-> SEÇİM GECESİ YAYINI)
 *************************************************************************/
function switchMainTab(targetTab) {
  const tab = targetTab === 'broadcast' ? 'broadcast' : 'studio';
  state.mainTab = tab;

  const studioEl = document.getElementById('studioWorkspace');
  const broadcastEl = document.getElementById('broadcastWorkspace');
  const studioBtn = document.getElementById('tabStudioBtn');
  const broadcastBtn = document.getElementById('tabBroadcastBtn');

  if (studioEl) studioEl.classList.toggle('hidden', tab !== 'studio');
  if (broadcastEl) broadcastEl.classList.toggle('hidden', tab !== 'broadcast');

  if (studioBtn) {
    studioBtn.className =
      tab === 'studio'
        ? 'main-tab-btn px-3 py-1.5 rounded-lg text-xs font-extrabold bg-slate-900 text-white shadow-xs transition flex items-center gap-1.5'
        : 'main-tab-btn px-3 py-1.5 rounded-lg text-xs font-extrabold text-slate-700 hover:bg-white/80 transition flex items-center gap-1.5';
  }
  if (broadcastBtn) {
    broadcastBtn.className =
      tab === 'broadcast'
        ? 'main-tab-btn px-3 py-1.5 rounded-lg text-xs font-extrabold bg-rose-600 text-white shadow-xs transition flex items-center gap-1.5'
        : 'main-tab-btn px-3 py-1.5 rounded-lg text-xs font-extrabold text-slate-700 hover:bg-white/80 transition flex items-center gap-1.5';
  }

  if (typeof hideMapTooltip === 'function') hideMapTooltip();

  if (tab === 'studio') {
    if (broadcastState.recording?.isRecording) {
      stopBroadcastRecording();
    }
    if (broadcastState.isPlaying) {
      pauseBroadcastPlayback();
    }
    if (typeof updateMapVisuals === 'function') updateMapVisuals();
  } else {
    if (!broadcastState.hasStarted) {
      broadcastState.seatSystem = state.seatSystem || 'dhondt';
      broadcastState.cbRound = state.presRoundView === 2 ? 2 : 1;
      syncSetupButtonsUI();
      updateBroadcastSetupSummary();
    }

    const syncBanner = document.getElementById('broadcastSyncBanner');
    if (syncBanner) {
      syncBanner.classList.toggle('hidden', !broadcastState.pendingStudioChanges);
    }

    updateBroadcastLayoutVisibility();
    if (broadcastState.hasStarted && broadcastState.currentFrame) {
      requestAnimationFrame(() => {
        ensureBroadcastMapsInitialized();
        renderBroadcastFrame(broadcastState.currentFrame);
      });
    }
  }
}

/*************************************************************************
 * 16B. YAYIN KURULUM KONTROLLERİ & SENARYO SNAPSHOT ALMA
 *************************************************************************/
function parseManualDurationSeconds(rawText, unit = 'sec') {
  const txt = String(rawText ?? '').trim().toLowerCase().replace(/,/g, '.');
  if (!txt) return null;

  const clockMatch = txt.match(/^(\d+):(\d{1,2})(?::(\d{1,2}))?$/);
  if (clockMatch) {
    let total = 0;
    if (clockMatch[3] !== undefined) {
      total = Number(clockMatch[1]) * 3600 + Number(clockMatch[2]) * 60 + Number(clockMatch[3]);
    } else {
      total = Number(clockMatch[1]) * 60 + Number(clockMatch[2]);
    }
    return total > 0 ? bcClamp(Math.round(total), 1, 86400) : null;
  }

  const minMatch = txt.match(/^(\d+(?:\.\d+)?)\s*(?:dk|dakika|m|min)$/);
  if (minMatch) {
    const val = Math.round(Number(minMatch[1]) * 60);
    return val > 0 ? bcClamp(val, 1, 86400) : null;
  }

  const secMatch = txt.match(/^(\d+(?:\.\d+)?)\s*(?:sn|saniye|s|sec)$/);
  if (secMatch) {
    const val = Math.round(Number(secMatch[1]));
    return val > 0 ? bcClamp(val, 1, 86400) : null;
  }

  const hourMatch = txt.match(/^(\d+(?:\.\d+)?)\s*(?:sa|saat|h)$/);
  if (hourMatch) {
    const val = Math.round(Number(hourMatch[1]) * 3600);
    return val > 0 ? bcClamp(val, 1, 86400) : null;
  }

  const numMatch = txt.match(/^(\d+(?:\.\d+)?)$/);
  if (numMatch) {
    const num = Number(numMatch[1]);
    if (!Number.isFinite(num) || num <= 0) return null;
    const rawSec = unit === 'min' ? num * 60 : num;
    return bcClamp(Math.round(rawSec), 1, 86400);
  }

  return null;
}

function formatDurationInputDisplay(sec, unit) {
  if (unit === 'min') {
    const mins = sec / 60;
    return Number.isInteger(mins) ? String(mins) : String(Number(mins.toFixed(2)));
  }
  return String(sec);
}

function setBroadcastDurationSec(sec, syncInput = true) {
  const clamped = bcClamp(Math.round(Number(sec) || 60), 1, 86400);
  broadcastState.durationSec = clamped;
  if (broadcastState.hasStarted) {
    broadcastState.elapsedSec = broadcastState.progress * clamped;
    updatePlaybackControlsUI();
  }
  syncSetupButtonsUI(syncInput);
}

function syncSetupButtonsUI(syncManualInput = true) {
  document.querySelectorAll('.bc-mode-btn').forEach((btn) => {
    const active = btn.getAttribute('data-bc-mode') === broadcastState.mode;
    btn.className = active
      ? 'bc-mode-btn w-full text-left px-3 py-2 rounded-xl border border-rose-500 bg-rose-600/25 text-white font-extrabold transition flex items-center justify-between'
      : 'bc-mode-btn w-full text-left px-3 py-2 rounded-xl border border-slate-700 bg-slate-800/70 text-slate-200 hover:border-slate-500 font-bold transition flex items-center justify-between';
  });

  document.querySelectorAll('.bc-duration-btn').forEach((btn) => {
    const active = Number(btn.getAttribute('data-bc-duration')) === broadcastState.durationSec;
    btn.className = active
      ? 'bc-duration-btn px-2.5 py-2 rounded-xl border border-sky-400 bg-sky-500/25 text-white font-extrabold transition'
      : 'bc-duration-btn px-2.5 py-2 rounded-xl border border-slate-700 bg-slate-800/70 text-slate-200 font-bold transition';
  });

  document.querySelectorAll('.bc-duration-unit-btn').forEach((btn) => {
    const active = btn.getAttribute('data-bc-duration-unit') === broadcastState.durationUnit;
    btn.className = active
      ? 'bc-duration-unit-btn px-2 py-1 rounded-md font-extrabold bg-sky-500 text-slate-950 transition'
      : 'bc-duration-unit-btn px-2 py-1 rounded-md font-bold text-slate-300 hover:text-white transition';
  });

  const durationBadge = document.getElementById('bcDurationActiveBadge');
  if (durationBadge) {
    durationBadge.textContent = `${bcFormatClock(broadcastState.durationSec)} · ${broadcastState.durationSec} sn`;
  }

  const manualInput = document.getElementById('bcManualDurationInput');
  if (manualInput && syncManualInput && document.activeElement !== manualInput) {
    manualInput.value = formatDurationInputDisplay(broadcastState.durationSec, broadcastState.durationUnit);
  }

  document.querySelectorAll('.bc-system-btn').forEach((btn) => {
    const active = btn.getAttribute('data-bc-system') === broadcastState.seatSystem;
    btn.className = active
      ? 'bc-system-btn w-full text-left px-3 py-2 rounded-xl border border-emerald-400 bg-emerald-500/20 text-white font-extrabold transition'
      : 'bc-system-btn w-full text-left px-3 py-2 rounded-xl border border-slate-700 bg-slate-800/70 text-slate-200 hover:border-slate-500 font-bold transition';
  });

  document.querySelectorAll('.bc-round-btn').forEach((btn) => {
    const active = Number(btn.getAttribute('data-bc-round')) === broadcastState.cbRound;
    btn.className = active
      ? 'bc-round-btn w-full text-left px-3 py-2 rounded-xl border border-violet-400 bg-violet-500/25 text-white font-extrabold transition'
      : 'bc-round-btn w-full text-left px-3 py-2 rounded-xl border border-slate-700 bg-slate-800/70 text-slate-200 hover:border-slate-500 font-bold transition';
  });

  const closeSetupBtn = document.getElementById('broadcastCloseSetupBtn');
  if (closeSetupBtn) {
    closeSetupBtn.classList.toggle('hidden', !broadcastState.hasStarted);
  }
}

function updateBroadcastSetupSummary() {
  const el = document.getElementById('bcSetupScenarioSummary');
  if (!el || !state.sim) return;

  const topParty = [...(state.sim.activeParties || getActiveParties())]
    .map((p) => ({ p, pct: state.sim.weightedNational?.[p.id] || 0, seats: state.sim.seatsTotal?.[p.id] || 0 }))
    .sort((a, b) => b.pct - a.pct)[0];

  const cbExtracted = extractPresidentialBroadcastData(broadcastState.cbRound, true);
  const topCand = cbExtracted.cbCandidates[0];

  const mvTxt = topParty ? `MV 1.: ${topParty.p.short} (%${topParty.pct.toFixed(1)} · ${topParty.seats} MV)` : '';
  const cbTxt = topCand ? `CB ${broadcastState.cbRound}. Tur 1.: ${topCand.name} (%${topCand.finalPct.toFixed(1)})` : '';
  el.textContent = [mvTxt, cbTxt].filter(Boolean).join(' | ');
}

function captureStudioSnapshotAndBuildModels(preserveSeed = false) {
  if (!state.sim) return;

  const activeParties = getActiveParties().map((p) => ({ ...p }));
  const activePartyIds = activeParties.map((p) => p.id);
  const alliances = (state.alliances || []).map((a) => ({
    ...a,
    members: [...(a.members || [])],
  }));

  const cbExtracted = extractPresidentialBroadcastData(broadcastState.cbRound, true);
  const cbCandidates = cbExtracted.cbCandidates;
  const cbCandById = Object.fromEntries(cbCandidates.map((c) => [c.id, c]));

  const finalCbProvResults = {};
  for (const prov of PROVINCES) {
    finalCbProvResults[prov.id] = {
      simVotes: cbExtracted.getProvinceCbVotes(prov.id),
    };
  }

  broadcastState.snapshot = {
    activeParties,
    activePartyIds,
    alliances,
    allianceMode: state.allianceMode || 'allianceSeats',
    thresholdEnabled: Boolean(state.thresholdEnabled),
    thresholdPct: Number(getThresholdPct()),
    seatSystem: broadcastState.seatSystem,
    cbRound: broadcastState.cbRound,
    cbCandidates,
    cbCandById,
    finalMvNational: { ...(state.sim.weightedNational || {}) },
    finalMvSeats: { ...(state.sim.seatsTotal || {}) },
    finalMvProvResults: state.sim.provinceResults || {},
    finalCbNational: Object.fromEntries(cbCandidates.map((c) => [c.id, c.finalPct])),
    finalCbProvResults,
  };

  if (!preserveSeed) {
    broadcastState.broadcastSeed = ((state.simSeed || 20260514) ^ Date.now()) >>> 0;
  }

  const rng = bcCreateRng(broadcastState.broadcastSeed);
  const allDistData = getProvinceDistrictsDataMap();
  const models = [];
  let totalTurkeyBoxes = 0;

  for (const prov of PROVINCES) {
    const pid = prov.id;
    const provFinalMv = state.sim.provinceResults?.[pid]?.simVotes || {};
    const provFinalCb = finalCbProvResults[pid]?.simVotes || {};
    const dDemoMv = state.sim.districtDemos?.[pid]?.districtResults || {};
    const distList = allDistData?.[pid]?.districts || [];

    if (distList.length > 0) {
      for (const dist of distList) {
        const dVotes = Math.max(100, Number(dist.votes) || 1000);
        const totalBoxes = Math.max(2, Math.round(dVotes / 315));
        totalTurkeyBoxes += totalBoxes;

        const mvSrc = dDemoMv[dist.id]?.simVotes || provFinalMv;
        const cbSrc = cbExtracted.getDistrictCbVotes(pid, dist.id, provFinalCb);

        const finalMvVotes = {};
        for (const pidKey of activePartyIds) {
          finalMvVotes[pidKey] = Math.max(0, Number(mvSrc[pidKey]) || 0);
        }
        const finalCbVotes = {};
        for (const c of cbCandidates) {
          finalCbVotes[c.id] = Math.max(0, Number(cbSrc[c.id]) || 0);
        }

        // Küçük/kırsal ilçeler bir miktar daha erken, metropol ilçeler biraz daha geç tamamlanır
        const sizeBias = dVotes < 25000 ? -0.055 : dVotes > 180000 ? 0.065 : (dVotes - 60000) / 2200000;
        const phaseShift = bcClamp(sizeBias + (rng() - 0.5) * 0.14, -0.14, 0.14);
        const speedMult = 0.88 + rng() * 0.26;

        // İlk sandıklarda hafif örnekleme sapması (açılan sandık %100'e ulaştığında tam 0 olur)
        const mvSkew = {};
        for (const pidKey of activePartyIds) {
          mvSkew[pidKey] = (rng() - 0.5) * 0.22;
        }
        const cbSkew = {};
        for (const c of cbCandidates) {
          cbSkew[c.id] = (rng() - 0.5) * 0.16;
        }

        models.push({
          distId: dist.id,
          provId: pid,
          name: dist.name,
          votes: dVotes,
          totalBoxes,
          finalMvVotes,
          finalCbVotes,
          phaseShift,
          speedMult,
          mvSkew,
          cbSkew,
        });
      }
    } else {
      const totalBoxes = Math.max(10, Math.round(prov.votes / 315));
      totalTurkeyBoxes += totalBoxes;
      const finalMvVotes = Object.fromEntries(activePartyIds.map((k) => [k, Math.max(0, Number(provFinalMv[k]) || 0)]));
      const finalCbVotes = Object.fromEntries(cbCandidates.map((c) => [c.id, Math.max(0, Number(provFinalCb[c.id]) || 0)]));
      models.push({
        distId: `${pid}_merkez`,
        provId: pid,
        name: prov.name,
        votes: prov.votes,
        totalBoxes,
        finalMvVotes,
        finalCbVotes,
        phaseShift: (rng() - 0.5) * 0.12,
        speedMult: 0.9 + rng() * 0.2,
        mvSkew: Object.fromEntries(activePartyIds.map((k) => [k, (rng() - 0.5) * 0.18])),
        cbSkew: Object.fromEntries(cbCandidates.map((c) => [c.id, (rng() - 0.5) * 0.14])),
      });
    }
  }

  broadcastState.districtModels = models;
  broadcastState.totalTurkeyBoxes = Math.max(1, totalTurkeyBoxes);
  broadcastState.activeSignature = computeCurrentSimSignature();
  broadcastState.pendingStudioChanges = false;

  const badge = document.getElementById('broadcastTabSyncBadge');
  if (badge) badge.classList.add('hidden');
  const syncBanner = document.getElementById('broadcastSyncBanner');
  if (syncBanner) syncBanner.classList.add('hidden');
}

/*************************************************************************
 * 16C. S-EĞRİSİ SANDIK AÇILIŞI & HİYERARŞİK TOPLULAŞTIRMA MOTORU
 *************************************************************************/
function computeDistrictOpenRatio(u, phaseShift, speedMult) {
  if (u <= 0) return 0;
  if (u >= 1) return 1;
  const k = 8.4 * speedMult;
  const u0 = 0.5 + phaseShift;
  const logistic = (x) => 1 / (1 + Math.exp(-k * (x - u0)));
  const l0 = logistic(0);
  const l1 = logistic(1);
  const denom = l1 - l0;
  if (Math.abs(denom) < 1e-9) return u;
  return bcClamp((logistic(u) - l0) / denom, 0, 1);
}

function evaluateBroadcastFrame(progressInput) {
  const u = bcClamp(Number(progressInput) || 0, 0, 1);
  const snap = broadcastState.snapshot;
  if (!snap) return null;

  const activeIds = snap.activePartyIds;
  const cbCands = snap.cbCandidates;
  const cbCandIds = cbCands.map((c) => c.id);

  // İl ve ilçe biriktiricileri
  const provAccum = {};
  for (const prov of PROVINCES) {
    provAccum[prov.id] = {
      provId: prov.id,
      totalVotes: 0,
      openedVotes: 0,
      totalBoxes: 0,
      openedBoxes: 0,
      mvAbs: Object.fromEntries(activeIds.map((k) => [k, 0])),
      cbAbs: Object.fromEntries(cbCandIds.map((k) => [k, 0])),
    };
  }

  const districtData = {};
  const districtDemosLike = {};

  let natTotalVotes = 0;
  let natOpenedVotes = 0;
  let natOpenedBoxes = 0;
  const natMvAbs = Object.fromEntries(activeIds.map((k) => [k, 0]));
  const natCbAbs = Object.fromEntries(cbCandIds.map((k) => [k, 0]));

  for (const m of broadcastState.districtModels) {
    const r = computeDistrictOpenRatio(u, m.phaseShift, m.speedMult);
    const openedVotes = m.votes * r;
    const openedBoxes = r >= 1 ? m.totalBoxes : Math.round(m.totalBoxes * r);

    const mvPct = {};
    const cbPct = {};

    if (r <= 1e-7) {
      for (const pidKey of activeIds) mvPct[pidKey] = 0;
      for (const cid of cbCandIds) cbPct[cid] = 0;
    } else if (r >= 0.999999) {
      for (const pidKey of activeIds) mvPct[pidKey] = m.finalMvVotes[pidKey] || 0;
      for (const cid of cbCandIds) cbPct[cid] = m.finalCbVotes[cid] || 0;
    } else {
      const rem = Math.pow(1 - r, 1.25);
      let mvSum = 0;
      for (const pidKey of activeIds) {
        const w = (m.finalMvVotes[pidKey] || 0) * Math.max(0.02, 1 + (m.mvSkew[pidKey] || 0) * rem);
        mvPct[pidKey] = w;
        mvSum += w;
      }
      if (mvSum > 1e-9) {
        for (const pidKey of activeIds) mvPct[pidKey] = (mvPct[pidKey] / mvSum) * 100;
      }

      let cbSum = 0;
      for (const cid of cbCandIds) {
        const w = (m.finalCbVotes[cid] || 0) * Math.max(0.02, 1 + (m.cbSkew[cid] || 0) * rem);
        cbPct[cid] = w;
        cbSum += w;
      }
      if (cbSum > 1e-9) {
        for (const cid of cbCandIds) cbPct[cid] = (cbPct[cid] / cbSum) * 100;
      }
    }

    let mvWinnerId = null;
    let bestMv = -1;
    for (const pidKey of activeIds) {
      const v = mvPct[pidKey] || 0;
      if (openedVotes > 0 && v > bestMv) {
        bestMv = v;
        mvWinnerId = pidKey;
      }
    }

    let cbWinnerId = null;
    let bestCb = -1;
    for (const cid of cbCandIds) {
      const v = cbPct[cid] || 0;
      if (openedVotes > 0 && v > bestCb) {
        bestCb = v;
        cbWinnerId = cid;
      }
    }

    districtData[m.distId] = {
      distId: m.distId,
      provId: m.provId,
      name: m.name,
      openedPct: r * 100,
      openedBoxes,
      totalBoxes: m.totalBoxes,
      openedVotes,
      totalVotes: m.votes,
      mvVotes: mvPct,
      mvWinnerId,
      cbVotes: cbPct,
      cbWinnerId,
    };

    if (!districtDemosLike[m.provId]) {
      districtDemosLike[m.provId] = { districtResults: {} };
    }
    districtDemosLike[m.provId].districtResults[m.distId] = {
      district: { id: m.distId, name: m.name, votes: Math.max(0.0001, openedVotes) },
      simVotes: mvPct,
    };

    const pa = provAccum[m.provId];
    pa.totalVotes += m.votes;
    pa.openedVotes += openedVotes;
    pa.totalBoxes += m.totalBoxes;
    pa.openedBoxes += openedBoxes;
    for (const pidKey of activeIds) {
      const abs = openedVotes * ((mvPct[pidKey] || 0) / 100);
      pa.mvAbs[pidKey] += abs;
      natMvAbs[pidKey] += abs;
    }
    for (const cid of cbCandIds) {
      const abs = openedVotes * ((cbPct[cid] || 0) / 100);
      pa.cbAbs[cid] += abs;
      natCbAbs[cid] += abs;
    }

    natTotalVotes += m.votes;
    natOpenedVotes += openedVotes;
    natOpenedBoxes += openedBoxes;
  }

  // Türkiye geneli oranları
  const nationalOpenedPct = natTotalVotes > 0 ? (natOpenedVotes / natTotalVotes) * 100 : 0;
  const mvNationalPct = {};
  for (const pidKey of activeIds) {
    mvNationalPct[pidKey] = natOpenedVotes > 1e-6 ? (natMvAbs[pidKey] / natOpenedVotes) * 100 : 0;
  }
  const cbNationalPct = {};
  for (const cid of cbCandIds) {
    cbNationalPct[cid] = natOpenedVotes > 1e-6 ? (natCbAbs[cid] / natOpenedVotes) * 100 : 0;
  }

  // 81 İl toplulaştırması
  const provinceData = {};
  const provinceResultsLike = {};
  const mvProvinceWins = Object.fromEntries(activeIds.map((k) => [k, 0]));
  const cbProvinceWins = Object.fromEntries(cbCandIds.map((k) => [k, 0]));

  for (const prov of PROVINCES) {
    const pa = provAccum[prov.id];
    const openedPct = pa.totalVotes > 0 ? (pa.openedVotes / pa.totalVotes) * 100 : 0;
    const mvVotes = {};
    for (const pidKey of activeIds) {
      mvVotes[pidKey] = pa.openedVotes > 1e-6 ? (pa.mvAbs[pidKey] / pa.openedVotes) * 100 : 0;
    }
    const cbVotes = {};
    for (const cid of cbCandIds) {
      cbVotes[cid] = pa.openedVotes > 1e-6 ? (pa.cbAbs[cid] / pa.openedVotes) * 100 : 0;
    }

    const mvRanked = activeIds
      .map((pidKey) => ({ id: pidKey, pct: mvVotes[pidKey] || 0 }))
      .sort((a, b) => b.pct - a.pct);
    const cbRanked = cbCandIds
      .map((cid) => ({ id: cid, pct: cbVotes[cid] || 0 }))
      .sort((a, b) => b.pct - a.pct);

    const mvWinnerId = pa.openedVotes > 1e-6 && mvRanked[0]?.pct > 0 ? mvRanked[0].id : null;
    const cbWinnerId = pa.openedVotes > 1e-6 && cbRanked[0]?.pct > 0 ? cbRanked[0].id : null;

    if (mvWinnerId) mvProvinceWins[mvWinnerId] = (mvProvinceWins[mvWinnerId] || 0) + 1;
    if (cbWinnerId) cbProvinceWins[cbWinnerId] = (cbProvinceWins[cbWinnerId] || 0) + 1;

    provinceData[prov.id] = {
      provId: prov.id,
      province: prov,
      openedPct,
      openedBoxes: pa.openedBoxes,
      totalBoxes: pa.totalBoxes,
      openedVotes: pa.openedVotes,
      totalVotes: pa.totalVotes,
      mvVotes,
      mvRanked,
      mvWinnerId,
      mvSeats: Object.fromEntries(activeIds.map((k) => [k, 0])),
      cbVotes,
      cbRanked,
      cbWinnerId,
    };

    provinceResultsLike[prov.id] = {
      province: prov,
      simVotes: mvVotes,
    };
  }

  // Çoklu seçim bölgeli illerin (İstanbul, Ankara, İzmir, Bursa) bölge bazlı CB oy ve sandık özeti
  const computeRegionCbSummary = (unit) => {
    const pDat = provinceData[unit.provId];
    if (!Array.isArray(unit.districtIds) || unit.districtIds.length === 0) {
      return {
        cbVotes: pDat?.cbVotes || {},
        openedPct: pDat?.openedPct || 0,
        openedBoxes: pDat?.openedBoxes || 0,
        totalBoxes: pDat?.totalBoxes || 0,
        openedVotes: pDat?.openedVotes || 0,
      };
    }
    let regTotalVotes = 0;
    let regOpenedVotes = 0;
    let regTotalBoxes = 0;
    let regOpenedBoxes = 0;
    const regCbAbs = Object.fromEntries(cbCandIds.map((k) => [k, 0]));
    for (const did of unit.districtIds) {
      const dd = districtData[did];
      if (!dd) continue;
      regTotalVotes += dd.totalVotes;
      regOpenedVotes += dd.openedVotes;
      regTotalBoxes += dd.totalBoxes;
      regOpenedBoxes += dd.openedBoxes;
      for (const cid of cbCandIds) {
        regCbAbs[cid] += dd.openedVotes * ((dd.cbVotes[cid] || 0) / 100);
      }
    }
    const regCbVotes = {};
    for (const cid of cbCandIds) {
      regCbVotes[cid] = regOpenedVotes > 1e-6 ? (regCbAbs[cid] / regOpenedVotes) * 100 : 0;
    }
    return {
      cbVotes: regCbVotes,
      openedPct: regTotalVotes > 0 ? (regOpenedVotes / regTotalVotes) * 100 : 0,
      openedBoxes: regOpenedBoxes,
      totalBoxes: regTotalBoxes,
      openedVotes: regOpenedVotes,
    };
  };

  // 87 Seçim Çevresi (İstanbul 3, Ankara 3, İzmir 2, Bursa 2 + 77 İl) & 600 MV Canlı Vekil Hesabı
  const regionData = {};
  const mvSeatsTotal = Object.fromEntries(activeIds.map((k) => [k, 0]));
  let eligiblePartySet = new Set();

  if (natOpenedVotes > 1e-6 && typeof buildElectoralConstituencies === 'function' && typeof buildElectionEntities === 'function') {
    const constituencies = buildElectoralConstituencies(provinceResultsLike, districtDemosLike, false);
    const entityCtx = buildElectionEntities(
      mvNationalPct,
      snap.thresholdEnabled,
      snap.alliances,
      snap.allianceMode
    );
    const activePool = entityCtx.eligibleIds;
    const entities = entityCtx.entities;

    for (const ent of Object.values(entities || {})) {
      if (activePool.includes(ent.id)) {
        for (const m of ent.members || [ent.id]) {
          eligiblePartySet.add(m);
        }
      }
    }

    if (snap.seatSystem === 'milliBakiye' && typeof computeMilliBakiye === 'function') {
      const mb = computeMilliBakiye(constituencies, (unit) => unit.simVotes, activePool, entities);
      for (const pidKey of activeIds) {
        mvSeatsTotal[pidKey] = mb.seatsTotal[pidKey] || 0;
      }
      for (const unit of constituencies) {
        const uRes = mb.byProvince[unit.id];
        const uSeats = uRes?.seats || {};
        const regCb = computeRegionCbSummary(unit);
        regionData[unit.id] = {
          regionId: unit.id,
          provId: unit.provId,
          name: unit.name,
          mv: unit.mv,
          simVotes: unit.simVotes,
          seats: uSeats,
          cbVotes: regCb.cbVotes,
          openedPct: regCb.openedPct,
          openedBoxes: regCb.openedBoxes,
          totalBoxes: regCb.totalBoxes,
          openedVotes: regCb.openedVotes,
        };
        for (const pidKey of activeIds) {
          provinceData[unit.provId].mvSeats[pidKey] += uSeats[pidKey] || 0;
        }
      }
    } else if (typeof computeDHondtWithAlliances === 'function') {
      for (const unit of constituencies) {
        const { seats: uSeats } = computeDHondtWithAlliances(unit.simVotes, unit.mv, activePool, entities);
        const regCb = computeRegionCbSummary(unit);
        regionData[unit.id] = {
          regionId: unit.id,
          provId: unit.provId,
          name: unit.name,
          mv: unit.mv,
          simVotes: unit.simVotes,
          seats: uSeats,
          cbVotes: regCb.cbVotes,
          openedPct: regCb.openedPct,
          openedBoxes: regCb.openedBoxes,
          totalBoxes: regCb.totalBoxes,
          openedVotes: regCb.openedVotes,
        };
        for (const pidKey of activeIds) {
          const s = uSeats[pidKey] || 0;
          mvSeatsTotal[pidKey] += s;
          provinceData[unit.provId].mvSeats[pidKey] += s;
        }
      }
    }
  }

  // Sıralı parti ve aday listeleri
  const mvRankedParties = snap.activeParties
    .map((p) => ({
      party: p,
      id: p.id,
      pct: mvNationalPct[p.id] || 0,
      seats: mvSeatsTotal[p.id] || 0,
      provWins: mvProvinceWins[p.id] || 0,
      eligible: p.id !== 'diger' && (!snap.thresholdEnabled || eligiblePartySet.has(p.id)),
    }))
    .sort((a, b) => b.seats - a.seats || b.pct - a.pct);

  const cbRankedCandidates = snap.cbCandidates
    .map((c) => ({
      cand: c,
      id: c.id,
      pct: cbNationalPct[c.id] || 0,
      provWins: cbProvinceWins[c.id] || 0,
    }))
    .sort((a, b) => b.pct - a.pct);

  return {
    progress: u,
    nationalOpenedPct,
    openedBoxes: natOpenedBoxes,
    totalBoxes: broadcastState.totalTurkeyBoxes,
    openedVotes: natOpenedVotes,
    totalVotes: natTotalVotes,
    mv: {
      nationalPct: mvNationalPct,
      seatsTotal: mvSeatsTotal,
      rankedParties: mvRankedParties,
      leaderParty: mvRankedParties[0] || null,
      provinceWins: mvProvinceWins,
    },
    cb: {
      nationalPct: cbNationalPct,
      rankedCandidates: cbRankedCandidates,
      leaderCandidate: cbRankedCandidates[0] || null,
      provinceWins: cbProvinceWins,
    },
    provinceData,
    regionData,
    districtData,
  };
}

/**
 * Yayın boyunca önemli dönüm noktalarını (Son Dakika başlıklarını) önceden örnekler;
 * böylece kullanıcı zaman çubuğunu ileri-geri sardığında bile o anki doğru başlık görünür.
 */
function precomputeBroadcastMilestones() {
  const milestones = [];
  const steps = 40;
  let passed10 = false;
  let passed25 = false;
  let passed50 = false;
  let passed75 = false;
  let passed90 = false;
  let prevMajorityLeader = null;
  let prevCb50Leader = null;
  const metroIds = [34, 6, 35, 16, 7];
  const prevMetroLeader = {};

  for (let i = 1; i <= steps; i++) {
    const u = i / steps;
    const fr = evaluateBroadcastFrame(u);
    if (!fr) continue;
    const pct = fr.nationalOpenedPct;

    if (!passed10 && pct >= 10) {
      passed10 = true;
      milestones.push({ u, text: `Türkiye genelinde açılan sandık oranı %${pct.toFixed(1)}'e ulaştı; ilk büyükşehir verileri geliyor.` });
    }
    if (!passed25 && pct >= 25) {
      passed25 = true;
      milestones.push({ u, text: `Sandıkların dörtte biri (%${pct.toFixed(1)}) açıldı; TBMM sandalye dağılımı şekilleniyor.` });
    }
    if (!passed50 && pct >= 50) {
      passed50 = true;
      milestones.push({ u, text: `KRİTİK EŞİK: Türkiye genelinde sandıkların yarısı (%${pct.toFixed(1)}) açıldı!` });
    }
    if (!passed75 && pct >= 75) {
      passed75 = true;
      milestones.push({ u, text: `Açılan sandık oranı %${pct.toFixed(1)} — metropol ilçelerden kritik sandıklar sisteme giriyor.` });
    }
    if (!passed90 && pct >= 90) {
      passed90 = true;
      milestones.push({ u, text: `Son düzlük: Sandıkların %${pct.toFixed(1)}'i açıldı, kesin sonuçlara yaklaşılıyor.` });
    }

    // 301 Çoğunluk kontrolü
    const topMv = fr.mv.rankedParties[0];
    if (topMv && topMv.seats >= 301 && prevMajorityLeader !== topMv.id) {
      prevMajorityLeader = topMv.id;
      milestones.push({
        u,
        text: `TBMM ÇOĞUNLUĞU: ${topMv.party.short} anlık ${topMv.seats} milletvekili ile 301 çoğunluk sınırının üzerine çıktı!`,
      });
    } else if (topMv && topMv.seats < 301 && prevMajorityLeader !== null) {
      prevMajorityLeader = null;
      milestones.push({
        u,
        text: `TBMM DENGESİ: Hiçbir parti tek başına 301 çoğunluk sınırında değil (${topMv.party.short}: ${topMv.seats} MV).`,
      });
    }

    // CB %50 + 1 kontrolü
    const topCb = fr.cb.rankedCandidates[0];
    if (topCb && topCb.pct > 50.0 && prevCb50Leader !== topCb.id) {
      prevCb50Leader = topCb.id;
      milestones.push({
        u,
        text: `CUMHURBAŞKANLIĞI: ${topCb.cand.name} %${topCb.pct.toFixed(2)} oy oranıyla %50+1 sınırının üzerinde!`,
      });
    } else if (topCb && topCb.pct <= 50.0 && prevCb50Leader !== null) {
      prevCb50Leader = null;
      milestones.push({
        u,
        text: `CB YARIŞI KIZIŞTI: Lider aday ${topCb.cand.name} (%${topCb.pct.toFixed(2)}) %50 sınırının altına geriledi.`,
      });
    }

    // Büyükşehir lider değişimleri
    for (const pid of metroIds) {
      const pDat = fr.provinceData[pid];
      if (!pDat || !pDat.mvWinnerId) continue;
      if (prevMetroLeader[pid] && prevMetroLeader[pid] !== pDat.mvWinnerId) {
        const winP = PARTY_MAP[pDat.mvWinnerId];
        milestones.push({
          u,
          text: `BÜYÜKŞEHİRDE EL DEĞİŞİMİ: ${pDat.province.name}'da ${winP ? winP.short : pDat.mvWinnerId} öne geçti (%${(pDat.mvVotes[pDat.mvWinnerId] || 0).toFixed(1)})!`,
        });
      }
      prevMetroLeader[pid] = pDat.mvWinnerId;
    }

    if (i === steps) {
      milestones.push({
        u: 1.0,
        text: `KESİN SONUÇLAR: Türkiye genelinde sandıkların %100.0'ı açıldı. Tüm sonuçlar Stüdyo senaryosuyla kesinleşti.`,
      });
    }
  }

  broadcastState.milestones = milestones;
}

/*************************************************************************
 * 16D. YAYIN OYNATMA DÖNGÜSÜ & ZAMAN ÇUBUĞU KONTROLÜ
 *************************************************************************/
function startNewBroadcast() {
  if (!state.sim) {
    if (typeof showToast === 'function') showToast('Önce simülasyon verisi hazırlanıyor...');
    return;
  }

  captureStudioSnapshotAndBuildModels(false);
  precomputeBroadcastMilestones();

  broadcastState.hasStarted = true;
  broadcastState.setupOpen = false;
  broadcastState.elapsedSec = 0;
  broadcastState.progress = 0;
  broadcastState.isPlaying = true;
  broadcastState.currentFrame = evaluateBroadcastFrame(0);

  updateBroadcastLayoutVisibility();
  ensureBroadcastMapsInitialized();
  renderBroadcastFrame(broadcastState.currentFrame);
  requestAnimationFrame(() => {
    ensureBroadcastMapsInitialized();
    if (broadcastState.currentFrame) renderBroadcastMaps(broadcastState.currentFrame);
  });
  resumeBroadcastPlayback();
}

function applyPendingStudioSyncToBroadcast() {
  if (!state.sim) return;
  const keepProgress = broadcastState.progress;
  captureStudioSnapshotAndBuildModels(true);
  precomputeBroadcastMilestones();
  broadcastState.currentFrame = evaluateBroadcastFrame(keepProgress);
  updateBroadcastLayoutVisibility();
  renderBroadcastFrame(broadcastState.currentFrame);
  if (typeof showToast === 'function') {
    showToast('Yeni Stüdyo senaryosu canlı yayına aktarıldı.');
  }
}

function dismissPendingStudioSync() {
  broadcastState.pendingStudioChanges = false;
  const syncBanner = document.getElementById('broadcastSyncBanner');
  if (syncBanner) syncBanner.classList.add('hidden');
  const badge = document.getElementById('broadcastTabSyncBadge');
  if (badge) badge.classList.add('hidden');
}

function resumeBroadcastPlayback() {
  if (!broadcastState.hasStarted) return;
  if (broadcastState.recording?.autoStopTimer) {
    clearTimeout(broadcastState.recording.autoStopTimer);
    broadcastState.recording.autoStopTimer = null;
  }
  if (broadcastState.progress >= 1) {
    broadcastState.elapsedSec = 0;
    broadcastState.progress = 0;
  }
  broadcastState.isPlaying = true;
  broadcastState.lastFrameTs = performance.now();
  broadcastState.lastVisualRenderTs = 0;
  updatePlaybackControlsUI();

  if (broadcastState.rafId) cancelAnimationFrame(broadcastState.rafId);
  broadcastState.rafId = requestAnimationFrame(broadcastAnimationTick);
}

function pauseBroadcastPlayback() {
  broadcastState.isPlaying = false;
  if (broadcastState.rafId) {
    cancelAnimationFrame(broadcastState.rafId);
    broadcastState.rafId = null;
  }
  updatePlaybackControlsUI();
}

function scrubBroadcastToProgress(newProgress, pauseFirst = true) {
  if (!broadcastState.hasStarted) return;
  if (pauseFirst && broadcastState.isPlaying) {
    pauseBroadcastPlayback();
  }
  const u = bcClamp(Number(newProgress) || 0, 0, 1);
  if (u < 1 && broadcastState.recording?.autoStopTimer) {
    clearTimeout(broadcastState.recording.autoStopTimer);
    broadcastState.recording.autoStopTimer = null;
  }
  broadcastState.progress = u;
  broadcastState.elapsedSec = u * broadcastState.durationSec;
  broadcastState.currentFrame = evaluateBroadcastFrame(u);
  renderBroadcastFrame(broadcastState.currentFrame);
  updatePlaybackControlsUI();
}

function stepBroadcastSeconds(deltaSec) {
  if (!broadcastState.hasStarted) return;
  const nextSec = bcClamp(broadcastState.elapsedSec + deltaSec, 0, broadcastState.durationSec);
  scrubBroadcastToProgress(nextSec / broadcastState.durationSec, true);
}

function broadcastAnimationTick(nowTs) {
  if (!broadcastState.isPlaying) return;

  const dtSec = Math.min(0.25, Math.max(0, (nowTs - broadcastState.lastFrameTs) / 1000));
  broadcastState.lastFrameTs = nowTs;

  broadcastState.elapsedSec += dtSec * broadcastState.playbackSpeed;
  if (broadcastState.elapsedSec >= broadcastState.durationSec) {
    broadcastState.elapsedSec = broadcastState.durationSec;
    broadcastState.progress = 1;
    broadcastState.isPlaying = false;
    broadcastState.currentFrame = evaluateBroadcastFrame(1);
    renderBroadcastFrame(broadcastState.currentFrame);
    updatePlaybackControlsUI();
    if (broadcastState.recording?.isRecording && !broadcastState.recording.autoStopTimer) {
      broadcastState.recording.autoStopTimer = setTimeout(() => {
        if (broadcastState.recording?.isRecording) {
          stopBroadcastRecording();
        }
      }, 1200);
    }
    return;
  }

  broadcastState.progress = bcClamp(broadcastState.elapsedSec / broadcastState.durationSec, 0, 1);

  updateBroadcastTimersOnly();
  if (nowTs - broadcastState.lastVisualRenderTs >= 55) {
    broadcastState.lastVisualRenderTs = nowTs;
    broadcastState.currentFrame = evaluateBroadcastFrame(broadcastState.progress);
    renderBroadcastFrame(broadcastState.currentFrame);
  }

  broadcastState.rafId = requestAnimationFrame(broadcastAnimationTick);
}

function updateBroadcastTimersOnly() {
  const curTxt = bcFormatClock(broadcastState.elapsedSec);
  const totTxt = bcFormatClock(broadcastState.durationSec);
  const timerEl = document.getElementById('bcTimerText');
  if (timerEl) timerEl.textContent = `${curTxt} / ${totTxt}`;
  const scrubCurEl = document.getElementById('bcScrubTimeCurrent');
  if (scrubCurEl) scrubCurEl.textContent = curTxt;
  const scrubTotEl = document.getElementById('bcScrubTimeTotal');
  if (scrubTotEl) scrubTotEl.textContent = totTxt;
  const sliderEl = document.getElementById('bcTimelineSlider');
  if (sliderEl && document.activeElement !== sliderEl) {
    sliderEl.value = String(Math.round(broadcastState.progress * 1000));
  }
}

function updatePlaybackControlsUI() {
  updateBroadcastTimersOnly();

  const ppBtn = document.getElementById('bcPlayPauseBtn');
  if (ppBtn) {
    if (broadcastState.isPlaying) {
      ppBtn.textContent = '⏸ Duraklat';
      ppBtn.className = 'px-4 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black transition shadow-sm min-w-[112px]';
    } else if (broadcastState.progress >= 1) {
      ppBtn.textContent = '↺ Tekrar Oynat';
      ppBtn.className = 'px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black transition shadow-sm min-w-[112px]';
    } else {
      ppBtn.textContent = '▶ Oynat';
      ppBtn.className = 'px-4 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black transition shadow-sm min-w-[112px]';
    }
  }

  const pill = document.getElementById('bcLiveStatusPill');
  if (pill) {
    if (broadcastState.progress >= 1) {
      pill.className = 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-black uppercase tracking-wider shrink-0';
      pill.innerHTML = `<span class="w-2 h-2 rounded-full bg-white"></span><span>KESİN SONUÇLAR</span>`;
    } else if (broadcastState.isPlaying) {
      pill.className = 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-black uppercase tracking-wider shrink-0';
      pill.innerHTML = `<span class="w-2 h-2 rounded-full bg-white animate-pulse"></span><span>CANLI YAYIN</span>`;
    } else {
      pill.className = 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500 text-slate-950 text-[11px] font-black uppercase tracking-wider shrink-0';
      pill.innerHTML = `<span class="w-2 h-2 rounded-full bg-slate-950"></span><span>DURAKLATILDI</span>`;
    }
  }

  const exportBtn = document.getElementById('bcExportJsonBtn');
  if (exportBtn) {
    const isCompleted = broadcastState.hasStarted && broadcastState.progress >= 1;
    exportBtn.classList.toggle('hidden', !isCompleted);
  }

  document.querySelectorAll('.bc-speed-btn').forEach((btn) => {
    const sp = Number(btn.getAttribute('data-bc-speed'));
    btn.className =
      sp === broadcastState.playbackSpeed
        ? 'bc-speed-btn px-2 py-0.5 rounded-lg font-extrabold bg-amber-400 text-slate-950 transition'
        : 'bc-speed-btn px-2 py-0.5 rounded-lg font-bold text-slate-300 hover:bg-slate-800 transition';
  });
}

function bcRoundMap(obj, decimals = 4) {
  const out = {};
  const factor = Math.pow(10, decimals);
  for (const [k, v] of Object.entries(obj || {})) {
    const num = Number(v);
    out[k] = Number.isFinite(num) ? Math.round(num * factor) / factor : 0;
  }
  return out;
}

function exportBroadcastStreamJson() {
  if (!broadcastState.hasStarted || broadcastState.progress < 1 || !broadcastState.snapshot) {
    if (typeof showToast === 'function') {
      showToast('Dışa aktarmak için yayının %100 tamamlanması gerekir.');
    }
    return;
  }

  const snap = broadcastState.snapshot;
  const finalFrame = broadcastState.currentFrame && broadcastState.currentFrame.progress >= 1
    ? broadcastState.currentFrame
    : evaluateBroadcastFrame(1);
  if (!finalFrame) return;

  const timelineSamples = [];
  const sampleCount = 20;
  for (let i = 0; i <= sampleCount; i++) {
    const u = i / sampleCount;
    const fr = i === sampleCount ? finalFrame : evaluateBroadcastFrame(u);
    if (!fr) continue;
    timelineSamples.push({
      progress: Number(u.toFixed(2)),
      elapsedSec: Number((u * broadcastState.durationSec).toFixed(2)),
      nationalOpenedPct: Number(fr.nationalOpenedPct.toFixed(4)),
      openedBoxes: fr.openedBoxes,
      openedVotes: Math.round(fr.openedVotes),
      mvNationalPct: bcRoundMap(fr.mv.nationalPct, 4),
      mvSeatsTotal: { ...fr.mv.seatsTotal },
      cbNationalPct: bcRoundMap(fr.cb.nationalPct, 4),
    });
  }

  const provincesList = Object.values(finalFrame.provinceData || {})
    .sort((a, b) => a.provId - b.provId)
    .map((p) => ({
      provId: p.provId,
      plate: p.province?.plate || String(p.provId).padStart(2, '0'),
      name: p.province?.name || '',
      mvCount: p.province?.mv || 0,
      openedPct: Number((p.openedPct || 0).toFixed(2)),
      openedBoxes: p.openedBoxes,
      totalBoxes: p.totalBoxes,
      openedVotes: Math.round(p.openedVotes || 0),
      totalVotes: Math.round(p.totalVotes || 0),
      mvWinnerId: p.mvWinnerId,
      mvVotes: bcRoundMap(p.mvVotes, 4),
      mvSeats: { ...(p.mvSeats || {}) },
      cbWinnerId: p.cbWinnerId,
      cbVotes: bcRoundMap(p.cbVotes, 4),
    }));

  const regionsList = Object.values(finalFrame.regionData || {}).map((r) => ({
    regionId: r.regionId,
    provId: r.provId,
    name: r.name,
    mvCount: r.mv,
    openedPct: Number((r.openedPct || 0).toFixed(2)),
    openedBoxes: r.openedBoxes,
    totalBoxes: r.totalBoxes,
    openedVotes: Math.round(r.openedVotes || 0),
    simVotes: bcRoundMap(r.simVotes, 4),
    seats: { ...(r.seats || {}) },
    cbVotes: bcRoundMap(r.cbVotes, 4),
  }));

  const districtsList = Object.values(finalFrame.districtData || {})
    .sort((a, b) => a.provId - b.provId || String(a.name).localeCompare(String(b.name), 'tr'))
    .map((d) => ({
      distId: d.distId,
      provId: d.provId,
      name: d.name,
      openedPct: Number((d.openedPct || 0).toFixed(2)),
      openedBoxes: d.openedBoxes,
      totalBoxes: d.totalBoxes,
      openedVotes: Math.round(d.openedVotes || 0),
      totalVotes: Math.round(d.totalVotes || 0),
      mvWinnerId: d.mvWinnerId,
      mvVotes: bcRoundMap(d.mvVotes, 4),
      cbWinnerId: d.cbWinnerId,
      cbVotes: bcRoundMap(d.cbVotes, 4),
    }));

  const payload = {
    meta: {
      app: 'Türkiye Seçim Simülasyonu v11',
      exportedAt: new Date().toISOString(),
      broadcastSeed: broadcastState.broadcastSeed,
      mode: broadcastState.mode,
      durationSec: broadcastState.durationSec,
      seatSystem: snap.seatSystem,
      cbRound: snap.cbRound,
      thresholdEnabled: snap.thresholdEnabled,
      thresholdPct: snap.thresholdPct,
      allianceMode: snap.allianceMode,
      alliances: (snap.alliances || []).map((a) => ({
        id: a.id,
        name: a.name,
        color: a.color,
        members: [...(a.members || [])],
      })),
    },
    parties: (snap.activeParties || []).map((p) => ({
      id: p.id,
      short: p.short,
      name: p.name,
      color: p.color,
    })),
    candidates: (snap.cbCandidates || []).map((c) => ({
      id: c.id,
      name: c.name,
      color: c.color,
      directPartyId: c.directPartyId || null,
    })),
    milestones: (broadcastState.milestones || []).map((m) => ({
      progress: Number((m.u || 0).toFixed(4)),
      elapsedSec: Number(((m.u || 0) * broadcastState.durationSec).toFixed(2)),
      text: m.text,
    })),
    streamTimeline: timelineSamples,
    finalResults: {
      summary: {
        nationalOpenedPct: Number(finalFrame.nationalOpenedPct.toFixed(4)),
        openedBoxes: finalFrame.openedBoxes,
        totalBoxes: finalFrame.totalBoxes,
        openedVotes: Math.round(finalFrame.openedVotes),
        totalVotes: Math.round(finalFrame.totalVotes),
      },
      parliament: (finalFrame.mv.rankedParties || []).map((r) => ({
        id: r.id,
        short: r.party?.short || r.id,
        name: r.party?.name || r.id,
        pct: Number((r.pct || 0).toFixed(4)),
        seats: r.seats || 0,
        provinceWins: r.provWins || 0,
        eligible: Boolean(r.eligible),
      })),
      presidential: (finalFrame.cb.rankedCandidates || []).map((r) => ({
        id: r.id,
        name: r.cand?.name || r.id,
        pct: Number((r.pct || 0).toFixed(4)),
        provinceWins: r.provWins || 0,
      })),
      provinces: provincesList,
      electoralRegions: regionsList,
      districts: districtsList,
    },
  };

  const now = new Date();
  const stamp = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
    '-',
    String(now.getHours()).padStart(2, '0'),
    String(now.getMinutes()).padStart(2, '0'),
    String(now.getSeconds()).padStart(2, '0'),
  ].join('');

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `secim-gecesi-yayin-${stamp}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  if (typeof showToast === 'function') {
    showToast('Seçim gecesi yayın verileri JSON dosyası olarak indirildi.');
  }
}

function pickBroadcastRecorderMimeType() {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return '';
  }
  const candidates = [
    'video/mp4;codecs=avc1.42E01E',
    'video/mp4;codecs=avc1.4D401E',
    'video/mp4;codecs=avc1',
    'video/mp4;codecs=h264',
    'video/mp4',
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return '';
}

function updateBroadcastRecordButtonUI() {
  const btn = document.getElementById('bcRecordVideoBtn');
  if (!btn) return;
  const rec = broadcastState.recording;

  if (rec.isFinalizing) {
    btn.disabled = true;
    btn.className = 'px-3 py-2 rounded-xl bg-amber-500 text-slate-950 border border-amber-300 text-xs font-extrabold transition shadow-sm inline-flex items-center gap-1.5 opacity-90 cursor-wait';
    btn.innerHTML = `<span>⏳</span><span>Kaydediliyor...</span>`;
    return;
  }

  btn.disabled = false;
  if (rec.isRecording) {
    const recSec = Math.max(0, (Date.now() - rec.startedAtMs) / 1000);
    btn.className = 'px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white border border-rose-400 text-xs font-extrabold transition shadow-sm inline-flex items-center gap-1.5 cursor-pointer tabular-nums';
    btn.innerHTML = `<span class="w-2 h-2 rounded-full bg-white animate-ping"></span><span>Kaydı Bitir · ${bcFormatClock(recSec)}</span>`;
  } else {
    btn.className = 'px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white border border-indigo-400/60 text-xs font-extrabold transition shadow-sm inline-flex items-center gap-1.5 cursor-pointer';
    btn.innerHTML = `<span>🎥</span><span>MP4 Kaydet</span>`;
  }
}

function clearBroadcastRecordingTimers() {
  const rec = broadcastState.recording;
  if (rec.timerInterval) {
    clearInterval(rec.timerInterval);
    rec.timerInterval = null;
  }
  if (rec.autoStopTimer) {
    clearTimeout(rec.autoStopTimer);
    rec.autoStopTimer = null;
  }
}

function cleanupBroadcastRecordingStream() {
  const rec = broadcastState.recording;
  clearBroadcastRecordingTimers();
  if (rec.stream) {
    try {
      rec.stream.getTracks().forEach((track) => track.stop());
    } catch (_) {}
  }
  rec.stream = null;
  rec.recorder = null;
  rec.chunks = [];
  rec.isRecording = false;
  rec.isFinalizing = false;
  updateBroadcastRecordButtonUI();
}

function stopBroadcastRecording() {
  const rec = broadcastState.recording;
  if (!rec.isRecording && !rec.recorder) return;

  if (rec.autoStopTimer) {
    clearTimeout(rec.autoStopTimer);
    rec.autoStopTimer = null;
  }
  if (rec.timerInterval) {
    clearInterval(rec.timerInterval);
    rec.timerInterval = null;
  }

  if (rec.recorder && rec.recorder.state !== 'inactive') {
    rec.isRecording = false;
    rec.isFinalizing = true;
    updateBroadcastRecordButtonUI();
    try {
      rec.recorder.stop();
    } catch (err) {
      console.error('Kayıt durdurma hatası:', err);
      cleanupBroadcastRecordingStream();
    }
  } else {
    cleanupBroadcastRecordingStream();
  }
}

async function startBroadcastRecording() {
  const rec = broadcastState.recording;
  if (rec.isRecording || rec.isFinalizing) return;

  if (!broadcastState.hasStarted) {
    if (typeof showToast === 'function') {
      showToast('Kayıt için önce Canlı Yayını Başlat düğmesine basın.');
    }
    return;
  }

  if (!navigator.mediaDevices || typeof navigator.mediaDevices.getDisplayMedia !== 'function' || typeof MediaRecorder === 'undefined') {
    if (typeof showToast === 'function') {
      showToast('Tarayıcınız ekran yakalama ile video kaydını desteklemiyor.');
    }
    return;
  }

  let stream;
  try {
    stream = await navigator.mediaDevices.getDisplayMedia({
      video: {
        frameRate: { ideal: 30, max: 60 },
      },
      audio: false,
      preferCurrentTab: true,
    });
  } catch (err) {
    if (err && (err.name === 'NotAllowedError' || err.name === 'AbortError')) {
      if (typeof showToast === 'function') {
        showToast('Ekran yakalama izni iptal edildi veya tarayıcı/iframe tarafından engellendi.');
      }
    } else {
      console.error('Ekran yakalama hatası:', err);
      if (typeof showToast === 'function') {
        showToast('Ekran yakalama başlatılamadı: ' + (err?.message || 'Bilinmeyen hata'));
      }
    }
    return;
  }

  const videoTrack = stream.getVideoTracks()[0];
  if (!videoTrack) {
    stream.getTracks().forEach((t) => t.stop());
    if (typeof showToast === 'function') showToast('Video akışı alınamadı.');
    return;
  }

  // Geçerli sekme seçildiyse yalnızca Canlı Yayın alanına kırpmayı dene (destekleyen tarayıcılarda)
  if (typeof videoTrack.cropTo === 'function' && typeof window.CropTarget?.fromElement === 'function') {
    try {
      const arenaEl = document.getElementById('broadcastLiveArena');
      if (arenaEl) {
        const cropTarget = await window.CropTarget.fromElement(arenaEl);
        await videoTrack.cropTo(cropTarget);
      }
    } catch (_) {
      // Başka pencere/ekran seçildiğinde tam yakalama ile devam edilir
    }
  }

  const mimeType = pickBroadcastRecorderMimeType();
  let recorder;
  try {
    recorder = mimeType
      ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 4500000 })
      : new MediaRecorder(stream);
  } catch (_) {
    try {
      recorder = new MediaRecorder(stream);
    } catch (err2) {
      stream.getTracks().forEach((t) => t.stop());
      if (typeof showToast === 'function') {
        showToast('Video kaydedici başlatılamadı: ' + (err2?.message || err2));
      }
      return;
    }
  }

  rec.stream = stream;
  rec.recorder = recorder;
  rec.chunks = [];
  rec.mimeType = recorder.mimeType || mimeType || 'video/mp4';
  rec.isRecording = true;
  rec.isFinalizing = false;
  rec.startedAtMs = Date.now();

  videoTrack.onended = () => {
    if (rec.isRecording || (rec.recorder && rec.recorder.state !== 'inactive')) {
      stopBroadcastRecording();
    }
  };

  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) {
      rec.chunks.push(e.data);
    }
  };

  recorder.onerror = (e) => {
    console.error('MediaRecorder hatası:', e);
    cleanupBroadcastRecordingStream();
    if (typeof showToast === 'function') {
      showToast('Video kaydı sırasında bir hata oluştu.');
    }
  };

  recorder.onstop = () => {
    const chunks = rec.chunks.slice();
    const actualMime = (recorder.mimeType || rec.mimeType || 'video/mp4').toLowerCase();
    const isWebm = actualMime.includes('webm') && !actualMime.includes('mp4');
    cleanupBroadcastRecordingStream();

    if (chunks.length === 0) {
      if (typeof showToast === 'function') {
        showToast('Kaydedilecek video verisi oluşmadı.');
      }
      return;
    }

    const blob = new Blob(chunks, { type: actualMime || 'video/mp4' });
    const now = new Date();
    const stamp = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, '0'),
      String(now.getDate()).padStart(2, '0'),
      '-',
      String(now.getHours()).padStart(2, '0'),
      String(now.getMinutes()).padStart(2, '0'),
      String(now.getSeconds()).padStart(2, '0'),
    ].join('');
    const ext = isWebm ? 'webm' : 'mp4';

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `secim-gecesi-yayin-${stamp}.${ext}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);

    if (typeof showToast === 'function') {
      showToast(
        isWebm
          ? 'Tarayıcınız doğrudan MP4 kaydını desteklemediği için video WebM olarak indirildi.'
          : 'Seçim gecesi yayını MP4 video olarak indirildi.'
      );
    }
  };

  recorder.start(250);
  rec.timerInterval = setInterval(updateBroadcastRecordButtonUI, 250);
  updateBroadcastRecordButtonUI();

  // Kayıt başlarken yayın tamamlanmışsa başa sarıp otomatik oynat, duraklatılmışsa devam ettir
  if (!broadcastState.isPlaying) {
    if (broadcastState.progress >= 1) {
      scrubBroadcastToProgress(0, false);
    }
    resumeBroadcastPlayback();
  }

  if (typeof showToast === 'function') {
    showToast('Ekran kaydı başladı. Yayın %100 tamamlandığında veya durdurduğunuzda indirilecektir.');
  }
}

function toggleBroadcastRecording() {
  if (broadcastState.recording?.isRecording) {
    stopBroadcastRecording();
  } else {
    startBroadcastRecording();
  }
}

/*************************************************************************
 * 16E. YAYIN DÜZENİ (TEK HARİTA vs ÇİFT HARİTA) & HARİTA RENDER MOTORU
 *************************************************************************/
function updateBroadcastLayoutVisibility() {
  const setupPanel = document.getElementById('broadcastSetupPanel');
  const liveArena = document.getElementById('broadcastLiveArena');
  if (setupPanel) setupPanel.classList.toggle('hidden', !broadcastState.setupOpen);
  if (liveArena) liveArena.classList.toggle('hidden', broadcastState.setupOpen || !broadcastState.hasStarted);

  const showMv = broadcastState.mode === 'both' || broadcastState.mode === 'mv';
  const showCb = broadcastState.mode === 'both' || broadcastState.mode === 'cb';
  const isDual = broadcastState.mode === 'both';

  const mvScore = document.getElementById('bcMvScoreboardCard');
  const cbScore = document.getElementById('bcCbScoreboardCard');
  if (mvScore) {
    mvScore.classList.toggle('hidden', !showMv);
    mvScore.classList.toggle('xl:col-span-6', isDual);
    mvScore.classList.toggle('xl:col-span-12', !isDual && showMv);
  }
  if (cbScore) {
    cbScore.classList.toggle('hidden', !showCb);
    cbScore.classList.toggle('xl:col-span-6', isDual);
    cbScore.classList.toggle('xl:col-span-12', !isDual && showCb);
  }

  const mapsWrapper = document.getElementById('bcMapsWrapper');
  const mvMapCard = document.getElementById('bcMvMapCard');
  const cbMapCard = document.getElementById('bcCbMapCard');
  if (mapsWrapper) {
    mapsWrapper.className = isDual
      ? 'xl:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-3.5'
      : 'xl:col-span-8 grid grid-cols-1 gap-3.5';
  }
  if (mvMapCard) mvMapCard.classList.toggle('hidden', !showMv);
  if (cbMapCard) cbMapCard.classList.toggle('hidden', !showCb);

  const inspMv = document.getElementById('bcInspMvSection');
  const inspCb = document.getElementById('bcInspCbSection');
  if (inspMv) inspMv.classList.toggle('hidden', !showMv);
  if (inspCb) inspCb.classList.toggle('hidden', !showCb);

  const hdrTitle = document.getElementById('bcBroadcastHeaderTitle');
  const hdrMeta = document.getElementById('bcBroadcastHeaderMeta');
  if (hdrTitle) {
    hdrTitle.textContent =
      broadcastState.mode === 'mv'
        ? 'SEÇİM GECESİ ÖZEL YAYINI · TBMM MİLLETVEKİLİ SEÇİMİ'
        : broadcastState.mode === 'cb'
          ? `SEÇİM GECESİ ÖZEL YAYINI · CUMHURBAŞKANLIĞI ${broadcastState.cbRound}. TUR`
          : `SEÇİM GECESİ ÖZEL YAYINI · TBMM + CUMHURBAŞKANLIĞI (${broadcastState.cbRound}. TUR)`;
  }
  if (hdrMeta) {
    const sysLbl = broadcastState.seatSystem === 'milliBakiye' ? 'Milli Bakiye (4 Aşama)' : "D'Hondt (87 Çevre)";
    hdrMeta.textContent = `81 İl · 973 İlçe · ${sysLbl} · S-Eğrisi Sandık Akışı`;
  }

  const cbMapTitle = document.getElementById('bcCbMapTitle');
  if (cbMapTitle) {
    cbMapTitle.textContent = `🇹🇷 Cumhurbaşkanlığı Haritası (${broadcastState.cbRound}. Tur)`;
  }
  const cbScoreTitle = document.getElementById('bcCbScoreTitle');
  if (cbScoreTitle) {
    cbScoreTitle.textContent = `Cumhurbaşkanlığı ${broadcastState.cbRound}. Tur Canlı Oy Yarışı`;
  }
}

function getBroadcastViewBox() {
  return typeof TURKEY_SVG_VIEWBOX === 'string' ? TURKEY_SVG_VIEWBOX : '-15 -15 1470 660';
}

function enforceBroadcastSvgContainerSizing(svgNode) {
  if (!svgNode) return;
  svgNode.style.width = '100%';
  svgNode.style.height = '100%';
  svgNode.style.display = 'block';
  const parent = svgNode.parentElement;
  if (parent) {
    parent.style.display = 'block';
    parent.style.width = '100%';
    parent.style.aspectRatio = '19 / 10';
    parent.style.minHeight = '260px';
  }
}

function buildSingleBroadcastMapContext(svgSelector, kind) {
  if (typeof d3 === 'undefined' || typeof TURKEY_SVG_PROVINCES === 'undefined') return null;
  const svg = d3.select(svgSelector);
  if (svg.empty()) return null;

  enforceBroadcastSvgContainerSizing(svg.node());

  const svgData = TURKEY_SVG_PROVINCES || {};
  const provList = typeof PROVINCES !== 'undefined' && Array.isArray(PROVINCES) ? PROVINCES : [];
  const mappedProvinces = provList
    .filter((p) => svgData[p.id] && svgData[p.id].d)
    .map((p) => ({
      ...p,
      _d: svgData[p.id].d,
      _center: svgData[p.id].center,
    }));

  if (mappedProvinces.length === 0) return null;

  svg.selectAll('*').remove();
  svg
    .attr('viewBox', getBroadcastViewBox())
    .attr('preserveAspectRatio', 'xMidYMid meet');

  const rootG = svg.append('g').attr('class', `bc-${kind}-root`);
  const nationalDistLayer = rootG
    .append('g')
    .attr('class', `bc-${kind}-nat-dist-layer`)
    .attr('stroke-linecap', 'round')
    .attr('stroke-linejoin', 'round')
    .style('display', 'none');
  const provLayer = rootG
    .append('g')
    .attr('class', `bc-${kind}-prov-layer`)
    .attr('stroke-linecap', 'round')
    .attr('stroke-linejoin', 'round');
  const focusedDistLayer = rootG
    .append('g')
    .attr('class', `bc-${kind}-focus-dist-layer`)
    .attr('stroke-linecap', 'round')
    .attr('stroke-linejoin', 'round')
    .style('display', 'none');
  const labelLayer = rootG
    .append('g')
    .attr('class', `bc-${kind}-label-layer`)
    .style('pointer-events', 'none');

  const zoomBehavior = d3
    .zoom()
    .scaleExtent([1, 16])
    .translateExtent([
      [-60, -60],
      [1500, 700],
    ])
    .on('zoom', (event) => {
      rootG.attr('transform', event.transform);
    });
  svg.call(zoomBehavior).on('dblclick.zoom', null);

  const provPaths = provLayer
    .selectAll('path')
    .data(mappedProvinces, (d) => d.id)
    .enter()
    .append('path')
    .attr('class', 'bc-province-path')
    .attr('data-prov-id', (d) => d.id)
    .attr('d', (d) => d._d)
    .attr('fill', '#e2e8f0')
    .attr('stroke', '#ffffff')
    .attr('stroke-width', 1.35)
    .attr('stroke-linejoin', 'round')
    .style('cursor', 'pointer')
    .on('mouseenter', (event, d) => showBroadcastTooltip(event, d.id, null))
    .on('mousemove', (event) => {
      if (typeof moveMapTooltip === 'function') moveMapTooltip(event);
    })
    .on('mouseleave', () => {
      if (typeof hideMapTooltip === 'function') hideMapTooltip();
    })
    .on('click', (event, d) => {
      event.stopPropagation();
      selectAndZoomBroadcastProvince(d.id);
    });

  const provCenters = {};
  provPaths.each(function (d) {
    if (Array.isArray(d._center) && d._center.length === 2) {
      provCenters[d.id] = d._center;
      return;
    }
    try {
      const bb = this.getBBox();
      if (bb && bb.width > 0 && bb.height > 0) {
        provCenters[d.id] = [bb.x + bb.width / 2, bb.y + bb.height / 2];
      }
    } catch (_) {}
  });

  const getProvLabelFontSize = (name) => {
    const len = (name || '').length;
    if (len >= 12) return '6.3px';
    if (len >= 9) return '7.0px';
    if (len >= 7) return '7.5px';
    return '8.0px';
  };

  const labelTexts = labelLayer
    .selectAll('text')
    .data(mappedProvinces, (d) => d.id)
    .enter()
    .append('text')
    .attr('x', (d) => provCenters[d.id]?.[0] || 0)
    .attr('y', (d) => provCenters[d.id]?.[1] || 0)
    .attr('text-anchor', 'middle')
    .attr('dominant-baseline', 'central')
    .attr('font-size', (d) => getProvLabelFontSize(d.name || PROVINCE_MAP[d.id]?.name || ''))
    .attr('font-weight', '800')
    .attr('fill', '#0f172a')
    .attr('paint-order', 'stroke')
    .attr('stroke', 'rgba(255,255,255,0.9)')
    .attr('stroke-width', '2px')
    .text((d) => d.name || PROVINCE_MAP[d.id]?.name || '');

  return {
    kind,
    svg,
    rootG,
    nationalDistLayer,
    provLayer,
    focusedDistLayer,
    labelLayer,
    provPaths,
    labelTexts,
    zoomBehavior,
    builtNatDist: false,
    builtFocusProvId: null,
  };
}

function ensureBroadcastMapsInitialized() {
  const liveArena = document.getElementById('broadcastLiveArena');
  if (liveArena && liveArena.classList.contains('hidden')) return;

  if (!broadcastState.mvMapCtx || broadcastState.mvMapCtx.provPaths.empty()) {
    broadcastState.mvMapCtx = buildSingleBroadcastMapContext('#broadcastMvMapSvg', 'mv');
  } else {
    enforceBroadcastSvgContainerSizing(broadcastState.mvMapCtx.svg.node());
  }

  if (!broadcastState.cbMapCtx || broadcastState.cbMapCtx.provPaths.empty()) {
    broadcastState.cbMapCtx = buildSingleBroadcastMapContext('#broadcastCbMapSvg', 'cb');
  } else {
    enforceBroadcastSvgContainerSizing(broadcastState.cbMapCtx.svg.node());
  }
}

function ensureBroadcastNationalDistrictsLayer(ctx) {
  if (!ctx || ctx.builtNatDist) return;
  const allDistData = getProvinceDistrictsDataMap();
  if (!allDistData) return;

  const allDistricts = [];
  for (const pk of Object.keys(allDistData)) {
    const cfg = allDistData[pk];
    for (const d of cfg.districts || []) {
      allDistricts.push({ ...d, provId: cfg.provId });
    }
  }

  ctx.nationalDistLayer
    .selectAll('path')
    .data(allDistricts, (d) => d.id)
    .enter()
    .append('path')
    .attr('class', 'bc-national-district-path')
    .attr('d', (d) => d.d)
    .attr('fill', '#e2e8f0')
    .attr('stroke', '#ffffff')
    .attr('stroke-width', 0.25)
    .on('mouseenter', (event, d) => showBroadcastTooltip(event, d.provId, d.id))
    .on('mousemove', (event) => {
      if (typeof moveMapTooltip === 'function') moveMapTooltip(event);
    })
    .on('mouseleave', () => {
      if (typeof hideMapTooltip === 'function') hideMapTooltip();
    })
    .on('click', (event, d) => {
      event.stopPropagation();
      inspectBroadcastDistrict(d.provId, d.id);
    });

  ctx.builtNatDist = true;
}

function ensureBroadcastFocusedDistrictPaths(ctx, provId) {
  if (!ctx || !provId) return;
  if (ctx.builtFocusProvId === provId) return;

  const allDistData = getProvinceDistrictsDataMap();
  const cfg = allDistData?.[provId];
  ctx.focusedDistLayer.selectAll('*').remove();

  if (!cfg || !Array.isArray(cfg.districts)) {
    ctx.builtFocusProvId = provId;
    return;
  }

  ctx.focusedDistLayer
    .selectAll('path')
    .data(cfg.districts, (d) => d.id)
    .enter()
    .append('path')
    .attr('class', 'bc-district-path')
    .attr('d', (d) => d.d)
    .attr('fill', '#e2e8f0')
    .attr('stroke', '#ffffff')
    .attr('stroke-width', 0.45)
    .on('mouseenter', (event, d) => showBroadcastTooltip(event, provId, d.id))
    .on('mousemove', (event) => {
      if (typeof moveMapTooltip === 'function') moveMapTooltip(event);
    })
    .on('mouseleave', () => {
      if (typeof hideMapTooltip === 'function') hideMapTooltip();
    })
    .on('click', (event, d) => {
      event.stopPropagation();
      inspectBroadcastDistrict(provId, d.id);
    });

  ctx.builtFocusProvId = provId;
}

function zoomBroadcastContextToProvince(ctx, provId) {
  if (!ctx || !provId) return;
  const targetNode = ctx.provLayer.selectAll('path').filter((d) => Number(d.id) === Number(provId)).node();
  if (!targetNode) return;
  try {
    const bb = targetNode.getBBox();
    if (!bb || bb.width <= 0 || bb.height <= 0) return;
    const vb = getBroadcastViewBox().split(/\s+/).map(Number);
    const vbX = vb[0] || -15;
    const vbY = vb[1] || -15;
    const W = vb[2] || 1470;
    const H = vb[3] || 660;
    const scale = bcClamp(Math.min((W * 0.68) / Math.max(10, bb.width), (H * 0.68) / Math.max(10, bb.height)), 1.8, 13);
    const tx = vbX + W / 2 - scale * (bb.x + bb.width / 2);
    const ty = vbY + H / 2 - scale * (bb.y + bb.height / 2);
    ctx.svg.transition().duration(320).call(ctx.zoomBehavior.transform, d3.zoomIdentity.translate(tx, ty).scale(scale));
  } catch (_) {}
}

function resetBroadcastMapZoom(ctx, clearProvinceZoom = true) {
  if (clearProvinceZoom) {
    broadcastState.zoomedProvinceId = null;
  }
  if (ctx) {
    ctx.svg.transition().duration(260).call(ctx.zoomBehavior.transform, d3.zoomIdentity);
  }
  if (broadcastState.currentFrame) {
    renderBroadcastMaps(broadcastState.currentFrame);
  }
}

function selectAndZoomBroadcastProvince(provId) {
  const pid = Number(provId);
  if (!PROVINCE_MAP[pid]) return;
  broadcastState.selectedProvinceId = pid;
  broadcastState.selectedRegionId = null;
  broadcastState.selectedDistrictId = null;
  broadcastState.zoomedProvinceId = pid;
  broadcastState.mvMapLevel = 'province';
  broadcastState.cbMapLevel = 'province';

  ensureBroadcastMapsInitialized();
  if (broadcastState.mvMapCtx) zoomBroadcastContextToProvince(broadcastState.mvMapCtx, pid);
  if (broadcastState.cbMapCtx) zoomBroadcastContextToProvince(broadcastState.cbMapCtx, pid);

  if (broadcastState.currentFrame) {
    renderBroadcastFrame(broadcastState.currentFrame);
  }
}

function inspectBroadcastDistrict(provId, distId) {
  const pid = Number(provId);
  if (!PROVINCE_MAP[pid]) return;
  broadcastState.selectedProvinceId = pid;
  broadcastState.selectedDistrictId = distId || null;
  broadcastState.selectedRegionId = null;
  if (broadcastState.currentFrame) {
    renderBroadcastMaps(broadcastState.currentFrame);
    renderBroadcastInspector(broadcastState.currentFrame);
  }
}

function computeMvEntityColorForRegion(mvVotes, mvWinnerId, openedPct) {
  if (!mvWinnerId || openedPct <= 0.001) {
    return { fill: '#e2e8f0', opacity: 1 };
  }
  const snap = broadcastState.snapshot;
  if (broadcastState.mvMapMode === 'alliance' && snap && snap.alliances.length > 0) {
    const blocks = [];
    const inAll = new Set();
    for (const a of snap.alliances) {
      if (!a.members || a.members.length === 0) continue;
      let sum = 0;
      for (const m of a.members) {
        inAll.add(m);
        sum += mvVotes[m] || 0;
      }
      blocks.push({ color: a.color, sum });
    }
    for (const p of snap.activeParties) {
      if (inAll.has(p.id)) continue;
      blocks.push({ color: p.color, sum: mvVotes[p.id] || 0 });
    }
    blocks.sort((a, b) => b.sum - a.sum);
    const top = blocks[0];
    const op = bcClamp(0.42 + (openedPct / 100) * 0.58, 0.42, 1);
    return { fill: top ? top.color : '#94a3b8', opacity: op };
  }

  const pObj = PARTY_MAP[mvWinnerId];
  const op = bcClamp(0.42 + (openedPct / 100) * 0.58, 0.42, 1);
  return { fill: pObj ? pObj.color : '#64748b', opacity: op };
}

function computeCbColorForRegion(cbWinnerId, openedPct) {
  if (!cbWinnerId || openedPct <= 0.001) {
    return { fill: '#e2e8f0', opacity: 1 };
  }
  const cand = broadcastState.snapshot?.cbCandById?.[cbWinnerId];
  const op = bcClamp(0.42 + (openedPct / 100) * 0.58, 0.42, 1);
  return { fill: cand ? cand.color : '#7c3aed', opacity: op };
}

function renderSingleBroadcastMap(ctx, frame, level, isMv) {
  if (!ctx || !frame) return;
  const zoomedPid = broadcastState.zoomedProvinceId;
  const isNatDist = level === 'district';

  ctx.nationalDistLayer.style('display', isNatDist ? null : 'none');
  ctx.provLayer.style('display', isNatDist ? 'none' : null);
  ctx.focusedDistLayer.style('display', !isNatDist && zoomedPid ? null : 'none');
  ctx.labelLayer.style('display', !isNatDist && !zoomedPid ? null : 'none');

  if (isNatDist) {
    ensureBroadcastNationalDistrictsLayer(ctx);
    ctx.nationalDistLayer.selectAll('path').each(function (d) {
      const dd = frame.districtData[d.id];
      const styled = isMv
        ? computeMvEntityColorForRegion(dd?.mvVotes || {}, dd?.mvWinnerId, dd?.openedPct || 0)
        : computeCbColorForRegion(dd?.cbWinnerId, dd?.openedPct || 0);
      const isSel = broadcastState.selectedDistrictId === d.id;
      d3.select(this)
        .attr('fill', styled.fill)
        .attr('fill-opacity', styled.opacity)
        .attr('stroke', isSel ? '#0f172a' : '#ffffff')
        .attr('stroke-width', isSel ? 1.1 : 0.25);
    });
    return;
  }

  ctx.provPaths.each(function (d) {
    const pd = frame.provinceData[d.id];
    const isDimmed = zoomedPid && zoomedPid !== d.id;
    const isSel = broadcastState.selectedProvinceId === d.id;
    const styled = isMv
      ? computeMvEntityColorForRegion(pd?.mvVotes || {}, pd?.mvWinnerId, pd?.openedPct || 0)
      : computeCbColorForRegion(pd?.cbWinnerId, pd?.openedPct || 0);

    d3.select(this)
      .attr('fill', styled.fill)
      .attr('fill-opacity', isDimmed ? 0.22 : styled.opacity)
      .attr('stroke', isSel ? '#0f172a' : '#ffffff')
      .attr('stroke-width', isSel ? 1.8 : 0.9);
  });

  if (zoomedPid) {
    ensureBroadcastFocusedDistrictPaths(ctx, zoomedPid);
    ctx.focusedDistLayer.selectAll('path').each(function (d) {
      const dd = frame.districtData[d.id];
      const styled = isMv
        ? computeMvEntityColorForRegion(dd?.mvVotes || {}, dd?.mvWinnerId, dd?.openedPct || 0)
        : computeCbColorForRegion(dd?.cbWinnerId, dd?.openedPct || 0);
      const isSel = broadcastState.selectedDistrictId === d.id;
      d3.select(this)
        .attr('fill', styled.fill)
        .attr('fill-opacity', styled.opacity)
        .attr('stroke', isSel ? '#0f172a' : '#ffffff')
        .attr('stroke-width', isSel ? 1.5 : 0.5);
    });
  }
}

function renderBroadcastMaps(frame) {
  if (!frame) return;
  const showMv = broadcastState.mode === 'both' || broadcastState.mode === 'mv';
  const showCb = broadcastState.mode === 'both' || broadcastState.mode === 'cb';
  const zoomedPid = broadcastState.zoomedProvinceId;
  const zoomedName = zoomedPid ? PROVINCE_MAP[zoomedPid]?.name : null;

  if (showMv && broadcastState.mvMapCtx) {
    renderSingleBroadcastMap(broadcastState.mvMapCtx, frame, broadcastState.mvMapLevel, true);
    const exitBtn = document.getElementById('bcMvExitZoomBtn');
    if (exitBtn) exitBtn.classList.toggle('hidden', !zoomedPid);
    const badge = document.getElementById('bcMvMapBadge');
    if (badge) {
      badge.textContent = zoomedName
        ? `${zoomedName} İlçeleri · Açılan: %${(frame.provinceData[zoomedPid]?.openedPct || 0).toFixed(1)}`
        : broadcastState.mvMapLevel === 'district'
          ? '973 İlçe · Canlı MV'
          : '81 İl · Canlı MV';
    }
  }

  if (showCb && broadcastState.cbMapCtx) {
    renderSingleBroadcastMap(broadcastState.cbMapCtx, frame, broadcastState.cbMapLevel, false);
    const exitBtn = document.getElementById('bcCbExitZoomBtn');
    if (exitBtn) exitBtn.classList.toggle('hidden', !zoomedPid);
    const badge = document.getElementById('bcCbMapBadge');
    if (badge) {
      badge.textContent = zoomedName
        ? `${zoomedName} İlçeleri · Açılan: %${(frame.provinceData[zoomedPid]?.openedPct || 0).toFixed(1)}`
        : broadcastState.cbMapLevel === 'district'
          ? `973 İlçe · CB ${broadcastState.cbRound}. Tur`
          : `81 İl · CB ${broadcastState.cbRound}. Tur`;
    }
  }

  document.querySelectorAll('.bc-mv-level-btn').forEach((btn) => {
    const act = btn.getAttribute('data-bc-mv-level') === broadcastState.mvMapLevel;
    btn.className = act
      ? 'bc-mv-level-btn px-2 py-0.5 rounded-md font-extrabold bg-slate-900 text-white transition'
      : 'bc-mv-level-btn px-2 py-0.5 rounded-md font-bold text-slate-600 hover:bg-slate-200 transition';
  });
  document.querySelectorAll('.bc-mv-mode-btn').forEach((btn) => {
    const act = btn.getAttribute('data-bc-mv-mode') === broadcastState.mvMapMode;
    btn.className = act
      ? 'bc-mv-mode-btn px-2 py-0.5 rounded-md font-extrabold bg-amber-600 text-white transition'
      : 'bc-mv-mode-btn px-2 py-0.5 rounded-md font-bold text-amber-900 hover:bg-amber-100 transition';
  });
  document.querySelectorAll('.bc-cb-level-btn').forEach((btn) => {
    const act = btn.getAttribute('data-bc-cb-level') === broadcastState.cbMapLevel;
    btn.className = act
      ? 'bc-cb-level-btn px-2 py-0.5 rounded-md font-extrabold bg-violet-700 text-white transition'
      : 'bc-cb-level-btn px-2 py-0.5 rounded-md font-bold text-violet-900 hover:bg-violet-100 transition';
  });
}

/*************************************************************************
 * 16F. CANLI SKOR TABLOLARI, BÖLGE/İLÇE DENETÇİSİ VE TOOLTIP RENDER
 *************************************************************************/
function renderBroadcastFrame(frame) {
  if (!frame || !broadcastState.snapshot) return;

  updateBroadcastTimersOnly();

  // Üst Açılan Sandık Göstergesi
  const pctEl = document.getElementById('bcOpenedPctText');
  if (pctEl) pctEl.textContent = `%${frame.nationalOpenedPct.toFixed(1)}`;
  const barEl = document.getElementById('bcOpenedProgressBar');
  if (barEl) barEl.style.width = `${bcClamp(frame.nationalOpenedPct, 0, 100).toFixed(2)}%`;
  const boxesEl = document.getElementById('bcOpenedBoxesText');
  if (boxesEl) boxesEl.textContent = `${bcFormatInt(frame.openedBoxes)} / ${bcFormatInt(frame.totalBoxes)} Sandık`;
  const votesEl = document.getElementById('bcOpenedVotesText');
  if (votesEl) votesEl.textContent = `${bcFormatInt(frame.openedVotes)} Geçerli Oy`;

  // Son Dakika TV Alt Yazısı
  const flashEl = document.getElementById('bcFlashHeadlineText');
  if (flashEl) {
    let activeHeadline = 'Sandıklar açılmaya başladı. Türkiye genelinden ilk veriler yayın merkezine ulaşıyor...';
    for (const m of broadcastState.milestones) {
      if (frame.progress >= m.u - 1e-6) {
        activeHeadline = m.text;
      } else {
        break;
      }
    }
    flashEl.textContent = activeHeadline;
  }

  // TBMM Canlı Skor Kartı
  const showMv = broadcastState.mode === 'both' || broadcastState.mode === 'mv';
  if (showMv) {
    const mvBar = document.getElementById('bcMvParliamentBar');
    const mvPills = document.getElementById('bcMvPartyPills');
    const mvMajBadge = document.getElementById('bcMvMajorityBadge');
    const rankedWithSeats = frame.mv.rankedParties.filter((r) => r.seats > 0);
    const assignedSeats = rankedWithSeats.reduce((acc, r) => acc + r.seats, 0);

    if (mvBar) {
      if (assignedSeats <= 0) {
        mvBar.innerHTML = `<div class="w-full h-full flex items-center justify-center text-[11px] font-bold text-slate-500">Sandık verisi bekleniyor...</div>`;
      } else {
        mvBar.innerHTML = rankedWithSeats
          .map((r) => {
            const w = (r.seats / 600) * 100;
            return `<div style="width:${w.toFixed(3)}%;background:${r.party.color}" title="${escapeHtml(r.party.short)}: ${r.seats} MV (%${r.pct.toFixed(1)})" class="h-full transition-all duration-150"></div>`;
          })
          .join('');
      }
    }

    const topMv = frame.mv.rankedParties[0];
    if (mvMajBadge) {
      if (!topMv || assignedSeats === 0) {
        mvMajBadge.textContent = 'Çoğunluk Sınırı: 301 MV';
      } else if (topMv.seats >= 301) {
        mvMajBadge.textContent = `✓ ${topMv.party.short} Çoğunlukta (${topMv.seats} MV)`;
        mvMajBadge.className = 'text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-950 border border-emerald-300 tabular-nums';
      } else {
        mvMajBadge.textContent = `1.: ${topMv.party.short} (${topMv.seats} MV) · 301'e ${301 - topMv.seats} kaldı`;
        mvMajBadge.className = 'text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 tabular-nums';
      }
    }

    if (mvPills) {
      mvPills.innerHTML = frame.mv.rankedParties
        .filter((r) => r.seats > 0 || r.pct >= 0.5)
        .map((r) => {
          const underBadge =
            broadcastState.snapshot.thresholdEnabled && !r.eligible && r.id !== 'diger' && frame.openedVotes > 0
              ? `<span class="text-[9px] px-1 rounded bg-rose-100 text-rose-800 font-extrabold">Baraj Altı</span>`
              : '';
          return `
            <div class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-50 border border-slate-200">
              <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${r.party.color}"></span>
              <span class="font-extrabold text-slate-900">${escapeHtml(r.party.short)}</span>
              <span class="font-black text-slate-950">${r.seats} MV</span>
              <span class="text-[11px] font-semibold text-slate-500">(%${r.pct.toFixed(1)})</span>
              ${underBadge}
            </div>
          `;
        })
        .join('');
    }
  }

  // Cumhurbaşkanlığı Canlı Skor Kartı
  const showCb = broadcastState.mode === 'both' || broadcastState.mode === 'cb';
  if (showCb) {
    const cbBar = document.getElementById('bcCbVoteBar');
    const cbPills = document.getElementById('bcCbCandidatePills');
    const cbBadge = document.getElementById('bcCbRoundStatusBadge');

    if (cbBar) {
      if (frame.openedVotes <= 0 || frame.cb.rankedCandidates.length === 0) {
        cbBar.innerHTML = `<div class="w-full h-full flex items-center justify-center text-[11px] font-bold text-slate-500">Sandık verisi bekleniyor...</div>`;
      } else {
        cbBar.innerHTML = frame.cb.rankedCandidates
          .map((r) => `<div style="width:${r.pct.toFixed(3)}%;background:${r.cand.color}" title="${escapeHtml(r.cand.name)}: %${r.pct.toFixed(2)}" class="h-full transition-all duration-150"></div>`)
          .join('');
      }
    }

    const topCb = frame.cb.rankedCandidates[0];
    if (cbBadge) {
      if (!topCb || frame.openedVotes <= 0) {
        cbBadge.textContent = '%50 + 1 Sınırı';
        cbBadge.className = 'text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-violet-100 text-violet-950 border border-violet-200 tabular-nums';
      } else if (topCb.pct > 50) {
        cbBadge.textContent = `✓ ${topCb.cand.name} %50+1 Üzerinde (%${topCb.pct.toFixed(2)})`;
        cbBadge.className = 'text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-950 border border-emerald-300 tabular-nums';
      } else {
        cbBadge.textContent = broadcastState.cbRound === 1 ? '2. Tur Görünümü (%50 Altı)' : '%50 + 1 Yarışı';
        cbBadge.className = 'text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-950 border border-amber-300 tabular-nums';
      }
    }

    if (cbPills) {
      cbPills.innerHTML = frame.cb.rankedCandidates
        .map(
          (r) => `
          <div class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-violet-50/70 border border-violet-200">
            <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${r.cand.color}"></span>
            <span class="font-extrabold text-slate-900">${escapeHtml(r.cand.name)}</span>
            <span class="font-black text-violet-950">%${r.pct.toFixed(2)}</span>
            <span class="text-[10.5px] font-semibold text-slate-500">(${r.provWins} İl)</span>
          </div>
        `
        )
        .join('');
    }
  }

  renderBroadcastMaps(frame);
  renderBroadcastInspector(frame);
}

function renderBroadcastInspector(frame) {
  if (!frame || !broadcastState.snapshot) return;
  const pid = broadcastState.selectedProvinceId || 34;
  const pDat = frame.provinceData[pid];
  if (!pDat) return;

  const distId = broadcastState.selectedDistrictId;
  const dDat = distId ? frame.districtData[distId] : null;
  const regId = !dDat ? broadcastState.selectedRegionId : null;
  const rDat = regId ? frame.regionData[regId] : null;

  const badgeEl = document.getElementById('bcInspPlateBadge');
  const titleEl = document.getElementById('bcInspTitle');
  const metaEl = document.getElementById('bcInspMeta');
  const backBtn = document.getElementById('bcInspBackBtn');
  const openPctEl = document.getElementById('bcInspOpenedPct');
  const openBarEl = document.getElementById('bcInspOpenedBar');
  const openBoxEl = document.getElementById('bcInspOpenedBoxes');

  if (badgeEl) badgeEl.textContent = pDat.province.plate;
  if (backBtn) backBtn.classList.toggle('hidden', !dDat && !rDat);

  let activeOpenedPct = pDat.openedPct;
  let activeOpenedBoxes = pDat.openedBoxes;
  let activeTotalBoxes = pDat.totalBoxes;
  let activeOpenedVotes = pDat.openedVotes;
  let activeMvVotes = pDat.mvVotes;
  let activeMvSeats = pDat.mvSeats;
  let activeCbVotes = pDat.cbVotes;

  if (dDat) {
    if (titleEl) titleEl.textContent = `${dDat.name} (${pDat.province.name})`;
    if (metaEl) metaEl.textContent = `İlçe Canlı Detayı · ${pDat.province.region}`;
    activeOpenedPct = dDat.openedPct;
    activeOpenedBoxes = dDat.openedBoxes;
    activeTotalBoxes = dDat.totalBoxes;
    activeOpenedVotes = dDat.openedVotes;
    activeMvVotes = dDat.mvVotes;
    activeMvSeats = null;
    activeCbVotes = dDat.cbVotes;
  } else if (rDat) {
    if (titleEl) titleEl.textContent = rDat.name;
    if (metaEl) metaEl.textContent = `${rDat.mv} Milletvekili · Seçim Çevresi`;
    activeOpenedPct = rDat.openedPct ?? pDat.openedPct;
    activeOpenedBoxes = rDat.openedBoxes ?? pDat.openedBoxes;
    activeTotalBoxes = rDat.totalBoxes ?? pDat.totalBoxes;
    activeOpenedVotes = rDat.openedVotes ?? pDat.openedVotes;
    activeMvVotes = rDat.simVotes;
    activeMvSeats = rDat.seats;
    activeCbVotes = rDat.cbVotes || pDat.cbVotes;
  } else {
    if (titleEl) titleEl.textContent = pDat.province.name;
    if (metaEl) metaEl.textContent = `${pDat.province.mv} Milletvekili · ${pDat.province.region}`;
  }

  if (openPctEl) openPctEl.textContent = `%${activeOpenedPct.toFixed(1)}`;
  if (openBarEl) openBarEl.style.width = `${bcClamp(activeOpenedPct, 0, 100).toFixed(1)}%`;
  if (openBoxEl) {
    openBoxEl.textContent = `${bcFormatInt(activeOpenedBoxes)} / ${bcFormatInt(activeTotalBoxes)} Sandık · ${bcFormatInt(activeOpenedVotes)} Oy`;
  }

  const regConfigs = typeof getProvinceElectoralRegions === 'function' ? getProvinceElectoralRegions(pid) : null;
  const regWrap = document.getElementById('bcInspRegionsWrap');
  const regBtns = document.getElementById('bcInspRegionButtons');
  if (regWrap && regBtns) {
    if (regConfigs && regConfigs.length > 1) {
      regWrap.classList.remove('hidden');
      regBtns.innerHTML =
        `<button type="button" data-bc-insp-region="" class="px-2 py-0.5 rounded-md text-[10px] font-bold border transition ${!regId && !dDat ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'}">İl Geneli</button>` +
        regConfigs
          .map(
            (rc) =>
              `<button type="button" data-bc-insp-region="${rc.id}" class="px-2 py-0.5 rounded-md text-[10px] font-bold border transition ${regId === rc.id ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-slate-700 border-slate-200 hover:bg-indigo-50'}">${escapeHtml(rc.shortName)} (${rc.mv})</button>`
          )
          .join('');
    } else {
      regWrap.classList.add('hidden');
    }
  }

  // Canlı MV Tablosu
  const mvBody = document.getElementById('bcInspMvBody');
  const mvLeaderBadge = document.getElementById('bcInspMvLeaderBadge');
  if (mvBody) {
    const rows = broadcastState.snapshot.activeParties
      .map((p) => ({
        p,
        pct: activeMvVotes[p.id] || 0,
        seats: activeMvSeats ? activeMvSeats[p.id] || 0 : null,
      }))
      .filter((x) => x.pct > 0.05 || (x.seats && x.seats > 0))
      .sort((a, b) => b.pct - a.pct);

    if (mvLeaderBadge) {
      mvLeaderBadge.textContent =
        activeOpenedVotes > 0 && rows[0] ? `1.: ${rows[0].p.short} (%${rows[0].pct.toFixed(1)})` : 'Bekleniyor';
    }

    mvBody.innerHTML =
      rows.length === 0
        ? `<tr><td colspan="3" class="py-2 px-2 text-center text-slate-400">Henüz sandık açılmadı</td></tr>`
        : rows
            .map(
              (r) => `
              <tr>
                <td class="py-1 px-2 font-bold text-slate-800 flex items-center gap-1.5">
                  <span class="w-2 h-2 rounded-full shrink-0" style="background:${r.p.color}"></span>
                  <span>${escapeHtml(r.p.short)}</span>
                </td>
                <td class="py-1 px-2 text-right font-extrabold text-slate-900">%${r.pct.toFixed(1)}</td>
                <td class="py-1 px-2 text-right font-black text-indigo-800">${r.seats !== null ? `${r.seats} MV` : '—'}</td>
              </tr>
            `
            )
            .join('');
  }

  // Canlı CB Tablosu
  const cbBody = document.getElementById('bcInspCbBody');
  const cbLeaderBadge = document.getElementById('bcInspCbLeaderBadge');
  if (cbBody) {
    const cRows = broadcastState.snapshot.cbCandidates
      .map((c) => ({ c, pct: activeCbVotes[c.id] || 0 }))
      .sort((a, b) => b.pct - a.pct);

    if (cbLeaderBadge) {
      cbLeaderBadge.textContent =
        activeOpenedVotes > 0 && cRows[0] ? `1.: ${cRows[0].c.name} (%${cRows[0].pct.toFixed(1)})` : 'Bekleniyor';
    }

    const topPct = cRows[0]?.pct || 0;
    cbBody.innerHTML =
      activeOpenedVotes <= 0 || cRows.length === 0
        ? `<tr><td colspan="3" class="py-2 px-2 text-center text-slate-400">Henüz sandık açılmadı</td></tr>`
        : cRows
            .map((r, idx) => {
              const gapTxt = idx === 0 ? 'Lider' : `-${(topPct - r.pct).toFixed(1)}`;
              return `
                <tr>
                  <td class="py-1 px-2 font-bold text-slate-800 flex items-center gap-1.5">
                    <span class="w-2 h-2 rounded-full shrink-0" style="background:${r.c.color}"></span>
                    <span class="truncate max-w-[130px]">${escapeHtml(r.c.name)}</span>
                  </td>
                  <td class="py-1 px-2 text-right font-extrabold text-violet-950">%${r.pct.toFixed(1)}</td>
                  <td class="py-1 px-2 text-right text-slate-500 font-semibold">${gapTxt}</td>
                </tr>
              `;
            })
            .join('');
  }

  // Seçili ilin ilçeleri listesi
  const allDistData = getProvinceDistrictsDataMap();
  const dists = allDistData?.[pid]?.districts || [];
  const dCountEl = document.getElementById('bcInspDistrictsCount');
  const dListEl = document.getElementById('bcInspDistrictsList');
  if (dCountEl) dCountEl.textContent = `${dists.length} İlçe`;
  if (dListEl) {
    dListEl.innerHTML = dists
      .map((d) => {
        const dd = frame.districtData[d.id];
        const oPct = dd ? dd.openedPct : 0;
        const winParty = dd?.mvWinnerId ? PARTY_MAP[dd.mvWinnerId] : null;
        const winCand = dd?.cbWinnerId ? broadcastState.snapshot.cbCandById?.[dd.cbWinnerId] : null;
        const isSelected = broadcastState.selectedDistrictId === d.id;
        const badgeHtml =
          oPct > 0
            ? broadcastState.mode === 'cb' && winCand
              ? `<span class="px-1 rounded text-[9.5px] font-extrabold text-white max-w-[78px] truncate" style="background:${winCand.color}">${escapeHtml(winCand.name)}</span>`
              : winParty
                ? `<span class="px-1 rounded text-[9.5px] font-extrabold text-white" style="background:${winParty.color}">${escapeHtml(winParty.short)}</span>`
                : ''
            : '';
        return `
          <button
            type="button"
            data-bc-insp-dist="${d.id}"
            class="w-full text-left px-2 py-1 rounded-lg border text-[10.5px] flex items-center justify-between gap-2 transition ${
              isSelected
                ? 'bg-amber-50 border-amber-400 font-extrabold text-slate-950'
                : 'bg-slate-50/80 hover:bg-slate-100 border-slate-200/80 text-slate-700'
            }"
          >
            <span class="truncate font-bold">${escapeHtml(d.name)}</span>
            <span class="flex items-center gap-1.5 shrink-0 tabular-nums">
              ${badgeHtml}
              <span class="text-[10px] font-bold text-slate-600">%${oPct.toFixed(0)}</span>
            </span>
          </button>
        `;
      })
      .join('');
  }
}

function showBroadcastTooltip(event, provId, distId = null) {
  const tip = document.getElementById('mapTooltip');
  const frame = broadcastState.currentFrame;
  if (!tip || !frame || !broadcastState.snapshot) return;

  const pid = Number(provId);
  const pDat = frame.provinceData[pid];
  if (!pDat) return;

  const dDat = distId ? frame.districtData[distId] : null;
  const title = dDat ? `${dDat.name} · ${pDat.province.name}` : `${pDat.province.plate} · ${pDat.province.name}`;
  const openPct = dDat ? dDat.openedPct : pDat.openedPct;
  const openBoxes = dDat ? dDat.openedBoxes : pDat.openedBoxes;
  const totalBoxes = dDat ? dDat.totalBoxes : pDat.totalBoxes;
  const mvVotes = dDat ? dDat.mvVotes : pDat.mvVotes;
  const cbVotes = dDat ? dDat.cbVotes : pDat.cbVotes;

  const showMv = broadcastState.mode === 'both' || broadcastState.mode === 'mv';
  const showCb = broadcastState.mode === 'both' || broadcastState.mode === 'cb';

  const topMvRows = broadcastState.snapshot.activeParties
    .map((p) => ({ p, pct: mvVotes[p.id] || 0, seats: !dDat ? pDat.mvSeats[p.id] || 0 : 0 }))
    .filter((x) => x.pct > 0.1 || x.seats > 0)
    .sort((a, b) => b.pct - a.pct)
    .slice(0, 4);

  const topCbRows = broadcastState.snapshot.cbCandidates
    .map((c) => ({ c, pct: cbVotes[c.id] || 0 }))
    .sort((a, b) => b.pct - a.pct)
    .slice(0, 3);

  const mvHtml =
    showMv && topMvRows.length > 0
      ? `<div class="space-y-1">
          <div class="text-[9.5px] font-bold uppercase text-slate-400">TBMM Milletvekili</div>
          ${topMvRows
            .map(
              (r) => `
              <div class="flex items-center justify-between text-[11px]">
                <span class="flex items-center gap-1.5 font-bold">
                  <span class="w-2 h-2 rounded-full" style="background:${r.p.color}"></span>
                  <span>${escapeHtml(r.p.short)}</span>
                </span>
                <span class="font-extrabold">%${r.pct.toFixed(1)} ${!dDat && r.seats > 0 ? `<span class="text-amber-300">(${r.seats} MV)</span>` : ''}</span>
              </div>
            `
            )
            .join('')}
        </div>`
      : '';

  const cbHtml =
    showCb && topCbRows.length > 0
      ? `<div class="space-y-1 ${showMv && topMvRows.length > 0 ? 'pt-1 border-t border-slate-800' : ''}">
          <div class="text-[9.5px] font-bold uppercase text-violet-300">Cumhurbaşkanlığı (${broadcastState.cbRound}. Tur)</div>
          ${topCbRows
            .map(
              (r) => `
              <div class="flex items-center justify-between text-[11px]">
                <span class="flex items-center gap-1.5 font-bold truncate max-w-[155px]">
                  <span class="w-2 h-2 rounded-full shrink-0" style="background:${r.c.color}"></span>
                  <span class="truncate">${escapeHtml(r.c.name)}</span>
                </span>
                <span class="font-extrabold text-violet-200">%${r.pct.toFixed(1)}</span>
              </div>
            `
            )
            .join('')}
        </div>`
      : '';

  tip.innerHTML = `
    <div class="space-y-2 tabular-nums">
      <div class="flex items-center justify-between gap-2 border-b border-slate-700 pb-1.5">
        <span class="font-black text-white text-xs truncate">${escapeHtml(title)}</span>
        <span class="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-black shrink-0">
          Açılan: %${openPct.toFixed(1)}
        </span>
      </div>
      <div class="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
        <div class="h-full bg-amber-400" style="width:${bcClamp(openPct, 0, 100).toFixed(1)}%"></div>
      </div>
      <div class="text-[10px] text-slate-400">${bcFormatInt(openBoxes)} / ${bcFormatInt(totalBoxes)} Sandık</div>

      ${
        openPct <= 0.01
          ? `<div class="text-[11px] text-slate-300 italic">Bu bölgede henüz sandık açılmadı.</div>`
          : `${mvHtml}${cbHtml}`
      }
    </div>
  `;

  tip.classList.remove('hidden');
  if (typeof moveMapTooltip === 'function') moveMapTooltip(event);
}

/*************************************************************************
 * 16G. OLAY DİNLEYİCİLERİ & MODÜL BAŞLATMA
 *************************************************************************/
function initBroadcastModule() {
  if (broadcastState.initialized) return;
  broadcastState.initialized = true;
  broadcastState.activeSignature = computeCurrentSimSignature();
  updateBroadcastSetupSummary();

  document.querySelectorAll('.main-tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      switchMainTab(btn.getAttribute('data-main-tab'));
    });
  });

  document.querySelectorAll('.bc-mode-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      broadcastState.mode = btn.getAttribute('data-bc-mode') || 'both';
      syncSetupButtonsUI();
    });
  });
  document.querySelectorAll('.bc-duration-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      broadcastState.durationUnit = 'sec';
      const val = Math.max(1, Number(btn.getAttribute('data-bc-duration')) || 60);
      setBroadcastDurationSec(val, true);
    });
  });

  const manualDurationInput = document.getElementById('bcManualDurationInput');
  if (manualDurationInput) {
    manualDurationInput.addEventListener('input', () => {
      const parsed = parseManualDurationSeconds(manualDurationInput.value, broadcastState.durationUnit);
      if (parsed !== null) {
        setBroadcastDurationSec(parsed, false);
      }
    });
    manualDurationInput.addEventListener('change', () => {
      const parsed = parseManualDurationSeconds(manualDurationInput.value, broadcastState.durationUnit);
      if (parsed !== null) {
        setBroadcastDurationSec(parsed, true);
      } else {
        manualDurationInput.value = formatDurationInputDisplay(broadcastState.durationSec, broadcastState.durationUnit);
        if (typeof showToast === 'function') {
          showToast('Geçerli bir süre girin (örn: 45, 5dk veya 02:30).');
        }
      }
    });
    manualDurationInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        manualDurationInput.blur();
      }
    });
  }

  document.querySelectorAll('.bc-duration-unit-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextUnit = btn.getAttribute('data-bc-duration-unit') === 'min' ? 'min' : 'sec';
      broadcastState.durationUnit = nextUnit;
      const parsed = manualDurationInput
        ? parseManualDurationSeconds(manualDurationInput.value, nextUnit)
        : null;
      if (parsed !== null) {
        setBroadcastDurationSec(parsed, false);
      } else {
        syncSetupButtonsUI(true);
      }
    });
  });

  document.querySelectorAll('.bc-system-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      broadcastState.seatSystem = btn.getAttribute('data-bc-system') || 'dhondt';
      syncSetupButtonsUI();
    });
  });
  document.querySelectorAll('.bc-round-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      broadcastState.cbRound = Number(btn.getAttribute('data-bc-round')) === 2 ? 2 : 1;
      syncSetupButtonsUI();
      updateBroadcastSetupSummary();
    });
  });

  const startBtn = document.getElementById('broadcastStartBtn');
  if (startBtn) startBtn.addEventListener('click', startNewBroadcast);

  const recordVideoBtn = document.getElementById('bcRecordVideoBtn');
  if (recordVideoBtn) recordVideoBtn.addEventListener('click', toggleBroadcastRecording);

  const exportJsonBtn = document.getElementById('bcExportJsonBtn');
  if (exportJsonBtn) exportJsonBtn.addEventListener('click', exportBroadcastStreamJson);

  const openSetupBtn = document.getElementById('broadcastOpenSetupBtn');
  if (openSetupBtn) {
    openSetupBtn.addEventListener('click', () => {
      if (broadcastState.recording?.isRecording) {
        stopBroadcastRecording();
      }
      pauseBroadcastPlayback();
      broadcastState.setupOpen = true;
      syncSetupButtonsUI();
      updateBroadcastSetupSummary();
      updateBroadcastLayoutVisibility();
    });
  }

  const closeSetupBtn = document.getElementById('broadcastCloseSetupBtn');
  if (closeSetupBtn) {
    closeSetupBtn.addEventListener('click', () => {
      broadcastState.setupOpen = false;
      updateBroadcastLayoutVisibility();
      updatePlaybackControlsUI();
      if (broadcastState.currentFrame) renderBroadcastFrame(broadcastState.currentFrame);
    });
  }

  const applySyncBtn = document.getElementById('broadcastApplySyncBtn');
  if (applySyncBtn) applySyncBtn.addEventListener('click', applyPendingStudioSyncToBroadcast);

  const dismissSyncBtn = document.getElementById('broadcastDismissSyncBtn');
  if (dismissSyncBtn) dismissSyncBtn.addEventListener('click', dismissPendingStudioSync);

  const playPauseBtn = document.getElementById('bcPlayPauseBtn');
  if (playPauseBtn) {
    playPauseBtn.addEventListener('click', () => {
      if (broadcastState.isPlaying) pauseBroadcastPlayback();
      else resumeBroadcastPlayback();
    });
  }

  const restartBtn = document.getElementById('bcRestartBtn');
  if (restartBtn) {
    restartBtn.addEventListener('click', () => {
      scrubBroadcastToProgress(0, false);
      resumeBroadcastPlayback();
    });
  }

  const stepBackBtn = document.getElementById('bcStepBackBtn');
  if (stepBackBtn) stepBackBtn.addEventListener('click', () => stepBroadcastSeconds(-5));

  const stepFwdBtn = document.getElementById('bcStepForwardBtn');
  if (stepFwdBtn) stepFwdBtn.addEventListener('click', () => stepBroadcastSeconds(5));

  const timelineSlider = document.getElementById('bcTimelineSlider');
  if (timelineSlider) {
    timelineSlider.addEventListener('input', (e) => {
      const val = Number(e.target.value) || 0;
      scrubBroadcastToProgress(val / 1000, true);
    });
  }

  document.querySelectorAll('.bc-speed-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      broadcastState.playbackSpeed = Number(btn.getAttribute('data-bc-speed')) || 1;
      updatePlaybackControlsUI();
    });
  });

  document.querySelectorAll('.bc-mv-level-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      broadcastState.mvMapLevel = btn.getAttribute('data-bc-mv-level') || 'province';
      if (broadcastState.mvMapLevel === 'district') broadcastState.zoomedProvinceId = null;
      if (broadcastState.currentFrame) renderBroadcastMaps(broadcastState.currentFrame);
    });
  });
  document.querySelectorAll('.bc-mv-mode-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      broadcastState.mvMapMode = btn.getAttribute('data-bc-mv-mode') || 'winner';
      if (broadcastState.currentFrame) renderBroadcastMaps(broadcastState.currentFrame);
    });
  });
  document.querySelectorAll('.bc-cb-level-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      broadcastState.cbMapLevel = btn.getAttribute('data-bc-cb-level') || 'province';
      if (broadcastState.cbMapLevel === 'district') broadcastState.zoomedProvinceId = null;
      if (broadcastState.currentFrame) renderBroadcastMaps(broadcastState.currentFrame);
    });
  });

  const bindZoomBtns = (prefix, getCtx) => {
    const zi = document.getElementById(`${prefix}ZoomInBtn`);
    const zo = document.getElementById(`${prefix}ZoomOutBtn`);
    const zr = document.getElementById(`${prefix}ZoomResetBtn`);
    const ex = document.getElementById(`${prefix}ExitZoomBtn`);
    if (zi) zi.addEventListener('click', () => { const c = getCtx(); if (c) c.svg.transition().duration(200).call(c.zoomBehavior.scaleBy, 1.5); });
    if (zo) zo.addEventListener('click', () => { const c = getCtx(); if (c) c.svg.transition().duration(200).call(c.zoomBehavior.scaleBy, 1 / 1.5); });
    if (zr) zr.addEventListener('click', () => { resetBroadcastMapZoom(broadcastState.mvMapCtx, true); resetBroadcastMapZoom(broadcastState.cbMapCtx, true); });
    if (ex) ex.addEventListener('click', () => { resetBroadcastMapZoom(broadcastState.mvMapCtx, true); resetBroadcastMapZoom(broadcastState.cbMapCtx, true); });
  };
  bindZoomBtns('bcMv', () => broadcastState.mvMapCtx);
  bindZoomBtns('bcCb', () => broadcastState.cbMapCtx);

  const inspBackBtn = document.getElementById('bcInspBackBtn');
  if (inspBackBtn) {
    inspBackBtn.addEventListener('click', () => {
      broadcastState.selectedRegionId = null;
      broadcastState.selectedDistrictId = null;
      if (broadcastState.currentFrame) {
        renderBroadcastMaps(broadcastState.currentFrame);
        renderBroadcastInspector(broadcastState.currentFrame);
      }
    });
  }

  const regBtnsEl = document.getElementById('bcInspRegionButtons');
  if (regBtnsEl) {
    regBtnsEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-bc-insp-region]');
      if (!btn) return;
      const rid = btn.getAttribute('data-bc-insp-region') || null;
      broadcastState.selectedRegionId = rid;
      broadcastState.selectedDistrictId = null;
      if (broadcastState.currentFrame) {
        renderBroadcastInspector(broadcastState.currentFrame);
      }
    });
  }

  const distListEl = document.getElementById('bcInspDistrictsList');
  if (distListEl) {
    distListEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-bc-insp-dist]');
      if (!btn) return;
      const did = btn.getAttribute('data-bc-insp-dist');
      inspectBroadcastDistrict(broadcastState.selectedProvinceId, did);
    });
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => {
      if (typeof initBroadcastModule === 'function') initBroadcastModule();
    }, 0);
  });
} else {
  setTimeout(() => {
    if (typeof initBroadcastModule === 'function') initBroadcastModule();
  }, 0);
}
