'use strict';

/*************************************************************************
 * 14. YARDIMCI FONKSİYONLAR, VERİ İÇE AKTARMA VE AKSİYONLAR
 *************************************************************************/
function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById('toastBanner');
  if (!el) return;
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 3000);
}

function selectProvince(provId, preferredDistrictId = null, zoomOnMainMap = false, preferredRegionId = null) {
  const pid = Number(provId);
  if (!PROVINCE_MAP[pid]) return;
  const prevZoomed = state.zoomedProvinceId;
  state.selectedProvinceId = pid;

  const distSim = state.sim?.districtDemos?.[pid];
  // İl tıklandığında otomatik ilçe seçilmez; ancak özellikle bir ilçe ID'si verildiyse seçilir
  if (preferredDistrictId && distSim?.districtResults?.[preferredDistrictId]) {
    state.selectedDistrictId = preferredDistrictId;
  } else {
    state.selectedDistrictId = null;
  }

  const provRegions = state.sim?.provinceResults?.[pid]?.regionById || null;
  if (preferredRegionId && provRegions?.[preferredRegionId]) {
    state.selectedRegionId = preferredRegionId;
  } else {
    state.selectedRegionId = null;
  }

  if (zoomOnMainMap) {
    state.mapLevel = 'province';
    state.zoomedProvinceId = pid;
  } else if (state.zoomedProvinceId !== null) {
    state.zoomedProvinceId = pid;
  }

  renderSummaryCards();
  updateMapVisuals();
  if (state.zoomedProvinceId === pid && state.mapLevel === 'province' && (zoomOnMainMap || prevZoomed !== pid)) {
    zoomMainMapToProvince(pid);
  }
  try {
    renderDistrictDemoPanel();
  } catch (err) {
    console.error('İlçe tablosu hatası:', err);
    showToast('İlçe tablosu çizilirken hata: ' + (err?.message || err));
  }
  renderProvinceDetail();
  renderMilliBakiyeInspector();
  renderTableBody();
}

function selectElectoralRegion(regionId) {
  if (!regionId) {
    // İl Geneli seçildi
    state.selectedRegionId = null;
    state.selectedDistrictId = null;
    renderSummaryCards();
    updateMapVisuals();
    renderDistrictDemoPanel();
    renderProvinceDetail();
    return;
  }

  const regCfg = typeof ELECTORAL_REGION_BY_ID !== 'undefined' ? ELECTORAL_REGION_BY_ID[regionId] : null;
  if (!regCfg) return;

  const pid = Number(regCfg.provId);
  const needZoom = state.mapLevel === 'province' && state.zoomedProvinceId !== pid;
  state.selectedProvinceId = pid;
  state.selectedRegionId = regionId;
  state.selectedDistrictId = null;
  if (state.mapLevel === 'province') {
    state.zoomedProvinceId = pid;
  }

  renderSummaryCards();
  updateMapVisuals();
  if (needZoom) {
    zoomMainMapToProvince(pid);
  }
  renderDistrictDemoPanel();
  renderProvinceDetail();
  renderMilliBakiyeInspector();
  renderTableBody();
}

function clearDistrictAndRegionSelection() {
  state.selectedDistrictId = null;
  state.selectedRegionId = null;
  renderSummaryCards();
  updateMapVisuals();
  renderDistrictDemoPanel();
  renderProvinceDetail();
}

function selectProvinceAndDistrict(provId, distId) {
  const pid = Number(provId);
  if (!PROVINCE_MAP[pid]) return;
  selectProvince(pid, distId, true, null);
  const distName = state.sim?.districtDemos?.[pid]?.districtResults?.[distId]?.district?.name;
  const provName = PROVINCE_MAP[pid].name;
  if (distName) {
    showToast(`${provName} · ${distName} seçildi.`);
  }
}

function selectDistrict(distId) {
  if (!distId) return;
  state.selectedDistrictId = distId;
  updateMapVisuals();
  renderProvinceDetail();
  renderDistrictDemoPanel();
}

function setMapLevel(level) {
  if (level !== 'province' && level !== 'district') return;
  if (state.mapLevel === level && !state.zoomedProvinceId) return;
  state.mapLevel = level;
  if (level === 'district') {
    state.zoomedProvinceId = null;
  }
  renderSummaryCards();
  updateMapVisuals();
  if (level === 'district') {
    showToast('Türkiye Geneli 973 İlçe Haritası açıldı. Yakınlaştırmak için fare tekerleğini kullanabilirsiniz.');
  }
}

function setMainMapParty(partyId) {
  if (!PARTY_MAP[partyId]) return;
  state.mapPartyId = partyId;
  state.mapMode = 'party';
  renderSummaryCards();
  updateMapVisuals();
  renderProvinceDetail();
}

function setDistrictMapParty(partyId) {
  if (!PARTY_MAP[partyId]) return;
  state.districtMapPartyId = partyId;
  state.districtMapMode = 'party';
  renderDistrictDemoPanel();
}

function focusPartyOnMaps(partyId) {
  if (!PARTY_MAP[partyId]) return;
  const alreadyFocused =
    state.electionView === 'parliament' &&
    state.mapMode === 'party' &&
    state.mapPartyId === partyId;

  state.electionView = 'parliament';
  if (alreadyFocused) {
    state.mapMode = 'winner';
    state.districtMapMode = 'winner';
    renderSummaryCards();
    updateMapVisuals();
    renderDistrictDemoPanel();
    renderProvinceDetail();
    renderTableBody();
    showToast('Harita "Kazanan Parti" görünümüne döndürüldü.');
    return;
  }

  state.mapMode = 'party';
  state.mapPartyId = partyId;
  state.districtMapMode = 'party';
  state.districtMapPartyId = partyId;
  renderSummaryCards();
  updateMapVisuals();
  renderDistrictDemoPanel();
  renderProvinceDetail();
  renderTableBody();
  showToast(`MV haritasında ${PARTY_MAP[partyId].short} oy dağılımı gösteriliyor.`);
}

function syncColorsInCurrentSim() {
  const sim = state.sim;
  if (!sim) return;
  const allById = Object.fromEntries(state.alliances.map((a) => [a.id, a]));

  if (Array.isArray(sim.allianceStats)) {
    for (const st of sim.allianceStats) {
      if (allById[st.id]) st.color = allById[st.id].color;
    }
  }
  if (sim.provinceResults) {
    for (const pk of Object.keys(sim.provinceResults)) {
      const res = sim.provinceResults[pk];
      if (Array.isArray(res.allianceBreakdown)) {
        for (const ab of res.allianceBreakdown) {
          if (allById[ab.id]) ab.color = allById[ab.id].color;
        }
      }
      if (Array.isArray(res.mbDeductionRecords)) {
        for (const d of res.mbDeductionRecords) {
          if (d.entityId && allById[d.entityId]) d.displayColor = allById[d.entityId].color;
          else if (d.partyId && PARTY_MAP[d.partyId]) d.displayColor = PARTY_MAP[d.partyId].color;
        }
      }
    }
  }
  if (Array.isArray(sim.mbDeductions)) {
    for (const d of sim.mbDeductions) {
      if (d.entityId && allById[d.entityId]) d.displayColor = allById[d.entityId].color;
      else if (d.partyId && PARTY_MAP[d.partyId]) d.displayColor = PARTY_MAP[d.partyId].color;
    }
  }
}

function setPartyColor(partyId, hexColor, finalize = false) {
  const party = PARTY_MAP[partyId];
  if (!party || !/^#[0-9a-f]{6}$/i.test(String(hexColor || ''))) return;
  party.color = hexColor.toUpperCase();


  // Sol paneldeki oy grupları & ittifak parti rozet noktalarını yeniden çizmeden anlık güncelle (picker açık kalır)
  document.querySelectorAll(`[data-party-id="${partyId}"] span.rounded-full`).forEach((dot) => {
    dot.style.background = party.color;
  });

  syncColorsInCurrentSim();
  renderSummaryCards();
  updateMapVisuals();
  renderDistrictDemoPanel();
  renderProvinceDetail();
  renderTableBody();

  if (finalize) {
    renderVoteGroupsUI();
    renderAlliancesUI();
    renderPresidentialStudio();
  }
}

function resetPartyColors() {
  for (const p of PARTIES) {
    if (DEFAULT_PARTY_COLORS[p.id]) {
      p.color = DEFAULT_PARTY_COLORS[p.id];
    }
  }
  syncColorsInCurrentSim();
  updatePartyControlsUI();
  renderSummaryCards();
  updateMapVisuals();
  renderDistrictDemoPanel();
  renderProvinceDetail();
  renderTableBody();
  showToast('Tüm parti renkleri varsayılana sıfırlandı.');
}

function setAllianceColor(allianceId, hexColor, finalize = false) {
  const targetAll = state.alliances.find((a) => a.id === allianceId);
  if (!targetAll || !/^#[0-9a-f]{6}$/i.test(String(hexColor || ''))) return;
  targetAll.color = hexColor.toUpperCase();

  syncColorsInCurrentSim();
  renderSummaryCards();
  updateMapVisuals();
  renderDistrictDemoPanel();
  renderProvinceDetail();

  if (finalize) {
    const colorInp = document.querySelector(`[data-all-color="${allianceId}"]`);
    if (colorInp) colorInp.value = targetAll.color;
  }
}

function setMainMapAllianceFocus(focusId) {
  state.mapAllianceFocusId = focusId || 'all';
  state.mapMode = 'alliance';
  renderSummaryCards();
  updateMapVisuals();
  renderProvinceDetail();
}

function setDistrictMapAllianceFocus(focusId) {
  state.districtMapAllianceFocusId = focusId || 'all';
  state.districtMapMode = 'alliance';
  renderDistrictDemoPanel();
}

function focusAllianceOnMaps(allianceId) {
  const targetAll = state.alliances.find((a) => a.id === allianceId && a.members.length > 0);
  if (!targetAll) return;

  const alreadyFocused =
    state.electionView === 'parliament' &&
    state.mapMode === 'alliance' &&
    state.mapAllianceFocusId === allianceId;

  state.electionView = 'parliament';
  if (alreadyFocused) {
    state.mapAllianceFocusId = 'all';
    state.districtMapAllianceFocusId = 'all';
    renderSummaryCards();
    updateMapVisuals();
    renderDistrictDemoPanel();
    renderProvinceDetail();
    renderTableBody();
    showToast('İttifak haritası "Tümü (Kazanan İttifak)" görünümüne döndürüldü.');
    return;
  }

  state.mapMode = 'alliance';
  state.mapAllianceFocusId = allianceId;
  state.districtMapMode = 'alliance';
  state.districtMapAllianceFocusId = allianceId;
  renderSummaryCards();
  updateMapVisuals();
  renderDistrictDemoPanel();
  renderProvinceDetail();
  renderTableBody();
  showToast(`MV haritasında ${targetAll.name} oy dağılımı gösteriliyor.`);
}


/*************************************************************************
 * 14-0. AKTİF / PASİF PARTİ YÖNETİMİ (EKLE / ÇIKAR / DİĞER'E AKTAR)
 *************************************************************************/
function sanitizePresidentialCandidatesForActiveParties() {
  const activeSet = new Set(getActivePartyIds());
  let removedNames = [];
  let detachedNames = [];

  for (let i = state.presCandidates.length - 1; i >= 0; i--) {
    const c = state.presCandidates[i];
    if (c.directPartyId && !activeSet.has(c.directPartyId)) {
      if (state.presCandidates.length > 2) {
        removedNames.push(c.name);
        state.presCandidates.splice(i, 1);
        for (const p of PARTIES) {
          if (state.presTransfers[p.id]) delete state.presTransfers[p.id][c.id];
        }
        if (state.presMapCandId === c.id) state.presMapCandId = state.presCandidates[0]?.id || null;
        if (state.presDistMapCandId === c.id) state.presDistMapCandId = state.presCandidates[0]?.id || null;
      } else {
        detachedNames.push(c.name);
        c.directPartyId = null;
      }
    }
  }
  return { removedNames, detachedNames };
}

function activateParty(partyId) {
  const party = PARTY_MAP[partyId];
  if (!party || isPartyActive(partyId)) return;

  state.activePartyIds = getActivePartyIds().concat([partyId]);
  const newEffBase = computeEffectiveNationalBase();
  const baseVal = Number((newEffBase[partyId] ?? party.base ?? 0.1).toFixed(2));
  const curDiger = Math.max(0, Number(state.targetVotes.diger) || 0);
  const deduct = Math.min(curDiger, baseVal);

  state.targetVotes[partyId] = baseVal;
  state.targetVotes.diger = Number(Math.max(0, curDiger - deduct).toFixed(2));

  if (!state.presTransfers[partyId]) state.presTransfers[partyId] = {};
  let trSum = 0;
  for (const c of state.presCandidates) {
    trSum += Math.max(0, Number(state.presTransfers[partyId][c.id]) || 0);
  }
  if (trSum <= 1e-9 && state.presCandidates.length > 0) {
    const digerRow = state.presTransfers.diger || {};
    let dSum = 0;
    for (const c of state.presCandidates) {
      const v = Number(digerRow[c.id]) || 0;
      state.presTransfers[partyId][c.id] = v;
      dSum += v;
    }
    if (dSum <= 1e-9) {
      state.presTransfers[partyId][state.presCandidates[0].id] = 100;
    }
  }

  populateMapPartySelectorsOnce();
  populatePresidentialStaticSelectorsOnce();
  recomputeAndRender();
  showToast(`${party.short} aktif partilere eklendi (Baz: %${baseVal.toFixed(1)}).`);
}

function deactivateParty(partyId) {
  const party = PARTY_MAP[partyId];
  if (!party || partyId === 'diger' || !isPartyActive(partyId)) return;

  const nonDigerActive = getActivePartyIds().filter((id) => id !== 'diger');
  if (nonDigerActive.length <= 1) {
    showToast("Diğer dışında en az 1 aktif parti kalmalıdır.");
    return;
  }

  const prevTarget = Math.max(0, Number(state.targetVotes[partyId]) || 0);
  state.activePartyIds = getActivePartyIds().filter((id) => id !== partyId);
  state.targetVotes[partyId] = 0;
  state.targetVotes.diger = Number(((Number(state.targetVotes.diger) || 0) + prevTarget).toFixed(2));

  const cbInfo = sanitizePresidentialCandidatesForActiveParties();

  populateMapPartySelectorsOnce();
  populatePresidentialStaticSelectorsOnce();
  recomputeAndRender();

  let extra = '';
  if (cbInfo.removedNames.length > 0) {
    extra = ` · CB adayı (${cbInfo.removedNames.join(', ')}) kaldırıldı.`;
  } else if (cbInfo.detachedNames.length > 0) {
    extra = ` · CB adayı (${cbInfo.detachedNames.join(', ')}) partisiz yapıldı.`;
  }
  showToast(`${party.short} çıkarıldı; oyları Diğer havuzuna aktarıldı.${extra}`);
}

function resetActivePartiesToDefault() {
  state.activePartyIds = [...DEFAULT_ACTIVE_PARTY_IDS];
  state.targetVotes = { ...PRESETS.base2023 };
  sanitizePresidentialCandidatesForActiveParties();
  populateMapPartySelectorsOnce();
  populatePresidentialStaticSelectorsOnce();
  recomputeAndRender();
  showToast('Aktif parti listesi varsayılan 2023 partilerine sıfırlandı.');
}

/*************************************************************************
 * 14A. CUMHURBAŞKANLIĞI SEÇİMİ AKSİYONLARI
 *************************************************************************/
function setMapDataset(dataset) {
  if (dataset !== 'parliament' && dataset !== 'pres1' && dataset !== 'pres2') return;
  const targetView = dataset === 'parliament' ? 'parliament' : 'presidential';
  const targetRound = dataset === 'pres2' ? 2 : 1;

  const unchanged =
    state.electionView === targetView &&
    (targetView === 'parliament' || state.presRoundView === targetRound);
  if (unchanged) return;

  state.electionView = targetView;
  if (targetView === 'presidential') {
    state.presRoundView = targetRound;
    if (!state.presSim && state.sim) {
      state.presSim = runPresidentialSimulation(state.sim);
    }
    const activeData = getActivePresData();
    if (activeData && !activeData.candById[state.presMapCandId]) {
      state.presMapCandId = activeData.candIds[0];
    }
    if (activeData && !activeData.candById[state.presDistMapCandId]) {
      state.presDistMapCandId = activeData.candIds[0];
    }
  }

  renderSummaryCards();
  updateMapVisuals();
  renderDistrictDemoPanel();
  renderProvinceDetail();
  renderTableBody();
  if (typeof onStudioSimulationUpdated === 'function') {
    onStudioSimulationUpdated();
  }
}

function setElectionView(view) {
  if (view === 'parliament') setMapDataset('parliament');
  else if (view === 'presidential') setMapDataset(state.presRoundView === 2 ? 'pres2' : 'pres1');
}

function recomputePresidentialOnly(activeTransferKey = null) {
  if (!state.sim) return;
  state.presSim = runPresidentialSimulation(state.sim);
  renderPresidentialTopCard();
  renderPresidentialRunoffPanel();
  renderPresidentialStudio(activeTransferKey);
  if (state.electionView === 'presidential') {
    renderSummaryCards();
    updateMapVisuals();
    renderDistrictDemoPanel();
    renderProvinceDetail();
    renderTableBody();
  }
}

function applyPresidentialPreset(presetKey) {
  const data = clonePresidentialPreset(presetKey, new Set(getActivePartyIds()));
  state.presCandidates = data.candidates;
  state.presTransfers = data.transfers;
  state.nextPresCandSeq = data.nextCandSeq;
  state.presMapCandId = data.candidates[0]?.id || 'cand_1';
  state.presDistMapCandId = data.candidates[0]?.id || 'cand_1';
  recomputePresidentialOnly();
  const label = PRESIDENTIAL_PRESETS[presetKey]?.label || presetKey;
  showToast(`Cumhurbaşkanlığı şablonu yüklendi: ${label}`);
}

function addPresidentialCandidate(customName = '', directPartyId = '') {
  const seq = state.nextPresCandSeq || state.presCandidates.length + 1;
  const cleanParty = directPartyId && PARTY_MAP[directPartyId] && directPartyId !== 'diger' && isPartyActive(directPartyId) ? directPartyId : null;
  const defaultColor = cleanParty
    ? PARTY_MAP[cleanParty].color
    : PRESIDENTIAL_COLOR_PALETTE[(seq - 1) % PRESIDENTIAL_COLOR_PALETTE.length];
  const defaultName = cleanParty ? `${PARTY_MAP[cleanParty].short} Adayı` : `Aday ${seq}`;
  const name = String(customName || '').trim() || defaultName;
  const newId = `cand_${seq}_${Date.now()}`;

  // Aynı partinin başka bir direkt adayı varsa o aday partisiz yapılır
  if (cleanParty) {
    for (const c of state.presCandidates) {
      if (c.directPartyId === cleanParty) c.directPartyId = null;
    }
  }

  state.presCandidates.push({
    id: newId,
    name,
    color: defaultColor,
    directPartyId: cleanParty,
  });
  state.nextPresCandSeq = seq + 1;

  for (const p of PARTIES) {
    if (!state.presTransfers[p.id]) state.presTransfers[p.id] = {};
    state.presTransfers[p.id][newId] = 0;
  }

  recomputePresidentialOnly();
  showToast(`${name} aday olarak eklendi.`);
}

function deletePresidentialCandidate(candId) {
  if (state.presCandidates.length <= 2) {
    showToast('Cumhurbaşkanlığı simülasyonu için en az 2 aday gereklidir.');
    return;
  }
  const target = state.presCandidates.find((c) => c.id === candId);
  state.presCandidates = state.presCandidates.filter((c) => c.id !== candId);
  for (const p of PARTIES) {
    if (state.presTransfers[p.id]) {
      delete state.presTransfers[p.id][candId];
    }
  }
  if (state.presMapCandId === candId) {
    state.presMapCandId = state.presCandidates[0]?.id || null;
  }
  if (state.presDistMapCandId === candId) {
    state.presDistMapCandId = state.presCandidates[0]?.id || null;
  }
  recomputePresidentialOnly();
  if (target) showToast(`${target.name} silindi.`);
}

function setPresidentialCandidateName(candId, newName) {
  const target = state.presCandidates.find((c) => c.id === candId);
  if (!target) return;
  target.name = String(newName || '').trim() || target.name;
  recomputePresidentialOnly();
}

function setPresidentialCandidateParty(candId, directPartyId) {
  const target = state.presCandidates.find((c) => c.id === candId);
  if (!target) return;
  const cleanParty = directPartyId && PARTY_MAP[directPartyId] && directPartyId !== 'diger' && isPartyActive(directPartyId) ? directPartyId : null;
  if (cleanParty) {
    for (const c of state.presCandidates) {
      if (c.id !== candId && c.directPartyId === cleanParty) {
        c.directPartyId = null;
      }
    }
  }
  target.directPartyId = cleanParty;
  recomputePresidentialOnly();
}

function setPresidentialCandidateColor(candId, hexColor, finalize = false) {
  const target = state.presCandidates.find((c) => c.id === candId);
  if (!target || !/^#[0-9a-f]{6}$/i.test(String(hexColor || ''))) return;
  target.color = hexColor.toUpperCase();

  // Renk seçici penceresini kapatmadan tüm görselleri canlı güncelle
  renderPresidentialTopCard();
  renderPresidentialRunoffPanel();
  renderMainMapPresLegend();
  updateMapVisuals();
  renderDistrictDemoPanel();
  renderProvinceDetail();
  renderTableBody();

  if (finalize) {
    renderPresidentialStudio();
  }
}

function setPresidentialTransfer(partyId, candId, val) {
  if (!PARTY_MAP[partyId]) return;
  if (!state.presTransfers[partyId]) state.presTransfers[partyId] = {};
  state.presTransfers[partyId][candId] = Math.max(0, Math.min(100, Number(val) || 0));
  recomputePresidentialOnly(`${partyId}|${candId}`);
}

function normalizePresTransferRow(partyId) {
  const row = state.presTransfers[partyId];
  if (!row) return;
  let sum = 0;
  for (const c of state.presCandidates) {
    sum += Math.max(0, Number(row[c.id]) || 0);
  }
  if (sum <= 1e-9) {
    const directC = state.presCandidates.find((c) => c.directPartyId === partyId) || state.presCandidates[0];
    for (const c of state.presCandidates) {
      row[c.id] = directC && c.id === directC.id ? 100 : 0;
    }
  } else {
    let running = 0;
    for (let i = 0; i < state.presCandidates.length; i++) {
      const c = state.presCandidates[i];
      if (i === state.presCandidates.length - 1) {
        row[c.id] = Number(Math.max(0, 100 - running).toFixed(1));
      } else {
        const v = Number(((Math.max(0, Number(row[c.id]) || 0) / sum) * 100).toFixed(1));
        row[c.id] = v;
        running += v;
      }
    }
  }
  recomputePresidentialOnly();
}

function normalizeAllPresTransfers() {
  for (const p of PARTIES) {
    const row = state.presTransfers[p.id] || (state.presTransfers[p.id] = {});
    let sum = 0;
    for (const c of state.presCandidates) {
      sum += Math.max(0, Number(row[c.id]) || 0);
    }
    if (sum <= 1e-9) {
      const directC = state.presCandidates.find((c) => c.directPartyId === p.id) || state.presCandidates[0];
      for (const c of state.presCandidates) {
        row[c.id] = directC && c.id === directC.id ? 100 : 0;
      }
    } else {
      let running = 0;
      for (let i = 0; i < state.presCandidates.length; i++) {
        const c = state.presCandidates[i];
        if (i === state.presCandidates.length - 1) {
          row[c.id] = Number(Math.max(0, 100 - running).toFixed(1));
        } else {
          const v = Number(((Math.max(0, Number(row[c.id]) || 0) / sum) * 100).toFixed(1));
          row[c.id] = v;
          running += v;
        }
      }
    }
  }
  recomputePresidentialOnly();
  showToast("Tüm parti→aday dağıtım satırları %100'e dengelendi.");
}

function setMainPresMapMode(mode) {
  if (mode !== 'winner' && mode !== 'candidate') return;
  state.presMapMode = mode;
  renderSummaryCards();
  updateMapVisuals();
  renderProvinceDetail();
}

function setMainPresMapCand(candId) {
  if (!getActivePresData()?.candById?.[candId]) return;
  state.presMapCandId = candId;
  state.presMapMode = 'candidate';
  renderSummaryCards();
  updateMapVisuals();
  renderProvinceDetail();
}

function setDistPresMapMode(mode) {
  if (mode !== 'winner' && mode !== 'candidate') return;
  state.presDistMapMode = mode;
  renderDistrictDemoPanel();
}

function setDistPresMapCand(candId) {
  if (!getActivePresData()?.candById?.[candId]) return;
  state.presDistMapCandId = candId;
  state.presDistMapMode = 'candidate';
  renderDistrictDemoPanel();
}

function focusPresCandOnMaps(candId) {
  const cand = state.presSim?.candById?.[candId];
  if (!cand) return;
  const already =
    state.electionView === 'presidential' &&
    state.presMapMode === 'candidate' &&
    state.presMapCandId === candId;

  state.electionView = 'presidential';
  if (state.presRoundView === 2 && !state.presSim?.runoff?.candById?.[candId]) {
    state.presRoundView = 1;
  }

  if (already) {
    state.presMapMode = 'winner';
    state.presDistMapMode = 'winner';
    renderSummaryCards();
    updateMapVisuals();
    renderDistrictDemoPanel();
    renderProvinceDetail();
    renderTableBody();
    showToast('CB haritası "Kazanan Aday" görünümüne döndürüldü.');
    return;
  }

  state.presMapMode = 'candidate';
  state.presMapCandId = candId;
  state.presDistMapMode = 'candidate';
  state.presDistMapCandId = candId;
  renderSummaryCards();
  updateMapVisuals();
  renderDistrictDemoPanel();
  renderProvinceDetail();
  renderTableBody();
  document.getElementById('mapContainer')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  showToast(`CB haritasında ${cand.name} oy dağılımı gösteriliyor.`);
}

function setPresRoundView(roundNum) {
  const r = Number(roundNum) === 2 ? 2 : 1;
  if (state.presRoundView === r) return;
  state.presRoundView = r;
  const activeData = getActivePresData();
  if (activeData && !activeData.candById[state.presMapCandId]) {
    state.presMapCandId = activeData.candIds[0];
  }
  if (activeData && !activeData.candById[state.presDistMapCandId]) {
    state.presDistMapCandId = activeData.candIds[0];
  }
  renderSummaryCards();
  updateMapVisuals();
  renderDistrictDemoPanel();
  renderProvinceDetail();
  renderTableBody();
  showToast(r === 2 ? 'Haritalar ve tablolar 2. Tur görünümüne geçti.' : 'Haritalar ve tablolar 1. Tur görünümüne döndü.');
}

function setPresRunoffShare(candId, shareToFinalistA, activeInputKind = null) {
  const presSim = state.presSim;
  const runoff = presSim?.runoff;
  if (!runoff) return;
  const idA = runoff.finalistA.id;
  const idB = runoff.finalistB.id;
  const { pairKey, firstId } = getRunoffCanonicalPair(idA, idB);

  const clampedA = Math.max(0, Math.min(100, Number(shareToFinalistA) || 0));
  const canonicalFirstShare = idA === firstId ? clampedA : 100 - clampedA;

  if (!state.presRunoffShares[pairKey]) state.presRunoffShares[pairKey] = {};
  state.presRunoffShares[pairKey][candId] = canonicalFirstShare;

  presSim.runoff = computePresidentialRunoff(presSim);
  renderPresidentialTopCard();
  renderPresidentialRunoffPanel(candId, activeInputKind);

  if (state.electionView === 'presidential' && state.presRoundView === 2) {
    renderMainMapPresLegend();
    updateMapVisuals();
    renderDistrictDemoPanel();
    renderProvinceDetail();
    renderTableBody();
  }
}

function applyPresRunoffQuickSplit(eliminatedShareToA) {
  const presSim = state.presSim;
  const runoff = presSim?.runoff;
  if (!runoff) return;
  const idA = runoff.finalistA.id;
  const idB = runoff.finalistB.id;
  const { pairKey, firstId } = getRunoffCanonicalPair(idA, idB);

  const clamped = Math.max(0, Math.min(100, Number(eliminatedShareToA) || 50));
  const canonElim = idA === firstId ? clamped : 100 - clamped;
  const store = {};
  for (const item of presSim.nationalRanked) {
    if (item.id === firstId) store[item.id] = 100;
    else if (item.id === idA || item.id === idB) store[item.id] = 0;
    else store[item.id] = canonElim;
  }
  state.presRunoffShares[pairKey] = store;

  presSim.runoff = computePresidentialRunoff(presSim);
  renderPresidentialTopCard();
  renderPresidentialRunoffPanel();
  if (state.electionView === 'presidential' && state.presRoundView === 2) {
    renderSummaryCards();
    updateMapVisuals();
    renderDistrictDemoPanel();
    renderProvinceDetail();
    renderTableBody();
  }
  showToast(`Elenen aday oyları %${clamped} / %${100 - clamped} olarak ayarlandı.`);
}

function resetPresRunoffShares() {
  const presSim = state.presSim;
  const runoff = presSim?.runoff;
  if (!runoff) return;
  delete state.presRunoffShares[runoff.pairKey];
  presSim.runoff = computePresidentialRunoff(presSim);
  renderPresidentialTopCard();
  renderPresidentialRunoffPanel();
  if (state.electionView === 'presidential' && state.presRoundView === 2) {
    renderSummaryCards();
    updateMapVisuals();
    renderDistrictDemoPanel();
    renderProvinceDetail();
    renderTableBody();
  }
  showToast('2. tur oy dağıtımı varsayılana (finalistler %100, elenenler 50/50) sıfırlandı.');
}

function setShowProvinceDistrictPanel(visible, scrollIntoView = false) {
  state.showProvinceDistrictPanel = Boolean(visible);
  renderSummaryCards();
  renderDistrictDemoPanel();
  if (visible && scrollIntoView) {
    const card = document.getElementById('provinceDistrictCard');
    if (card && !card.classList.contains('hidden')) {
      card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }
}

function normalizeTargetVotes() {
  const activeParties = getActiveParties();
  const sum = activeParties.reduce((acc, p) => acc + Math.max(0, Number(state.targetVotes[p.id]) || 0), 0);
  if (sum <= 0) {
    const effBase = computeEffectiveNationalBase();
    for (const p of PARTIES) state.targetVotes[p.id] = isPartyActive(p.id) ? Number((effBase[p.id] || 0).toFixed(2)) : 0;
  } else {
    for (const p of PARTIES) {
      state.targetVotes[p.id] = isPartyActive(p.id)
        ? Number((((Math.max(0, Number(state.targetVotes[p.id]) || 0)) / sum) * 100).toFixed(2))
        : 0;
    }
  }
  recomputeAndRender();
  showToast("Aktif parti hedefleri orantılı olarak %100'e dengelendi.");
}

function applyPreset(presetName) {
  if (presetName === 'reset') {
    state.activePartyIds = [...DEFAULT_ACTIVE_PARTY_IDS];
    state.targetVotes = { ...PRESETS.base2023 };
    state.swingSharpRatio = 50;
    state.uncertaintyNational = 0;
    state.uncertaintyProvince = 0;
    state.uncertaintyDistrict = 0;
    state.ipfEnabled = true;
    state.alliances = [];
    state.voteGroups = [];
    populateMapPartySelectorsOnce();
    populatePresidentialStaticSelectorsOnce();
  } else if (presetName === 'base2023') {
    const effBase = computeEffectiveNationalBase();
    const nextTargets = Object.fromEntries(PARTIES.map((p) => [p.id, 0]));
    for (const pid of getActivePartyIds()) {
      nextTargets[pid] = Number((effBase[pid] || 0).toFixed(2));
    }
    state.targetVotes = nextTargets;
  } else if (PRESETS[presetName]) {
    const src = PRESETS[presetName];
    const activeIds = getActivePartyIds();
    const activeSet = new Set(activeIds);
    const nextTargets = Object.fromEntries(PARTIES.map((p) => [p.id, 0]));
    let digerPool = Number(src.diger) || 0;
    let placeholderCarve = 0;

    for (const p of PARTIES) {
      if (p.id === 'diger') continue;
      if (!p.isPlaceholder) {
        const val = Number(src[p.id]) || 0;
        if (activeSet.has(p.id)) nextTargets[p.id] = val;
        else digerPool += val;
      } else if (activeSet.has(p.id)) {
        nextTargets[p.id] = 0.1;
        placeholderCarve += 0.1;
      }
    }
    nextTargets.diger = Number(Math.max(0.05, digerPool - placeholderCarve).toFixed(2));
    state.targetVotes = nextTargets;
  }
  recomputeAndRender();
}

function rerollScenario() {
  state.simSeed = (Math.floor(Math.random() * 0x7fffffff) ^ Date.now()) >>> 0;
  state.drawCount += 1;
  if (state.uncertaintyNational === 0 && state.uncertaintyProvince === 0 && state.uncertaintyDistrict === 0) {
    state.uncertaintyNational = 15;
    state.uncertaintyProvince = 20;
    state.uncertaintyDistrict = 20;
    showToast('Örneklem çekmek için varsayılan belirsizlik (15 ulusal · 20 il · 20 ilçe) açıldı.');
  }
  recomputeAndRender();
}

/*************************************************************************
 * 14B. 2023 İLÇE VERİSİ CSV / JSON İÇE AKTARMA & ŞABLON İNDİRME
 *************************************************************************/
function downloadDistrictCsvTemplate() {
  const allDistData = getProvinceDistrictsDataMap();
  if (!allDistData) return;

  const partyIds = PARTIES.map((p) => p.id);
  const header = ['id', 'il_plaka', 'il_adi', 'ilce_adi', 'votes', ...partyIds].join(',');
  const lines = [header];

  const provKeys = Object.keys(allDistData).sort((a, b) => Number(a) - Number(b));
  for (const pk of provKeys) {
    const cfg = allDistData[pk];
    const prov = PROVINCE_MAP[cfg.provId];
    const plate = prov ? prov.plate : String(cfg.provId).padStart(2, '0');
    const provName = prov ? prov.name : cfg.provName || '';
    for (const d of cfg.districts || []) {
      const row = [
        d.id,
        plate,
        `"${provName}"`,
        `"${d.name}"`,
        Math.round(d.votes || 0),
        ...partyIds.map((pid) => Number((d.base?.[pid] || 0).toFixed(2))),
      ];
      lines.push(row.join(','));
    }
  }

  const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'turkiye-973-ilce-2023-sablon.csv';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast('973 ilçelik CSV şablonu indirildi.');
}

function parseSimpleCsv(text) {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];
  const delim = lines[0].includes(';') && !lines[0].includes(',') ? ';' : ',';

  const splitLine = (line) => {
    const out = [];
    let cur = '';
    let inQ = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQ && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQ = !inQ;
        }
      } else if (ch === delim && !inQ) {
        out.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  };

  const headers = splitLine(lines[0]).map((h) => h.toLowerCase().trim());
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = splitLine(lines[i]);
    const obj = {};
    for (let c = 0; c < headers.length; c++) {
      obj[headers[c]] = cols[c] ?? '';
    }
    rows.push(obj);
  }
  return rows;
}

function applyImportedDistrictRecords(records) {
  const allDistData = getProvinceDistrictsDataMap();
  if (!allDistData || !Array.isArray(records) || records.length === 0) {
    showToast('Geçerli ilçe satırı bulunamadı.');
    return;
  }

  // Hızlı eşleştirme indeksleri: id -> dist ve "provId|normName" -> dist
  const byId = {};
  const byProvName = {};
  for (const pk of Object.keys(allDistData)) {
    const cfg = allDistData[pk];
    for (const d of cfg.districts || []) {
      byId[d.id.toLowerCase()] = { cfg, dist: d };
      byProvName[`${cfg.provId}|${normalizeTrName(d.name)}`] = { cfg, dist: d };
    }
  }

  const partyIds = PARTIES.map((p) => p.id);
  const updatedProvs = new Set();
  let matchedCount = 0;

  for (const rec of records) {
    let hit = null;
    const rawId = String(rec.id || rec.district_id || '').trim().toLowerCase();
    if (rawId && byId[rawId]) {
      hit = byId[rawId];
    } else {
      const plaka = Number(rec.il_plaka || rec.provid || rec.plaka || 0);
      const dName = rec.ilce_adi || rec.ilce || rec.name || '';
      if (plaka > 0 && dName) {
        hit = byProvName[`${plaka}|${normalizeTrName(dName)}`];
      }
    }
    if (!hit) continue;

    const { cfg, dist } = hit;
    const numVal = (v) => Number(String(v ?? '').replace(',', '.')) || 0;
    const votes = numVal(rec.votes ?? rec.gecerli_oy ?? rec.oy);
    const baseSource = rec.base && typeof rec.base === 'object' ? rec.base : rec;

    const presentIds = partyIds.filter((pid) => baseSource[pid] !== undefined && String(baseSource[pid]).trim() !== '');
    const rawBase = {};
    let sumP = 0;
    for (const pid of presentIds) {
      const val = Math.max(0, numVal(baseSource[pid]));
      rawBase[pid] = val;
      sumP += val;
    }

    if (sumP > 0) {
      const normBase = { ...(dist.base || {}) };
      for (const pid of presentIds) {
        normBase[pid] = Number(((rawBase[pid] / sumP) * 100).toFixed(2));
      }
      for (const pp of PLACEHOLDER_PARTIES) {
        if (normBase[pp.id] === undefined) normBase[pp.id] = 0.1;
      }
      dist.base = normBase;
      if (votes > 0) {
        dist.votes = Math.round(votes);
      } else if (sumP > 150) {
        dist.votes = Math.round(sumP);
      }
      dist.isPlaceholder = false;
      updatedProvs.add(cfg.provId);
      matchedCount += 1;
    }
  }

  // Tüm ilçeleri güncellenen illeri "2023 Gerçek Veri" olarak işaretle
  let realProvsUpgraded = 0;
  for (const pid of updatedProvs) {
    const cfg = allDistData[pid];
    if (cfg && cfg.districts.every((d) => !d.isPlaceholder)) {
      cfg.isPlaceholder = false;
      cfg.dataSource = '2023';
      realProvsUpgraded += 1;
    }
  }

  if (matchedCount > 0) {
    state.districtDataVersion += 1;
    recomputeAndRender();
    showToast(`${matchedCount} ilçe güncellendi (${realProvsUpgraded} il tam 2023 verisine geçti).`);
  } else {
    showToast('Hiçbir ilçe eşleştirilemedi. CSV şablonundaki id / il_plaka / ilce_adi sütunlarını kontrol edin.');
  }
}

function handleDistrictDataFileUpload(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const text = String(reader.result || '');
      if (file.name.toLowerCase().endsWith('.json')) {
        const parsed = JSON.parse(text);
        const list = Array.isArray(parsed)
          ? parsed
          : Array.isArray(parsed.districts)
            ? parsed.districts
            : Object.values(parsed).flatMap((v) => (v && Array.isArray(v.districts) ? v.districts : []));
        applyImportedDistrictRecords(list);
      } else {
        const rows = parseSimpleCsv(text);
        applyImportedDistrictRecords(rows);
      }
    } catch (err) {
      console.error('İlçe verisi okuma hatası:', err);
      showToast('Dosya okunamadı: ' + (err?.message || err));
    }
  };
  reader.readAsText(file, 'utf-8');
}

/**
 * Diğer = 100 − (Diğer dışındaki aktif partilerin toplamı). Elle girilemez.
 * Toplam 100'ü aşarsa Diğer 0 olur.
 */
function syncDigerRemainder() {
  const others = getActiveParties()
    .filter((p) => p.id !== 'diger')
    .reduce((acc, p) => acc + Math.max(0, Number(state.targetVotes[p.id]) || 0), 0);
  state.targetVotes.diger = Number(Math.max(0, 100 - others).toFixed(2));
}

function recomputeAndRender(activeInputPartyId = null) {
  syncDigerRemainder();
  state.baseSeats = computeBaselineSeats(
    state.thresholdEnabled,
    state.seatSystem,
    state.alliances,
    state.allianceMode
  );
  state.sim = runSimulation();
  state.presSim = typeof runPresidentialSimulation === 'function' ? runPresidentialSimulation(state.sim) : null;
  updatePartyControlsUI(activeInputPartyId);
  renderSummaryCards();
  updateMapVisuals();
  renderDistrictDemoPanel();
  renderProvinceDetail();
  renderTableBody();
}

/*************************************************************************
 * 15. OLAY DİNLEYİCİLERİ VE GÜVENLİ BAŞLATMA (safeBoot)
 *************************************************************************/
function bindAllEvents() {
  // Metodoloji çekmecesi
  document.getElementById('toggleMethodologyBtn').addEventListener('click', () => {
    const drawer = document.getElementById('methodologyDrawer');
    const chev = document.getElementById('methodologyChevron');
    const hidden = drawer.classList.toggle('hidden');
    chev.style.transform = hidden ? 'rotate(0deg)' : 'rotate(180deg)';
  });

  document.getElementById('topResetAllBtn').addEventListener('click', () => {
    applyPreset('reset');
    showToast('Tüm ayarlar 2023 başlangıç durumuna sıfırlandı.');
  });

  // Seçim sistemi & baraj
  document.querySelectorAll('.seat-system-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.seatSystem = btn.getAttribute('data-seat-system');
      recomputeAndRender();
    });
  });

  document.getElementById('thresholdToggle').addEventListener('change', (e) => {
    state.thresholdEnabled = e.target.checked;
    const pctEl = document.getElementById('thresholdPctInput');
    if (pctEl) pctEl.disabled = !state.thresholdEnabled;
    recomputeAndRender();
  });

  const thresholdPctInput = document.getElementById('thresholdPctInput');
  if (thresholdPctInput) {
    thresholdPctInput.addEventListener('input', () => {
      const raw = String(thresholdPctInput.value).replace(',', '.');
      if (raw.trim() === '') return;
      const v = Number(raw);
      if (!Number.isFinite(v)) return;
      state.thresholdPct = Math.max(0, Math.min(50, v));
      recomputeAndRender();
    });
    thresholdPctInput.addEventListener('change', () => {
      thresholdPctInput.value = String(state.thresholdPct);
    });
  }

  // Hazır senaryo butonları
  document.querySelectorAll('.preset-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      applyPreset(btn.getAttribute('data-preset'));
    });
  });

  // Parti Ekle çekmecesi olayları
  const toggleAddPartyBtn = document.getElementById('toggleAddPartyDrawerBtn');
  const closeAddPartyBtn = document.getElementById('closeAddPartyDrawerBtn');
  const resetActivePartiesBtn = document.getElementById('resetActivePartiesDefaultBtn');
  const addPartySearchInp = document.getElementById('addPartySearchInput');
  const inactiveListEl = document.getElementById('inactivePartiesList');

  if (toggleAddPartyBtn) {
    toggleAddPartyBtn.addEventListener('click', () => {
      state.addPartyDrawerOpen = !state.addPartyDrawerOpen;
      renderAddPartyDrawer();
      if (state.addPartyDrawerOpen && addPartySearchInp) addPartySearchInp.focus();
    });
  }
  if (closeAddPartyBtn) {
    closeAddPartyBtn.addEventListener('click', () => {
      state.addPartyDrawerOpen = false;
      renderAddPartyDrawer();
    });
  }
  if (resetActivePartiesBtn) {
    resetActivePartiesBtn.addEventListener('click', resetActivePartiesToDefault);
  }
  if (addPartySearchInp) {
    addPartySearchInp.addEventListener('input', (e) => {
      state.addPartySearch = e.target.value;
      renderAddPartyDrawer();
    });
  }
  if (inactiveListEl) {
    inactiveListEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-activate-party]');
      if (btn) activateParty(btn.getAttribute('data-activate-party'));
    });
  }

  // Yumuşak <-> Keskin Geçiş slider & hızlı oran düğmeleri
  const swingSlider = document.getElementById('swingSharpRatioSlider');
  if (swingSlider) {
    swingSlider.addEventListener('input', (e) => {
      state.swingSharpRatio = Math.max(0, Math.min(100, Number(e.target.value) || 0));
      recomputeAndRender();
    });
  }
  document.querySelectorAll('.swing-preset-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.swingSharpRatio = Math.max(0, Math.min(100, Number(btn.getAttribute('data-swing-preset')) || 0));
      recomputeAndRender();
    });
  });

  // Belirsizlik & IPF olayları
  document.getElementById('uncertaintyNationalSlider').addEventListener('input', (e) => {
    state.uncertaintyNational = Number(e.target.value) || 0;
    recomputeAndRender();
  });
  document.getElementById('uncertaintyProvinceSlider').addEventListener('input', (e) => {
    state.uncertaintyProvince = Number(e.target.value) || 0;
    recomputeAndRender();
  });
  document.getElementById('uncertaintyDistrictSlider').addEventListener('input', (e) => {
    state.uncertaintyDistrict = Number(e.target.value) || 0;
    recomputeAndRender();
  });
  document.getElementById('ipfToggle').addEventListener('change', (e) => {
    state.ipfEnabled = e.target.checked;
    recomputeAndRender();
  });
  document.getElementById('rerollUncertaintyBtn').addEventListener('click', rerollScenario);
  document.getElementById('resetUncertaintyBtn').addEventListener('click', () => {
    state.uncertaintyNational = 0;
    state.uncertaintyProvince = 0;
    state.uncertaintyDistrict = 0;
    recomputeAndRender();
  });

  // Ana harita düzeyi (81 İl ↔ 973 İlçe TR) ve zoom kontrolleri
  document.querySelectorAll('.map-level-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      setMapLevel(btn.getAttribute('data-map-level'));
    });
  });
  const zoomInBtn = document.getElementById('mapZoomInBtn');
  const zoomOutBtn = document.getElementById('mapZoomOutBtn');
  const zoomResetBtn = document.getElementById('mapZoomResetBtn');
  const exitProvZoomBtn = document.getElementById('mapExitProvinceZoomBtn');
  const focusSelProvBtn = document.getElementById('focusSelectedProvinceMapBtn');
  if (zoomInBtn) zoomInBtn.addEventListener('click', () => zoomMainMap(1.5));
  if (zoomOutBtn) zoomOutBtn.addEventListener('click', () => zoomMainMap(1 / 1.5));
  if (zoomResetBtn) zoomResetBtn.addEventListener('click', () => resetMainMapZoom(true));
  if (exitProvZoomBtn) exitProvZoomBtn.addEventListener('click', () => resetMainMapZoom(true));
  if (focusSelProvBtn) {
    focusSelProvBtn.addEventListener('click', () => {
      selectProvince(state.selectedProvinceId, null, true);
      document.getElementById('mapContainer')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  }

  // Seçili il ilçe haritası paneli aç/kapa & kontroller
  const distPanelChk = document.getElementById('showProvinceDistrictPanelToggle');
  if (distPanelChk) {
    distPanelChk.addEventListener('change', (e) => {
      setShowProvinceDistrictPanel(e.target.checked, false);
    });
  }
  const closeDistBtn = document.getElementById('closeProvinceDistrictCardBtn');
  if (closeDistBtn) {
    closeDistBtn.addEventListener('click', () => setShowProvinceDistrictPanel(false, false));
  }
  const detailDistToggleBtn = document.getElementById('toggleDistrictPanelFromDetailBtn');
  if (detailDistToggleBtn) {
    detailDistToggleBtn.addEventListener('click', () => {
      setShowProvinceDistrictPanel(!state.showProvinceDistrictPanel, !state.showProvinceDistrictPanel);
    });
  }
  const provDistZoomReset = document.getElementById('provinceDistrictZoomResetBtn');
  if (provDistZoomReset) {
    provDistZoomReset.addEventListener('click', resetProvinceDistrictZoom);
  }

  document.querySelectorAll('.district-map-mode-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.districtMapMode = btn.getAttribute('data-district-map-mode');
      renderDistrictDemoPanel();
    });
  });
  const distLblToggle = document.getElementById('showDistrictLabelsToggle');
  if (distLblToggle) {
    distLblToggle.addEventListener('change', (e) => {
      state.showDistrictLabels = e.target.checked;
      updateMapVisuals();
    });
  }

  // Harita yan paneli: İl Geneli'ne dön ve çoklu seçim bölgesi butonları
  const sideBackBtn = document.getElementById('sidePanelBackToProvinceBtn');
  if (sideBackBtn) {
    sideBackBtn.addEventListener('click', clearDistrictAndRegionSelection);
  }
  const sideRegBtns = document.getElementById('sidePanelRegionButtons');
  if (sideRegBtns) {
    sideRegBtns.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-select-region]');
      if (!btn) return;
      const rid = btn.getAttribute('data-select-region') || null;
      selectElectoralRegion(rid);
    });
  }

  // 2023 İlçe Verisi CSV/JSON İçe Aktarma & Şablon İndirme
  const importBtn = document.getElementById('importDistrictDataBtn');
  const fileInp = document.getElementById('districtDataFileInput');
  const tplBtn = document.getElementById('downloadDistrictCsvTemplateBtn');
  if (importBtn && fileInp) {
    importBtn.addEventListener('click', () => fileInp.click());
    fileInp.addEventListener('change', (e) => {
      const f = e.target.files?.[0];
      if (f) handleDistrictDataFileUpload(f);
      e.target.value = '';
    });
  }
  if (tplBtn) {
    tplBtn.addEventListener('click', downloadDistrictCsvTemplate);
  }

  // Oy dağıtım grupları olayları
  document.getElementById('voteGroupPresetBtn').addEventListener('click', applyVoteGroupPresetBlocks);
  document.getElementById('voteGroupClearBtn').addEventListener('click', () => {
    state.voteGroups = [];
    recomputeAndRender();
  });
  document.getElementById('addVoteGroupBtn').addEventListener('click', () => {
    const inp = document.getElementById('newVoteGroupNameInput');
    addVoteGroup(inp.value);
    inp.value = '';
  });
  document.getElementById('newVoteGroupNameInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const inp = e.target;
      addVoteGroup(inp.value);
      inp.value = '';
    }
  });

  // İttifak yönetimi olayları
  document.getElementById('alliancePreset2023Btn').addEventListener('click', applyAlliancePreset2023);
  document.getElementById('allianceClearBtn').addEventListener('click', () => {
    state.alliances = [];
    recomputeAndRender();
  });
  document.getElementById('addAllianceBtn').addEventListener('click', () => {
    const inp = document.getElementById('newAllianceNameInput');
    addAlliance(inp.value);
    inp.value = '';
  });
  document.getElementById('newAllianceNameInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const inp = e.target;
      addAlliance(inp.value);
      inp.value = '';
    }
  });
  document.querySelectorAll('.alliance-mode-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.allianceMode = btn.getAttribute('data-alliance-mode');
      recomputeAndRender();
    });
  });

  // Dengeleme ve sıfırlama butonları
  document.getElementById('normalizeVotesBtn').addEventListener('click', normalizeTargetVotes);
  document.getElementById('resetVotesBtn').addEventListener('click', () => applyPreset('base2023'));

  // Harita görünüm kontrolleri
  document.querySelectorAll('.map-mode-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.mapMode = btn.getAttribute('data-map-mode');
      renderSummaryCards();
      updateMapVisuals();
      renderProvinceDetail();
    });
  });

  // Tek parti oy dağılımı seçicileri ve hızlı parti rozetleri
  const mapPartySel = document.getElementById('mapPartySelect');
  if (mapPartySel) {
    mapPartySel.addEventListener('change', (e) => setMainMapParty(e.target.value));
  }
  const distPartySel = document.getElementById('districtMapPartySelect');
  if (distPartySel) {
    distPartySel.addEventListener('change', (e) => setDistrictMapParty(e.target.value));
  }
  const mainLegendBar = document.getElementById('mapPartyLegendBar');
  if (mainLegendBar) {
    mainLegendBar.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-main-party-pick]');
      if (btn) setMainMapParty(btn.getAttribute('data-main-party-pick'));
    });
  }
  const distLegendBar = document.getElementById('districtPartyLegendBar');
  if (distLegendBar) {
    distLegendBar.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-dist-party-pick]');
      if (btn) setDistrictMapParty(btn.getAttribute('data-dist-party-pick'));
    });
  }
  const natVoteGrid = document.getElementById('nationalVoteGrid');
  if (natVoteGrid) {
    natVoteGrid.addEventListener('click', (e) => {
      const card = e.target.closest('[data-national-party-card]');
      if (card) focusPartyOnMaps(card.getAttribute('data-national-party-card'));
    });
  }

  // Parti renklerini sıfırlama
  const resetColorsBtn = document.getElementById('resetPartyColorsBtn');
  if (resetColorsBtn) {
    resetColorsBtn.addEventListener('click', resetPartyColors);
  }

  // İttifak haritası hızlı seçici & 2023 ittifak şablonu bağlantıları
  const mainAllLegend = document.getElementById('mapAllianceLegendBar');
  if (mainAllLegend) {
    mainAllLegend.addEventListener('click', (e) => {
      if (e.target.closest('[data-load-preset-alliances]')) {
        applyAlliancePreset2023();
        return;
      }
      const btn = e.target.closest('[data-main-alliance-pick]');
      if (btn) setMainMapAllianceFocus(btn.getAttribute('data-main-alliance-pick'));
    });
  }

  const distAllLegend = document.getElementById('districtAllianceLegendBar');
  if (distAllLegend) {
    distAllLegend.addEventListener('click', (e) => {
      if (e.target.closest('[data-load-preset-alliances]')) {
        applyAlliancePreset2023();
        return;
      }
      const btn = e.target.closest('[data-dist-alliance-pick]');
      if (btn) setDistrictMapAllianceFocus(btn.getAttribute('data-dist-alliance-pick'));
    });
  }

  const allSummaryBar = document.getElementById('allianceSummaryBar');
  if (allSummaryBar) {
    allSummaryBar.addEventListener('click', (e) => {
      const chip = e.target.closest('[data-alliance-focus-chip]');
      if (chip) focusAllianceOnMaps(chip.getAttribute('data-alliance-focus-chip'));
    });
  }
  document.getElementById('seatDotSizeSelect').addEventListener('change', (e) => {
    state.seatDotSize = e.target.value;
    updateMapVisuals();
  });
  document.getElementById('showLabelsToggle').addEventListener('change', (e) => {
    state.showLabels = e.target.checked;
    updateMapVisuals();
  });

  // Milli Bakiye denetçisi sekmeleri & filtresi
  document.querySelectorAll('.mb-tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.mbTab = btn.getAttribute('data-mb-tab');
      renderMilliBakiyeInspector();
    });
  });
  document.getElementById('mbPartyFilterSelect').addEventListener('change', (e) => {
    state.mbPartyFilter = e.target.value;
    renderMilliBakiyeInspector();
  });

  // 81 il tablosu arama & filtre
  document.getElementById('tableSearchInput').addEventListener('input', (e) => {
    state.tableSearch = e.target.value;
    renderTableBody();
  });
  document.getElementById('tableFilterSelect').addEventListener('change', (e) => {
    state.tableFilter = e.target.value;
    renderTableBody();
  });

  // Harita üst düğmeleri: Milletvekili / CB 1. Tur / CB 2. Tur geçişi
  document.querySelectorAll('.map-dataset-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      setMapDataset(btn.getAttribute('data-map-dataset'));
    });
  });

  // Cumhurbaşkanlığı şablonları, aç/kapa, aday ekle, tümünü dengele
  document.querySelectorAll('.pres-preset-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      applyPresidentialPreset(btn.getAttribute('data-pres-preset'));
    });
  });
  const togglePresStudio = document.getElementById('togglePresStudioBtn');
  if (togglePresStudio) {
    togglePresStudio.addEventListener('click', () => {
      state.presStudioOpen = !state.presStudioOpen;
      renderPresidentialStudio();
    });
  }
  const addPresBtn = document.getElementById('addPresCandBtn');
  const newPresName = document.getElementById('newPresCandNameInput');
  const newPresParty = document.getElementById('newPresCandPartySelect');
  if (addPresBtn && newPresName) {
    const doAdd = () => {
      addPresidentialCandidate(newPresName.value, newPresParty ? newPresParty.value : '');
      newPresName.value = '';
      if (newPresParty) newPresParty.value = '';
    };
    addPresBtn.addEventListener('click', doAdd);
    newPresName.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        doAdd();
      }
    });
  }
  const normAllPresBtn = document.getElementById('normalizeAllPresTransfersBtn');
  if (normAllPresBtn) {
    normAllPresBtn.addEventListener('click', normalizeAllPresTransfers);
  }

  // Aday kartları (event delegation: renk, isim, ana parti, sil)
  const presCardsGrid = document.getElementById('presCandidatesGrid');
  if (presCardsGrid) {
    presCardsGrid.addEventListener('input', (e) => {
      const colInp = e.target.closest('[data-pres-cand-color]');
      if (colInp) {
        setPresidentialCandidateColor(colInp.getAttribute('data-pres-cand-color'), colInp.value, false);
      }
    });
    presCardsGrid.addEventListener('change', (e) => {
      const colInp = e.target.closest('[data-pres-cand-color]');
      if (colInp) {
        setPresidentialCandidateColor(colInp.getAttribute('data-pres-cand-color'), colInp.value, true);
        return;
      }
      const nameInp = e.target.closest('[data-pres-cand-name]');
      if (nameInp) {
        setPresidentialCandidateName(nameInp.getAttribute('data-pres-cand-name'), nameInp.value);
        return;
      }
      const partySel = e.target.closest('[data-pres-cand-party]');
      if (partySel) {
        setPresidentialCandidateParty(partySel.getAttribute('data-pres-cand-party'), partySel.value);
      }
    });
    presCardsGrid.addEventListener('click', (e) => {
      const delBtn = e.target.closest('[data-pres-cand-delete]');
      if (delBtn) {
        deletePresidentialCandidate(delBtn.getAttribute('data-pres-cand-delete'));
      }
    });
  }

  // Parti -> Aday dağıtım matrisi (event delegation)
  const presMatEl = document.getElementById('presTransferMatrixContainer');
  if (presMatEl) {
    presMatEl.addEventListener('input', (e) => {
      const inp = e.target.closest('[data-pres-transfer]');
      if (!inp) return;
      const [pid, cid] = inp.getAttribute('data-pres-transfer').split('|');
      setPresidentialTransfer(pid, cid, inp.value);
    });
    presMatEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pres-norm-row]');
      if (btn) normalizePresTransferRow(btn.getAttribute('data-pres-norm-row'));
    });
  }

  // CB Üst özet rozetleri -> haritada tek adaya odaklan
  const presLegEl = document.getElementById('presLegend');
  if (presLegEl) {
    presLegEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pres-focus-cand]');
      if (btn) focusPresCandOnMaps(btn.getAttribute('data-pres-focus-cand'));
    });
  }

  // CB Ana Harita mod & aday seçicileri
  document.querySelectorAll('.pres-map-mode-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      setMainPresMapMode(btn.getAttribute('data-pres-map-mode'));
    });
  });
  const presMapSel = document.getElementById('presMapCandSelect');
  if (presMapSel) {
    presMapSel.addEventListener('change', (e) => setMainPresMapCand(e.target.value));
  }
  const mapPresLeg = document.getElementById('mapPresLegendBar');
  if (mapPresLeg) {
    mapPresLeg.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-main-pres-pick]');
      if (!btn) return;
      const val = btn.getAttribute('data-main-pres-pick');
      if (val === 'winner') setMainPresMapMode('winner');
      else setMainPresMapCand(val);
    });
  }

  // CB İlçe Haritası mod & aday seçicileri
  document.querySelectorAll('.pres-dist-map-mode-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      setDistPresMapMode(btn.getAttribute('data-pres-dist-map-mode'));
    });
  });
  const presDistSel = document.getElementById('presDistCandSelect');
  if (presDistSel) {
    presDistSel.addEventListener('change', (e) => setDistPresMapCand(e.target.value));
  }
  const distPresLeg = document.getElementById('districtPresLegendBar');
  if (distPresLeg) {
    distPresLeg.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-dist-pres-pick]');
      if (btn) setDistPresMapCand(btn.getAttribute('data-dist-pres-pick'));
    });
  }

  // CB 1. Tur <-> 2. Tur görünüm geçiş butonları
  document.querySelectorAll('.pres-round-view-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      setPresRoundView(Number(btn.getAttribute('data-pres-round-view')));
    });
  });

  const toggleRunoffMapBtn = document.getElementById('toggleRunoffMapBtn');
  if (toggleRunoffMapBtn) {
    toggleRunoffMapBtn.addEventListener('click', () => {
      const isShowingR2 = state.electionView === 'presidential' && state.presRoundView === 2;
      if (isShowingR2) {
        setMapDataset('parliament');
        showToast('Harita Milletvekili görünümüne döndü.');
      } else {
        setMapDataset('pres2');
        document.getElementById('mapContainer')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        showToast('Haritada Cumhurbaşkanlığı 2. Tur sonuçları gösteriliyor.');
      }
    });
  }

  const toggleRunoffBodyBtn = document.getElementById('togglePresRunoffBodyBtn');
  if (toggleRunoffBodyBtn) {
    toggleRunoffBodyBtn.addEventListener('click', () => {
      state.presRunoffOpen = !state.presRunoffOpen;
      renderPresidentialRunoffPanel();
    });
  }

  document.querySelectorAll('[data-runoff-quick]').forEach((btn) => {
    btn.addEventListener('click', () => {
      applyPresRunoffQuickSplit(Number(btn.getAttribute('data-runoff-quick')));
    });
  });

  const resetRunoffBtn = document.getElementById('resetRunoffSharesBtn');
  if (resetRunoffBtn) {
    resetRunoffBtn.addEventListener('click', resetPresRunoffShares);
  }

  const runoffListEl = document.getElementById('presRunoffTransfersContainer');
  if (runoffListEl) {
    runoffListEl.addEventListener('input', (e) => {
      const sl = e.target.closest('[data-runoff-slider]');
      if (sl) {
        const cid = sl.getAttribute('data-runoff-slider');
        const shareB = Number(sl.value) || 0;
        setPresRunoffShare(cid, 100 - shareB, 'slider');
        return;
      }
      const inpA = e.target.closest('[data-runoff-input-a]');
      if (inpA) {
        const cid = inpA.getAttribute('data-runoff-input-a');
        setPresRunoffShare(cid, Number(inpA.value) || 0, 'a');
        return;
      }
      const inpB = e.target.closest('[data-runoff-input-b]');
      if (inpB) {
        const cid = inpB.getAttribute('data-runoff-input-b');
        const shareB = Math.max(0, Math.min(100, Number(inpB.value) || 0));
        setPresRunoffShare(cid, 100 - shareB, 'b');
      }
    });
  }
}

function safeBoot() {
  try {
    buildPartyControlsOnce();
    populateMapPartySelectorsOnce();
    populatePresidentialStaticSelectorsOnce();
    bindAllEvents();
    initMapCanvas();
    recomputeAndRender();
    if (typeof initBroadcastModule === 'function') {
      initBroadcastModule();
    }
  } catch (err) {
    console.error('Simülasyon başlatma hatası:', err);
    showToast('Başlatma sırasında bir hata oluştu: ' + (err?.message || err));
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', safeBoot);
} else {
  safeBoot();
}
