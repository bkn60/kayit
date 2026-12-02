'use strict';

/*************************************************************************
 * 9. PARTİ KONTROLLERİ, BELİRSİZLİK VE İTTİFAK YÖNETİMİ ARAYÜZÜ
 *************************************************************************/
function renderAddPartyDrawer() {
  const drawer = document.getElementById('addPartyDrawer');
  const countBadge = document.getElementById('inactivePartiesCountBadge');
  const listEl = document.getElementById('inactivePartiesList');
  const searchEl = document.getElementById('addPartySearchInput');

  const inactive = getInactiveParties();
  if (countBadge) countBadge.textContent = String(inactive.length);
  if (!drawer || !listEl) return;

  drawer.classList.toggle('hidden', !state.addPartyDrawerOpen);
  if (searchEl && document.activeElement !== searchEl && searchEl.value !== (state.addPartySearch || '')) {
    searchEl.value = state.addPartySearch || '';
  }

  if (!state.addPartyDrawerOpen) return;

  const q = typeof normalizeTrName === 'function' ? normalizeTrName(state.addPartySearch || '') : String(state.addPartySearch || '').toLowerCase();
  const filtered = inactive.filter((p) => {
    if (!q) return true;
    const nShort = typeof normalizeTrName === 'function' ? normalizeTrName(p.short) : p.short.toLowerCase();
    const nName = typeof normalizeTrName === 'function' ? normalizeTrName(p.name) : p.name.toLowerCase();
    return nShort.includes(q) || nName.includes(q) || p.id.includes(q);
  });

  if (inactive.length === 0) {
    listEl.innerHTML = `<div class="text-[11px] text-emerald-900/75 py-1">Tüm partiler şu an aktif durumda.</div>`;
    return;
  }

  if (filtered.length === 0) {
    listEl.innerHTML = `<div class="text-[11px] text-slate-500 py-1">Aramanızla eşleşen pasif parti bulunamadı.</div>`;
    return;
  }

  listEl.innerHTML = filtered
    .map((p) => {
      const baseTxt = p.isPlaceholder ? '%0.1' : `%${p.base.toFixed(1)}`;
      return `
        <button
          type="button"
          data-activate-party="${p.id}"
          title="${escapeHtml(p.name)} (Baz: ${baseTxt}) — Eklemek için tıklayın"
          class="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white hover:bg-emerald-600 hover:text-white text-slate-800 border border-emerald-200 hover:border-emerald-600 text-[10.5px] font-bold transition shadow-xs group"
        >
          <span class="w-2 h-2 rounded-full shrink-0" style="background:${p.color}"></span>
          <span>${escapeHtml(p.short)}</span>
          <span class="text-[9.5px] font-semibold text-slate-400 group-hover:text-emerald-100">${baseTxt}</span>
          <span class="text-emerald-600 group-hover:text-white font-black">+</span>
        </button>
      `;
    })
    .join('');
}

function buildPartyControlsOnce() {
  const container = document.getElementById('partyControlsList');
  if (!container) return;

  const activeParties = getActiveParties();
  const key = activeParties.map((p) => p.id).join(',');
  if (container.getAttribute('data-active-parties-key') === key && container.children.length > 0) {
    return;
  }
  container.setAttribute('data-active-parties-key', key);

  const effNatBase = state.sim?.effectiveNationalBase || computeEffectiveNationalBase();
  const canDeactivateMore = activeParties.filter((p) => p.id !== 'diger').length > 1;

  container.innerHTML = activeParties
    .map((p) => {
      const bVal = effNatBase[p.id] ?? p.base;
      const tVal = Number(state.targetVotes[p.id] ?? bVal) || 0;
      const removeBtn =
        p.id === 'diger'
          ? `<span class="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-200/80 text-slate-500 shrink-0" title="Otomatik hesaplanır: 100 − diğer partilerin toplamı. Pasif partiler de bu havuzda sayılır.">Oto</span>`
          : `<button
              type="button"
              data-party-deactivate="${p.id}"
              ${!canDeactivateMore ? 'disabled' : ''}
              class="w-5 h-5 rounded-md flex items-center justify-center text-slate-400 hover:text-rose-700 hover:bg-rose-50 transition shrink-0 ${!canDeactivateMore ? 'opacity-30 cursor-not-allowed' : ''}"
              title="${escapeHtml(p.short)} partisini çıkar (oyları Diğer havuzuna aktarılır)"
              aria-label="${escapeHtml(p.short)} partisini çıkar"
            >✕</button>`;

      return `
      <div class="p-2 rounded-xl border border-slate-200/90 bg-slate-50/60 hover:bg-white transition space-y-1.5" data-party-row="${p.id}">
        <div class="flex items-center justify-between gap-1.5">
          <div class="flex items-center gap-1.5 min-w-0">
            <input
              type="color"
              data-party-color="${p.id}"
              value="${p.color}"
              class="color-dot-input w-3.5 h-3.5 shrink-0"
              title="${escapeHtml(p.short)} rengini değiştir"
              aria-label="${escapeHtml(p.short)} rengini değiştir"
            />
            <span class="text-xs font-extrabold text-slate-900 truncate" title="${escapeHtml(p.name)}">${escapeHtml(p.short)}</span>
            <span data-party-badge="${p.id}" class="text-[9.5px] font-bold px-1.5 py-0.5 rounded-md hidden"></span>
          </div>
          <div class="flex items-center gap-1 shrink-0 tabular-nums">
            <span data-party-base-lbl="${p.id}" class="text-[10px] text-slate-400 hidden sm:inline">Baz: %${bVal.toFixed(1)}</span>
            <input
              type="number"
              min="0"
              max="80"
              step="0.1"
              data-party-num="${p.id}"
              value="${tVal.toFixed(1)}"
              ${p.id === 'diger' ? 'readonly tabindex="-1" title="Otomatik: 100 − diğer partilerin toplamı"' : ''}
              class="w-16 px-1.5 py-0.5 text-right text-xs font-bold border rounded-lg focus:outline-none ${p.id === 'diger' ? 'text-slate-500 bg-slate-100 border-slate-200 cursor-not-allowed' : 'text-slate-900 bg-white border-slate-300 focus:ring-2 focus:ring-slate-900'}"
            />
            <span data-party-sim="${p.id}" class="text-[10px] font-bold text-indigo-800 bg-indigo-50 border border-indigo-200/70 px-1.5 py-0.5 rounded-md w-12 text-right" title="Simülasyonda çıkan ülke geneli oy oranı"></span>
            ${removeBtn}
          </div>
        </div>
      </div>
    `;
    })
    .join('');

  container.querySelectorAll('[data-party-num]').forEach((inp) => {
    inp.addEventListener('input', () => {
      const pid = inp.getAttribute('data-party-num');
      if (pid === 'diger') return;
      const v = Math.max(0, Math.min(100, Number(inp.value) || 0));
      state.targetVotes[pid] = v;
      recomputeAndRender(pid);
    });
  });

  container.querySelectorAll('[data-party-color]').forEach((inp) => {
    inp.addEventListener('input', () => {
      setPartyColor(inp.getAttribute('data-party-color'), inp.value, false);
    });
    inp.addEventListener('change', () => {
      setPartyColor(inp.getAttribute('data-party-color'), inp.value, true);
    });
  });

  container.querySelectorAll('[data-party-deactivate]').forEach((btn) => {
    btn.addEventListener('click', () => {
      deactivateParty(btn.getAttribute('data-party-deactivate'));
    });
  });
}

function updatePartyControlsUI(activeInputPartyId = null) {
  const sim = state.sim;
  if (!sim) return;

  buildPartyControlsOnce();
  renderAddPartyDrawer();

  const total = sim.totalTarget;
  const badge = document.getElementById('totalVoteBadge');
  const diff100 = Math.abs(total - 100);
  badge.textContent = `Toplam: %${total.toFixed(1)}`;
  badge.className =
    diff100 <= 0.15
      ? 'text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 tabular-nums'
      : 'text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-300 tabular-nums';

  const eligibleSet = new Set(sim.eligibleParties);
  const activeParties = getActiveParties();
  const effNatBase = sim.effectiveNationalBase || computeEffectiveNationalBase();

  for (const p of activeParties) {
    const numEl = document.querySelector(`[data-party-num="${p.id}"]`);
    const simEl = document.querySelector(`[data-party-sim="${p.id}"]`);
    const baseEl = document.querySelector(`[data-party-base-lbl="${p.id}"]`);
    const bEl = document.querySelector(`[data-party-badge="${p.id}"]`);
    const colorEl = document.querySelector(`[data-party-color="${p.id}"]`);

    if (colorEl && colorEl.value.toLowerCase() !== p.color.toLowerCase()) {
      colorEl.value = p.color;
    }
    if (numEl && activeInputPartyId !== p.id) {
      numEl.value = (state.targetVotes[p.id] || 0).toFixed(1);
    }
    if (baseEl) {
      baseEl.textContent = `Baz: %${(effNatBase[p.id] ?? p.base).toFixed(1)}`;
    }
    if (simEl) {
      const w = sim.weightedNational[p.id] || 0;
      simEl.textContent = `%${w.toFixed(1)}`;
    }
    if (bEl) {
      const allId = sim.memberToAlliance[p.id];
      const allObj = allId ? state.alliances.find((a) => a.id === allId) : null;
      if (p.id === 'diger') {
        const inactiveCnt = getInactiveParties().length;
        if (inactiveCnt > 0) {
          bEl.classList.remove('hidden');
          bEl.textContent = `+${inactiveCnt} Pasif`;
          bEl.className = 'text-[9.5px] font-bold px-1.5 py-0.5 rounded-md bg-slate-200/80 text-slate-600 border border-slate-300';
        } else {
          bEl.classList.add('hidden');
        }
      } else if (state.thresholdEnabled && !eligibleSet.has(p.id)) {
        bEl.classList.remove('hidden');
        bEl.textContent = 'Baraj Altı';
        bEl.className = 'text-[9.5px] font-bold px-1.5 py-0.5 rounded-md bg-rose-50 text-rose-700 border border-rose-200';
      } else if (allObj) {
        bEl.classList.remove('hidden');
        bEl.textContent = allObj.name;
        bEl.className = 'text-[9.5px] font-bold px-1.5 py-0.5 rounded-md bg-amber-50 text-amber-900 border border-amber-200 max-w-[100px] truncate';
      } else {
        bEl.classList.add('hidden');
      }
    }
  }

  updateSwingBlendUI();
  updateUncertaintyUI();
  renderVoteGroupsUI();
  renderAlliancesUI();
}

function updateSwingBlendUI() {
  const sharp = Math.max(0, Math.min(100, Math.round(Number(state.swingSharpRatio) ?? 50)));
  const soft = 100 - sharp;

  const slider = document.getElementById('swingSharpRatioSlider');
  if (slider) slider.value = sharp;
  const softLbl = document.getElementById('swingSoftLabel');
  if (softLbl) softLbl.textContent = `Yumuşak: %${soft}`;
  const sharpLbl = document.getElementById('swingSharpLabel');
  if (sharpLbl) sharpLbl.textContent = `Keskin: %${sharp}`;

  document.querySelectorAll('.swing-preset-btn').forEach((btn) => {
    const presetVal = Number(btn.getAttribute('data-swing-preset'));
    const active = presetVal === sharp;
    btn.className = active
      ? 'swing-preset-btn px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-sky-600 text-white border border-sky-600 transition shadow-xs'
      : 'swing-preset-btn px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-white hover:bg-sky-100 text-sky-900 border border-sky-200 transition';
  });
}

function formatUncertaintyLabel(val) {
  const n = Math.max(0, Math.min(100, Math.round(Number(val) || 0)));
  if (n === 0) return '0 · Sabit';
  if (n === 100) return '100 · Mutlak Rastgele';
  if (n <= 20) return `${n} · Düşük`;
  if (n <= 50) return `${n} · Orta`;
  if (n <= 85) return `${n} · Yüksek`;
  return `${n} · Kaotik`;
}

function updateUncertaintyUI() {
  const sim = state.sim;
  if (!sim) return;

  document.getElementById('uncertaintyNationalSlider').value = state.uncertaintyNational;
  document.getElementById('uncertaintyProvinceSlider').value = state.uncertaintyProvince;
  document.getElementById('uncertaintyDistrictSlider').value = state.uncertaintyDistrict;
  document.getElementById('uncertaintyNationalLabel').textContent = formatUncertaintyLabel(state.uncertaintyNational);
  document.getElementById('uncertaintyProvinceLabel').textContent = formatUncertaintyLabel(state.uncertaintyProvince);
  document.getElementById('uncertaintyDistrictLabel').textContent = formatUncertaintyLabel(state.uncertaintyDistrict);
  document.getElementById('ipfToggle').checked = state.ipfEnabled;

  const bar = document.getElementById('uncertaintyStatsBar');
  const modeText = sim.isStochastic
    ? `Stokastik (#${state.drawCount || 1} · Tohum: ${state.simSeed})`
    : 'Deterministik (Belirsizlik: 0/100)';
  const ipfText = sim.ipfApplied
    ? sim.hasMultiMemberVoteGroup
      ? `IPF (2 Aşama): ${sim.ipfStage1Iterations}+${sim.ipfStage2Iterations} adım (maks hata %${sim.ipfMaxErrPct.toFixed(3)})`
      : `IPF: ${sim.ipfIterations} adım (maks hata %${sim.ipfMaxErrPct.toFixed(3)})`
    : 'IPF: Kapalı';
  bar.innerHTML = `
    <span>${modeText}</span>
    <span>${ipfText} · ${sim.elapsedMs.toFixed(1)} ms</span>
  `;
}

/*************************************************************************
 * 9B. OY DAĞITIM GRUPLARI ARAYÜZÜ (EKLE / SİL / PARTİ ATA / ŞABLON)
 *************************************************************************/
function renderVoteGroupsUI() {
  const container = document.getElementById('voteGroupsListContainer');
  if (!container || !state.sim) return;

  if (state.voteGroups.length === 0) {
    container.innerHTML = `
      <div class="p-2.5 rounded-lg bg-white/80 border border-dashed border-teal-300 text-[11px] text-slate-600 leading-snug">
        Henüz oy grubu oluşturulmadı. Tüm partiler şu an tek başına hesaplanıyor. <strong>Blok Şablonu</strong> ile hızlıca deneyebilirsiniz.
      </div>
    `;
    return;
  }

  const sim = state.sim;
  const activeParties = getActiveParties();
  const inactiveParties = getInactiveParties();
  const effNatBase = sim.effectiveNationalBase || computeEffectiveNationalBase();
  const digerGroupObj = state.voteGroups.find((g) => g.members.includes('diger'));

  container.innerHTML = state.voteGroups
    .map((grp) => {
      const activeMembers = grp.members.filter((m) => isPartyActive(m));
      const inactiveMembers = grp.members.filter((m) => !isPartyActive(m) && PARTY_MAP[m]);
      const basePct = activeMembers.reduce((acc, m) => acc + (effNatBase[m] || 0), 0);
      const simPct = activeMembers.reduce((acc, m) => acc + (sim.weightedNational[m] || 0), 0);
      const diffPct = simPct - basePct;
      const diffSign = diffPct > 0.005 ? '+' : '';
      const badgeCls =
        activeMembers.length >= 2
          ? 'bg-teal-50 text-teal-900 border-teal-200'
          : 'bg-slate-50 text-slate-500 border-slate-200';
      const badgeText =
        activeMembers.length === 0
          ? inactiveMembers.length > 0
            ? `${inactiveMembers.length} Pasif`
            : 'Üye seçin'
          : `%${basePct.toFixed(1)} → %${simPct.toFixed(1)} (${diffSign}${diffPct.toFixed(1)})`;

      const activePills = activeParties
        .map((p) => {
          const inThis = grp.members.includes(p.id);
          const inOther = !inThis && state.voteGroups.some((o) => o.id !== grp.id && o.members.includes(p.id));
          return `
            <button
              type="button"
              data-vg-toggle="${grp.id}"
              data-party-id="${p.id}"
              class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold border transition ${
                inThis
                  ? 'bg-teal-900 text-white border-teal-900 shadow-xs'
                  : inOther
                    ? 'bg-slate-50 text-slate-400 border-slate-200 hover:bg-slate-100'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-teal-400'
              }"
              title="${inThis ? 'Gruptan çıkar' : inOther ? 'Başka gruptan buraya taşı' : 'Gruba ekle'}"
            >
              <span class="w-2 h-2 rounded-full shrink-0" style="background:${p.color}"></span>
              <span>${escapeHtml(p.short)}</span>
            </button>
          `;
        })
        .join('');

      const inactiveAssignedPills = inactiveMembers
        .map((pid) => {
          const p = PARTY_MAP[pid];
          return `
            <button
              type="button"
              data-vg-toggle="${grp.id}"
              data-party-id="${p.id}"
              class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold border border-dashed bg-teal-50/80 text-teal-900 border-teal-400 hover:bg-rose-50 hover:text-rose-800 hover:border-rose-300 transition"
              title="${escapeHtml(p.name)} (Pasif — aktif edilene kadar ${digerGroupObj ? escapeHtml(digerGroupObj.name) : 'Diğer'} üzerinden hesaplanır). Çıkarmak için tıklayın."
            >
              <span class="w-2 h-2 rounded-full shrink-0 opacity-75" style="background:${p.color}"></span>
              <span>${escapeHtml(p.short)}</span>
              <span class="text-[8.5px] opacity-75">Pasif ✕</span>
            </button>
          `;
        })
        .join('');

      const availableInactive = inactiveParties.filter((p) => !grp.members.includes(p.id));
      const inactiveSelectHtml =
        availableInactive.length > 0
          ? `<div class="flex items-center gap-1.5 pt-1 border-t border-teal-100">
               <select
                 data-vg-add-inactive="${grp.id}"
                 class="flex-1 min-w-0 px-2 py-0.5 rounded-md border border-teal-200 bg-teal-50/40 text-[10px] font-semibold text-teal-950 focus:outline-none focus:ring-1 focus:ring-teal-500"
               >
                 <option value="">+ Pasif parti ekle (${availableInactive.length})...</option>
                 ${availableInactive
                   .map((p) => {
                     const otherGrp = state.voteGroups.find((o) => o.id !== grp.id && o.members.includes(p.id));
                     return `<option value="${p.id}">${escapeHtml(p.short)} — ${escapeHtml(p.name)}${otherGrp ? ` (${escapeHtml(otherGrp.name)})` : ''}</option>`;
                   })
                   .join('')}
               </select>
             </div>`
          : '';

      const inactiveNote =
        inactiveMembers.length > 0
          ? `<div class="text-[9.5px] text-teal-900/75 leading-snug">
               Pasif üyeler aktif edilene kadar <strong>${digerGroupObj ? escapeHtml(digerGroupObj.name) : "Diğer'in grubu"}</strong> üzerinden hesaplanır.
             </div>`
          : '';

      return `
        <div class="p-2.5 rounded-lg bg-white border border-teal-200/90 space-y-2 shadow-xs">
          <div class="flex items-center justify-between gap-1.5">
            <div class="flex items-center gap-1.5 min-w-0 flex-1">
              <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${grp.color}"></span>
              <input
                type="text"
                value="${escapeHtml(grp.name)}"
                data-vg-rename="${grp.id}"
                maxlength="28"
                class="w-full min-w-0 text-[11px] font-extrabold text-slate-900 bg-transparent border-b border-transparent focus:border-teal-500 focus:outline-none truncate"
                aria-label="Oy grubu adı"
              />
            </div>
            <div class="flex items-center gap-1 shrink-0">
              <span class="px-1.5 py-0.5 rounded text-[10px] font-bold border tabular-nums ${badgeCls}">${badgeText}</span>
              <button
                type="button"
                data-vg-delete="${grp.id}"
                class="w-5 h-5 rounded flex items-center justify-center text-slate-400 hover:text-rose-700 hover:bg-rose-50 transition"
                title="Grubu sil"
              >
                ✕
              </button>
            </div>
          </div>
          <div class="flex flex-wrap gap-1">${activePills}${inactiveAssignedPills}</div>
          ${inactiveNote}
          ${inactiveSelectHtml}
        </div>
      `;
    })
    .join('');

  container.querySelectorAll('[data-vg-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      togglePartyInVoteGroup(btn.getAttribute('data-vg-toggle'), btn.getAttribute('data-party-id'));
    });
  });

  container.querySelectorAll('[data-vg-add-inactive]').forEach((sel) => {
    sel.addEventListener('change', () => {
      const pid = sel.value;
      if (pid) {
        togglePartyInVoteGroup(sel.getAttribute('data-vg-add-inactive'), pid);
      }
    });
  });

  container.querySelectorAll('[data-vg-delete]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const grpId = btn.getAttribute('data-vg-delete');
      state.voteGroups = state.voteGroups.filter((g) => g.id !== grpId);
      recomputeAndRender();
    });
  });

  container.querySelectorAll('[data-vg-rename]').forEach((inp) => {
    inp.addEventListener('change', () => {
      const grpId = inp.getAttribute('data-vg-rename');
      const targetGrp = state.voteGroups.find((g) => g.id === grpId);
      if (targetGrp) {
        targetGrp.name = inp.value.trim() || targetGrp.name;
        recomputeAndRender();
      }
    });
  });
}

function addVoteGroup(customName = '') {
  const idx = state.voteGroups.length;
  const color = VOTE_GROUP_COLORS[(state.nextVoteGroupSeq - 1 + idx) % VOTE_GROUP_COLORS.length];
  const name = customName.trim() || `Grup ${state.nextVoteGroupSeq}`;
  state.voteGroups.push({
    id: `vg_custom_${state.nextVoteGroupSeq}_${Date.now()}`,
    name,
    color,
    members: [],
  });
  state.nextVoteGroupSeq += 1;
  recomputeAndRender();
}

function togglePartyInVoteGroup(groupId, partyId) {
  const targetGrp = state.voteGroups.find((g) => g.id === groupId);
  if (!targetGrp) return;

  const alreadyIn = targetGrp.members.includes(partyId);
  for (const g of state.voteGroups) {
    g.members = g.members.filter((m) => m !== partyId);
  }
  if (!alreadyIn) {
    targetGrp.members.push(partyId);
  }
  recomputeAndRender();
}

function applyVoteGroupPresetBlocks() {
  state.voteGroups = VOTE_GROUP_PRESET_BLOCKS.map((g) => ({
    ...g,
    members: [...g.members],
  }));
  recomputeAndRender();
  showToast('Siyasi blok şablonu (Muhafazakar, Milliyetçi, Sol/Sosyal Demokrat) yüklendi.');
}

/*************************************************************************
 * 10. İTTİFAK YÖNETİMİ ARAYÜZÜ (EKLE / SİL / PARTİ ATA / MOD SEÇ)
 *************************************************************************/
function renderAlliancesUI() {
  const container = document.getElementById('alliancesListContainer');
  if (!container || !state.sim) return;

  document.querySelectorAll('.alliance-mode-btn').forEach((btn) => {
    const active = btn.getAttribute('data-alliance-mode') === state.allianceMode;
    btn.className = active
      ? 'alliance-mode-btn px-2 py-1 rounded-md font-bold bg-amber-600 text-white shadow-xs transition text-center'
      : 'alliance-mode-btn px-2 py-1 rounded-md font-semibold text-slate-600 hover:bg-amber-50 transition text-center';
  });

  if (state.alliances.length === 0) {
    container.innerHTML = `
      <div class="p-2.5 rounded-lg bg-white/80 border border-dashed border-amber-300 text-[11px] text-slate-600 leading-snug">
        Henüz ittifak oluşturulmadı. Yukarıdan <strong>2023 İttifakları</strong>'nı tek tıkla yükleyebilir veya kendi ittifakınızı ekleyebilirsiniz.
      </div>
    `;
    return;
  }

  const assignableParties = getActiveParties().filter((p) => p.id !== 'diger');
  const sim = state.sim;

  container.innerHTML = state.alliances
    .map((all) => {
      const activeAllMembers = all.members.filter((m) => isPartyActive(m));
      const totalPct = activeAllMembers.reduce((acc, m) => acc + (sim.weightedNational[m] || 0), 0);
      const totalMV = activeAllMembers.reduce((acc, m) => acc + (sim.seatsTotal[m] || 0), 0);
      const passed = !state.thresholdEnabled || totalPct >= getThresholdPct();
      const badgeCls = passed
        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
        : 'bg-rose-50 text-rose-800 border-rose-200';
      const badgeText = !state.thresholdEnabled
        ? `%${totalPct.toFixed(2)} · ${totalMV} MV`
        : passed
          ? `%${totalPct.toFixed(2)} ✓ · ${totalMV} MV`
          : `%${totalPct.toFixed(2)} (Baraj Altı)`;

      const partyPills = assignableParties
        .map((p) => {
          const inThis = all.members.includes(p.id);
          const inOther = !inThis && state.alliances.some((o) => o.id !== all.id && o.members.includes(p.id));
          return `
            <button
              type="button"
              data-all-toggle="${all.id}"
              data-party-id="${p.id}"
              class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold border transition ${
                inThis
                  ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                  : inOther
                    ? 'bg-slate-50 text-slate-400 border-slate-200 hover:bg-slate-100'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-amber-400'
              }"
              title="${inThis ? 'İttifaktan çıkar' : inOther ? 'Başka ittifaktan buraya taşı' : 'İttifaka ekle'}"
            >
              <span class="w-2 h-2 rounded-full shrink-0" style="background:${p.color}"></span>
              <span>${p.short}</span>
            </button>
          `;
        })
        .join('');

      return `
        <div class="p-2.5 rounded-lg bg-white border border-amber-200/90 space-y-2 shadow-xs">
          <div class="flex items-center justify-between gap-1.5">
            <div class="flex items-center gap-1.5 min-w-0 flex-1">
              <input
                type="color"
                value="${all.color}"
                data-all-color="${all.id}"
                class="color-dot-input w-3.5 h-3.5 shrink-0"
                title="İttifak rengini değiştir"
                aria-label="${escapeHtml(all.name)} rengini değiştir"
              />
              <input
                type="text"
                value="${escapeHtml(all.name)}"
                data-all-rename="${all.id}"
                maxlength="28"
                class="w-full min-w-0 text-[11px] font-extrabold text-slate-900 bg-transparent border-b border-transparent focus:border-amber-500 focus:outline-none truncate"
                aria-label="İttifak adı"
              />
            </div>
            <div class="flex items-center gap-1 shrink-0">
              <span class="px-1.5 py-0.5 rounded text-[10px] font-bold border tabular-nums ${badgeCls}">${badgeText}</span>
              <button
                type="button"
                data-all-delete="${all.id}"
                class="w-5 h-5 rounded flex items-center justify-center text-slate-400 hover:text-rose-700 hover:bg-rose-50 transition"
                title="İttifakı sil"
              >
                ✕
              </button>
            </div>
          </div>
          <div class="flex flex-wrap gap-1">${partyPills}</div>
        </div>
      `;
    })
    .join('');

  container.querySelectorAll('[data-all-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      togglePartyInAlliance(btn.getAttribute('data-all-toggle'), btn.getAttribute('data-party-id'));
    });
  });

  container.querySelectorAll('[data-all-delete]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const allId = btn.getAttribute('data-all-delete');
      state.alliances = state.alliances.filter((a) => a.id !== allId);
      recomputeAndRender();
    });
  });

  container.querySelectorAll('[data-all-rename]').forEach((inp) => {
    inp.addEventListener('change', () => {
      const allId = inp.getAttribute('data-all-rename');
      const targetAll = state.alliances.find((a) => a.id === allId);
      if (targetAll) {
        targetAll.name = inp.value.trim() || targetAll.name;
        recomputeAndRender();
      }
    });
  });

  container.querySelectorAll('[data-all-color]').forEach((inp) => {
    inp.addEventListener('input', () => {
      setAllianceColor(inp.getAttribute('data-all-color'), inp.value, false);
    });
    inp.addEventListener('change', () => {
      setAllianceColor(inp.getAttribute('data-all-color'), inp.value, true);
    });
  });
}

function addAlliance(customName = '') {
  const idx = state.alliances.length;
  const color = ALLIANCE_COLORS[(state.nextAllianceSeq - 1 + idx) % ALLIANCE_COLORS.length];
  const name = customName.trim() || `İttifak ${state.nextAllianceSeq}`;
  state.alliances.push({
    id: `all_custom_${state.nextAllianceSeq}_${Date.now()}`,
    name,
    color,
    members: [],
  });
  state.nextAllianceSeq += 1;
  recomputeAndRender();
}

function togglePartyInAlliance(allianceId, partyId) {
  const targetAll = state.alliances.find((a) => a.id === allianceId);
  if (!targetAll) return;

  const alreadyIn = targetAll.members.includes(partyId);
  for (const a of state.alliances) {
    a.members = a.members.filter((m) => m !== partyId);
  }
  if (!alreadyIn) {
    targetAll.members.push(partyId);
  }
  recomputeAndRender();
}

function applyAlliancePreset2023() {
  state.alliances = ALLIANCE_PRESET_2023.map((a) => ({
    ...a,
    members: [...a.members],
  }));
  recomputeAndRender();
  showToast('2023 ittifak şablonu (Cumhur, Millet, Emek ve Özgürlük) yüklendi.');
}

/*************************************************************************
 * 11. TBMM ÖZET KARTLARI VE MİLLİ BAKİYE DENETÇİSİ
 *************************************************************************/
function populateMapPartySelectorsOnce() {
  const activeParties = getActiveParties();
  if (!isPartyActive(state.mapPartyId)) state.mapPartyId = activeParties[0].id;
  if (!isPartyActive(state.districtMapPartyId)) state.districtMapPartyId = activeParties[0].id;
  const optionsHtml = activeParties.map(
    (p) => `<option value="${p.id}">${p.short} — ${escapeHtml(p.name)}</option>`
  ).join('');

  const mainSel = document.getElementById('mapPartySelect');
  if (mainSel) {
    mainSel.innerHTML = optionsHtml;
    mainSel.value = state.mapPartyId;
  }

  const distSel = document.getElementById('districtMapPartySelect');
  if (distSel) {
    distSel.innerHTML = optionsHtml;
    distSel.value = state.districtMapPartyId;
  }
}

function renderMainMapPartyLegend() {
  const sim = state.sim;
  const wrapEl = document.getElementById('mapPartySelectWrap');
  const dotEl = document.getElementById('mapPartySelectDot');
  const selEl = document.getElementById('mapPartySelect');
  const legendEl = document.getElementById('mapPartyLegendBar');
  if (!sim || !legendEl) return;

  const isPartyMode = state.mapMode === 'party';
  const activeList = getActiveParties();
  const activePid = PARTY_MAP[state.mapPartyId] && isPartyActive(state.mapPartyId) ? state.mapPartyId : activeList[0].id;
  const party = PARTY_MAP[activePid];

  if (wrapEl) wrapEl.classList.toggle('hidden', !isPartyMode);
  if (dotEl && party) dotEl.style.background = party.color;
  if (selEl && selEl.value !== activePid) selEl.value = activePid;

  if (!isPartyMode) {
    legendEl.classList.add('hidden');
    return;
  }

  const isDistLevel = state.mapLevel === 'district';
  const stats = computeMainMapPartyStats(sim, activePid, isDistLevel);
  const scale = buildPartyColorScale(party.color, stats.minVal, stats.maxVal);
  const midVal = (stats.minVal + stats.maxVal) / 2;
  const unitName = isDistLevel ? 'ilçe' : 'il';

  const quickPillsHtml = activeList.map((p) => {
    const active = p.id === activePid;
    return `
      <button
        type="button"
        data-main-party-pick="${p.id}"
        class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-bold border transition ${
          active
            ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
            : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
        }"
      >
        <span class="w-2 h-2 rounded-full shrink-0" style="background:${p.color}"></span>
        <span>${p.short}</span>
      </button>
    `;
  }).join('');

  legendEl.classList.remove('hidden');
  legendEl.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex flex-wrap items-center gap-2">
        <span class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-white border border-slate-200 font-extrabold text-slate-900">
          <span class="w-2.5 h-2.5 rounded-full" style="background:${party.color}"></span>
          <span>${party.short}</span>
          <span class="text-slate-500 font-semibold">· Ulusal %${stats.nationalPct.toFixed(2)}</span>
          ${!isDistLevel ? `<span class="text-indigo-700 font-bold">· ${stats.totalSeats} MV</span>` : ''}
        </span>
        <span class="text-slate-600">
          1. olduğu ${unitName}: <strong class="text-slate-900">${stats.firstCount} / ${stats.totalCount}</strong>
        </span>
        <span class="text-slate-300">|</span>
        <span class="text-slate-600">
          En yüksek: <strong class="text-slate-900">%${stats.maxVal.toFixed(2)}</strong> (${escapeHtml(stats.maxLabel)})
        </span>
        <span class="text-slate-600">
          · En düşük: <strong class="text-slate-900">%${stats.minVal.toFixed(2)}</strong> (${escapeHtml(stats.minLabel)})
        </span>
      </div>

      <div class="flex items-center gap-2 min-w-[200px] sm:min-w-[240px]">
        <span class="text-[10px] font-bold text-slate-500">%${stats.minVal.toFixed(1)}</span>
        <div class="flex-1">
          <div class="party-scale-bar w-full" style="background:${scale.gradientCss}"></div>
          <div class="flex justify-between text-[9px] text-slate-400 mt-0.5">
            <span>Düşük</span>
            <span>%${midVal.toFixed(1)}</span>
            <span>Yüksek</span>
          </div>
        </div>
        <span class="text-[10px] font-bold text-slate-800">%${stats.maxVal.toFixed(1)}</span>
      </div>
    </div>

    <div class="flex flex-wrap items-center gap-1 pt-1.5 border-t border-slate-200/70">
      <span class="text-[10px] font-bold text-slate-500 mr-1">Parti Değiştir:</span>
      ${quickPillsHtml}
    </div>
  `;
}

function renderDistrictMapPartyLegend(distSim) {
  const wrapEl = document.getElementById('districtMapPartySelectWrap');
  const dotEl = document.getElementById('districtMapPartySelectDot');
  const selEl = document.getElementById('districtMapPartySelect');
  const legendEl = document.getElementById('districtPartyLegendBar');
  if (!distSim || !legendEl) return;

  const isPartyMode = state.districtMapMode === 'party';
  const activePid = PARTY_MAP[state.districtMapPartyId] ? state.districtMapPartyId : PARTIES[0].id;
  const party = PARTY_MAP[activePid];

  if (wrapEl) wrapEl.classList.toggle('hidden', !isPartyMode);
  if (dotEl && party) dotEl.style.background = party.color;
  if (selEl && selEl.value !== activePid) selEl.value = activePid;

  if (!isPartyMode) {
    legendEl.classList.add('hidden');
    return;
  }

  const stats = computeDistrictMapPartyStats(distSim, activePid);
  const scale = buildPartyColorScale(party.color, stats.minVal, stats.maxVal);
  const midVal = (stats.minVal + stats.maxVal) / 2;

  const quickPillsHtml = activeList.map((p) => {
    const active = p.id === activePid;
    return `
      <button
        type="button"
        data-dist-party-pick="${p.id}"
        class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold border transition ${
          active
            ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
            : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
        }"
      >
        <span class="w-2 h-2 rounded-full shrink-0" style="background:${p.color}"></span>
        <span>${p.short}</span>
      </button>
    `;
  }).join('');

  const rangeInfo = scale.isUniform
    ? `<span class="text-slate-600">Tüm ilçelerde eşit: <strong class="text-slate-900">%${stats.maxVal.toFixed(2)}</strong></span>`
    : `<span class="text-slate-600">En yüksek: <strong class="text-slate-900">%${stats.maxVal.toFixed(2)}</strong> (${escapeHtml(stats.maxLabel)}) · En düşük: <strong class="text-slate-900">%${stats.minVal.toFixed(2)}</strong> (${escapeHtml(stats.minLabel)})</span>`;

  legendEl.classList.remove('hidden');
  legendEl.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex flex-wrap items-center gap-2">
        <span class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-white border border-slate-200 font-extrabold text-slate-900">
          <span class="w-2.5 h-2.5 rounded-full" style="background:${party.color}"></span>
          <span>${party.short}</span>
          <span class="text-slate-500 font-semibold">· İl Ort. %${stats.provPct.toFixed(2)}</span>
        </span>
        <span class="text-slate-600">1. olduğu ilçe: <strong class="text-slate-900">${stats.firstCount} / ${stats.totalCount}</strong></span>
        ${rangeInfo}
      </div>

      <div class="flex items-center gap-2 min-w-[180px] sm:min-w-[220px]">
        <span class="text-[10px] font-bold text-slate-500">%${stats.minVal.toFixed(1)}</span>
        <div class="flex-1">
          <div class="party-scale-bar w-full" style="background:${scale.gradientCss}"></div>
          <div class="flex justify-between text-[9px] text-slate-400 mt-0.5">
            <span>Düşük</span>
            <span>%${midVal.toFixed(1)}</span>
            <span>Yüksek</span>
          </div>
        </div>
        <span class="text-[10px] font-bold text-slate-800">%${stats.maxVal.toFixed(1)}</span>
      </div>
    </div>

    <div class="flex flex-wrap items-center gap-1 pt-1.5 border-t border-slate-200/70">
      <span class="text-[10px] font-bold text-slate-500 mr-1">İlçe Haritası Partisi:</span>
      ${quickPillsHtml}
    </div>
  `;
}

function renderMainMapAllianceLegend() {
  const sim = state.sim;
  const legendEl = document.getElementById('mapAllianceLegendBar');
  if (!sim || !legendEl) return;

  if (state.mapMode !== 'alliance') {
    legendEl.classList.add('hidden');
    return;
  }

  const isDistLevel = state.mapLevel === 'district';
  const unitName = isDistLevel ? 'ilçe' : 'il';
  const stats = computeMainMapAllianceStats(sim, isDistLevel, state.mapAllianceFocusId);
  if (state.mapAllianceFocusId !== stats.focusId) {
    state.mapAllianceFocusId = stats.focusId;
  }

  legendEl.classList.remove('hidden');

  if (!stats.ctx.hasActiveAlliances) {
    legendEl.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span class="text-amber-950 leading-snug">
          <strong>Henüz aktif ittifak yok:</strong> Sol panelden ittifak oluşturabilir veya <strong>2023 İttifakları</strong>'nı tek tıkla yükleyerek ittifak bazlı haritayı görebilirsiniz. (Şu an tüm partiler tekil blok olarak gösteriliyor.)
        </span>
        <button
          type="button"
          data-load-preset-alliances="1"
          class="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-[10.5px] transition shadow-xs shrink-0"
        >
          2023 İttifaklarını Yükle
        </button>
      </div>
    `;
    return;
  }

  const pillsHtml = [
    `<button
      type="button"
      data-main-alliance-pick="all"
      class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-bold border transition ${
        stats.focusId === 'all'
          ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
          : 'bg-white text-slate-700 border-amber-200 hover:border-amber-400'
      }"
    >
      <span>Tümü (Kazanan)</span>
    </button>`,
    ...stats.ctx.activeAlliances.map((a) => {
      const active = stats.focusId === a.id;
      return `
        <button
          type="button"
          data-main-alliance-pick="${escapeHtml(a.id)}"
          class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-bold border transition ${
            active
              ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
              : 'bg-white text-slate-700 border-amber-200 hover:border-amber-400'
          }"
        >
          <span class="w-2 h-2 rounded-full shrink-0" style="background:${a.color}"></span>
          <span>${escapeHtml(a.name)}</span>
        </button>
      `;
    }),
  ].join('');

  if (stats.focusBlock) {
    const blk = stats.focusBlock;
    const scale = buildPartyColorScale(blk.color, stats.minVal, stats.maxVal);
    const midVal = (stats.minVal + stats.maxVal) / 2;
    const membersTxt = blk.members.map((m) => PARTY_MAP[m]?.short || m).join(' + ');

    legendEl.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex flex-wrap items-center gap-2">
          <span class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-white border border-amber-200 font-extrabold text-slate-900">
            <span class="w-2.5 h-2.5 rounded-full" style="background:${blk.color}"></span>
            <span>${escapeHtml(blk.name)}</span>
            <span class="text-slate-500 font-semibold">· Ulusal %${stats.nationalPct.toFixed(2)}</span>
            ${!isDistLevel ? `<span class="text-indigo-700 font-bold">· ${stats.totalSeats} MV</span>` : ''}
          </span>
          <span class="text-[10px] text-slate-500">(${membersTxt})</span>
          <span class="text-slate-600">
            1. olduğu ${unitName}: <strong class="text-slate-900">${stats.firstCount} / ${stats.totalCount}</strong>
          </span>
          <span class="text-slate-300">|</span>
          <span class="text-slate-600">
            En yüksek: <strong class="text-slate-900">%${stats.maxVal.toFixed(2)}</strong> (${escapeHtml(stats.maxLabel)})
          </span>
          <span class="text-slate-600">
            · En düşük: <strong class="text-slate-900">%${stats.minVal.toFixed(2)}</strong> (${escapeHtml(stats.minLabel)})
          </span>
        </div>

        <div class="flex items-center gap-2 min-w-[200px] sm:min-w-[240px]">
          <span class="text-[10px] font-bold text-slate-500">%${stats.minVal.toFixed(1)}</span>
          <div class="flex-1">
            <div class="party-scale-bar w-full" style="background:${scale.gradientCss}"></div>
            <div class="flex justify-between text-[9px] text-slate-400 mt-0.5">
              <span>Düşük</span>
              <span>%${midVal.toFixed(1)}</span>
              <span>Yüksek</span>
            </div>
          </div>
          <span class="text-[10px] font-bold text-slate-800">%${stats.maxVal.toFixed(1)}</span>
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-1 pt-1.5 border-t border-amber-200/70">
        <span class="text-[10px] font-bold text-amber-900 mr-1">İttifak Görünümü:</span>
        ${pillsHtml}
      </div>
    `;
  } else {
    const winChipsHtml = stats.ctx.blocks
      .filter((b) => (stats.winnersCount[b.id] || 0) > 0)
      .sort((a, b) => (stats.winnersCount[b.id] || 0) - (stats.winnersCount[a.id] || 0))
      .map(
        (b) => `
          <span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white border border-amber-200 font-bold text-slate-800">
            <span class="w-2 h-2 rounded-full" style="background:${b.color}"></span>
            <span>${escapeHtml(b.short)}: ${stats.winnersCount[b.id]}</span>
          </span>
        `
      )
      .join('');

    legendEl.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex flex-wrap items-center gap-1.5">
          <span class="font-extrabold text-amber-950">${isDistLevel ? '973 İlçe' : '81 İl'} İttifak Birincilikleri:</span>
          ${winChipsHtml}
        </div>
        <span class="text-[10.5px] font-semibold text-amber-900">
          El Değiştiren Blok: <strong>${stats.flippedCount} / ${stats.totalCount}</strong>
        </span>
      </div>

      <div class="flex flex-wrap items-center gap-1 pt-1.5 border-t border-amber-200/70">
        <span class="text-[10px] font-bold text-amber-900 mr-1">Tek İttifak Odakla:</span>
        ${pillsHtml}
      </div>
    `;
  }
}

function renderDistrictMapAllianceLegend(distSim) {
  const legendEl = document.getElementById('districtAllianceLegendBar');
  if (!distSim || !legendEl) return;

  if (state.districtMapMode !== 'alliance') {
    legendEl.classList.add('hidden');
    return;
  }

  const stats = computeDistrictMapAllianceStats(distSim, state.districtMapAllianceFocusId);
  if (state.districtMapAllianceFocusId !== stats.focusId) {
    state.districtMapAllianceFocusId = stats.focusId;
  }

  legendEl.classList.remove('hidden');

  if (!stats.ctx.hasActiveAlliances) {
    legendEl.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span class="text-amber-950 leading-snug">
          <strong>Aktif ittifak bulunmuyor:</strong> İttifak bazlı ilçe haritasını görmek için sol panelden ittifak oluşturun veya 2023 ittifaklarını yükleyin.
        </span>
        <button
          type="button"
          data-load-preset-alliances="1"
          class="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-[10.5px] transition shadow-xs shrink-0"
        >
          2023 İttifaklarını Yükle
        </button>
      </div>
    `;
    return;
  }

  const pillsHtml = [
    `<button
      type="button"
      data-dist-alliance-pick="all"
      class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold border transition ${
        stats.focusId === 'all'
          ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
          : 'bg-white text-slate-700 border-amber-200 hover:border-amber-400'
      }"
    >
      <span>Tümü (Kazanan)</span>
    </button>`,
    ...stats.ctx.activeAlliances.map((a) => {
      const active = stats.focusId === a.id;
      return `
        <button
          type="button"
          data-dist-alliance-pick="${escapeHtml(a.id)}"
          class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold border transition ${
            active
              ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
              : 'bg-white text-slate-700 border-amber-200 hover:border-amber-400'
          }"
        >
          <span class="w-2 h-2 rounded-full shrink-0" style="background:${a.color}"></span>
          <span>${escapeHtml(a.name)}</span>
        </button>
      `;
    }),
  ].join('');

  if (stats.focusBlock) {
    const blk = stats.focusBlock;
    const scale = buildPartyColorScale(blk.color, stats.minVal, stats.maxVal);
    const midVal = (stats.minVal + stats.maxVal) / 2;
    const rangeInfo = scale.isUniform
      ? `<span class="text-slate-600">Tüm ilçelerde eşit: <strong class="text-slate-900">%${stats.maxVal.toFixed(2)}</strong></span>`
      : `<span class="text-slate-600">En yüksek: <strong class="text-slate-900">%${stats.maxVal.toFixed(2)}</strong> (${escapeHtml(stats.maxLabel)}) · En düşük: <strong class="text-slate-900">%${stats.minVal.toFixed(2)}</strong> (${escapeHtml(stats.minLabel)})</span>`;

    legendEl.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex flex-wrap items-center gap-2">
          <span class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-white border border-amber-200 font-extrabold text-slate-900">
            <span class="w-2.5 h-2.5 rounded-full" style="background:${blk.color}"></span>
            <span>${escapeHtml(blk.name)}</span>
            <span class="text-slate-500 font-semibold">· İl Ort. %${stats.provPct.toFixed(2)}</span>
          </span>
          <span class="text-slate-600">1. olduğu ilçe: <strong class="text-slate-900">${stats.firstCount} / ${stats.totalCount}</strong></span>
          ${rangeInfo}
        </div>

        <div class="flex items-center gap-2 min-w-[180px] sm:min-w-[220px]">
          <span class="text-[10px] font-bold text-slate-500">%${stats.minVal.toFixed(1)}</span>
          <div class="flex-1">
            <div class="party-scale-bar w-full" style="background:${scale.gradientCss}"></div>
            <div class="flex justify-between text-[9px] text-slate-400 mt-0.5">
              <span>Düşük</span>
              <span>%${midVal.toFixed(1)}</span>
              <span>Yüksek</span>
            </div>
          </div>
          <span class="text-[10px] font-bold text-slate-800">%${stats.maxVal.toFixed(1)}</span>
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-1 pt-1.5 border-t border-amber-200/70">
        <span class="text-[10px] font-bold text-amber-900 mr-1">İlçe İttifak Görünümü:</span>
        ${pillsHtml}
      </div>
    `;
  } else {
    const winChipsHtml = stats.ctx.blocks
      .filter((b) => (stats.winnersCount[b.id] || 0) > 0)
      .sort((a, b) => (stats.winnersCount[b.id] || 0) - (stats.winnersCount[a.id] || 0))
      .map(
        (b) => `
          <span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white border border-amber-200 font-bold text-slate-800">
            <span class="w-2 h-2 rounded-full" style="background:${b.color}"></span>
            <span>${escapeHtml(b.short)}: ${stats.winnersCount[b.id]}</span>
          </span>
        `
      )
      .join('');

    legendEl.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex flex-wrap items-center gap-1.5">
          <span class="font-extrabold text-amber-950">İlçe İttifak Birincilikleri:</span>
          ${winChipsHtml}
        </div>
        <span class="text-[10.5px] font-semibold text-amber-900">
          El Değiştiren Blok: <strong>${stats.flippedCount} / ${stats.totalCount}</strong>
        </span>
      </div>

      <div class="flex flex-wrap items-center gap-1 pt-1.5 border-t border-amber-200/70">
        <span class="text-[10px] font-bold text-amber-900 mr-1">İlçe Haritasında Odakla:</span>
        ${pillsHtml}
      </div>
    `;
  }
}

/*************************************************************************
 * 10B. CUMHURBAŞKANLIĞI ARAYÜZÜ (ÖZET, ADAY STÜDYOSU, MATRİS VE SKALA)
 *************************************************************************/
function populatePresidentialStaticSelectorsOnce() {
  const newPartySel = document.getElementById('newPresCandPartySelect');
  if (newPartySel) {
    const prev = newPartySel.value;
    const activeNonDiger = getActiveParties().filter((p) => p.id !== 'diger');
    newPartySel.innerHTML =
      '<option value="">Partisiz (Bağımsız)</option>' +
      activeNonDiger.map((p) => `<option value="${p.id}">Ana Parti: ${p.short} (${escapeHtml(p.name)})</option>`).join('');
    if (prev && activeNonDiger.some((p) => p.id === prev)) {
      newPartySel.value = prev;
    } else {
      newPartySel.value = '';
    }
  }
}

function renderPresidentialTopCard() {
  const presSim = state.presSim;
  if (!presSim) return;

  const ranked = presSim.nationalRanked;
  const top1 = presSim.top1;
  const top2 = presSim.top2;

  const runoff = presSim.runoff;
  const roundBadge = document.getElementById('presRoundStatusBadge');
  if (roundBadge) {
    if (presSim.firstRoundWinner) {
      roundBadge.textContent = `🏆 1. Turda Kazandı: ${presSim.firstRoundWinner.cand.name} (%${presSim.firstRoundWinner.pct.toFixed(2)})`;
      roundBadge.className =
        'text-xs font-extrabold px-3 py-1 rounded-xl bg-emerald-50 text-emerald-900 border border-emerald-300 tabular-nums';
    } else if (runoff && runoff.winner) {
      roundBadge.textContent = `🏆 2. Turda Kazandı: ${runoff.winner.cand.name} (%${runoff.winner.pct.toFixed(2)}) · (1. Turda %50 Geçilemedi)`;
      roundBadge.className =
        'text-xs font-extrabold px-3 py-1 rounded-xl bg-indigo-50 text-indigo-950 border border-indigo-300 tabular-nums';
    } else if (top1 && top2) {
      roundBadge.textContent = `2. Tura Kaldı: ${top1.cand.name} (%${top1.pct.toFixed(1)}) vs ${top2.cand.name} (%${top2.pct.toFixed(1)})`;
      roundBadge.className =
        'text-xs font-extrabold px-3 py-1 rounded-xl bg-amber-50 text-amber-950 border border-amber-300 tabular-nums';
    } else {
      roundBadge.textContent = '—';
    }
  }

  const barEl = document.getElementById('presBar');
  if (barEl) {
    barEl.innerHTML = ranked
      .filter((item) => item.pct > 0.05)
      .map(
        (item) => `
          <div
            style="width:${item.pct.toFixed(3)}%; background:${item.cand.color}"
            class="h-full flex items-center justify-center text-[10px] font-black text-white overflow-hidden transition-all duration-300 border-r border-white/25 last:border-0"
            title="${escapeHtml(item.cand.name)}: %${item.pct.toFixed(2)}"
          >
            ${item.pct >= 7.0 ? `${escapeHtml(item.cand.name)} %${item.pct.toFixed(1)}` : ''}
          </div>
        `
      )
      .join('');
  }

  const ipfEl = document.getElementById('presIpfSummaryBar');
  if (ipfEl) {
    ipfEl.innerHTML = `
      <span><strong>81 İl → Ulusal Hedef IPF:</strong> ${presSim.provIpfIterations} adım (maks hata %${presSim.provIpfMaxErrPct.toFixed(3)})</span>
      <span>${presSim.candidates.length} Aday · ~${(presSim.totalValidVotes / 1e6).toFixed(1)}M oy · ${presSim.elapsedMs.toFixed(1)} ms</span>
    `;
  }

  const legEl = document.getElementById('presLegend');
  if (legEl) {
    legEl.innerHTML = ranked
      .map((item) => {
        const dp = item.cand.directPartyId ? PARTY_MAP[item.cand.directPartyId] : null;
        const tagTxt = dp ? dp.short : 'Partisiz';
        const isFocused = state.electionView === 'presidential' && state.presMapMode === 'candidate' && state.presMapCandId === item.id;
        return `
          <button
            type="button"
            data-pres-focus-cand="${escapeHtml(item.id)}"
            title="${escapeHtml(item.cand.name)} oy dağılımını haritada görmek için tıklayın"
            class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border transition cursor-pointer ${
              isFocused
                ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                : 'bg-slate-50 text-slate-900 border-slate-200/80 hover:border-violet-400'
            }"
          >
            <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${item.cand.color}"></span>
            <span class="font-extrabold">${escapeHtml(item.cand.name)}</span>
            <span class="font-black">%${item.pct.toFixed(2)}</span>
            <span class="text-[10px] ${isFocused ? 'text-slate-300' : 'text-slate-500'}">· ${tagTxt} · ${item.provinceWins} İl</span>
          </button>
        `;
      })
      .join('');
  }

  // 4 CB KPI Kartı
  if (top1) {
    document.getElementById('kpiPresLeaderValue').innerHTML = `
      <span class="inline-flex items-center gap-1.5 min-w-0">
        <span class="w-3 h-3 rounded-full shrink-0" style="background:${top1.cand.color}"></span>
        <span class="truncate">${escapeHtml(top1.cand.name)}</span>
      </span>
    `;
    document.getElementById('kpiPresLeaderSub').textContent = `Ülke Geneli: %${top1.pct.toFixed(2)} · ${top1.provinceWins} İl Birinciliği`;
  }

  const roundValEl = document.getElementById('kpiPresRoundValue');
  const roundSubEl = document.getElementById('kpiPresRoundSub');
  if (presSim.firstRoundWinner) {
    roundValEl.innerHTML = `<span class="text-emerald-700">1. Turda Kazandı</span>`;
    roundSubEl.textContent = runoff?.winner
      ? `Olası 2. Tur: ${runoff.winner.cand.name} (%${runoff.winner.pct.toFixed(1)})`
      : `%50 eşiğinin +${(top1.pct - 50).toFixed(2)} puan üzerinde`;
  } else if (runoff?.winner) {
    roundValEl.innerHTML = `<span class="text-indigo-700">2. Turda Kazandı</span>`;
    roundSubEl.textContent = `${runoff.winner.cand.name} (%${runoff.winner.pct.toFixed(2)}) · 1. turda %50 altı`;
  } else if (top1) {
    roundValEl.innerHTML = `<span class="text-amber-700">2. Tura Kaldı</span>`;
    roundSubEl.textContent = `%50'ye ${(50 - top1.pct).toFixed(2)} puan eksik`;
  }

  if (top1 && top2) {
    const gap = top1.pct - top2.pct;
    document.getElementById('kpiPresGapValue').textContent = `+${gap.toFixed(2)} puan`;
    document.getElementById('kpiPresGapSub').textContent = `${top1.cand.name} (${top1.pct.toFixed(1)}) – ${top2.cand.name} (${top2.pct.toFixed(1)})`;
  } else {
    document.getElementById('kpiPresGapValue').textContent = '—';
    document.getElementById('kpiPresGapSub').textContent = '—';
  }

  document.getElementById('kpiPresProvinceWinners').innerHTML = ranked
    .filter((item) => item.provinceWins > 0)
    .sort((a, b) => b.provinceWins - a.provinceWins)
    .map(
      (item) => `
        <span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-slate-800">
          <span class="w-2 h-2 rounded-full" style="background:${item.cand.color}"></span>
          <span class="max-w-[85px] truncate">${escapeHtml(item.cand.name)}: ${item.provinceWins}</span>
        </span>
      `
    )
    .join('');
}

function renderPresidentialRunoffPanel(activeCandId = null, activeInputKind = null) {
  const sec = document.getElementById('presidentialRunoffSection');
  const presSim = state.presSim;
  const runoff = presSim?.runoff;
  if (!sec) return;

  if (!runoff) {
    sec.classList.add('hidden');
    return;
  }

  sec.classList.remove('hidden');

  const fA = runoff.finalistA;
  const fB = runoff.finalistB;
  const wonR1 = runoff.wonInFirstRound;
  const r2Win = runoff.winner;
  const r2Gap = Math.abs(fA.pct - fB.pct);

  // Başlık & Hangi Turda Kazanıldı Rozeti
  const titleEl = document.getElementById('presRunoffTitle');
  if (titleEl) {
    titleEl.textContent = `🗳️ 2. Tur Paneli: ${fA.cand.name} vs ${fB.cand.name}`;
  }

  const decBadge = document.getElementById('presRunoffDecisionBadge');
  if (decBadge) {
    if (wonR1 && runoff.firstRoundWinner) {
      decBadge.textContent = `🏆 1. Turda Kazandı: ${runoff.firstRoundWinner.cand.name} (%${runoff.firstRoundWinner.pct.toFixed(2)}) · Olası 2. Tur`;
      decBadge.className =
        'text-[10.5px] font-extrabold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-900 border border-emerald-300 tabular-nums';
    } else {
      decBadge.textContent = `🏆 2. Turda Kazandı: ${r2Win.cand.name} (%${r2Win.pct.toFixed(2)})`;
      decBadge.className =
        'text-[10.5px] font-extrabold px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-950 border border-indigo-300 tabular-nums';
    }
  }

  // Haritada 2. Turu Göster butonu & 2. Tur Dağıtım Matrisi aç/kapa
  const isShowingRunoffMap = state.electionView === 'presidential' && state.presRoundView === 2;
  const mapBtn = document.getElementById('toggleRunoffMapBtn');
  if (mapBtn) {
    if (isShowingRunoffMap) {
      mapBtn.textContent = '🗺️ Haritada 2. Tur Aktif (MV Haritasına Dön)';
      mapBtn.className =
        'px-2.5 py-1 rounded-lg font-bold bg-slate-900 hover:bg-slate-800 text-white transition shadow-xs';
    } else {
      mapBtn.textContent = '🗺️ Haritada 2. Turu Göster';
      mapBtn.className =
        'px-2.5 py-1 rounded-lg font-bold bg-indigo-600 hover:bg-indigo-700 text-white transition shadow-xs';
    }
  }

  const bodyEl = document.getElementById('presRunoffBody');
  const toggleBodyBtn = document.getElementById('togglePresRunoffBodyBtn');
  if (bodyEl) bodyEl.classList.toggle('hidden', !state.presRunoffOpen);
  if (toggleBodyBtn) {
    toggleBodyBtn.textContent = state.presRunoffOpen ? '▲ 2. Tur Dağıtım Matrisini Gizle' : '▼ 2. Tur Dağıtım Matrisini Aç';
    toggleBodyBtn.className = state.presRunoffOpen
      ? 'px-2.5 py-1 rounded-lg font-bold bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 transition'
      : 'px-2.5 py-1 rounded-lg font-bold bg-white hover:bg-indigo-50 text-indigo-900 border border-indigo-300 transition';
  }

  // 1. Turda %50 geçildiyse açıklayıcı üst bilgi şeridi (panel yine tam görünür)
  const hypoEl = document.getElementById('presRunoffHypotheticalBanner');
  if (hypoEl) {
    if (wonR1 && runoff.firstRoundWinner) {
      hypoEl.classList.remove('hidden');
      hypoEl.innerHTML = `
        <span>
          <strong>Seçim 1. Turda Sonuçlandı:</strong> <strong>${escapeHtml(runoff.firstRoundWinner.cand.name)}</strong> ilk turda <strong>%${runoff.firstRoundWinner.pct.toFixed(2)}</strong> ile %50'yi geçti. Aşağıdaki sonuçlar <strong>olası bir 2. tur</strong> senaryosunu göstermektedir.
        </span>
        <span class="font-extrabold text-emerald-800">Olası 2. Tur: ${escapeHtml(r2Win.cand.name)} %${r2Win.pct.toFixed(2)}</span>
      `;
    } else {
      hypoEl.classList.add('hidden');
    }
  }

  // Başa baş finalist kartları
  const h2hEl = document.getElementById('presRunoffHeadToHead');
  if (h2hEl) {
    const renderFinalistCard = (entry, slotLabel) => {
      const isR2Win = r2Win.id === entry.id;
      const isR1Win = wonR1 && runoff.firstRoundWinner?.id === entry.id;
      const gainSign = entry.gain >= -0.005 ? '+' : '';
      let statusPill = '';
      if (isR1Win) {
        statusPill = `<span class="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300">🏆 1. Turda Kazandı</span>`;
      } else if (!wonR1 && isR2Win) {
        statusPill = `<span class="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-950 border border-indigo-300">🏆 2. Turda Kazandı</span>`;
      } else if (wonR1 && isR2Win) {
        statusPill = `<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-800 border border-slate-300">Olası 2. Tur Lideri</span>`;
      } else {
        statusPill = `<span class="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 border border-slate-200">${slotLabel}</span>`;
      }

      return `
        <div class="p-3 rounded-xl border ${
          isR2Win ? 'border-indigo-300 bg-indigo-50/40' : 'border-slate-200 bg-slate-50/60'
        } flex items-center justify-between gap-2">
          <div class="min-w-0 space-y-0.5">
            <div class="flex items-center gap-1.5 flex-wrap">
              <span class="w-3 h-3 rounded-full shrink-0" style="background:${entry.cand.color}"></span>
              <span class="text-xs sm:text-sm font-extrabold text-slate-900 truncate">${escapeHtml(entry.cand.name)}</span>
              ${statusPill}
            </div>
            <div class="text-[10.5px] text-slate-500">
              1. Tur: <strong class="text-slate-700">%${entry.r1Pct.toFixed(2)}</strong>
              <span class="${entry.gain >= 0 ? 'text-emerald-700' : 'text-rose-700'} font-bold">(${gainSign}${entry.gain.toFixed(2)})</span>
              · ${entry.provinceWins} İl · ${entry.districtWins} İlçe
            </div>
          </div>
          <div class="text-right shrink-0">
            <div class="text-lg sm:text-xl font-black text-slate-950">%${entry.pct.toFixed(2)}</div>
            <div class="text-[10px] font-bold ${isR2Win ? 'text-indigo-700' : 'text-slate-400'}">
              ${isR2Win ? `+${r2Gap.toFixed(2)} puan fark` : `-${r2Gap.toFixed(2)} puan`}
            </div>
          </div>
        </div>
      `;
    };

    h2hEl.innerHTML = renderFinalistCard(fA, '1. Tur Birincisi') + renderFinalistCard(fB, '1. Tur İkincisi');
  }

  // %50 Barajlı 2. Tur Yığılmış Çubuğu
  const barEl = document.getElementById('presRunoffBar');
  if (barEl) {
    barEl.innerHTML = `
      <div
        style="width:${fA.pct.toFixed(3)}%; background:${fA.cand.color}"
        class="h-full flex items-center justify-start px-2.5 text-[11px] font-black text-white overflow-hidden transition-all duration-200 border-r border-white/30"
        title="${escapeHtml(fA.cand.name)}: %${fA.pct.toFixed(2)}"
      >
        ${fA.pct >= 14 ? `${escapeHtml(fA.cand.name)} %${fA.pct.toFixed(2)}` : `%${fA.pct.toFixed(1)}`}
      </div>
      <div
        style="width:${fB.pct.toFixed(3)}%; background:${fB.cand.color}"
        class="h-full flex items-center justify-end px-2.5 text-[11px] font-black text-white overflow-hidden transition-all duration-200"
        title="${escapeHtml(fB.cand.name)}: %${fB.pct.toFixed(2)}"
      >
        ${fB.pct >= 14 ? `%${fB.pct.toFixed(2)} ${escapeHtml(fB.cand.name)}` : `%${fB.pct.toFixed(1)}`}
      </div>
    `;
  }

  if (!state.presRunoffOpen) return;

  // 1. Tur aday oylarını 2. tura dağıtma satırları (odak korumalı)
  const listEl = document.getElementById('presRunoffTransfersContainer');
  if (!listEl) return;

  // Elenen adaylar üstte, finalistler altta listelenir
  const orderedTransfers = [
    ...runoff.transfersList.filter((t) => !t.isFinalist),
    ...runoff.transfersList.filter((t) => t.isFinalist),
  ];

  const structKey = `${runoff.pairKey}|${fA.id}:${fA.cand.name}:${fA.cand.color}|${fB.id}:${fB.cand.name}:${fB.cand.color}|${orderedTransfers.map((t) => `${t.id}:${t.cand.name}:${t.cand.color}`).join(',')}`;

  if (activeCandId && listEl.getAttribute('data-runoff-struct-key') === structKey) {
    for (const t of orderedTransfers) {
      const inpA = listEl.querySelector(`[data-runoff-input-a="${t.id}"]`);
      const inpB = listEl.querySelector(`[data-runoff-input-b="${t.id}"]`);
      const sl = listEl.querySelector(`[data-runoff-slider="${t.id}"]`);
      const ptsEl = listEl.querySelector(`[data-runoff-pts="${t.id}"]`);
      if (inpA && !(t.id === activeCandId && activeInputKind === 'a')) {
        inpA.value = Number(t.shareA.toFixed(1));
      }
      if (inpB && !(t.id === activeCandId && activeInputKind === 'b')) {
        inpB.value = Number(t.shareB.toFixed(1));
      }
      if (sl && !(t.id === activeCandId && activeInputKind === 'slider')) {
        sl.value = Number(t.shareB.toFixed(1));
      }
      if (ptsEl) {
        ptsEl.textContent = `+${t.ptsToA.toFixed(2)} / +${t.ptsToB.toFixed(2)}`;
      }
    }
    return;
  }

  listEl.setAttribute('data-runoff-struct-key', structKey);

  const headerRowHtml = `
    <div class="hidden md:grid grid-cols-12 items-center gap-2 px-2.5 py-1 text-[10px] font-bold text-slate-500 uppercase">
      <div class="col-span-4">1. Tur Adayı (Oy %)</div>
      <div class="col-span-6 flex items-center justify-between px-1">
        <span class="inline-flex items-center gap-1 text-slate-800 normal-case">
          <span class="w-2 h-2 rounded-full" style="background:${fA.cand.color}"></span>
          <span>${escapeHtml(fA.cand.name)} (%)</span>
        </span>
        <span class="inline-flex items-center gap-1 text-slate-800 normal-case">
          <span>${escapeHtml(fB.cand.name)} (%)</span>
          <span class="w-2 h-2 rounded-full" style="background:${fB.cand.color}"></span>
        </span>
      </div>
      <div class="col-span-2 text-right">Katkı (Puan)</div>
    </div>
  `;

  const rowsHtml = orderedTransfers
    .map((t) => {
      const rolePill = t.isFinalist
        ? `<span class="text-[9.5px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">${t.finalistSlot}. Finalist</span>`
        : `<span class="text-[9.5px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-200">Elendi</span>`;

      return `
        <div class="grid grid-cols-1 md:grid-cols-12 items-center gap-2 p-2 rounded-xl border ${
          t.isFinalist ? 'border-slate-200/80 bg-slate-50/50' : 'border-indigo-200/80 bg-indigo-50/25'
        } tabular-nums">
          <div class="md:col-span-4 flex items-center justify-between md:justify-start gap-1.5 min-w-0">
            <div class="flex items-center gap-1.5 min-w-0">
              <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${t.cand.color}"></span>
              <span class="text-xs font-extrabold text-slate-900 truncate">${escapeHtml(t.cand.name)}</span>
              <span class="text-[11px] font-bold text-slate-500 shrink-0">(%${t.r1Pct.toFixed(2)})</span>
            </div>
            ${rolePill}
          </div>

          <div class="md:col-span-6 flex items-center gap-2">
            <div class="flex items-center gap-1 shrink-0">
              <span class="w-2 h-2 rounded-full md:hidden" style="background:${fA.cand.color}"></span>
              <input
                type="number"
                min="0"
                max="100"
                step="1"
                data-runoff-input-a="${escapeHtml(t.id)}"
                value="${Number(t.shareA.toFixed(1))}"
                class="pres-transfer-input w-14 px-1.5 py-0.5 text-right text-xs font-bold bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
                title="${escapeHtml(t.cand.name)} oylarından ${escapeHtml(fA.cand.name)} adayına gidecek %"
              />
            </div>

            <input
              type="range"
              min="0"
              max="100"
              step="1"
              data-runoff-slider="${escapeHtml(t.id)}"
              value="${Number(t.shareB.toFixed(1))}"
              class="flex-1 h-1.5 bg-slate-200 rounded-lg cursor-pointer"
              title="Sola sürükledikçe ${escapeHtml(fA.cand.name)}, sağa sürükledikçe ${escapeHtml(fB.cand.name)} payı artar"
            />

            <div class="flex items-center gap-1 shrink-0">
              <input
                type="number"
                min="0"
                max="100"
                step="1"
                data-runoff-input-b="${escapeHtml(t.id)}"
                value="${Number(t.shareB.toFixed(1))}"
                class="pres-transfer-input w-14 px-1.5 py-0.5 text-right text-xs font-bold bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
                title="${escapeHtml(t.cand.name)} oylarından ${escapeHtml(fB.cand.name)} adayına gidecek %"
              />
              <span class="w-2 h-2 rounded-full md:hidden" style="background:${fB.cand.color}"></span>
            </div>
          </div>

          <div class="md:col-span-2 text-right text-[10.5px] font-semibold text-slate-600 whitespace-nowrap" data-runoff-pts="${escapeHtml(t.id)}" title="${escapeHtml(fA.cand.name)} / ${escapeHtml(fB.cand.name)} adaylarına puan katkısı">
            +${t.ptsToA.toFixed(2)} / +${t.ptsToB.toFixed(2)}
          </div>
        </div>
      `;
    })
    .join('');

  listEl.innerHTML = headerRowHtml + rowsHtml;
}

function renderPresidentialStudio(activeTransferKey = null) {
  const presSim = state.presSim;
  if (!presSim) return;

  const bodyEl = document.getElementById('presStudioBody');
  const toggleBtn = document.getElementById('togglePresStudioBtn');
  if (bodyEl) bodyEl.classList.toggle('hidden', !state.presStudioOpen);
  if (toggleBtn) {
    toggleBtn.textContent = state.presStudioOpen ? '▲ Matrisi Gizle' : '▼ Aday & Dağıtım Matrisini Aç';
    toggleBtn.className = state.presStudioOpen
      ? 'px-2.5 py-1 rounded-lg font-bold bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 transition'
      : 'px-2.5 py-1 rounded-lg font-bold bg-violet-700 hover:bg-violet-800 text-white border border-violet-700 transition shadow-xs';
  }
  if (!state.presStudioOpen) return;

  // 1) Aday Kartları
  const cardsEl = document.getElementById('presCandidatesGrid');
  if (cardsEl) {
    const activeNonDiger = getActiveParties().filter((p) => p.id !== 'diger');
    const partyOptionsBase =
      '<option value="">Partisiz (Bağımsız)</option>' +
      activeNonDiger.map((p) => `<option value="${p.id}">${p.short} (${escapeHtml(p.name)})</option>`).join('');

    const canDelete = state.presCandidates.length > 2;
    cardsEl.innerHTML = state.presCandidates
      .map((c) => {
        const natPct = presSim.weightedNational[c.id] || 0;
        const provWins = presSim.provinceWinnersCount[c.id] || 0;
        const indirectList = presSim.candidateIndirectParties[c.id] || [];
        const directP = c.directPartyId ? PARTY_MAP[c.directPartyId] : null;

        const directBadge = directP
          ? `<span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-violet-100 text-violet-950 border border-violet-200 text-[10px] font-bold">
               <span class="w-1.5 h-1.5 rounded-full" style="background:${directP.color}"></span>
               Ana: ${directP.short}
             </span>`
          : `<span class="inline-flex items-center px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200 text-[10px] font-bold">Partisiz</span>`;

        const indirectBadges =
          indirectList.length > 0
            ? indirectList
                .map((pid) => {
                  const mp = PARTY_MAP[pid];
                  const asn = presSim.partyAssignment[pid];
                  const viaAll = asn?.viaAlliance ? ' ★' : '';
                  const title = asn?.viaAlliance
                    ? `${mp.short} (İttifak önceliğiyle dolaylı: ${asn.allianceName})`
                    : `${mp.short} (Oy çoğunluğuyla dolaylı)`;
                  return `<span class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-50 text-amber-950 border border-amber-200 text-[9.5px] font-semibold" title="${escapeHtml(title)}">
                    <span class="w-1.5 h-1.5 rounded-full" style="background:${mp.color}"></span>
                    ${mp.short}${viaAll}
                  </span>`;
                })
                .join('')
            : '<span class="text-[9.5px] text-slate-400">Dolaylı parti yok</span>';

        return `
          <div class="p-2.5 rounded-xl bg-slate-50/80 border border-slate-200/90 space-y-2 shadow-xs">
            <div class="flex items-center justify-between gap-1.5">
              <div class="flex items-center gap-1.5 min-w-0 flex-1">
                <input
                  type="color"
                  value="${c.color}"
                  data-pres-cand-color="${escapeHtml(c.id)}"
                  class="color-dot-input w-4 h-4 shrink-0"
                  title="Aday rengini değiştir"
                />
                <input
                  type="text"
                  value="${escapeHtml(c.name)}"
                  data-pres-cand-name="${escapeHtml(c.id)}"
                  maxlength="28"
                  class="w-full min-w-0 text-xs font-extrabold text-slate-900 bg-transparent border-b border-transparent focus:border-violet-500 focus:outline-none truncate"
                  aria-label="Aday adı"
                />
              </div>
              <div class="flex items-center gap-1 shrink-0 tabular-nums">
                <span class="text-xs font-black text-violet-900 bg-white border border-violet-200 px-1.5 py-0.5 rounded-md">%${natPct.toFixed(2)}</span>
                ${
                  canDelete
                    ? `<button type="button" data-pres-cand-delete="${escapeHtml(c.id)}" class="w-5 h-5 rounded flex items-center justify-center text-slate-400 hover:text-rose-700 hover:bg-rose-50 transition" title="Adayı sil">✕</button>`
                    : ''
                }
              </div>
            </div>

            <div class="flex items-center justify-between gap-1.5 text-[10.5px]">
              <label class="text-slate-500 font-semibold shrink-0">Ana Parti:</label>
              <select
                data-pres-cand-party="${escapeHtml(c.id)}"
                class="flex-1 min-w-0 px-1.5 py-0.5 rounded-md border border-slate-300 bg-white text-[11px] font-bold text-slate-800 focus:outline-none focus:ring-1 focus:ring-violet-500"
              >
                ${partyOptionsBase}
              </select>
            </div>

            <div class="flex flex-wrap items-center gap-1 pt-1 border-t border-slate-200/70">
              ${directBadge}
              ${indirectBadges}
              <span class="ml-auto text-[10px] font-bold text-slate-500 tabular-nums">${provWins} İl</span>
            </div>
          </div>
        `;
      })
      .join('');

    // Select değerlerini ayarla
    cardsEl.querySelectorAll('[data-pres-cand-party]').forEach((sel) => {
      const cid = sel.getAttribute('data-pres-cand-party');
      const cand = state.presCandidates.find((c) => c.id === cid);
      if (cand) sel.value = cand.directPartyId || '';
    });
  }

  // 2) Parti Tabanı -> Aday Dağıtım Matrisi (odak kaybı önleme destekli)
  const matEl = document.getElementById('presTransferMatrixContainer');
  if (!matEl) return;

  const existingColsKey = matEl.getAttribute('data-cand-cols-key');
  const activeParties = getActiveParties();
  const currentColsKey = state.presCandidates.map((c) => `${c.id}:${c.name}:${c.color}:${c.directPartyId || ''}`).join('|') + '||' + activeParties.map((p) => p.id).join(',');

  if (activeTransferKey && existingColsKey === currentColsKey && matEl.querySelector('table')) {
    // Sadece satır toplamlarını, direkt/dolaylı rozetlerini ve odaklanmayan girdileri anlık güncelle
    for (const p of activeParties) {
      const sum = presSim.transferRowSums[p.id] || 0;
      const sumBadge = matEl.querySelector(`[data-pres-row-sum="${p.id}"]`);
      if (sumBadge) {
        const ok = Math.abs(sum - 100) <= 0.15;
        sumBadge.textContent = `%${sum.toFixed(0)}`;
        sumBadge.className = ok
          ? 'text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 tabular-nums'
          : 'text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-300 tabular-nums';
      }
      const asnCell = matEl.querySelector(`[data-pres-row-assign="${p.id}"]`);
      if (asnCell) {
        asnCell.innerHTML = formatPartyAssignmentPill(presSim, p.id);
      }
      for (const c of state.presCandidates) {
        const key = `${p.id}|${c.id}`;
        if (key === activeTransferKey) continue;
        const inp = matEl.querySelector(`[data-pres-transfer="${key}"]`);
        if (inp) {
          const val = Number(state.presTransfers?.[p.id]?.[c.id]) || 0;
          inp.value = Number(val.toFixed(1));
        }
      }
    }
    // Footer toplamlarını güncelle
    for (const c of state.presCandidates) {
      const fEl = matEl.querySelector(`[data-pres-col-total="${c.id}"]`);
      if (fEl) fEl.textContent = `%${(presSim.nationalTargets[c.id] || 0).toFixed(2)}`;
    }
    return;
  }

  matEl.setAttribute('data-cand-cols-key', currentColsKey);

  const headCols = state.presCandidates
    .map((c) => {
      const dp = c.directPartyId ? PARTY_MAP[c.directPartyId] : null;
      return `
        <th class="py-2 px-2 text-center min-w-[92px]">
          <div class="inline-flex items-center justify-center gap-1 max-w-[115px]">
            <span class="w-2 h-2 rounded-full shrink-0" style="background:${c.color}"></span>
            <span class="truncate font-extrabold text-slate-800">${escapeHtml(c.name)}</span>
          </div>
          <div class="text-[9px] font-semibold text-slate-400 normal-case">${dp ? dp.short : 'Partisiz'}</div>
        </th>
      `;
    })
    .join('');

  const rowsHtml = activeParties.map((p) => {
    const natPct = state.sim?.weightedNational?.[p.id] || 0;
    const sum = presSim.transferRowSums[p.id] || 0;
    const sumOk = Math.abs(sum - 100) <= 0.15;
    const assign = presSim.partyAssignment[p.id];

    const cellsHtml = state.presCandidates
      .map((c) => {
        const val = Number(state.presTransfers?.[p.id]?.[c.id]) || 0;
        const isHome = assign && assign.candId === c.id;
        return `
          <td class="py-1.5 px-1.5 text-center ${isHome ? 'bg-violet-50/50' : ''}">
            <input
              type="number"
              min="0"
              max="100"
              step="1"
              data-pres-transfer="${p.id}|${escapeHtml(c.id)}"
              value="${Number(val.toFixed(1))}"
              class="pres-transfer-input w-16 px-1.5 py-1 text-right text-xs font-bold rounded-lg border ${
                isHome
                  ? 'border-violet-300 bg-white text-violet-950 focus:ring-violet-600'
                  : 'border-slate-200 bg-white text-slate-800 focus:ring-slate-900'
              } focus:outline-none focus:ring-2 tabular-nums"
              title="${p.short} seçmeninin ${escapeHtml(c.name)} adayına gidecek yüzdesi${isHome ? ' (Kendi/Dolaylı Adayı)' : ''}"
            />
          </td>
        `;
      })
      .join('');

    return `
      <tr class="hover:bg-slate-50/70">
        <td class="py-1.5 px-2.5 whitespace-nowrap">
          <div class="flex items-center gap-1.5">
            <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${p.color}"></span>
            <span class="font-extrabold text-slate-900">${p.short}</span>
            <span class="text-[10px] font-semibold text-slate-400 tabular-nums">(%${natPct.toFixed(1)})</span>
          </div>
        </td>
        <td class="py-1.5 px-2 whitespace-nowrap" data-pres-row-assign="${p.id}">
          ${formatPartyAssignmentPill(presSim, p.id)}
        </td>
        ${cellsHtml}
        <td class="py-1.5 px-2 text-right whitespace-nowrap">
          <div class="inline-flex items-center gap-1">
            <span data-pres-row-sum="${p.id}" class="text-[10px] font-bold px-1.5 py-0.5 rounded border tabular-nums ${
              sumOk
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-amber-50 text-amber-900 border-amber-300'
            }">%${sum.toFixed(0)}</span>
            <button
              type="button"
              data-pres-norm-row="${p.id}"
              class="px-1.5 py-0.5 rounded text-[9.5px] font-bold bg-slate-100 hover:bg-slate-200 text-slate-600 border border-slate-200 transition"
              title="Bu satırı %100'e orantılı dengele"
            >
              100
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');

  const footerCols = state.presCandidates
    .map(
      (c) => `
        <td class="py-2 px-2 text-center font-black text-violet-950 tabular-nums" data-pres-col-total="${escapeHtml(c.id)}">
          %${(presSim.nationalTargets[c.id] || 0).toFixed(2)}
        </td>
      `
    )
    .join('');

  matEl.innerHTML = `
    <table class="w-full text-xs text-left border-collapse tabular-nums">
      <thead class="bg-slate-50 border-b border-slate-200 text-[10px] font-bold text-slate-500 uppercase">
        <tr>
          <th class="py-2 px-2.5">Parti (Ulusal)</th>
          <th class="py-2 px-2">Atanan Aday</th>
          ${headCols}
          <th class="py-2 px-2 text-right">Toplam</th>
        </tr>
      </thead>
      <tbody class="divide-y divide-slate-100">${rowsHtml}</tbody>
      <tfoot class="bg-violet-50/70 border-t-2 border-violet-200 text-xs">
        <tr>
          <td class="py-2 px-2.5 font-extrabold text-violet-950" colspan="2">Ülke Geneli CB Hedefi (Düz Dağıtım)</td>
          ${footerCols}
          <td class="py-2 px-2 text-right font-extrabold text-violet-950">%100.0</td>
        </tr>
      </tfoot>
    </table>
  `;
}

function formatPartyAssignmentPill(presSim, partyId) {
  const asn = presSim.partyAssignment[partyId];
  if (!asn) return '<span class="text-[10px] text-slate-400">—</span>';
  const cand = presSim.candById[asn.candId];
  if (!cand) return '—';
  if (asn.type === 'direct') {
    return `
      <span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-violet-100 text-violet-950 border border-violet-200 text-[10px] font-bold">
        <span class="w-2 h-2 rounded-full shrink-0" style="background:${cand.color}"></span>
        <span>Direkt: ${escapeHtml(cand.name)}</span>
      </span>
    `;
  }
  const allTag = asn.viaAlliance ? ` · İttifak` : '';
  return `
    <span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-50 text-amber-950 border border-amber-200 text-[10px] font-semibold" title="${asn.viaAlliance ? `İttifak önceliği (${escapeHtml(asn.allianceName)})` : 'En çok oy verdiği aday'}">
      <span class="w-2 h-2 rounded-full shrink-0" style="background:${cand.color}"></span>
      <span>Dolaylı${allTag}: ${escapeHtml(cand.name)}</span>
    </span>
  `;
}

function renderMainMapPresLegend() {
  const presSim = getActivePresData();
  const legendEl = document.getElementById('mapPresLegendBar');
  const selWrap = document.getElementById('presMapCandSelectWrap');
  const selDot = document.getElementById('presMapCandSelectDot');
  const selEl = document.getElementById('presMapCandSelect');
  if (!legendEl || !presSim) return;

  if (state.electionView !== 'presidential') {
    legendEl.classList.add('hidden');
    return;
  }

  document.querySelectorAll('.pres-map-mode-btn').forEach((btn) => {
    const active = btn.getAttribute('data-pres-map-mode') === state.presMapMode;
    btn.className = active
      ? 'pres-map-mode-btn px-2 py-1 rounded-md font-bold bg-violet-700 text-white shadow-xs transition'
      : 'pres-map-mode-btn px-2 py-1 rounded-md font-semibold text-violet-900 hover:bg-violet-100 transition';
  });

  const isSingle = state.presMapMode === 'candidate';
  const activeCid = presSim.candById[state.presMapCandId] ? state.presMapCandId : presSim.candIds[0];
  if (state.presMapCandId !== activeCid) state.presMapCandId = activeCid;
  const activeCand = presSim.candById[activeCid];

  if (selEl) {
    selEl.innerHTML = presSim.candidates
      .map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`)
      .join('');
    selEl.value = activeCid;
  }
  if (selWrap) selWrap.classList.toggle('hidden', !isSingle);
  if (selDot && activeCand) selDot.style.background = activeCand.color;

  const isDistLevel = state.mapLevel === 'district';
  const unitName = isDistLevel ? 'ilçe' : 'il';
  const pillsHtml = [
    `<button
      type="button"
      data-main-pres-pick="winner"
      class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-bold border transition ${
        !isSingle
          ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
          : 'bg-white text-slate-700 border-violet-200 hover:border-violet-400'
      }"
    >
      <span>Kazanan Aday</span>
    </button>`,
    ...presSim.candidates.map((c) => {
      const active = isSingle && c.id === activeCid;
      return `
        <button
          type="button"
          data-main-pres-pick="${escapeHtml(c.id)}"
          class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-bold border transition ${
            active
              ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
              : 'bg-white text-slate-700 border-violet-200 hover:border-violet-400'
          }"
        >
          <span class="w-2 h-2 rounded-full shrink-0" style="background:${c.color}"></span>
          <span>${escapeHtml(c.name)}</span>
        </button>
      `;
    }),
  ].join('');

  legendEl.classList.remove('hidden');

  if (isSingle && activeCand) {
    const stats = computeMainMapPresStats(presSim, activeCid, isDistLevel);
    const scale = buildPartyColorScale(activeCand.color, stats.minVal, stats.maxVal);
    const midVal = (stats.minVal + stats.maxVal) / 2;

    legendEl.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex flex-wrap items-center gap-2">
          <span class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-white border border-violet-200 font-extrabold text-slate-900">
            <span class="w-2.5 h-2.5 rounded-full" style="background:${activeCand.color}"></span>
            <span>${escapeHtml(activeCand.name)}</span>
            <span class="text-slate-500 font-semibold">· Ulusal %${stats.nationalPct.toFixed(2)}</span>
          </span>
          <span class="text-slate-600">
            1. olduğu ${unitName}: <strong class="text-slate-900">${stats.firstCount} / ${stats.totalCount}</strong>
          </span>
          <span class="text-slate-300">|</span>
          <span class="text-slate-600">
            En yüksek: <strong class="text-slate-900">%${stats.maxVal.toFixed(2)}</strong> (${escapeHtml(stats.maxLabel)})
          </span>
          <span class="text-slate-600">
            · En düşük: <strong class="text-slate-900">%${stats.minVal.toFixed(2)}</strong> (${escapeHtml(stats.minLabel)})
          </span>
        </div>

        <div class="flex items-center gap-2 min-w-[200px] sm:min-w-[240px]">
          <span class="text-[10px] font-bold text-slate-500">%${stats.minVal.toFixed(1)}</span>
          <div class="flex-1">
            <div class="party-scale-bar w-full" style="background:${scale.gradientCss}"></div>
            <div class="flex justify-between text-[9px] text-slate-400 mt-0.5">
              <span>Düşük</span>
              <span>%${midVal.toFixed(1)}</span>
              <span>Yüksek</span>
            </div>
          </div>
          <span class="text-[10px] font-bold text-slate-800">%${stats.maxVal.toFixed(1)}</span>
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-1 pt-1.5 border-t border-violet-200/70">
        <span class="text-[10px] font-bold text-violet-900 mr-1">CB Harita Görünümü:</span>
        ${pillsHtml}
      </div>
    `;
  } else {
    const winCounts = isDistLevel ? presSim.districtSummary.winnersCount : presSim.provinceWinnersCount;
    const winChips = presSim.candidates
      .filter((c) => (winCounts[c.id] || 0) > 0)
      .sort((a, b) => (winCounts[b.id] || 0) - (winCounts[a.id] || 0))
      .map(
        (c) => `
          <span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white border border-violet-200 font-bold text-slate-800">
            <span class="w-2 h-2 rounded-full" style="background:${c.color}"></span>
            <span>${escapeHtml(c.name)}: ${winCounts[c.id]}</span>
          </span>
        `
      )
      .join('');

    legendEl.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex flex-wrap items-center gap-1.5">
          <span class="font-extrabold text-violet-950">${isDistLevel ? '973 İlçe' : '81 İl'} CB Birincilikleri:</span>
          ${winChips}
        </div>
        <span class="text-[10.5px] font-semibold text-violet-900">
          ${
            presSim.isRunoff
              ? presSim.wonInFirstRound
                ? `1. Turda Kazandı (${escapeHtml(presSim.firstRoundWinner.cand.name)}) · Olası 2. Tur: ${escapeHtml(presSim.winner.cand.name)} (%${presSim.winner.pct.toFixed(2)})`
                : `2. Turda Kazandı: ${escapeHtml(presSim.winner.cand.name)} (%${presSim.winner.pct.toFixed(2)})`
              : presSim.firstRoundWinner
                ? `1. Turda Kazandı: ${escapeHtml(presSim.firstRoundWinner.cand.name)} (%${presSim.firstRoundWinner.pct.toFixed(2)})`
                : '1. Turda %50 Geçilemedi (2. Tura Kaldı)'
          }
        </span>
      </div>

      <div class="flex flex-wrap items-center gap-1 pt-1.5 border-t border-violet-200/70">
        <span class="text-[10px] font-bold text-violet-900 mr-1">Tek Aday Odakla:</span>
        ${pillsHtml}
      </div>
    `;
  }
}

function renderDistrictMapPresLegend(presDistSim) {
  const presSim = getActivePresData();
  const legendEl = document.getElementById('districtPresLegendBar');
  const selWrap = document.getElementById('presDistCandSelectWrap');
  const selDot = document.getElementById('presDistCandSelectDot');
  const selEl = document.getElementById('presDistCandSelect');
  if (!legendEl || !presSim || !presDistSim) return;

  if (state.electionView !== 'presidential') {
    legendEl.classList.add('hidden');
    return;
  }

  document.querySelectorAll('.pres-dist-map-mode-btn').forEach((btn) => {
    const active = btn.getAttribute('data-pres-dist-map-mode') === state.presDistMapMode;
    btn.className = active
      ? 'pres-dist-map-mode-btn px-2 py-1 rounded-md font-bold bg-violet-700 text-white shadow-xs transition'
      : 'pres-dist-map-mode-btn px-2 py-1 rounded-md font-semibold text-violet-900 hover:bg-violet-100 transition';
  });

  const isSingle = state.presDistMapMode === 'candidate';
  const activeCid = presSim.candById[state.presDistMapCandId] ? state.presDistMapCandId : presSim.candIds[0];
  if (state.presDistMapCandId !== activeCid) state.presDistMapCandId = activeCid;
  const activeCand = presSim.candById[activeCid];

  if (selEl) {
    selEl.innerHTML = presSim.candidates
      .map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`)
      .join('');
    selEl.value = activeCid;
  }
  if (selWrap) selWrap.classList.toggle('hidden', !isSingle);
  if (selDot && activeCand) selDot.style.background = activeCand.color;

  if (!isSingle || !activeCand) {
    legendEl.classList.add('hidden');
    return;
  }

  const stats = computeDistrictMapPresStats(presDistSim, activeCid);
  const scale = buildPartyColorScale(activeCand.color, stats.minVal, stats.maxVal);
  const midVal = (stats.minVal + stats.maxVal) / 2;

  const pillsHtml = presSim.candidates
    .map((c) => {
      const active = c.id === activeCid;
      return `
        <button
          type="button"
          data-dist-pres-pick="${escapeHtml(c.id)}"
          class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold border transition ${
            active
              ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
              : 'bg-white text-slate-700 border-violet-200 hover:border-violet-400'
          }"
        >
          <span class="w-2 h-2 rounded-full shrink-0" style="background:${c.color}"></span>
          <span>${escapeHtml(c.name)}</span>
        </button>
      `;
    })
    .join('');

  const rangeInfo = scale.isUniform
    ? `<span class="text-slate-600">Tüm ilçelerde eşit: <strong class="text-slate-900">%${stats.maxVal.toFixed(2)}</strong></span>`
    : `<span class="text-slate-600">En yüksek: <strong class="text-slate-900">%${stats.maxVal.toFixed(2)}</strong> (${escapeHtml(stats.maxLabel)}) · En düşük: <strong class="text-slate-900">%${stats.minVal.toFixed(2)}</strong> (${escapeHtml(stats.minLabel)})</span>`;

  legendEl.classList.remove('hidden');
  legendEl.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex flex-wrap items-center gap-2">
        <span class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-white border border-violet-200 font-extrabold text-slate-900">
          <span class="w-2.5 h-2.5 rounded-full" style="background:${activeCand.color}"></span>
          <span>${escapeHtml(activeCand.name)}</span>
          <span class="text-slate-500 font-semibold">· İl CB Ort. %${stats.provPct.toFixed(2)}</span>
        </span>
        <span class="text-slate-600">1. olduğu ilçe: <strong class="text-slate-900">${stats.firstCount} / ${stats.totalCount}</strong></span>
        ${rangeInfo}
      </div>

      <div class="flex items-center gap-2 min-w-[180px] sm:min-w-[220px]">
        <span class="text-[10px] font-bold text-slate-500">%${stats.minVal.toFixed(1)}</span>
        <div class="flex-1">
          <div class="party-scale-bar w-full" style="background:${scale.gradientCss}"></div>
          <div class="flex justify-between text-[9px] text-slate-400 mt-0.5">
            <span>Düşük</span>
            <span>%${midVal.toFixed(1)}</span>
            <span>Yüksek</span>
          </div>
        </div>
        <span class="text-[10px] font-bold text-slate-800">%${stats.maxVal.toFixed(1)}</span>
      </div>
    </div>

    <div class="flex flex-wrap items-center gap-1 pt-1.5 border-t border-violet-200/70">
      <span class="text-[10px] font-bold text-violet-900 mr-1">İlçe Haritası Adayı:</span>
      ${pillsHtml}
    </div>
  `;
}

function renderSummaryCards() {
  const sim = state.sim;
  const baseSeats = state.baseSeats;
  const isPresView = state.electionView === 'presidential' && Boolean(state.presSim);

  // Birleşik görünüm: Milletvekili ve Cumhurbaşkanlığı özetleri aynı sekmede birlikte görünür.
  // Harita üst düğmeleri yalnızca harita & detay görünümünü (MV / CB 1. Tur / CB 2. Tur) seçer.
  const activeMapDataset = !isPresView ? 'parliament' : state.presRoundView === 2 ? 'pres2' : 'pres1';
  document.querySelectorAll('.map-dataset-btn').forEach((btn) => {
    const ds = btn.getAttribute('data-map-dataset');
    const active = ds === activeMapDataset;
    if (ds === 'parliament') {
      btn.className = active
        ? 'map-dataset-btn px-2.5 py-0.5 rounded-md font-extrabold bg-slate-900 text-white shadow-xs transition'
        : 'map-dataset-btn px-2.5 py-0.5 rounded-md font-bold text-slate-700 hover:bg-slate-200/70 transition';
    } else if (ds === 'pres1') {
      btn.className = active
        ? 'map-dataset-btn px-2.5 py-0.5 rounded-md font-extrabold bg-violet-700 text-white shadow-xs transition'
        : 'map-dataset-btn px-2.5 py-0.5 rounded-md font-bold text-violet-900 hover:bg-violet-100 transition';
    } else {
      btn.className = active
        ? 'map-dataset-btn px-2.5 py-0.5 rounded-md font-extrabold bg-indigo-600 text-white shadow-xs transition'
        : 'map-dataset-btn px-2.5 py-0.5 rounded-md font-bold text-indigo-900 hover:bg-indigo-100 transition';
    }
  });

  const parlMapCtrls = document.getElementById('parlMapModeControls');
  const presMapCtrls = document.getElementById('presMapModeControls');
  if (parlMapCtrls) parlMapCtrls.classList.toggle('hidden', isPresView);
  if (presMapCtrls) presMapCtrls.classList.toggle('hidden', !isPresView);

  // CB 1. Tur, CB 2. Tur ve CB Stüdyo başlık/özetlerini her zaman güncel tut
  if (state.presSim) {
    renderPresidentialTopCard();
    renderPresidentialRunoffPanel();
    renderPresidentialStudio();
  }
  const isMilliBakiye = sim.seatSystem === 'milliBakiye';
  const hasAlliances = sim.allianceStats && sim.allianceStats.length > 0;
  const modeSuffix = hasAlliances
    ? sim.allianceMode === 'allianceSeats'
      ? ' · İttifak Bazlı'
      : ' · Baraj İttifakı'
    : '';

  document.getElementById('parliamentCardTitle').textContent = isMilliBakiye
    ? `TBMM Tahmini (600 MV · Milli Bakiye${modeSuffix})`
    : `TBMM Tahmini (600 MV · D'Hondt${modeSuffix})`;

  document.querySelectorAll('.seat-system-btn').forEach((btn) => {
    const active = btn.getAttribute('data-seat-system') === state.seatSystem;
    btn.className = active
      ? 'seat-system-btn px-2.5 py-1 rounded-lg font-bold bg-slate-900 text-white shadow-xs transition'
      : 'seat-system-btn px-2.5 py-1 rounded-lg font-semibold text-slate-600 hover:bg-slate-200/70 transition';
  });

  document.querySelectorAll('.map-mode-btn').forEach((btn) => {
    const active = btn.getAttribute('data-map-mode') === state.mapMode;
    btn.className = active
      ? 'map-mode-btn px-2 py-1 rounded-md font-bold bg-slate-900 text-white transition'
      : 'map-mode-btn px-2 py-1 rounded-md font-semibold text-slate-600 hover:bg-slate-200/70 transition';
  });

  document.querySelectorAll('.map-level-btn').forEach((btn) => {
    const active = btn.getAttribute('data-map-level') === state.mapLevel;
    btn.className = active
      ? 'map-level-btn px-2.5 py-0.5 rounded-md font-bold bg-slate-900 text-white shadow-xs transition'
      : 'map-level-btn px-2.5 py-0.5 rounded-md font-semibold text-indigo-900 hover:bg-indigo-100 transition';
  });

  const isDistLevel = state.mapLevel === 'district';
  const zoomedPid = !isDistLevel && state.zoomedProvinceId ? Number(state.zoomedProvinceId) : null;
  const zoomedProvObj = zoomedPid ? PROVINCE_MAP[zoomedPid] : null;
  const exitZoomBtn = document.getElementById('mapExitProvinceZoomBtn');
  if (exitZoomBtn) {
    exitZoomBtn.classList.toggle('hidden', !zoomedProvObj);
    if (zoomedProvObj) {
      exitZoomBtn.textContent = `← ${zoomedProvObj.name} İlçelerinden Çık`;
    }
  }
  const isMapPartyMode = state.mapMode === 'party';
  const isMapAllianceMode = state.mapMode === 'alliance';
  const activeMapParty = PARTY_MAP[state.mapPartyId] || PARTIES[0];
  const focusedAllianceObj =
    isMapAllianceMode && state.mapAllianceFocusId && state.mapAllianceFocusId !== 'all'
      ? state.alliances.find((a) => a.id === state.mapAllianceFocusId && a.members.length > 0) || null
      : null;
  const mapTitleEl = document.getElementById('mapTitle');
  const mapSubEl = document.getElementById('mapSubtitle');
  if (isPresView) {
    const pSim = getActivePresData();
    const roundLbl = pSim.isRunoff ? '2. Tur' : '1. Tur';
    const isSinglePres = state.presMapMode === 'candidate';
    const actCand = pSim.candById[state.presMapCandId] || pSim.candidates[0];
    if (mapTitleEl) {
      if (zoomedProvObj) {
        const dCnt = pSim.districtDemos?.[zoomedPid]?.districts?.length || 0;
        mapTitleEl.textContent = isSinglePres && actCand
          ? `${zoomedProvObj.plate} ${zoomedProvObj.name} (${dCnt} İlçe) · CB ${roundLbl} · ${actCand.name}`
          : `${zoomedProvObj.plate} ${zoomedProvObj.name} İlçe Haritası (${dCnt} İlçe) · CB ${roundLbl}`;
      } else {
        mapTitleEl.textContent = isSinglePres && actCand
          ? `${isDistLevel ? '973 İlçe' : '81 İl'} · CB ${roundLbl} · ${actCand.name} Oy Dağılımı`
          : `${isDistLevel ? '973 İlçe' : '81 İl'} · Cumhurbaşkanlığı ${roundLbl} Haritası`;
      }
    }
    if (mapSubEl) {
      if (zoomedProvObj) {
        mapSubEl.textContent = `Haritada yalnızca ${zoomedProvObj.name} ilçeleri gösteriliyor. İlçe üzerine gelerek oy oranlarını görün, başka bir ile tıklayarak o ile geçin.`;
      } else {
        mapSubEl.textContent = isSinglePres && actCand
          ? `${actCand.name} adayının ${isDistLevel ? '973 ilçedeki' : '81 ildeki'} CB ${roundLbl} oy yoğunluğu (açıktan koyuya).`
          : `Cumhurbaşkanlığı ${roundLbl} sonuçlarına göre ${isDistLevel ? '973 ilçedeki' : '81 ildeki'} 1. adaylar; tıklayarak o ile yakınlaşıp ilçelerini görün.`;
      }
    }
    const pLeg = document.getElementById('mapPartyLegendBar');
    const aLeg = document.getElementById('mapAllianceLegendBar');
    if (pLeg) pLeg.classList.add('hidden');
    if (aLeg) aLeg.classList.add('hidden');
    renderMainMapPresLegend();
  } else {
    if (mapTitleEl) {
      if (zoomedProvObj) {
        const dCnt = sim.districtDemos?.[zoomedPid]?.districts?.length || 0;
        if (isMapPartyMode) {
          mapTitleEl.textContent = `${zoomedProvObj.plate} ${zoomedProvObj.name} (${dCnt} İlçe) · ${activeMapParty.short} Oy Dağılımı`;
        } else if (isMapAllianceMode) {
          mapTitleEl.textContent = focusedAllianceObj
            ? `${zoomedProvObj.plate} ${zoomedProvObj.name} (${dCnt} İlçe) · ${focusedAllianceObj.name}`
            : `${zoomedProvObj.plate} ${zoomedProvObj.name} (${dCnt} İlçe) · İttifak Görünümü`;
        } else {
          mapTitleEl.textContent = `${zoomedProvObj.plate} ${zoomedProvObj.name} İlçe Haritası (${dCnt} İlçe)`;
        }
      } else if (isMapPartyMode) {
        mapTitleEl.textContent = isDistLevel
          ? `973 İlçe · ${activeMapParty.short} Oy Dağılımı`
          : `81 İl · ${activeMapParty.short} Oy Dağılımı`;
      } else if (isMapAllianceMode) {
        mapTitleEl.textContent = focusedAllianceObj
          ? isDistLevel
            ? `973 İlçe · ${focusedAllianceObj.name} Oy Dağılımı`
            : `81 İl · ${focusedAllianceObj.name} Oy Dağılımı`
          : isDistLevel
            ? '973 İlçe · İttifak Bazlı Seçim Haritası'
            : '81 İl · İttifak Bazlı Seçim Haritası';
      } else {
        mapTitleEl.textContent = isDistLevel
          ? 'Türkiye Geneli İlçe Seçim Haritası (973 İlçe)'
          : '81 İl Seçim Haritası';
      }
    }
    if (mapSubEl) {
      if (zoomedProvObj) {
        mapSubEl.textContent = `Haritada yalnızca ${zoomedProvObj.name} ilçeleri gösteriliyor. İlçeye tıklayarak detay tablosunda seçebilir, başka ile tıklayarak geçiş yapabilirsiniz.`;
      } else if (isMapPartyMode) {
        mapSubEl.textContent = isDistLevel
          ? `${activeMapParty.name} partisinin 973 ilçedeki oy yoğunluğu (açıktan koyuya). Bir ilçeye tıklayarak il detayını açabilirsiniz.`
          : `${activeMapParty.name} partisinin 81 ildeki oy yoğunluğu ve kazandığı milletvekilleri (açıktan koyuya).`;
      } else if (isMapAllianceMode) {
        mapSubEl.textContent = focusedAllianceObj
          ? `${focusedAllianceObj.name} ittifakının ${isDistLevel ? '973 ilçedeki' : '81 ildeki'} toplam oy yoğunluğu (açıktan koyuya).`
          : `İttifakların ve bağımsız partilerin ${isDistLevel ? '973 ilçedeki' : '81 ildeki'} toplam oyuna göre 1. olan bloklar ve ittifak bazlı vekiller.`;
      } else {
        mapSubEl.textContent = isDistLevel
          ? '973 ilçenin tamamını ülke genelinde görün; fare tekerleğiyle yakınlaştırın, bir ilçeye tıklayarak o ile yakınlaşın.'
          : 'İllerin üzerine gelerek oy ve vekil dağılımını görün; tıklayarak o ile yakınlaşıp ilçelerini haritada inceleyin.';
      }
    }
    renderMainMapPartyLegend();
    renderMainMapAllianceLegend();
    const prLeg = document.getElementById('mapPresLegendBar');
    if (prLeg) prLeg.classList.add('hidden');
  }

  const dotSel = document.getElementById('seatDotSizeSelect');
  if (dotSel) {
    const disableDots = isDistLevel || isPresView || Boolean(zoomedPid);
    dotSel.disabled = disableDots;
    dotSel.classList.toggle('opacity-50', disableDots);
    dotSel.classList.toggle('cursor-not-allowed', disableDots);
  }

  const distPanelToggle = document.getElementById('showProvinceDistrictPanelToggle');
  if (distPanelToggle) distPanelToggle.checked = state.showProvinceDistrictPanel;
  const distLabelsToggle = document.getElementById('showDistrictLabelsToggle');
  if (distLabelsToggle) distLabelsToggle.checked = state.showDistrictLabels;

  const natDistBar = document.getElementById('nationalDistrictSummaryBar');
  if (natDistBar) {
    if (!isPresView && isDistLevel && sim.districtSummary) {
      const ds = sim.districtSummary;
      const winHtml = getActiveParties().filter((p) => (ds.winnersCount[p.id] || 0) > 0)
        .sort((a, b) => ds.winnersCount[b.id] - ds.winnersCount[a.id])
        .map(
          (p) => `
            <span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white border border-indigo-200 font-bold text-slate-800">
              <span class="w-2 h-2 rounded-full" style="background:${p.color}"></span>
              <span>${p.short}: ${ds.winnersCount[p.id]}</span>
            </span>
          `
        )
        .join('');
      natDistBar.classList.remove('hidden');
      natDistBar.innerHTML = `
        <div class="flex flex-wrap items-center gap-1.5">
          <span class="font-extrabold text-indigo-950">973 İlçe Birincilikleri:</span>
          ${winHtml}
          <span class="text-indigo-300">|</span>
          <span>El Değiştiren: <strong>${ds.flippedDistrictsTotal} / ${ds.totalDistricts}</strong></span>
        </div>
        <span class="text-[10.5px] font-semibold text-indigo-900">
          Veri Kapsamı: <strong>${ds.realDataProvinces}</strong> il 2023 Gerçek · <strong>${ds.placeholderProvinces}</strong> il Yer Tutucu
        </span>
      `;
    } else {
      natDistBar.classList.add('hidden');
    }
  }

  // Milli Bakiye özet çubuğu
  const mbBarEl = document.getElementById('nationalRemainderSummaryBar');
  if (isMilliBakiye) {
    mbBarEl.classList.remove('hidden');
    const overhangTxt =
      sim.totalOverhang > 0
        ? `<span class="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 font-bold">Korumalı Birincilik İstisnası: +${sim.totalOverhang}</span>`
        : '';
    mbBarEl.innerHTML = `
      <div class="flex flex-wrap items-center gap-2">
        <span><strong>Direkt:</strong> ${sim.stage1TotalSeats} MV</span>
        <span>·</span>
        <span><strong>3. Aşama Eksiltme:</strong> ${sim.deductedTotalSeats} MV</span>
        <span>·</span>
        <span><strong>4. Aşama Milli Bakiye:</strong> ${sim.nationalRemainderPool} MV</span>
        ${overhangTxt}
      </div>
      <span class="font-bold text-indigo-800">${
        sim.hasMultiMemberAlliance
          ? `Ort. İttifak Kota Yakınlığı: %${sim.mbAvgProximityPct.toFixed(1)} · Parti Ort.: %${(sim.mbAvgPartyProximityPct ?? sim.mbAvgProximityPct).toFixed(1)}`
          : `Ort. Kota Yakınlığı: %${sim.mbAvgProximityPct.toFixed(1)}`
      }</span>
    `;
  } else {
    mbBarEl.classList.add('hidden');
  }

  // İttifak özet şeridi
  const allianceBarEl = document.getElementById('allianceSummaryBar');
  if (hasAlliances) {
    allianceBarEl.classList.remove('hidden');
    allianceBarEl.innerHTML = [
      `<span class="font-bold text-amber-900 mr-0.5">İttifaklar:</span>`,
      ...sim.allianceStats
        .slice()
        .sort((a, b) => b.totalSeats - a.totalSeats)
        .map((a) => {
          const isFocused = state.electionView === 'parliament' && state.mapMode === 'alliance' && state.mapAllianceFocusId === a.id;
          return `
          <button
            type="button"
            data-alliance-focus-chip="${escapeHtml(a.id)}"
            title="${escapeHtml(a.name)} oy dağılımını haritalarda görmek için tıklayın"
            class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-semibold transition cursor-pointer ${
              isFocused
                ? 'bg-slate-900 text-white border border-slate-900 shadow-xs'
                : 'bg-white text-slate-800 border border-amber-200 hover:border-amber-400'
            }"
          >
            <span class="w-2 h-2 rounded-full" style="background:${a.color}"></span>
            <span>${escapeHtml(a.name)}: <strong class="${isFocused ? 'text-white' : 'text-slate-950'}">${a.totalSeats} MV</strong> (%${a.totalPct.toFixed(1)})</span>
          </button>`;
        }),
    ].join('');
  } else {
    allianceBarEl.classList.add('hidden');
  }

  // 600 MV Yığılmış Çubuk & Rozetler
  const seatParties = getActiveParties().filter((p) => (sim.seatsTotal[p.id] || 0) > 0 || (baseSeats[p.id] || 0) > 0).sort(
    (a, b) => (sim.seatsTotal[b.id] || 0) - (sim.seatsTotal[a.id] || 0)
  );

  document.getElementById('parliamentBar').innerHTML = seatParties
    .filter((p) => (sim.seatsTotal[p.id] || 0) > 0)
    .map((p) => {
      const mv = sim.seatsTotal[p.id];
      const wPct = (mv / 600) * 100;
      return `
        <div
          style="width:${wPct.toFixed(3)}%; background:${p.color}"
          class="h-full flex items-center justify-center text-[10px] font-black text-white overflow-hidden transition-all duration-300 border-r border-white/25 last:border-0"
          title="${p.name}: ${mv} MV (%${(sim.weightedNational[p.id] || 0).toFixed(2)})"
        >
          ${wPct >= 5.2 ? `${p.short} ${mv}` : ''}
        </div>
      `;
    })
    .join('');

  document.getElementById('parliamentLegend').innerHTML = seatParties
    .map((p) => {
      const mv = sim.seatsTotal[p.id] || 0;
      const diff = mv - (baseSeats[p.id] || 0);
      const diffHtml =
        diff !== 0
          ? `<span class="text-[10.5px] font-bold ${diff > 0 ? 'text-emerald-600' : 'text-rose-600'}">(${diff > 0 ? '+' : ''}${diff})</span>`
          : '';
      const mbSub =
        isMilliBakiye && (sim.nationalRemainderSeats[p.id] || 0) > 0
          ? `<span class="text-[10px] text-indigo-700 font-semibold">[${sim.stage1SeatsByParty[p.id]}+${sim.nationalRemainderSeats[p.id]}MB]</span>`
          : '';
      const natPct = sim.weightedNational[p.id] || 0;
      return `
        <div class="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-slate-50 border border-slate-200/80">
          <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${p.color}"></span>
          <span class="font-extrabold text-slate-900">${p.short}</span>
          <span class="font-black text-slate-950">${mv}</span>
          ${diffHtml}
          <span class="text-[10.5px] font-semibold text-slate-500">· %${natPct.toFixed(1)}</span>
          ${mbSub}
        </div>
      `;
    })
    .join('');

  // Sağ KPI Kartları
  const leader = seatParties[0];
  if (leader) {
    const lmv = sim.seatsTotal[leader.id];
    const lpct = sim.weightedNational[leader.id] || 0;
    document.getElementById('kpiLeaderValue').innerHTML = `
      <span class="inline-flex items-center gap-1.5">
        <span class="w-3 h-3 rounded-full" style="background:${leader.color}"></span>
        <span>${leader.short} · ${lmv} MV</span>
      </span>
    `;
    document.getElementById('kpiLeaderSub').textContent = `Ulusal Oy: %${lpct.toFixed(2)} ${
      lmv >= 301 ? '· Tek Başına İktidar' : `· 301'e ${301 - lmv} eksik`
    }`;
  }

  const flipCount = sim.flippedProvinces.length;
  document.getElementById('kpiFlippedValue').textContent = `${flipCount} / 81`;
  document.getElementById('kpiFlippedSub').textContent =
    flipCount > 0
      ? sim.flippedProvinces
          .slice(0, 3)
          .map((id) => PROVINCE_MAP[id].name)
          .join(', ') + (flipCount > 3 ? ` +${flipCount - 3}` : '')
      : '2023 ile aynı harita';

  const representedPct = sim.eligibleParties.reduce((acc, pid) => acc + (sim.weightedNational[pid] || 0), 0);
  const unrepresentedPct = Math.max(0, 100 - representedPct);
  document.getElementById('kpiRepresentedValue').textContent = `%${representedPct.toFixed(1)}`;
  document.getElementById('kpiRepresentedSub').textContent = `Baraj altı / Diğer: %${unrepresentedPct.toFixed(1)}`;

  document.getElementById('kpiProvinceWinners').innerHTML = getActiveParties().filter(
    (p) => (sim.provinceWinnersCount[p.id] || 0) > 0
  )
    .sort((a, b) => sim.provinceWinnersCount[b.id] - sim.provinceWinnersCount[a.id])
    .map(
      (p) => `
        <span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-slate-800">
          <span class="w-2 h-2 rounded-full" style="background:${p.color}"></span>
          <span>${p.short}: ${sim.provinceWinnersCount[p.id]}</span>
        </span>
      `
    )
    .join('');

  renderNationalVotesCard();
  renderMilliBakiyeInspector();
}

function renderNationalVotesCard() {
  const sim = state.sim;
  if (!sim) return;
  const barEl = document.getElementById('nationalVoteBar');
  const gridEl = document.getElementById('nationalVoteGrid');
  const totalBadgeEl = document.getElementById('nationalVoteTotalBadge');
  if (!barEl || !gridEl) return;

  const eligibleSet = new Set(sim.eligibleParties);
  const activeParties = getActiveParties();
  const effNatBase = sim.effectiveNationalBase || computeEffectiveNationalBase();
  const sorted = activeParties.map((p) => {
    const pct = sim.weightedNational[p.id] || 0;
    const targetPct = sim.normTarget ? (sim.normTarget[p.id] || 0) : (state.targetVotes[p.id] || 0);
    const basePct = effNatBase[p.id] ?? p.base;
    const diffBase = pct - basePct;
    const diffTarget = pct - targetPct;
    const seats = sim.seatsTotal[p.id] || 0;
    const belowThreshold = state.thresholdEnabled && p.id !== 'diger' && !eligibleSet.has(p.id);
    return { p, pct, targetPct, basePct, diffBase, diffTarget, seats, belowThreshold };
  }).sort((a, b) => b.pct - a.pct);

  if (totalBadgeEl) {
    const validM = (sim.totalWeightedVotes || 0) / 1e6;
    const modeNote = sim.isStochastic
      ? (sim.ipfApplied ? 'Stokastik · IPF Açık' : 'Stokastik · IPF Kapalı')
      : (sim.ipfApplied ? 'Deterministik · IPF Açık' : 'Deterministik · IPF Kapalı');
    totalBadgeEl.textContent = `${modeNote} · ~${validM.toFixed(1)}M geçerli oy`;
  }

  barEl.innerHTML = sorted
    .filter((item) => item.pct > 0.05)
    .map(({ p, pct }) => `
      <div
        style="width:${pct.toFixed(3)}%; background:${p.color}"
        class="h-full flex items-center justify-center text-[9.5px] font-black text-white overflow-hidden transition-all duration-300 border-r border-white/25 last:border-0"
        title="${p.name}: %${pct.toFixed(2)}"
      >
        ${pct >= 6.0 ? `${p.short} %${pct.toFixed(1)}` : ''}
      </div>
    `)
    .join('');

  gridEl.innerHTML = sorted
    .map(({ p, pct, targetPct, basePct, diffBase, diffTarget, seats, belowThreshold }) => {
      const bSign = diffBase > 0.005 ? '+' : '';
      const bCls =
        diffBase > 0.005 ? 'text-emerald-600' : diffBase < -0.005 ? 'text-rose-600' : 'text-slate-400';

      const showTargetDelta = Math.abs(diffTarget) >= 0.05;
      const tSign = diffTarget > 0 ? '+' : '';
      const targetLine = showTargetDelta
        ? `<div class="text-[9.5px] font-semibold text-indigo-700 truncate" title="Hedef: %${targetPct.toFixed(2)} (Fark: ${tSign}${diffTarget.toFixed(2)})">Hdf %${targetPct.toFixed(1)} (${tSign}${diffTarget.toFixed(1)})</div>`
        : `<div class="text-[9.5px] text-slate-400 truncate">Baz: %${basePct.toFixed(1)}</div>`;

      const statusPill = belowThreshold
        ? `<span class="text-[9px] font-bold px-1 py-0.2 rounded bg-rose-50 text-rose-700 border border-rose-200">Baraj Altı</span>`
        : seats > 0
          ? `<span class="text-[9.5px] font-bold text-slate-600">${seats} MV</span>`
          : `<span class="text-[9.5px] text-slate-400">0 MV</span>`;

      const isFocusedOnMap = state.electionView === 'parliament' && state.mapMode === 'party' && state.mapPartyId === p.id;
      return `
        <div
          data-national-party-card="${p.id}"
          title="${escapeHtml(p.name)} oy dağılımını haritada görmek için tıklayın"
          class="p-2 rounded-xl border cursor-pointer transition hover:border-slate-400 hover:shadow-xs ${
            isFocusedOnMap
              ? 'ring-2 ring-slate-900 border-slate-900 bg-white'
              : belowThreshold
                ? 'border-rose-200/80 bg-rose-50/20'
                : 'border-slate-200 bg-slate-50/60'
          } flex flex-col justify-between gap-0.5">
          <div class="flex items-center justify-between gap-1">
            <span class="inline-flex items-center gap-1 min-w-0">
              <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${p.color}"></span>
              <span class="text-[11px] font-extrabold text-slate-900 truncate">${p.short}</span>
            </span>
            ${statusPill}
          </div>
          <div class="flex items-baseline justify-between gap-1 mt-0.5">
            <span class="text-sm font-black text-slate-950">%${pct.toFixed(2)}</span>
            <span class="text-[10px] font-bold ${bCls}" title="2023'e göre fark">${bSign}${diffBase.toFixed(1)}</span>
          </div>
          ${targetLine}
        </div>
      `;
    })
    .join('');
}

function renderMilliBakiyeInspector() {
  const card = document.getElementById('milliBakiyeInspectorCard');
  const sim = state.sim;
  if (sim.seatSystem !== 'milliBakiye') {
    card.classList.add('hidden');
    return;
  }
  card.classList.remove('hidden');

  document.getElementById('mbAssignedCountBadge').textContent = sim.mbAllAssignments.length;
  document.getElementById('mbDeductedCountBadge').textContent = sim.mbDeductions.length;

  document.querySelectorAll('.mb-tab-btn').forEach((btn) => {
    const active = btn.getAttribute('data-mb-tab') === state.mbTab;
    btn.className = active
      ? 'mb-tab-btn px-2.5 py-1 rounded-lg font-bold bg-indigo-600 text-white transition'
      : 'mb-tab-btn px-2.5 py-1 rounded-lg font-semibold bg-indigo-50 text-indigo-900 hover:bg-indigo-100 transition';
  });

  // Parti filtre seçeneklerini koru/güncelle
  const sel = document.getElementById('mbPartyFilterSelect');
  const currentVal = state.mbPartyFilter;
  sel.innerHTML =
    '<option value="all">Tüm Partiler</option>' +
    sim.eligibleParties
      .map((pid) => `<option value="${pid}" ${pid === currentVal ? 'selected' : ''}>${PARTY_MAP[pid].short}</option>`)
      .join('');

  const grid = document.getElementById('mbAssignmentsGrid');
  let itemsHtml = '';

  if (state.mbTab === 'assigned') {
    const filtered =
      state.mbPartyFilter === 'all'
        ? sim.mbAllAssignments
        : sim.mbAllAssignments.filter((a) => a.partyId === state.mbPartyFilter);

    if (filtered.length === 0) {
      itemsHtml = `<div class="text-xs text-slate-500 py-2">Bu filtrede Milli Bakiye ataması bulunmuyor.</div>`;
    } else {
      itemsHtml = filtered
        .map((a) => {
          const p = PARTY_MAP[a.partyId];
          const isSelected = a.provId === state.selectedProvinceId;
          const allTag = a.allianceName
            ? `<span class="text-[9.5px] opacity-80">(${escapeHtml(a.allianceName)}${a.usedAllianceSlot ? ' ★' : ''})</span>`
            : '';
          const slotHint = a.allianceName
            ? a.usedAllianceSlot
              ? ' · Kendi İttifak Kontenjanı (Öncelikli)'
              : ' · Genel Boş Havuz'
            : '';
          const prioHint =
            a.provMv === 2
              ? ' · 1. Öncelik (2 MV Bölgesi)'
              : a.provMv === 3
                ? ' · 2. Öncelik (3 MV Bölgesi)'
                : '';
          const prioBadge =
            a.provMv === 2
              ? `<span class="text-[9px] font-extrabold px-1 rounded ${isSelected ? 'bg-emerald-500/30 text-emerald-200' : 'bg-emerald-100 text-emerald-800'}">2MV</span>`
              : a.provMv === 3
                ? `<span class="text-[9px] font-extrabold px-1 rounded ${isSelected ? 'bg-sky-500/30 text-sky-200' : 'bg-sky-100 text-sky-800'}">3MV</span>`
                : '';
          const hasAllProx = a.allianceProximity !== null && a.allianceProximity !== undefined;
          const allProxBadge = hasAllProx
            ? `<span class="font-mono font-bold text-[10px] px-1 rounded ${isSelected ? 'bg-amber-500/30 text-amber-200' : 'bg-amber-100 text-amber-900'}" title="${escapeHtml(a.allianceName)} Kota Yakınlığı (Öncelikli)">İtt %${(a.allianceProximity * 100).toFixed(1)}</span>`
            : '';
          const proxTitle = hasAllProx
            ? `İttifak Artık: ${Math.round(a.allianceRemVote || 0).toLocaleString('tr-TR')} (%${(a.allianceProximity * 100).toFixed(1)}) · Parti Artık: ${Math.round(a.remVote).toLocaleString('tr-TR')} (%${(a.proximity * 100).toFixed(1)}) / İl Kotası: ${Math.round(a.quota).toLocaleString('tr-TR')}`
            : `Artık Oy: ${Math.round(a.remVote).toLocaleString('tr-TR')} / İl Kotası: ${Math.round(a.quota).toLocaleString('tr-TR')} (%${(a.proximity * 100).toFixed(1)})`;
          return `
            <button
              type="button"
              data-mb-prov="${a.provId}" data-mb-region="${a.regionId || ''}"
              class="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg text-[10.5px] border transition tabular-nums ${
                isSelected
                  ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                  : 'bg-white hover:bg-indigo-50 text-slate-800 border-slate-200'
              }"
              title="${a.provName} (${a.provMv || ''} MV) · ${p.name}${a.allianceName ? ` (${a.allianceName})` : ''}${prioHint}${slotHint} · ${proxTitle}"
            >
              <span class="w-2.5 h-2.5 rounded-full shrink-0 border border-slate-900" style="background:${p.color}"></span>
              <span class="font-bold">${a.provName}</span>
              ${prioBadge}
              <span class="${isSelected ? 'text-slate-300' : 'text-slate-500'}">${p.short} ${allTag}</span>
              ${allProxBadge}
              <span class="font-mono text-[10px] px-1 rounded ${isSelected ? 'bg-slate-800 text-indigo-300' : 'bg-indigo-50 text-indigo-800'}" title="Parti Kota Yakınlığı">${hasAllProx ? 'P ' : ''}%${(a.proximity * 100).toFixed(1)}</span>
            </button>
          `;
        })
        .join('');
    }
  } else {
    const filtered =
      state.mbPartyFilter === 'all'
        ? sim.mbDeductions
        : sim.mbDeductions.filter((d) => d.partyId === state.mbPartyFilter);

    if (filtered.length === 0) {
      itemsHtml = `<div class="text-xs text-slate-500 py-2">3. Aşama eksiltmesi oluşmadı.</div>`;
    } else {
      itemsHtml = filtered
        .map((d) => {
          const isSelected = d.provId === state.selectedProvinceId;
          const prioHint =
            d.provMv === 3
              ? ' · 1. Eksiltme Önceliği (3 MV Bölgesi)'
              : d.provMv === 2
                ? ' · 2. Eksiltme Önceliği (2 MV Bölgesi)'
                : '';
          const prioBadge =
            d.provMv === 3
              ? `<span class="text-[9px] font-extrabold px-1 rounded ${isSelected ? 'bg-amber-500/30 text-amber-200' : 'bg-amber-100 text-amber-900'}">3MV</span>`
              : d.provMv === 2
                ? `<span class="text-[9px] font-extrabold px-1 rounded ${isSelected ? 'bg-orange-500/30 text-orange-200' : 'bg-orange-100 text-orange-900'}">2MV</span>`
                : '';
          return `
            <button
              type="button"
              data-mb-prov="${d.provId}" data-mb-region="${d.regionId || ''}"
              class="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg text-[10.5px] border transition tabular-nums ${
                isSelected
                  ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                  : 'bg-rose-50/50 hover:bg-rose-50 text-slate-800 border-rose-200'
              }"
              title="${d.provName} (${d.provMv || ''} MV) · ${d.displayName} (${d.prevDirect}→${d.newDirect})${prioHint} · Son Vekil Kota Marjı: ${d.lastSeatMargin.toFixed(3)}"
            >
              <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${d.displayColor}"></span>
              <span class="font-bold">${d.provName}</span>
              ${prioBadge}
              <span class="${isSelected ? 'text-slate-300' : 'text-slate-600'}">${escapeHtml(d.displayName)} (${d.prevDirect}→${d.newDirect})</span>
              <span class="font-mono text-[10px] px-1 rounded bg-rose-100 text-rose-800">+${d.lastSeatMargin.toFixed(2)}Q</span>
            </button>
          `;
        })
        .join('');
    }
  }

  grid.innerHTML = itemsHtml;
  grid.querySelectorAll('[data-mb-prov]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const pid = Number(btn.getAttribute('data-mb-prov'));
      const rid = btn.getAttribute('data-mb-region') || null;
      if (rid && typeof selectElectoralRegion === 'function') {
        selectElectoralRegion(rid);
      } else {
        selectProvince(pid, null, true);
      }
    });
  });
}

/*************************************************************************
 * 12. HARİTA YAN SONUÇ PANELİ (İL / SEÇİM BÖLGESİ / İLÇE) & ALT KANIT PANELİ
 *************************************************************************/
function renderMapSideResultsPanel() {
  const sim = state.sim;
  if (!sim) return;

  const badgeEl = document.getElementById('sidePanelBadge');
  const titleEl = document.getElementById('sidePanelTitle');
  const metaEl = document.getElementById('sidePanelMeta');
  const backBtn = document.getElementById('sidePanelBackToProvinceBtn');
  const regSelWrap = document.getElementById('sidePanelRegionSelector');
  const regBtnsEl = document.getElementById('sidePanelRegionButtons');
  const statusRowEl = document.getElementById('sidePanelStatusRow');
  const theadEl = document.getElementById('sidePanelTableHead');
  const tbodyEl = document.getElementById('sidePanelTableBody');
  const footerEl = document.getElementById('sidePanelFooter');
  if (!titleEl || !tbodyEl) return;

  const res = sim.provinceResults[state.selectedProvinceId] || sim.provinceResults[34];
  const prov = res.province;
  const distSim = sim.districtDemos?.[prov.id] || null;
  const isPres = state.electionView === 'presidential' && Boolean(getActivePresData()?.provinceResults?.[prov.id]);
  const presSim = isPres ? getActivePresData() : null;

  // Geçerli ilçe / bölge seçimlerini doğrula
  const selDistId = state.selectedDistrictId && distSim?.districtResults?.[state.selectedDistrictId]
    ? state.selectedDistrictId
    : null;
  if (state.selectedDistrictId && !selDistId) state.selectedDistrictId = null;

  const regionsList = res.regions || null;
  const selRegId = !selDistId && state.selectedRegionId && res.regionById?.[state.selectedRegionId]
    ? state.selectedRegionId
    : null;
  if (state.selectedRegionId && !res.regionById?.[state.selectedRegionId]) {
    state.selectedRegionId = null;
  }

  // Çoklu seçim bölgeli il (İstanbul, Ankara, İzmir, Bursa) için bölge butonlarını çiz
  if (regSelWrap && regBtnsEl) {
    if (regionsList && regionsList.length > 1) {
      regSelWrap.classList.remove('hidden');
      const allActive = !selRegId && !selDistId;
      const buttonsHtml = [
        `<button
          type="button"
          data-select-region=""
          class="px-2 py-1 rounded-lg text-[10.5px] font-bold border transition ${
            allActive
              ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
              : 'bg-white text-slate-700 border-slate-300 hover:border-indigo-400'
          }"
        >İl Geneli (${prov.mv})</button>`,
        ...regionsList.map((r) => {
          const active = selRegId === r.id;
          const distRegMatch = selDistId && DISTRICT_TO_ELECTORAL_REGION?.[selDistId]?.id === r.id;
          return `
            <button
              type="button"
              data-select-region="${escapeHtml(r.id)}"
              class="px-2 py-1 rounded-lg text-[10.5px] font-bold border transition ${
                active
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                  : distRegMatch
                    ? 'bg-indigo-50 text-indigo-900 border-indigo-300 hover:bg-indigo-100'
                    : 'bg-white text-slate-700 border-slate-300 hover:border-indigo-400'
              }"
              title="${escapeHtml(r.name)} (${r.mv} MV · ${r.districtIds.length} İlçe) — Tıklayarak ilçelerini haritada vurgulayın"
            >${escapeHtml(r.shortName)} (${r.mv})</button>
          `;
        }),
      ].join('');
      regBtnsEl.innerHTML = buttonsHtml;
    } else {
      regSelWrap.classList.add('hidden');
      regBtnsEl.innerHTML = '';
    }
  }

  // Geri Dön düğmesi (ilçe veya seçim bölgesi seçiliyse görünür)
  if (backBtn) {
    const showBack = Boolean(selDistId || selRegId);
    backBtn.classList.toggle('hidden', !showBack);
    if (showBack) {
      backBtn.textContent = `← ${prov.name} Geneli`;
    }
  }

  // =========================================================================
  // CUMHURBAŞKANLIĞI YAN PANELİ (İL / BÖLGE / İLÇE)
  // =========================================================================
  if (isPres && presSim) {
    const roundLbl = presSim.isRunoff ? '2. Tur' : '1. Tur';
    const pProvRes = presSim.provinceResults[prov.id];

    if (selDistId && presSim.districtDemos?.[prov.id]?.districtResults?.[selDistId]) {
      // CB: İLÇE SONUÇLARI
      const dRes = presSim.districtDemos[prov.id].districtResults[selDistId];
      const dist = dRes.district;
      const top1 = dRes.ranked[0];
      const top2 = dRes.ranked[1];
      const c1 = presSim.candById[top1.id];
      const regTag = DISTRICT_TO_ELECTORAL_REGION?.[selDistId];

      badgeEl.textContent = prov.plate;
      titleEl.textContent = `${dist.name} İlçesi`;
      metaEl.textContent = `${prov.name}${regTag ? ` · ${regTag.shortName}` : ''} · ~${dist.votes.toLocaleString('tr-TR')} oy · CB ${roundLbl}`;
      statusRowEl.innerHTML = `
        <span class="px-2 py-0.5 rounded-lg bg-violet-100 text-violet-900 border border-violet-200 font-bold">
          1. Aday: ${escapeHtml(c1.name)} (%${top1.val.toFixed(2)})
        </span>
        ${top2 ? `<span class="text-slate-500 font-semibold">+${(top1.val - top2.val).toFixed(2)} puan</span>` : ''}
      `;

      theadEl.innerHTML = `
        <tr class="border-b border-slate-200 text-[10px] font-bold text-slate-500 uppercase">
          <th class="py-1 pr-1.5">Aday</th>
          <th class="py-1 px-1 text-right">İl CB</th>
          <th class="py-1 px-1 text-right">İlçe</th>
          <th class="py-1 pl-1 text-right">Fark</th>
        </tr>
      `;
      tbodyEl.innerHTML = dRes.ranked
        .map((item) => {
          const c = presSim.candById[item.id];
          const sign = item.diffProv > 0.005 ? '+' : '';
          const cls = item.diffProv > 0.005 ? 'text-emerald-600' : item.diffProv < -0.005 ? 'text-rose-600' : 'text-slate-400';
          return `
            <tr class="hover:bg-white/80">
              <td class="py-1 pr-1.5 font-bold text-slate-800 flex items-center gap-1.5">
                <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${c.color}"></span>
                <span class="truncate max-w-[115px]">${escapeHtml(c.name)}</span>
              </td>
              <td class="py-1 px-1 text-right text-slate-500">%${item.provVal.toFixed(1)}</td>
              <td class="py-1 px-1 text-right font-black text-slate-950">%${item.val.toFixed(2)}</td>
              <td class="py-1 pl-1 text-right font-semibold ${cls}">${sign}${item.diffProv.toFixed(1)}</td>
            </tr>
          `;
        })
        .join('');

      footerEl.innerHTML = `
        <div class="text-slate-500 leading-snug">
          <strong>İlçe Seçimi:</strong> Şu an yalnızca <strong>${escapeHtml(dist.name)}</strong> sonuçları gösteriliyor. İl geneline dönmek için yukarıdaki düğmeyi kullanın.
        </div>
      `;
      return;
    }

    if (selRegId && pProvRes.regionById?.[selRegId]) {
      // CB: SEÇİM BÖLGESİ SONUÇLARI
      const rRes = pProvRes.regionById[selRegId];
      const top1 = rRes.ranked[0];
      const top2 = rRes.ranked[1];
      const c1 = presSim.candById[top1.id];

      badgeEl.textContent = `${rRes.regionNo}.B`;
      titleEl.textContent = rRes.name;
      metaEl.textContent = `${rRes.districtIds.length} İlçe · ~${rRes.votes.toLocaleString('tr-TR')} oy · CB ${roundLbl}`;
      statusRowEl.innerHTML = `
        <span class="px-2 py-0.5 rounded-lg bg-violet-100 text-violet-900 border border-violet-200 font-bold">
          1. Aday: ${escapeHtml(c1.name)} (%${top1.val.toFixed(2)})
        </span>
        ${top2 ? `<span class="text-slate-500 font-semibold">+${(top1.val - top2.val).toFixed(2)} puan</span>` : ''}
      `;

      theadEl.innerHTML = `
        <tr class="border-b border-slate-200 text-[10px] font-bold text-slate-500 uppercase">
          <th class="py-1 pr-1.5">Aday</th>
          <th class="py-1 px-1 text-right">İl CB</th>
          <th class="py-1 px-1 text-right">Bölge</th>
          <th class="py-1 pl-1 text-right">Fark</th>
        </tr>
      `;
      tbodyEl.innerHTML = rRes.ranked
        .map((item) => {
          const c = presSim.candById[item.id];
          const sign = item.diffProv > 0.005 ? '+' : '';
          const cls = item.diffProv > 0.005 ? 'text-emerald-600' : item.diffProv < -0.005 ? 'text-rose-600' : 'text-slate-400';
          return `
            <tr class="hover:bg-white/80">
              <td class="py-1 pr-1.5 font-bold text-slate-800 flex items-center gap-1.5">
                <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${c.color}"></span>
                <span class="truncate max-w-[115px]">${escapeHtml(c.name)}</span>
              </td>
              <td class="py-1 px-1 text-right text-slate-500">%${item.provVal.toFixed(1)}</td>
              <td class="py-1 px-1 text-right font-black text-slate-950">%${item.val.toFixed(2)}</td>
              <td class="py-1 pl-1 text-right font-semibold ${cls}">${sign}${item.diffProv.toFixed(1)}</td>
            </tr>
          `;
        })
        .join('');

      footerEl.innerHTML = `
        <div class="text-indigo-900/90 leading-snug">
          Haritada <strong>${escapeHtml(rRes.name)}</strong> ilçeleri (${rRes.districtIds.length} ilçe) vurgulanıyor.
        </div>
      `;
      return;
    }

    // CB: İL GENELİ SONUÇLARI
    const top1 = pProvRes.ranked[0];
    const top2 = pProvRes.ranked[1];
    const c1 = presSim.candById[top1.id];

    badgeEl.textContent = prov.plate;
    titleEl.textContent = `${prov.name} (CB ${roundLbl})`;
    metaEl.textContent = `${prov.region} · ~${prov.votes.toLocaleString('tr-TR')} geçerli oy`;
    statusRowEl.innerHTML = `
      <span class="px-2 py-0.5 rounded-lg bg-violet-100 text-violet-900 border border-violet-200 font-bold">
        1. Aday: ${escapeHtml(c1.name)} (%${top1.val.toFixed(2)})
      </span>
      ${top2 ? `<span class="text-slate-500 font-semibold">+${(top1.val - top2.val).toFixed(2)} puan</span>` : ''}
    `;

    theadEl.innerHTML = `
      <tr class="border-b border-slate-200 text-[10px] font-bold text-slate-500 uppercase">
        <th class="py-1 pr-1.5">Aday</th>
        <th class="py-1 px-1 text-right">Ülke</th>
        <th class="py-1 px-1 text-right">İl CB</th>
        <th class="py-1 pl-1 text-right">Fark</th>
      </tr>
    `;
    tbodyEl.innerHTML = pProvRes.ranked
      .map((item) => {
        const c = presSim.candById[item.id];
        const sign = item.diffNat > 0.005 ? '+' : '';
        const cls = item.diffNat > 0.005 ? 'text-emerald-600' : item.diffNat < -0.005 ? 'text-rose-600' : 'text-slate-400';
        const isFoc = state.presMapMode === 'candidate' && state.presMapCandId === item.id;
        return `
          <tr class="${isFoc ? 'bg-violet-50' : 'hover:bg-white/80'}">
            <td class="py-1 pr-1.5 font-bold text-slate-800 flex items-center gap-1.5">
              <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${c.color}"></span>
              <span class="truncate max-w-[115px]">${escapeHtml(c.name)}</span>
            </td>
            <td class="py-1 px-1 text-right text-slate-500">%${item.natVal.toFixed(1)}</td>
            <td class="py-1 px-1 text-right font-black text-slate-950">%${item.val.toFixed(2)}</td>
            <td class="py-1 pl-1 text-right font-semibold ${cls}">${sign}${item.diffNat.toFixed(1)}</td>
          </tr>
        `;
      })
      .join('');

    footerEl.innerHTML = `
      <div class="text-slate-500 leading-snug">
        Bir ilçenin sonucunu görmek için haritadan veya alttaki tablodan o ilçeye tıklayın.
      </div>
    `;
    return;
  }

  // =========================================================================
  // MİLLETVEKİLİ YAN PANELİ (İL / SEÇİM BÖLGESİ / İLÇE)
  // =========================================================================
  const isMB = sim.seatSystem === 'milliBakiye';

  if (selDistId && distSim?.districtResults?.[selDistId]) {
    // MV: İLÇE SONUÇLARI
    const dRes = distSim.districtResults[selDistId];
    const dist = dRes.district;
    const top1 = dRes.ranked[0];
    const top2 = dRes.ranked[1];
    const p1 = PARTY_MAP[top1.id];
    const regTag = DISTRICT_TO_ELECTORAL_REGION?.[selDistId];

    badgeEl.textContent = prov.plate;
    titleEl.textContent = `${dist.name} İlçesi`;
    metaEl.textContent = `${prov.name}${regTag ? ` · ${regTag.shortName} (${regTag.mv} MV)` : ''} · ~${dist.votes.toLocaleString('tr-TR')} oy`;

    statusRowEl.innerHTML = dRes.flipped
      ? `<span class="px-2 py-0.5 rounded-lg bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold">
           El Değiştirdi: ${PARTY_MAP[dRes.baseWinnerId].short} → ${p1.short}
         </span>`
      : `<span class="px-2 py-0.5 rounded-lg bg-white text-slate-700 border border-slate-200 font-bold">
           1. Parti: ${p1.short} (+${(top1.val - top2.val).toFixed(2)})
         </span>`;

    theadEl.innerHTML = `
      <tr class="border-b border-slate-200 text-[10px] font-bold text-slate-500 uppercase">
        <th class="py-1 pr-1.5">Parti</th>
        <th class="py-1 px-1 text-right">Baz</th>
        <th class="py-1 px-1 text-right">Sim</th>
        <th class="py-1 pl-1 text-right">Fark</th>
      </tr>
    `;

    tbodyEl.innerHTML = dRes.ranked
      .map((item) => {
        const p = PARTY_MAP[item.id];
        const sign = item.diff > 0.005 ? '+' : '';
        const cls = item.diff > 0.005 ? 'text-emerald-600' : item.diff < -0.005 ? 'text-rose-600' : 'text-slate-400';
        const isFoc = state.mapMode === 'party' && state.mapPartyId === item.id;
        return `
          <tr class="${isFoc ? 'bg-indigo-50/80' : 'hover:bg-white/80'}">
            <td class="py-1 pr-1.5 font-bold text-slate-800 flex items-center gap-1.5">
              <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${p.color}"></span>
              <span>${p.short}</span>
            </td>
            <td class="py-1 px-1 text-right text-slate-500">%${item.base.toFixed(1)}</td>
            <td class="py-1 px-1 text-right font-black text-slate-950">%${item.val.toFixed(2)}</td>
            <td class="py-1 pl-1 text-right font-semibold ${cls}">${sign}${item.diff.toFixed(1)}</td>
          </tr>
        `;
      })
      .join('');

    footerEl.innerHTML = `
      <div class="text-slate-500 leading-snug">
        ${
          regTag
            ? `<strong>${escapeHtml(dist.name)}</strong>, <strong>${escapeHtml(regTag.name)}</strong> (${regTag.mv} MV) seçim çevresi içinde yer alır.`
            : `<strong>${escapeHtml(dist.name)}</strong> ilçe sonuçları (il sonucuna IPF ile uyumlu).`
        }
      </div>
    `;
    return;
  }

  if (selRegId && res.regionById?.[selRegId]) {
    // MV: SEÇİM BÖLGESİ SONUÇLARI
    const rRes = res.regionById[selRegId];
    const top1 = rRes.ranked[0];
    const top2 = rRes.ranked[1];
    const p1 = PARTY_MAP[top1.id];

    badgeEl.textContent = `${rRes.regionNo}.B`;
    titleEl.textContent = rRes.name;
    metaEl.textContent = `${rRes.mv} Milletvekili · ${rRes.districtIds.length} İlçe · ~${Math.round(rRes.votes).toLocaleString('tr-TR')} oy`;

    statusRowEl.innerHTML = rRes.flipped
      ? `<span class="px-2 py-0.5 rounded-lg bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold">
           El Değiştirdi: ${PARTY_MAP[rRes.baseWinnerId].short} → ${p1.short}
         </span>`
      : `<span class="px-2 py-0.5 rounded-lg bg-indigo-50 text-indigo-900 border border-indigo-200 font-bold">
           1. Parti: ${p1.short} (+${(top1.val - top2.val).toFixed(2)})
         </span>`;

    theadEl.innerHTML = `
      <tr class="border-b border-slate-200 text-[10px] font-bold text-slate-500 uppercase">
        <th class="py-1 pr-1.5">Parti</th>
        <th class="py-1 px-1 text-right">Baz</th>
        <th class="py-1 px-1 text-right">Bölge</th>
        <th class="py-1 px-1 text-right">Fark</th>
        <th class="py-1 pl-1 text-right">MV</th>
      </tr>
    `;

    tbodyEl.innerHTML = rRes.ranked
      .map((item) => {
        const p = PARTY_MAP[item.id];
        const mv = rRes.seats[item.id] || 0;
        const s1 = rRes.stage1Seats ? (rRes.stage1Seats[item.id] || 0) : mv;
        const s3 = rRes.stage3Seats ? (rRes.stage3Seats[item.id] || 0) : 0;
        const sign = item.diff > 0.005 ? '+' : '';
        const cls = item.diff > 0.005 ? 'text-emerald-600' : item.diff < -0.005 ? 'text-rose-600' : 'text-slate-400';
        const mvHtml =
          mv > 0
            ? isMB && s3 > 0
              ? `<span class="font-black text-slate-950">${mv}</span><span class="text-[9px] text-indigo-700 font-bold ml-0.5">+${s3}</span>`
              : `<span class="font-black text-slate-950">${mv}</span>`
            : '<span class="text-slate-300">0</span>';
        const isFoc = state.mapMode === 'party' && state.mapPartyId === item.id;
        return `
          <tr class="${isFoc ? 'bg-indigo-50/80' : 'hover:bg-white/80'}">
            <td class="py-1 pr-1.5 font-bold text-slate-800 flex items-center gap-1.5">
              <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${p.color}"></span>
              <span>${p.short}</span>
            </td>
            <td class="py-1 px-1 text-right text-slate-500">%${item.base.toFixed(1)}</td>
            <td class="py-1 px-1 text-right font-bold text-slate-900">%${item.val.toFixed(2)}</td>
            <td class="py-1 px-1 text-right font-semibold ${cls}">${sign}${item.diff.toFixed(1)}</td>
            <td class="py-1 pl-1 text-right whitespace-nowrap">${mvHtml}</td>
          </tr>
        `;
      })
      .join('');

    const chips = getActiveParties().filter((p) => (rRes.seats[p.id] || 0) > 0)
      .sort((a, b) => rRes.seats[b.id] - rRes.seats[a.id])
      .map(
        (p) => `
          <span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white border border-slate-200 font-bold text-slate-800">
            <span class="w-2 h-2 rounded-full" style="background:${p.color}"></span>
            ${p.short}: ${rRes.seats[p.id]}
          </span>
        `
      )
      .join('');

    footerEl.innerHTML = `
      <div class="flex flex-wrap gap-1">${chips}</div>
      <div class="text-[10px] text-indigo-900/80">
        Bölge oyları kapsadığı <strong>${rRes.districtIds.length} ilçenin</strong> sonuçlarından belirlendi ve haritada vurgulandı.
      </div>
    `;
    return;
  }

  // MV: İL GENELİ SONUÇLARI
  const top1 = res.ranked[0];
  const top2 = res.ranked[1];
  const p1 = PARTY_MAP[top1.id];

  badgeEl.textContent = prov.plate;
  titleEl.textContent = prov.name;
  metaEl.textContent = `${prov.mv} MV${regionsList ? ` (${regionsList.length} Bölge)` : ''} · ${prov.region} · ~${prov.votes.toLocaleString('tr-TR')} oy`;

  statusRowEl.innerHTML = res.flipped
    ? `<span class="px-2 py-0.5 rounded-lg bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold">
         El Değiştirdi: ${PARTY_MAP[res.baseWinnerId].short} → ${p1.short}
       </span>`
    : `<span class="px-2 py-0.5 rounded-lg bg-white text-slate-700 border border-slate-200 font-bold">
         1. Parti: ${p1.short} (+${(top1.val - top2.val).toFixed(2)})
       </span>`;

  theadEl.innerHTML = `
    <tr class="border-b border-slate-200 text-[10px] font-bold text-slate-500 uppercase">
      <th class="py-1 pr-1.5">Parti</th>
      <th class="py-1 px-1 text-right">2023</th>
      <th class="py-1 px-1 text-right">Sim</th>
      <th class="py-1 px-1 text-right">Fark</th>
      <th class="py-1 pl-1 text-right">MV</th>
    </tr>
  `;

  tbodyEl.innerHTML = res.ranked
    .map((item) => {
      const p = PARTY_MAP[item.id];
      const mv = res.seats[item.id] || 0;
      const s3 = res.stage3Seats ? (res.stage3Seats[item.id] || 0) : 0;
      const sign = item.diff > 0.005 ? '+' : '';
      const cls = item.diff > 0.005 ? 'text-emerald-600' : item.diff < -0.005 ? 'text-rose-600' : 'text-slate-400';
      const mvHtml =
        mv > 0
          ? isMB && s3 > 0
            ? `<span class="font-black text-slate-950">${mv}</span><span class="text-[9px] text-indigo-700 font-bold ml-0.5">+${s3}</span>`
            : `<span class="font-black text-slate-950">${mv}</span>`
          : '<span class="text-slate-300">0</span>';
      const isFoc = state.mapMode === 'party' && state.mapPartyId === item.id;
      return `
        <tr class="${isFoc ? 'bg-indigo-50/80' : 'hover:bg-white/80'}">
          <td class="py-1 pr-1.5 font-bold text-slate-800 flex items-center gap-1.5">
            <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${p.color}"></span>
            <span>${p.short}</span>
          </td>
          <td class="py-1 px-1 text-right text-slate-500">%${item.base.toFixed(1)}</td>
          <td class="py-1 px-1 text-right font-bold text-slate-900">%${item.val.toFixed(2)}</td>
          <td class="py-1 px-1 text-right font-semibold ${cls}">${sign}${item.diff.toFixed(1)}</td>
          <td class="py-1 pl-1 text-right whitespace-nowrap">${mvHtml}</td>
        </tr>
      `;
    })
    .join('');

  const chips = getActiveParties().filter((p) => (res.seats[p.id] || 0) > 0)
    .sort((a, b) => res.seats[b.id] - res.seats[a.id])
    .map(
      (p) => `
        <span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white border border-slate-200 font-bold text-slate-800">
          <span class="w-2 h-2 rounded-full" style="background:${p.color}"></span>
          ${p.short}: ${res.seats[p.id]}
        </span>
      `
    )
    .join('');

  footerEl.innerHTML = `
    <div class="flex flex-wrap gap-1">${chips}</div>
    <div class="text-[10px] text-slate-500 leading-snug">
      ${
        regionsList
          ? `Vekiller <strong>${regionsList.length} gerçek seçim bölgesi</strong> üzerinden ayrı ayrı hesaplanıp toplandı. Detay için yukarıdan bölge veya haritadan ilçe seçin.`
          : 'İlçe sonuçlarını görmek için haritada bir ilçeye tıklayın.'
      }
    </div>
  `;
}

function renderProvinceDetail() {
  renderMapSideResultsPanel();

  const sim = state.sim;
  if (!sim) return;
  const res = sim.provinceResults[state.selectedProvinceId] || sim.provinceResults[34];
  const prov = res.province;
  const selReg = state.selectedRegionId && res.regionById?.[state.selectedRegionId]
    ? res.regionById[state.selectedRegionId]
    : null;

  if (state.electionView === 'presidential' && getActivePresData()?.provinceResults?.[prov.id]) {
    const presSim = getActivePresData();
    const roundLbl = presSim.isRunoff ? '2. Tur' : '1. Tur';
    const pRes = presSim.provinceResults[prov.id];
    const top1 = pRes.ranked[0];
    const top2 = pRes.ranked[1];
    const c1 = presSim.candById[top1.id];
    const c2 = top2 ? presSim.candById[top2.id] : null;

    document.getElementById('detailPlateBadge').textContent = selReg ? `${selReg.regionNo}.B` : prov.plate;
    document.getElementById('detailProvinceTitle').textContent = `${selReg ? selReg.name : prov.name} · CB (${roundLbl}) Hesaplama Kanıtı`;
    document.getElementById('detailProvinceMeta').textContent =
      `${prov.region} · ~${prov.votes.toLocaleString('tr-TR')} geçerli oy · 1. ${c1.name} (%${top1.val.toFixed(2)})`;

    const gapTxt = c2 ? ` (+${(top1.val - top2.val).toFixed(2)} puan)` : '';
    document.getElementById('detailChangeBadge').innerHTML = `
      <span class="px-2.5 py-1 rounded-xl bg-violet-50 text-violet-900 border border-violet-200">
        1. Aday: ${escapeHtml(c1.name)}${gapTxt}
      </span>
    `;

    renderPresidentialProvinceProof(pRes, presSim);
    return;
  }

  const activeTarget = selReg || res;
  document.getElementById('detailPlateBadge').textContent = selReg ? `${selReg.regionNo}.B` : prov.plate;
  document.getElementById('detailProvinceTitle').textContent = `${selReg ? selReg.name : prov.name} · Oy Geçişi & Vekil Hesabı Kanıtı`;
  document.getElementById('detailProvinceMeta').textContent = selReg
    ? `${prov.name} · ${selReg.mv} Milletvekili · ${selReg.districtIds.length} İlçe · ~${Math.round(selReg.votes).toLocaleString('tr-TR')} geçerli oy`
    : `${prov.region} · ${prov.mv} Milletvekili${res.regions ? ` (${res.regions.length} Seçim Bölgesi)` : ''} · ~${prov.votes.toLocaleString('tr-TR')} geçerli oy`;

  const changeBadge = document.getElementById('detailChangeBadge');
  if (activeTarget.flipped) {
    changeBadge.innerHTML = `
      <span class="px-2.5 py-1 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200">
        El Değiştirdi: ${PARTY_MAP[activeTarget.baseWinnerId].short} → ${PARTY_MAP[activeTarget.winnerId].short}
      </span>
    `;
  } else {
    changeBadge.innerHTML = `
      <span class="px-2.5 py-1 rounded-xl bg-slate-100 text-slate-600 border border-slate-200">
        1. Parti: ${PARTY_MAP[activeTarget.winnerId].short}
      </span>
    `;
  }

  renderProvinceProof(res, selReg);
}

function renderPresidentialProvinceProof(pRes, presSim) {
  const proofEl = document.getElementById('detailProofSteps');
  if (!proofEl) return;
  const prov = pRes.province;
  const top1 = pRes.ranked[0];
  const top2 = pRes.ranked[1];
  const c1 = presSim.candById[top1.id];
  const c2 = top2 ? presSim.candById[top2.id] : null;

  if (presSim.isRunoff) {
    const fA = presSim.finalistA;
    const fB = presSim.finalistB;
    const trRows = (pRes.runoffTransfers || [])
      .map(
        (t) => `
          <li class="py-1.5 border-b border-indigo-100 last:border-0 flex items-center justify-between gap-2 text-[10.5px] tabular-nums">
            <span class="inline-flex items-center gap-1.5 font-bold text-slate-900 min-w-0">
              <span class="w-2 h-2 rounded-full shrink-0" style="background:${t.cand.color}"></span>
              <span class="truncate">${escapeHtml(t.cand.name)}</span>
              <span class="text-slate-400 font-semibold">(%${t.r1Val.toFixed(1)})</span>
            </span>
            <span class="text-slate-600 shrink-0 font-mono text-[10px]">
              ${t.shareA.toFixed(0)}/${t.shareB.toFixed(0)}% → +${t.ptsToA.toFixed(1)} / +${t.ptsToB.toFixed(1)}
            </span>
          </li>
        `
      )
      .join('');

    proofEl.innerHTML = `
      <div class="p-3 rounded-xl bg-indigo-50/60 border border-indigo-200 shadow-xs space-y-1.5">
        <div class="font-bold text-indigo-950 flex items-center justify-between gap-1">
          <span>2. Tur Düz Oransal İl Hesabı</span>
          <span class="text-[10px] font-semibold bg-white px-1.5 py-0.5 rounded border border-indigo-200">Aday → Finalist</span>
        </div>
        <p class="text-[11px] text-indigo-900/90 leading-snug tabular-nums">
          <strong>${prov.name}</strong> ilinde 2. turda <strong>${escapeHtml(c1.name)}</strong> (%${top1.val.toFixed(2)}), <strong>${escapeHtml(c2.name)}</strong> (%${top2.val.toFixed(2)}) önünde <strong>+${(top1.val - top2.val).toFixed(2)} puan</strong> farkla önde.
        </p>
      </div>
      <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
        <div class="font-bold text-slate-900 text-[11px] flex items-center justify-between">
          <span>Bu İldeki 1. Tur Oylarının Aktarımı</span>
          <span class="text-[9.5px] font-normal text-slate-500">${escapeHtml(fA.cand.name)} / ${escapeHtml(fB.cand.name)}</span>
        </div>
        <ul>${trRows}</ul>
      </div>
    `;
    return;
  }

  const partyRowsHtml = (pRes.partyProofs || [])
    .filter((pp) => pp.locVote > 0.05)
    .sort((a, b) => b.locVote - a.locVote)
    .map((pp) => {
      const p = PARTY_MAP[pp.partyId];
      const homeC = presSim.candById[pp.homeCandId];
      const sharesHtml = presSim.candidates
        .filter((c) => (pp.finalShares[c.id] || 0) >= 0.05)
        .sort((a, b) => (pp.finalShares[b.id] || 0) - (pp.finalShares[a.id] || 0))
        .map(
          (c) => `
            <span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white border ${
              c.id === pp.homeCandId ? 'border-violet-300 font-bold text-violet-950' : 'border-slate-200 text-slate-700'
            } text-[10px]">
              <span class="w-1.5 h-1.5 rounded-full" style="background:${c.color}"></span>
              ${escapeHtml(c.name)}: <strong>%${(pp.finalShares[c.id] || 0).toFixed(1)}</strong>
            </span>
          `
        )
        .join('');

      const floorTag = pp.floorTriggered
        ? `<span class="px-1 py-0.2 rounded bg-amber-100 text-amber-900 border border-amber-300 text-[9px] font-bold" title="Kendi adayına kalan pay minimum %10 tabanının (%${pp.minHome.toFixed(1)}) altına düştüğü için sabitlendi">Taban %${pp.minHome.toFixed(1)}</span>`
        : '';
      const asnTag =
        pp.assignType === 'direct'
          ? `<span class="text-[9.5px] font-bold text-violet-800">Direkt</span>`
          : `<span class="text-[9.5px] font-semibold text-amber-800">Dolaylı${pp.viaAlliance ? ' (İttifak)' : ''}</span>`;

      return `
        <li class="py-1.5 border-b border-violet-100 last:border-0 space-y-1 tabular-nums">
          <div class="flex items-center justify-between gap-1.5 text-[10.5px]">
            <span class="inline-flex items-center gap-1 font-bold text-slate-900">
              <span class="w-2 h-2 rounded-full" style="background:${p.color}"></span>
              ${p.short} (%${pp.locVote.toFixed(1)})
              <span class="font-mono text-[9.5px] text-slate-500">k=${pp.ratio.toFixed(2)}</span>
            </span>
            <div class="flex items-center gap-1">
              ${floorTag}
              ${asnTag}
              <span class="text-[9.5px] text-slate-500">→ ${escapeHtml(homeC?.name || '')}</span>
            </div>
          </div>
          <div class="flex flex-wrap gap-1">${sharesHtml}</div>
        </li>
      `;
    })
    .join('');

  proofEl.innerHTML = `
    <div class="p-3 rounded-xl bg-violet-50/60 border border-violet-200 shadow-xs space-y-1.5">
      <div class="font-bold text-violet-950 flex items-center justify-between gap-1">
        <span>Cumhurbaşkanlığı İl Hesap Kanıtı</span>
        <span class="text-[10px] font-mono bg-white px-1.5 py-0.5 rounded border border-violet-200">IPF: ${presSim.provIpfIterations} adım</span>
      </div>
      <p class="text-[11px] text-violet-900/90 leading-snug tabular-nums">
        <strong>${prov.name}</strong> ilinde <strong>${escapeHtml(c1.name)}</strong> (%${top1.val.toFixed(2)})${
          c2 ? `, <strong>${escapeHtml(c2.name)}</strong> (%${top2.val.toFixed(2)}) önünde <strong>+${(top1.val - top2.val).toFixed(2)} puan</strong> farkla 1. sırada.` : '.'
        }
        Ham katsayılı il dağılımı 81 il genelinde ulusal CB hedeflerine IPF ile dengelendi.
      </p>
    </div>

    <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
      <div class="font-bold text-slate-900 text-[11px] flex items-center justify-between">
        <span>Parti Tabanlarının Bu İldeki Dağılımı (Ham)</span>
        <span class="text-[9.5px] font-normal text-slate-500">k = İl / Ülke</span>
      </div>
      <ul class="max-h-56 overflow-y-auto custom-scroll pr-1">${partyRowsHtml}</ul>
    </div>
  `;
}

function renderProvinceProof(res, selReg = null) {
  const proofEl = document.getElementById('detailProofSteps');
  const sim = state.sim;
  const prov = res.province;
  const seatScope = selReg || res;
  let htmlParts = [];

  // Çoklu seçim bölgeli il ise bölge bazlı vekil özeti kutusu ekle
  if (res.regions && res.regions.length > 1) {
    const regRowsHtml = res.regions
      .map((r) => {
        const isSel = selReg && selReg.id === r.id;
        const rChips = getActiveParties().filter((p) => (r.seats[p.id] || 0) > 0)
          .sort((a, b) => r.seats[b.id] - r.seats[a.id])
          .map(
            (p) => `
              <span class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-bold text-slate-800">
                <span class="w-1.5 h-1.5 rounded-full" style="background:${p.color}"></span>
                ${p.short}:${r.seats[p.id]}
              </span>
            `
          )
          .join('');
        return `
          <li class="py-1.5 px-2 rounded-lg border transition cursor-pointer ${
            isSel ? 'bg-indigo-100/80 border-indigo-400' : 'bg-white/80 border-sky-200/80 hover:border-indigo-300'
          } space-y-1 tabular-nums" data-proof-region-pick="${escapeHtml(r.id)}">
            <div class="flex items-center justify-between gap-2 font-bold text-slate-900 text-[11px]">
              <span>${escapeHtml(r.name)} (${r.mv} MV · ${r.districtIds.length} İlçe)</span>
              <span class="text-[10px] font-semibold text-slate-500">1. ${PARTY_MAP[r.winnerId].short} (%${r.ranked[0].val.toFixed(1)})</span>
            </div>
            <div class="flex flex-wrap gap-1">${rChips}</div>
          </li>
        `;
      })
      .join('');

    htmlParts.push(`
      <div class="p-3 rounded-xl bg-sky-50/60 border border-sky-200 shadow-xs space-y-1.5">
        <div class="font-bold text-sky-950 flex items-center justify-between gap-1">
          <span>Seçim Bölgeleri Bazlı Vekil Hesabı (${res.regions.length} Bölge · ${prov.mv} MV)</span>
          <span class="text-[10px] font-semibold text-sky-800">İlçelerden Toplandı</span>
        </div>
        <ul class="space-y-1.5">${regRowsHtml}</ul>
      </div>
    `);
  }

  // İttifak bazlı vekil hesabı aktifse il/bölge ittifak içi D'Hondt dağılım kanıtı
  if (seatScope.allianceBreakdown && seatScope.allianceBreakdown.length > 0) {
    const isMB = sim.seatSystem === 'milliBakiye';
    const allRowsHtml = seatScope.allianceBreakdown
      .slice()
      .sort((a, b) => b.totalSeats - a.totalSeats || b.votePct - a.votePct)
      .map((ab) => {
        const innerChips = ab.members
          .map((m) => {
            const mp = PARTY_MAP[m];
            const ms = ab.memberSeats[m] || 0;
            const md = ab.memberDirectSeats ? (ab.memberDirectSeats[m] || 0) : ms;
            const mmb = ab.memberMBSeats ? (ab.memberMBSeats[m] || 0) : 0;
            const mvPct = seatScope.simVotes[m] || 0;
            const seatDetail = isMB && mmb > 0 ? `${ms} MV (${md}D+${mmb}MB)` : `${ms} MV`;
            return `<span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-50 border border-slate-200 text-[10px] font-semibold text-slate-700">
              <span class="w-1.5 h-1.5 rounded-full" style="background:${mp.color}"></span>
              ${mp.short}: <strong>${seatDetail}</strong> (%${mvPct.toFixed(1)})
            </span>`;
          })
          .join('');

        const slotBadge =
          isMB && ab.macroOpenSlots > 0
            ? `<span class="text-[10px] font-semibold text-indigo-800 bg-indigo-50 border border-indigo-200 px-1.5 py-0.5 rounded">Boş Kontenjan: ${ab.macroOpenSlots}</span>`
            : '';
        const allProxPill =
          isMB && ab.quotaProximity !== undefined && ab.quotaProximity !== null
            ? `<span class="text-[10px] font-mono font-semibold text-amber-900 bg-white border border-amber-200 px-1.5 py-0.5 rounded" title="İttifak Artık Oy: ${Math.round(ab.remVote || 0).toLocaleString('tr-TR')}">Kota %${(ab.quotaProximity * 100).toFixed(1)}</span>`
            : '';

        return `
          <li class="py-1.5 border-b border-amber-100 last:border-0 tabular-nums space-y-1">
            <div class="flex items-center justify-between gap-2 font-bold text-slate-900">
              <span class="inline-flex items-center gap-1.5">
                <span class="w-2.5 h-2.5 rounded-full" style="background:${ab.color}"></span>
                ${escapeHtml(ab.name)} (%${ab.votePct.toFixed(2)})
              </span>
              <div class="flex items-center gap-1 flex-wrap justify-end">
                ${allProxPill}
                ${slotBadge}
                <span class="px-1.5 py-0.5 rounded bg-amber-100 text-amber-950 font-mono text-[10.5px]">${ab.totalSeats} MV</span>
              </div>
            </div>
            <div class="flex flex-wrap gap-1">${innerChips}</div>
          </li>
        `;
      })
      .join('');

    htmlParts.push(`
      <div class="p-3 rounded-xl bg-amber-50/60 border border-amber-200 shadow-xs">
        <div class="font-bold text-amber-950 mb-1 flex items-center justify-between gap-1">
          <span>${isMB ? 'İttifak Bazlı Milli Bakiye (İç Hesap)' : "İttifak Bazlı Vekil Hesabı (İç D'Hondt)"}</span>
          <span class="text-[10px] font-semibold text-amber-800">${selReg ? escapeHtml(selReg.shortName) : 'Ortak Havuz'}</span>
        </div>
        <ul class="space-y-0.5">${allRowsHtml}</ul>
      </div>
    `);
  }

  // Milli Bakiye aktifse il/bölge 1.-4. Aşama kanıt kutusu
  if (sim.seatSystem === 'milliBakiye') {
    const lockedP = seatScope.lockedPartyId ? PARTY_MAP[seatScope.lockedPartyId] : null;
    const scopeMv = selReg ? selReg.mv : prov.mv;
    const mbListHtml =
      seatScope.mbAssignments && seatScope.mbAssignments.length > 0
        ? seatScope.mbAssignments
            .map((a) => {
              const p = PARTY_MAP[a.partyId];
              const slotTag = a.usedAllianceSlot
                ? `<span class="px-1 py-0.2 rounded bg-amber-100 text-amber-900 text-[9.5px] font-bold">İttifak Kont.</span>`
                : '';
              const regPrefix = !selReg && a.regionId ? `<span class="text-[9.5px] text-slate-500">[${escapeHtml(a.provName.replace(prov.name + ' ', ''))}]</span> ` : '';
              const hasAllProx = a.allianceProximity !== null && a.allianceProximity !== undefined;
              const proxDetailHtml = hasAllProx
                ? `<span class="text-amber-800 font-bold">İtt: %${(a.allianceProximity * 100).toFixed(1)}</span> · Parti: ${Math.round(a.remVote).toLocaleString('tr-TR')} (%${(a.proximity * 100).toFixed(1)})`
                : `Artık: ${Math.round(a.remVote).toLocaleString('tr-TR')} (%${(a.proximity * 100).toFixed(1)} Kota)`;
              return `
                <li class="flex items-center justify-between gap-1 text-[11px] py-0.5 tabular-nums">
                  <span class="inline-flex items-center gap-1 font-bold text-indigo-950">
                    <span class="w-2 h-2 rounded-full" style="background:${p.color}"></span>
                    ${regPrefix}${p.short}${a.allianceName ? ` (${escapeHtml(a.allianceName)})` : ''} ${slotTag}
                  </span>
                  <span class="font-mono text-[10px] text-indigo-800 text-right">
                    ${proxDetailHtml}
                  </span>
                </li>
              `;
            })
            .join('')
        : '<li class="text-[11px] text-slate-500">Bu seçim çevresinde 4. aşama bakiye ataması yok.</li>';

    const dedListHtml =
      seatScope.mbDeductionRecords && seatScope.mbDeductionRecords.length > 0
        ? `<div class="mt-1.5 pt-1.5 border-t border-indigo-200/70 text-[11px] text-rose-800">
             <strong>3. Aşama Eksiltme:</strong>
             ${seatScope.mbDeductionRecords
               .map((d) => `${escapeHtml(d.displayName)} (${d.prevDirect}→${d.newDirect}, marj +${d.lastSeatMargin.toFixed(2)}Q)`)
               .join(', ')}
           </div>`
        : '';

    const quotaPill =
      seatScope.provQuota > 0
        ? `<span class="font-mono text-[10.5px] bg-white px-1.5 py-0.5 rounded border border-indigo-200">Q ≈ ${Math.round(seatScope.provQuota).toLocaleString('tr-TR')} oy</span>`
        : `<span class="font-mono text-[10.5px] bg-white px-1.5 py-0.5 rounded border border-indigo-200">Bölge Bazlı Kota</span>`;

    htmlParts.push(`
      <div class="p-3 rounded-xl bg-indigo-50/60 border border-indigo-200 shadow-xs space-y-1.5">
        <div class="font-bold text-indigo-950 flex items-center justify-between">
          <span>Milli Bakiye ${selReg ? escapeHtml(selReg.shortName) : 'İl'} Kanıtı</span>
          ${quotaPill}
        </div>
        <div class="text-[11px] text-indigo-900/90 tabular-nums space-y-0.5">
          <div>Direkt Dağıtılan: <strong>${seatScope.stage1SeatsCount}</strong> · Boş Bakiye Havuzu: <strong>${seatScope.openSeats}</strong></div>
          ${
            scopeMv === 2
              ? '<div class="text-[10.5px] font-semibold text-emerald-800">Bölge Önceliği: 2 MV (Bakiye Dağıtımında 1., Eksiltmede 2. öncelik)</div>'
              : scopeMv === 3
                ? '<div class="text-[10.5px] font-semibold text-sky-800">Bölge Önceliği: 3 MV (Eksiltmede 1., Bakiye Dağıtımında 2. öncelik)</div>'
                : ''
          }
          ${
            lockedP
              ? `<div>Korumalı Birinci: <strong>${lockedP.short}</strong> ${
                  seatScope.gotFirstPlaceGuarantee ? '(1. Parti Garantisi uygulandı)' : ''
                }</div>`
              : ''
          }
        </div>
        <div class="pt-1 border-t border-indigo-200/70">
          <div class="text-[10.5px] font-bold text-indigo-900 mb-0.5">${
            sim.hasMultiMemberAlliance
              ? '4. Aşama Bakiye Atamaları (İttifak Sıralı Yerel Seçim):'
              : '4. Aşama (SPFA) Atamaları:'
          }</div>
          <ul>${mbListHtml}</ul>
        </div>
        ${dedListHtml}
      </div>
    `);
  }

  // Oy Dağıtım Grupları aktifse 2 aşamalı grup paylaşım kanıtı
  if (res.voteGroupBreakdown && res.voteGroupBreakdown.length > 0) {
    const vgRowsHtml = res.voteGroupBreakdown
      .slice()
      .sort((a, b) => b.simPct - a.simPct)
      .map((vg) => {
        const gSign = vg.diffPct > 0.005 ? '+' : '';
        const gDiffCls =
          vg.diffPct > 0.005 ? 'text-emerald-700' : vg.diffPct < -0.005 ? 'text-rose-700' : 'text-slate-500';
        const innerChips = vg.members
          .map((m) => {
            const mp = PARTY_MAP[m];
            const mb = vg.memberBase[m] || 0;
            const ms = vg.memberSim[m] || 0;
            return `<span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-50 border border-slate-200 text-[10px] font-semibold text-slate-700">
              <span class="w-1.5 h-1.5 rounded-full" style="background:${mp.color}"></span>
              ${mp.short}: %${mb.toFixed(1)}→<strong>%${ms.toFixed(1)}</strong>
            </span>`;
          })
          .join('');

        return `
          <li class="py-1.5 border-b border-teal-100 last:border-0 tabular-nums space-y-1">
            <div class="flex items-center justify-between gap-2 font-bold text-slate-900">
              <span class="inline-flex items-center gap-1.5">
                <span class="w-2.5 h-2.5 rounded-full" style="background:${vg.color}"></span>
                ${escapeHtml(vg.name)}
              </span>
              <span class="font-mono text-[10.5px]">
                %${vg.basePct.toFixed(1)} → <strong>%${vg.simPct.toFixed(1)}</strong>
                <span class="${gDiffCls}">(${gSign}${vg.diffPct.toFixed(1)})</span>
              </span>
            </div>
            <div class="flex flex-wrap gap-1">${innerChips}</div>
          </li>
        `;
      })
      .join('');

    htmlParts.push(`
      <div class="p-3 rounded-xl bg-teal-50/60 border border-teal-200 shadow-xs">
        <div class="font-bold text-teal-950 mb-1 flex items-center justify-between gap-1">
          <span>Oy Grupları · 2 Aşamalı İl Dağıtımı</span>
          <span class="text-[10px] font-semibold text-teal-800">Grup → Parti</span>
        </div>
        <ul class="space-y-0.5">${vgRowsHtml}</ul>
      </div>
    `);
  }

  // Yumuşak / Keskin Geçiş Karışımı & İl Yarış Özet Kanıtı
  const top1 = res.ranked[0];
  const top2 = res.ranked[1];
  const p1 = PARTY_MAP[top1.id];
  const p2 = PARTY_MAP[top2.id];
  const gap = top1.val - top2.val;
  const dropPool = res.provDropPool || 0;
  const softPct = sim.swingSoftPct ?? 50;
  const sharpPct = sim.swingSharpPct ?? 50;
  const blendBadgeText =
    sharpPct === 0
      ? '%100 Yumuşak Geçiş'
      : sharpPct === 100
        ? '%100 Keskin Geçiş'
        : `%${softPct} Yumuşak + %${sharpPct} Keskin`;

  const gainChips = !sim.hasMultiMemberVoteGroup && softPct > 0
    ? getActiveParties().filter((p) => (sim.partyMeta[p.id]?.gainShare || 0) > 0.0005)
        .sort((a, b) => sim.partyMeta[b.id].gainShare - sim.partyMeta[a.id].gainShare)
        .slice(0, 4)
        .map((p) => `${p.short}: %${(sim.partyMeta[p.id].gainShare * 100).toFixed(1)}`)
        .join(' · ')
    : '';

  const topBlendCompareHtml =
    softPct > 0 && sharpPct > 0 && res.softVotes && res.sharpVotes
      ? (() => {
          const s1 = res.softVotes[top1.id] || 0;
          const h1 = res.sharpVotes[top1.id] || 0;
          const m1 = res.mashupVotes ? (res.mashupVotes[top1.id] || 0) : top1.val;
          return `<br /><strong>${p1.short}</strong> geçiş karşılaştırması: Yumuşak <strong>%${s1.toFixed(2)}</strong> · Keskin <strong>%${h1.toFixed(2)}</strong> → Karışım <strong>%${m1.toFixed(2)}</strong>${
            state.uncertaintyProvince > 0 ? ` (Belirsizlik sonrası: <strong>%${top1.val.toFixed(2)}</strong>)` : ''
          }.`;
        })()
      : '';

  htmlParts.push(`
    <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
      <div class="font-bold text-slate-900 flex items-center justify-between gap-2">
        <span>Oy Geçişi &amp; Hesap Yöntemi Özeti</span>
        <span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-sky-100 text-sky-900 border border-sky-200">${blendBadgeText}</span>
      </div>
      <p class="text-[11px] text-slate-600 leading-relaxed tabular-nums">
        <strong>${prov.name}</strong> ilinde <strong>${p1.short}</strong> (%${top1.val.toFixed(2)}), en yakın rakibi
        <strong>${p2.short}</strong> (%${top2.val.toFixed(2)}) önünde <strong>+${gap.toFixed(2)} puan</strong> farkla 1. sırada.
        ${topBlendCompareHtml}
        ${
          softPct > 0 && dropPool > 0.005
            ? `<br />Yumuşak geçişte ${sim.hasMultiMemberVoteGroup ? 'düşen grupların' : 'düşen partilerin'} bıraktığı oy havuzu: <strong>${dropPool.toFixed(2)} puan</strong>${
                gainChips ? ` (Artan payları: ${gainChips})` : ''
              }.`
            : ''
        }
        <br />${
          sim.hasMultiMemberVoteGroup
            ? `2 aşamalı grup dağılımı (${blendBadgeText}) + IPF (${sim.ipfStage1Iterations}+${sim.ipfStage2Iterations} iterasyon) uygulandı.`
            : `İl dağılımı (${blendBadgeText}) + IPF (${sim.ipfIterations} iterasyon) uygulandı.`
        }
      </p>
    </div>
  `);

  proofEl.innerHTML = htmlParts.join('');

  proofEl.querySelectorAll('[data-proof-region-pick]').forEach((li) => {
    li.addEventListener('click', () => {
      const rid = li.getAttribute('data-proof-region-pick');
      if (rid && typeof selectElectoralRegion === 'function') {
        selectElectoralRegion(rid);
      }
    });
  });
}

/*************************************************************************
 * 13. 81 İL SONUÇ TABLOSU
 *************************************************************************/
function renderTableBody() {
  const tbody = document.getElementById('provincesTableBody');
  const thead = document.getElementById('provincesTableHead');
  const titleEl = document.getElementById('provincesTableTitle');
  const sim = state.sim;
  if (!tbody || !sim) return;

  const q = normalizeTrName(state.tableSearch);
  const filter = state.tableFilter;

  if (state.electionView === 'presidential' && getActivePresData()) {
    const presSim = getActivePresData();
    const roundLbl = presSim.isRunoff ? '2. Tur' : '1. Tur';
    if (titleEl) titleEl.textContent = `81 İl Cumhurbaşkanlığı ${roundLbl} Sonuç Tablosu`;

    const candCols = presSim.candidates
      .map(
        (c) => `
          <th class="py-2 px-2 text-right whitespace-nowrap">
            <span class="inline-flex items-center gap-1">
              <span class="w-2 h-2 rounded-full" style="background:${c.color}"></span>
              <span>${escapeHtml(c.name)}</span>
            </span>
          </th>
        `
      )
      .join('');

    if (thead) {
      thead.innerHTML = `
        <tr>
          <th class="py-2 px-3">İl</th>
          <th class="py-2 px-2 text-right">Geçerli Oy</th>
          <th class="py-2 px-2">1. Aday</th>
          <th class="py-2 px-2 text-right">Fark</th>
          ${candCols}
        </tr>
      `;
    }

    const rows = PROVINCES.filter((prov) => {
      if (q && !normalizeTrName(prov.name).includes(q) && !prov.plate.includes(q)) return false;
      if (
        filter !== 'all' &&
        filter !== 'flipped' &&
        filter !== 'mb' &&
        prov.region !== filter
      ) {
        return false;
      }
      return true;
    });

    if (rows.length === 0) {
      tbody.innerHTML = `<tr><td colspan="${4 + presSim.candidates.length}" class="py-6 text-center text-slate-400">Filtreye uygun il bulunamadı.</td></tr>`;
      return;
    }

    tbody.innerHTML = rows
      .map((prov) => {
        const pRes = presSim.provinceResults[prov.id];
        const winC = presSim.candById[pRes.winnerId];
        const gap = pRes.ranked[1] ? pRes.ranked[0].val - pRes.ranked[1].val : pRes.ranked[0].val;
        const isSelected = prov.id === state.selectedProvinceId;
        const valsHtml = presSim.candidates
          .map((c) => `<td class="py-2 px-2 text-right ${c.id === pRes.winnerId ? 'font-extrabold text-slate-950' : ''}">%${(pRes.simVotes[c.id] || 0).toFixed(1)}</td>`)
          .join('');
        return `
          <tr
            data-table-prov="${prov.id}"
            class="cursor-pointer transition ${isSelected ? 'bg-violet-50 font-semibold' : 'hover:bg-slate-50'}"
          >
            <td class="py-2 px-3 whitespace-nowrap">
              <span class="font-mono text-[10.5px] text-slate-400 mr-1">${prov.plate}</span>
              <span class="font-bold text-slate-900">${prov.name}</span>
            </td>
            <td class="py-2 px-2 text-right text-slate-500">${prov.votes.toLocaleString('tr-TR')}</td>
            <td class="py-2 px-2 whitespace-nowrap">
              <span class="inline-flex items-center gap-1 font-bold text-slate-900">
                <span class="w-2 h-2 rounded-full" style="background:${winC.color}"></span>
                ${escapeHtml(winC.name)}
              </span>
            </td>
            <td class="py-2 px-2 text-right font-semibold text-indigo-700">+${gap.toFixed(1)}</td>
            ${valsHtml}
          </tr>
        `;
      })
      .join('');

    tbody.querySelectorAll('[data-table-prov]').forEach((tr) => {
      tr.addEventListener('click', () => {
        const pid = Number(tr.getAttribute('data-table-prov'));
        selectProvince(pid, null, true);
        document.getElementById('mapContainer')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
    });
    return;
  }

  const top5Cols = getActiveParties()
    .filter((p) => p.id !== 'diger')
    .sort((a, b) => (sim.weightedNational[b.id] || 0) - (sim.weightedNational[a.id] || 0))
    .slice(0, 5);

  if (titleEl) titleEl.textContent = '81 İl Karşılaştırmalı Sonuç Tablosu';
  if (thead) {
    thead.innerHTML = `
      <tr>
        <th class="py-2 px-3">İl</th>
        <th class="py-2 px-2 text-center">MV</th>
        <th class="py-2 px-2">1. Parti</th>
        ${top5Cols.map((p) => `<th class="py-2 px-2 text-right">${escapeHtml(p.short)}</th>`).join('')}
        <th class="py-2 px-3">Vekil Dağılımı</th>
      </tr>
    `;
  }

  const rows = PROVINCES.filter((prov) => {
    const res = sim.provinceResults[prov.id];
    if (q && !normalizeTrName(prov.name).includes(q) && !prov.plate.includes(q)) return false;
    if (filter === 'flipped' && !res.flipped) return false;
    if (filter === 'mb' && (!res.mbAssignments || res.mbAssignments.length === 0)) return false;
    if (
      filter !== 'all' &&
      filter !== 'flipped' &&
      filter !== 'mb' &&
      prov.region !== filter
    ) {
      return false;
    }
    return true;
  });

  if (rows.length === 0) {
    tbody.innerHTML = `<tr><td colspan="9" class="py-6 text-center text-slate-400">Filtreye uygun il bulunamadı.</td></tr>`;
    return;
  }

  tbody.innerHTML = rows
    .map((prov) => {
      const res = sim.provinceResults[prov.id];
      const winP = PARTY_MAP[res.winnerId];
      const isSelected = prov.id === state.selectedProvinceId;

      const seatsSummary = getActiveParties().filter((p) => (res.seats[p.id] || 0) > 0)
        .sort((a, b) => res.seats[b.id] - res.seats[a.id])
        .map(
          (p) => `
            <span class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-800 border border-slate-200">
              <span class="w-1.5 h-1.5 rounded-full" style="background:${p.color}"></span>
              ${p.short}:${res.seats[p.id]}
            </span>
          `
        )
        .join(' ');

      return `
        <tr
          data-table-prov="${prov.id}"
          class="cursor-pointer transition ${isSelected ? 'bg-slate-900/5 font-semibold' : 'hover:bg-slate-50'}"
        >
          <td class="py-2 px-3 whitespace-nowrap">
            <span class="font-mono text-[10.5px] text-slate-400 mr-1">${prov.plate}</span>
            <span class="font-bold text-slate-900">${prov.name}</span>
            ${res.flipped ? '<span class="ml-1 text-[9.5px] px-1 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">Değişti</span>' : ''}
          </td>
          <td class="py-2 px-2 text-center font-bold text-slate-700">${prov.mv}</td>
          <td class="py-2 px-2 whitespace-nowrap">
            <span class="inline-flex items-center gap-1 font-bold text-slate-900">
              <span class="w-2 h-2 rounded-full" style="background:${winP.color}"></span>
              ${winP.short}
            </span>
          </td>
          ${top5Cols.map((p) => `<td class="py-2 px-2 text-right">${(res.simVotes[p.id] || 0).toFixed(1)}</td>`).join('')}
          <td class="py-2 px-3">
            <div class="flex flex-wrap gap-1">${seatsSummary}</div>
          </td>
        </tr>
      `;
    })
    .join('');

  tbody.querySelectorAll('[data-table-prov]').forEach((tr) => {
    tr.addEventListener('click', () => {
      const pid = Number(tr.getAttribute('data-table-prov'));
      selectProvince(pid, null, true);
      document.getElementById('mapContainer')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  });
}


/*************************************************************************
 * 12B. SEÇİLİ İL · İLÇE SONUÇLARI KARŞILAŞTIRMA TABLOSU (ALT BÖLME)
 *************************************************************************/
function renderDistrictDemoPanel() {
  const card = document.getElementById('provinceDistrictCard');
  const detailToggleBtn = document.getElementById('toggleDistrictPanelFromDetailBtn');
  const topToggleChk = document.getElementById('showProvinceDistrictPanelToggle');
  const sim = state.sim;
  if (!card || !sim) return;

  if (topToggleChk) topToggleChk.checked = state.showProvinceDistrictPanel;
  if (detailToggleBtn) {
    detailToggleBtn.textContent = state.showProvinceDistrictPanel
      ? '📊 İlçe Tablosunu Gizle'
      : '📊 İlçe Tablosunu Göster';
  }

  if (!state.showProvinceDistrictPanel) {
    card.classList.add('hidden');
    return;
  }

  const pid = Number(state.selectedProvinceId);
  const provObj = PROVINCE_MAP[pid];
  const distSim = sim.districtDemos ? sim.districtDemos[pid] : null;
  if (!distSim) {
    card.classList.remove('hidden');
    const statsEl = document.getElementById('districtDemoStatsBar');
    if (statsEl) {
      statsEl.innerHTML = `<span class="text-rose-700 font-bold">Uyarı: js/turkey-districts-data.js yüklenemedi. Sayfayı Ctrl+F5 ile yenileyin.</span>`;
    }
    return;
  }

  card.classList.remove('hidden');

  const regList = typeof getProvinceElectoralRegions === 'function' ? getProvinceElectoralRegions(pid) : null;
  const hasRegions = Boolean(regList && regList.length > 1);
  const selRegObj =
    state.selectedRegionId && typeof ELECTORAL_REGION_BY_ID !== 'undefined' && ELECTORAL_REGION_BY_ID[state.selectedRegionId]?.provId === pid
      ? ELECTORAL_REGION_BY_ID[state.selectedRegionId]
      : null;
  const selRegDistSet = selRegObj ? new Set(selRegObj.districtIds) : null;

  // Başlık ve Veri Kaynağı Rozeti
  const titleEl = document.getElementById('provinceDistrictCardTitle');
  if (titleEl) {
    titleEl.textContent = `${provObj ? provObj.plate + ' ' : ''}${distSim.provName} İlçe Sonuçları Tablosu (${distSim.districts.length} İlçe${selRegObj ? ` · ${selRegObj.shortName} Vurgulu` : ''})`;
  }

  const sourceBadge = document.getElementById('provinceDistrictSourceBadge');
  const noticeBar = document.getElementById('districtDataNoticeBar');
  const noticeText = document.getElementById('districtDataNoticeText');
  if (distSim.isPlaceholder) {
    card.className = 'bg-white rounded-2xl border-2 border-indigo-200/90 p-4 shadow-xs space-y-3';
    if (sourceBadge) {
      sourceBadge.textContent = 'YER TUTUCU · İL ORT.';
      sourceBadge.className =
        'text-[10px] font-black uppercase tracking-wide px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-300';
    }
    if (noticeBar) {
      noticeBar.className =
        'px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-700 flex flex-wrap items-center justify-between gap-2';
    }
    if (noticeText) {
      noticeText.innerHTML = `<strong>Yer Tutucu Veri:</strong> ${escapeHtml(distSim.provName)} için 2023 ilçe sonuçları henüz yüklenmediğinden başlangıçta il ortalaması kullanılıyor. <strong>İlçe Belirsizliği (0–100)</strong> ile ilçe farklarını test edebilir veya sağdan 2023 CSV/JSON yükleyebilirsiniz.`;
    }
  } else {
    card.className = 'bg-white rounded-2xl border-2 border-amber-300/90 p-4 shadow-xs space-y-3';
    if (sourceBadge) {
      sourceBadge.textContent = '2023 GERÇEK VERİ';
      sourceBadge.className =
        'text-[10px] font-black uppercase tracking-wide px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300';
    }
    if (noticeBar) {
      noticeBar.className =
        'px-3 py-2 rounded-xl bg-emerald-50/60 border border-emerald-200 text-[11px] text-emerald-950 flex flex-wrap items-center justify-between gap-2';
    }
    if (noticeText) {
      noticeText.innerHTML = `<strong>2023 Gerçek İlçe Verisi Aktif:</strong> ${escapeHtml(distSim.provName)} ilinin ${distSim.districts.length} ilçesi 14 Mayıs 2023 ilçe baz verileriyle hesaplanıyor. Diğer iller için de CSV/JSON yükleyebilirsiniz.`;
    }
  }

  const activePresData = state.electionView === 'presidential' ? getActivePresData() : null;
  const isPresDistView = Boolean(activePresData?.districtDemos?.[pid]);

  if (isPresDistView) {
    const presSim = activePresData;
    const roundLbl = presSim.isRunoff ? '2. Tur' : '1. Tur';
    const pDistSim = presSim.districtDemos[pid];

    if (titleEl) {
      titleEl.textContent = `${provObj ? provObj.plate + ' ' : ''}${distSim.provName} · Cumhurbaşkanlığı ${roundLbl} İlçe Tablosu (${distSim.districts.length} İlçe)`;
    }

    const ipfDesc = presSim.isRunoff
      ? '2. Tur Düz Oransal Dağıtım (İl CB 2. Tur Sonucuna Doğal Uyumlu ✓)'
      : pDistSim.isPlaceholder && pDistSim.districtUncertainty === 0
        ? 'İl CB Sonucuna Birebir Eşit (İlçe Belirsizliği: 0)'
        : `İl CB Uyumlama (IPF): ${pDistSim.ipfIterations} adım (maks hata %${pDistSim.ipfMaxErrPct.toFixed(3)})`;

    const winHtml = presSim.candidates
      .filter((c) => (pDistSim.districtWinnersCount[c.id] || 0) > 0)
      .sort((a, b) => (pDistSim.districtWinnersCount[b.id] || 0) - (pDistSim.districtWinnersCount[a.id] || 0))
      .map(
        (c) => `
          <span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white border border-violet-200 font-bold text-slate-800">
            <span class="w-2 h-2 rounded-full" style="background:${c.color}"></span>
            <span>${escapeHtml(c.name)}: ${pDistSim.districtWinnersCount[c.id]}</span>
          </span>
        `
      )
      .join('');

    document.getElementById('districtDemoStatsBar').innerHTML = `
      <div class="flex flex-wrap items-center gap-1.5">
        <span class="font-bold text-violet-950">İlçe CB Birincilikleri:</span>
        ${winHtml}
      </div>
      <span class="font-semibold text-violet-900">${ipfDesc}</span>
    `;

    const dHead = document.getElementById('provinceDistrictsTableHead');
    if (dHead) {
      const cCols = presSim.candidates
        .map((c) => `<th class="py-1.5 px-2 text-right whitespace-nowrap">${escapeHtml(c.name)}</th>`)
        .join('');
      dHead.innerHTML = `
        <tr>
          <th class="py-1.5 px-2.5">İlçe</th>
          ${hasRegions ? '<th class="py-1.5 px-2">Bölge</th>' : ''}
          <th class="py-1.5 px-2 text-right">Geçerli Oy</th>
          <th class="py-1.5 px-2">1. Aday</th>
          ${cCols}
        </tr>
      `;
    }

    const tbody = document.getElementById('provinceDistrictsTableBody');
    const sortedDistricts = pDistSim.districts
      .slice()
      .sort((a, b) => {
        if (selRegDistSet) {
          const inA = selRegDistSet.has(a.id) ? 0 : 1;
          const inB = selRegDistSet.has(b.id) ? 0 : 1;
          if (inA !== inB) return inA - inB;
        }
        return (b.votes - a.votes) || a.name.localeCompare(b.name, 'tr-TR');
      });

    const rowsHtml = sortedDistricts
      .map((dist) => {
        const r = pDistSim.districtResults[dist.id];
        const winC = presSim.candById[r.winnerId];
        const isSelected = dist.id === state.selectedDistrictId;
        const inReg = !selRegDistSet || selRegDistSet.has(dist.id);
        const regInfo = hasRegions ? DISTRICT_TO_ELECTORAL_REGION?.[dist.id] : null;
        const vals = presSim.candidates
          .map((c) => `<td class="py-1.5 px-2 text-right ${c.id === r.winnerId ? 'font-bold text-slate-950' : ''}">${(r.simVotes[c.id] || 0).toFixed(1)}</td>`)
          .join('');
        return `
          <tr
            data-dist-row="${dist.id}"
            class="cursor-pointer transition ${
              isSelected
                ? 'bg-violet-100/90 font-semibold'
                : !inReg
                  ? 'opacity-45 hover:opacity-100 hover:bg-slate-50'
                  : selRegDistSet
                    ? 'bg-indigo-50/35 hover:bg-indigo-50/70'
                    : 'hover:bg-slate-50'
            }"
          >
            <td class="py-1.5 px-2.5 whitespace-nowrap font-bold text-slate-900">${escapeHtml(dist.name)}</td>
            ${hasRegions ? `<td class="py-1.5 px-2 whitespace-nowrap"><span class="px-1.5 py-0.5 rounded text-[9.5px] font-bold bg-indigo-50 text-indigo-800 border border-indigo-200">${regInfo ? escapeHtml(regInfo.shortName) : '—'}</span></td>` : ''}
            <td class="py-1.5 px-2 text-right text-slate-500">${dist.votes.toLocaleString('tr-TR')}</td>
            <td class="py-1.5 px-2 whitespace-nowrap">
              <span class="inline-flex items-center gap-1 font-bold text-slate-900">
                <span class="w-2 h-2 rounded-full" style="background:${winC.color}"></span>
                ${escapeHtml(winC.name)}
              </span>
            </td>
            ${vals}
          </tr>
        `;
      })
      .join('');

    const chk = pDistSim.weightedProvinceCheck;
    const pt = pDistSim.provTargetVotes;
    const chkCols = presSim.candidates
      .map((c) => `<td class="py-1.5 px-2 text-right">${(chk[c.id] || 0).toFixed(2)}</td>`)
      .join('');
    const ptCols = presSim.candidates
      .map((c) => `<td class="py-1 px-2 text-right">${(pt[c.id] || 0).toFixed(2)}</td>`)
      .join('');

    tbody.innerHTML =
      rowsHtml +
      `
      <tr class="bg-slate-100/90 font-bold text-slate-900 border-t-2 border-slate-300">
        <td class="py-1.5 px-2.5" ${hasRegions ? 'colspan="2"' : ''}>${pDistSim.districts.length} İlçe CB Ort. (IPF)</td>
        <td class="py-1.5 px-2 text-right">${pDistSim.totalVotes.toLocaleString('tr-TR')}</td>
        <td class="py-1.5 px-2 text-[10px] text-emerald-700">İl CB Uyumlu ✓</td>
        ${chkCols}
      </tr>
      <tr class="bg-violet-50/50 text-[10.5px] font-semibold text-violet-950">
        <td class="py-1 px-2.5" colspan="${hasRegions ? 4 : 3}">${escapeHtml(pDistSim.provName)} İl CB Hedefi (Referans)</td>
        ${ptCols}
      </tr>
      `;

    tbody.querySelectorAll('[data-dist-row]').forEach((tr) => {
      tr.addEventListener('click', () => selectDistrict(tr.getAttribute('data-dist-row')));
    });
    return;
  }

  // Milletvekili görünümü ilçe tablosu başlıkları (en yüksek oy alan 6 aktif parti dinamik)
  const top6DistCols = getActiveParties()
    .filter((p) => p.id !== 'diger')
    .sort((a, b) => (distSim.provTargetVotes?.[b.id] || 0) - (distSim.provTargetVotes?.[a.id] || 0))
    .slice(0, 6);

  const distHeadRestore = document.getElementById('provinceDistrictsTableHead');
  if (distHeadRestore) {
    distHeadRestore.innerHTML = `
      <tr>
        <th class="py-1.5 px-2.5">İlçe</th>
        ${hasRegions ? '<th class="py-1.5 px-2">Bölge</th>' : ''}
        <th class="py-1.5 px-2 text-right">Geçerli Oy</th>
        <th class="py-1.5 px-2">1. Parti</th>
        ${top6DistCols.map((p) => `<th class="py-1.5 px-2 text-right">${escapeHtml(p.short)}</th>`).join('')}
      </tr>
    `;
  }

  // Özet istatistik şeridi
  const ipfDesc = distSim.isPlaceholder && distSim.districtUncertainty === 0
    ? 'İl Ortalamasına Birebir Eşit (İlçe Belirsizliği: 0)'
    : distSim.hasMultiMemberVoteGroup
      ? `2 Aşamalı IPF: ${distSim.ipfStage1Iterations}+${distSim.ipfStage2Iterations} adım (maks hata %${distSim.ipfMaxErrPct.toFixed(3)})`
      : `İl Uyumlama (IPF): ${distSim.ipfIterations} adım (maks hata %${distSim.ipfMaxErrPct.toFixed(3)})`;

  const winnersHtml = getActiveParties().filter((p) => (distSim.districtWinnersCount[p.id] || 0) > 0)
    .sort((a, b) => distSim.districtWinnersCount[b.id] - distSim.districtWinnersCount[a.id])
    .map(
      (p) => `
        <span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white border border-amber-200 font-bold text-slate-800">
          <span class="w-2 h-2 rounded-full" style="background:${p.color}"></span>
          <span>${p.short}: ${distSim.districtWinnersCount[p.id]}</span>
        </span>
      `
    )
    .join('');

  document.getElementById('districtDemoStatsBar').innerHTML = `
    <div class="flex flex-wrap items-center gap-1.5">
      <span class="font-bold text-amber-950">İlçe Birincilikleri:</span>
      ${winnersHtml}
      <span class="text-amber-300">|</span>
      <span>El Değiştiren: <strong>${distSim.flippedDistricts.length} / ${distSim.districts.length}</strong></span>
    </div>
    <span class="font-semibold text-amber-900">${ipfDesc}</span>
  `;

  // İlçeler karşılaştırma tablosu + İl Uyumlama doğrulama satırı
  const tbody = document.getElementById('provinceDistrictsTableBody');
  const sortedDistricts = distSim.districts
    .slice()
    .sort((a, b) => {
      if (selRegDistSet) {
        const inA = selRegDistSet.has(a.id) ? 0 : 1;
        const inB = selRegDistSet.has(b.id) ? 0 : 1;
        if (inA !== inB) return inA - inB;
      }
      return (b.votes - a.votes) || a.name.localeCompare(b.name, 'tr-TR');
    });

  const rowsHtml = sortedDistricts
    .map((dist) => {
      const r = distSim.districtResults[dist.id];
      const winP = PARTY_MAP[r.winnerId];
      const isSelected = dist.id === state.selectedDistrictId;
      const inReg = !selRegDistSet || selRegDistSet.has(dist.id);
      const regInfo = hasRegions ? DISTRICT_TO_ELECTORAL_REGION?.[dist.id] : null;
      return `
        <tr
          data-dist-row="${dist.id}"
          class="cursor-pointer transition ${
            isSelected
              ? 'bg-amber-100/90 font-semibold'
              : !inReg
                ? 'opacity-45 hover:opacity-100 hover:bg-slate-50'
                : selRegDistSet
                  ? 'bg-indigo-50/35 hover:bg-indigo-50/70'
                  : 'hover:bg-slate-50'
          }"
        >
          <td class="py-1.5 px-2.5 whitespace-nowrap">
            <span class="font-bold text-slate-900">${escapeHtml(dist.name)}</span>
            ${r.flipped ? '<span class="ml-1 text-[9px] px-1 py-0.2 rounded bg-emerald-100 text-emerald-800 font-bold">Değişti</span>' : ''}
          </td>
          ${hasRegions ? `<td class="py-1.5 px-2 whitespace-nowrap"><span class="px-1.5 py-0.5 rounded text-[9.5px] font-bold bg-indigo-50 text-indigo-800 border border-indigo-200">${regInfo ? escapeHtml(regInfo.shortName) : '—'}</span></td>` : ''}
          <td class="py-1.5 px-2 text-right text-slate-500">${dist.votes.toLocaleString('tr-TR')}</td>
          <td class="py-1.5 px-2 whitespace-nowrap">
            <span class="inline-flex items-center gap-1 font-bold text-slate-900">
              <span class="w-2 h-2 rounded-full" style="background:${winP.color}"></span>
              ${winP.short}
            </span>
          </td>
          ${top6DistCols.map((p) => `<td class="py-1.5 px-2 text-right">${(r.simVotes[p.id] || 0).toFixed(1)}</td>`).join('')}
        </tr>
      `;
    })
    .join('');

  const chk = distSim.weightedProvinceCheck;
  const pt = distSim.provTargetVotes;
  const footerHtml = `
    <tr class="bg-slate-100/90 font-bold text-slate-900 border-t-2 border-slate-300">
      <td class="py-1.5 px-2.5" ${hasRegions ? 'colspan="2"' : ''}>${distSim.districts.length} İlçe Ort. (IPF)</td>
      <td class="py-1.5 px-2 text-right">${distSim.totalVotes.toLocaleString('tr-TR')}</td>
      <td class="py-1.5 px-2 text-[10px] text-emerald-700">İl Uyumlu ✓</td>
      ${top6DistCols.map((p) => `<td class="py-1.5 px-2 text-right">${(chk[p.id] || 0).toFixed(2)}</td>`).join('')}
    </tr>
    <tr class="bg-amber-50/50 text-[10.5px] font-semibold text-amber-950">
      <td class="py-1 px-2.5" colspan="${hasRegions ? 4 : 3}">${escapeHtml(distSim.provName)} İl Hedefi (Referans)</td>
      ${top6DistCols.map((p) => `<td class="py-1 px-2 text-right">${(pt[p.id] || 0).toFixed(2)}</td>`).join('')}
    </tr>
  `;

  tbody.innerHTML = rowsHtml + footerHtml;

  tbody.querySelectorAll('[data-dist-row]').forEach((tr) => {
    tr.addEventListener('click', () => {
      selectDistrict(tr.getAttribute('data-dist-row'));
    });
  });
}
