'use strict';

/*************************************************************************
 * 6C. CUMHURBAŞKANLIĞI SEÇİMİ ŞABLONLARI VE HESAPLAMA MOTORU
 * - Aday tanımları (ana parti veya partisiz, özelleştirilebilir renk)
 * - Direkt / Dolaylı (ittifak öncelikli) parti -> aday ataması
 * - Ulusal düz taban dağıtımı -> aday ülke geneli hedefleri
 * - İl & ilçe bazlı katsayılı (V_r,q / N_q) olasılık/oran dönüşümü,
 *   partisiz adayda düz oran, kendi adayında min %10 taban koruması
 * - İl oylarının ulusal hedeflere, ilçe oylarının il sonuçlarına IPF
 *   (RAS) ile tam dengelenmesi
 *************************************************************************/
const PRESIDENTIAL_COLOR_PALETTE = [
  '#F59E0B',
  '#E11D48',
  '#7E22CE',
  '#0EA5E9',
  '#059669',
  '#334155',
  '#EA580C',
  '#4F46E5',
];

const PRESIDENTIAL_PRESETS = {
  preset2023: {
    label: '2023 CB (3 Aday)',
    candidates: [
      { id: 'cand_1', name: 'Cumhur Adayı', color: '#F59E0B', directPartyId: 'akp' },
      { id: 'cand_2', name: 'Millet Adayı', color: '#E11D48', directPartyId: 'chp' },
      { id: 'cand_3', name: 'ATA / 3. Aday', color: '#334155', directPartyId: 'zp' },
    ],
    transfers: {
      akp:   { cand_1: 96, cand_2: 2,  cand_3: 2 },
      chp:   { cand_1: 2,  cand_2: 95, cand_3: 3 },
      mhp:   { cand_1: 86, cand_2: 4,  cand_3: 10 },
      iyi:   { cand_1: 6,  cand_2: 78, cand_3: 16 },
      dem:   { cand_1: 4,  cand_2: 94, cand_3: 2 },
      yrp:   { cand_1: 88, cand_2: 5,  cand_3: 7 },
      zp:    { cand_1: 12, cand_2: 18, cand_3: 70 },
      tip:   { cand_1: 1,  cand_2: 96, cand_3: 3 },
      bbp:   { cand_1: 86, cand_2: 4,  cand_3: 10 },
      diger: { cand_1: 40, cand_2: 40, cand_3: 20 },
    },
  },
  presetFourWay: {
    label: '4 Adaylı (DEM + Partisiz)',
    candidates: [
      { id: 'cand_1', name: 'AKP Adayı', color: '#F59E0B', directPartyId: 'akp' },
      { id: 'cand_2', name: 'YEP Adayı', color: '#E11D48', directPartyId: 'chp' },
      { id: 'cand_3', name: 'DEM Adayı', color: '#7E22CE', directPartyId: 'dem' },
      { id: 'cand_4', name: 'Bağımsız Aday', color: '#0EA5E9', directPartyId: null },
    ],
    transfers: {
      akp:   { cand_1: 92, cand_2: 3,  cand_3: 1,  cand_4: 4 },
      chp:   { cand_1: 2,  cand_2: 92, cand_3: 2,  cand_4: 4 },
      mhp:   { cand_1: 82, cand_2: 4,  cand_3: 0,  cand_4: 14 },
      iyi:   { cand_1: 8,  cand_2: 68, cand_3: 0,  cand_4: 24 },
      dem:   { cand_1: 5,  cand_2: 40, cand_3: 50, cand_4: 5 },
      yrp:   { cand_1: 78, cand_2: 6,  cand_3: 1,  cand_4: 15 },
      zp:    { cand_1: 10, cand_2: 20, cand_3: 0,  cand_4: 70 },
      tip:   { cand_1: 1,  cand_2: 80, cand_3: 15, cand_4: 4 },
      bbp:   { cand_1: 80, cand_2: 5,  cand_3: 0,  cand_4: 15 },
      diger: { cand_1: 30, cand_2: 35, cand_3: 5,  cand_4: 30 },
    },
  },
  presetRunoff: {
    label: '2. Tur (2 Aday)',
    candidates: [
      { id: 'cand_1', name: '1. Aday (AKP)', color: '#F59E0B', directPartyId: 'akp' },
      { id: 'cand_2', name: '2. Aday (YEP)', color: '#E11D48', directPartyId: 'chp' },
    ],
    transfers: {
      akp:   { cand_1: 97, cand_2: 3 },
      chp:   { cand_1: 3,  cand_2: 97 },
      mhp:   { cand_1: 92, cand_2: 8 },
      iyi:   { cand_1: 14, cand_2: 86 },
      dem:   { cand_1: 6,  cand_2: 94 },
      yrp:   { cand_1: 90, cand_2: 10 },
      zp:    { cand_1: 45, cand_2: 55 },
      tip:   { cand_1: 2,  cand_2: 98 },
      bbp:   { cand_1: 90, cand_2: 10 },
      diger: { cand_1: 50, cand_2: 50 },
    },
  },
};

function clonePresidentialPreset(presetKey, activeIdSet = null) {
  const src = PRESIDENTIAL_PRESETS[presetKey] || PRESIDENTIAL_PRESETS.preset2023;
  let candidates = src.candidates.map((c) => ({ ...c }));

  if (activeIdSet) {
    const validCands = candidates.filter((c) => !c.directPartyId || activeIdSet.has(c.directPartyId));
    if (validCands.length >= 2) {
      candidates = validCands;
    } else {
      candidates = candidates.map((c) =>
        c.directPartyId && !activeIdSet.has(c.directPartyId) ? { ...c, directPartyId: null } : c
      );
    }
  }

  const transfers = {};
  const firstId = candidates[0]?.id || null;
  for (const p of PARTIES) {
    transfers[p.id] = {};
    const row = src.transfers[p.id] || src.transfers.diger || {};
    let rowSum = 0;
    for (const c of candidates) {
      const val = Number(row[c.id]) || 0;
      transfers[p.id][c.id] = val;
      rowSum += val;
    }
    if (rowSum <= 1e-9 && firstId) {
      transfers[p.id][firstId] = 100;
    }
  }
  return {
    candidates,
    transfers,
    nextCandSeq: candidates.length + 1,
  };
}

/**
 * Her parti için aday dağıtım satırını %100'e normalize eder.
 * Satır toplamı 0 ise ilk adaya %100 verir (sıfır bölünmesini engeller).
 */
function getNormalizedPartyTransfers(candidates, rawTransfers, activePartiesInput = null) {
  const activeParties = activePartiesInput || (typeof getActiveParties === 'function' ? getActiveParties() : PARTIES);
  const norm = {};
  const rowSums = {};
  const firstId = candidates[0]?.id || null;

  for (const p of activeParties) {
    const rawRow = rawTransfers?.[p.id] || {};
    let sum = 0;
    for (const c of candidates) {
      sum += Math.max(0, Number(rawRow[c.id]) || 0);
    }
    rowSums[p.id] = sum;
    norm[p.id] = {};
    if (sum > 1e-9) {
      for (const c of candidates) {
        norm[p.id][c.id] = (Math.max(0, Number(rawRow[c.id]) || 0) / sum) * 100;
      }
    } else {
      // Satır tamamen sıfırsa: direkt adayı varsa ona, yoksa ilk adaya %100
      const directC = candidates.find((c) => c.directPartyId === p.id);
      const fallbackId = directC ? directC.id : firstId;
      for (const c of candidates) {
        norm[p.id][c.id] = c.id === fallbackId ? 100 : 0;
      }
    }
  }

  return { norm, rowSums };
}

/**
 * Her parti için TEK bir aday belirler (Direkt veya Dolaylı):
 * 1) Adaya direkt parti atanmışsa -> Direkt Aday
 * 2) Aksi halde parti bir ittifaktaysa ve ittifak ortaklarından en az birinin
 *    direkt adayı varsa -> o ittifak ortaklarının direkt adayları içinde
 *    partinin en çok oy verdiği aday (İttifak Öncelikli Dolaylı Aday)
 * 3) Aksi halde tüm adaylar içinde partinin en çok oy verdiği aday (Dolaylı Aday)
 */
function resolvePartyCandidateAssignments(candidates, normTransfers, alliances, weightedNational, activePartiesInput = null) {
  const activeParties = activePartiesInput || (typeof getActiveParties === 'function' ? getActiveParties() : PARTIES);
  const activeSet = new Set(activeParties.map((p) => p.id));
  const directByParty = {};
  for (const c of candidates) {
    if (c.directPartyId && PARTY_MAP[c.directPartyId] && activeSet.has(c.directPartyId) && !directByParty[c.directPartyId]) {
      directByParty[c.directPartyId] = c;
    }
  }

  // Parti -> İttifak haritası
  const partyToAlliance = {};
  for (const all of alliances || []) {
    const cleanMembers = (all.members || []).filter((m) => m !== 'diger' && PARTY_MAP[m] && activeSet.has(m));
    if (cleanMembers.length === 0) continue;
    for (const m of cleanMembers) {
      if (!partyToAlliance[m]) {
        partyToAlliance[m] = { id: all.id, name: all.name, color: all.color, members: cleanMembers };
      }
    }
  }

  const partyAssignment = {};
  const candidateIndirectParties = Object.fromEntries(candidates.map((c) => [c.id, []]));

  for (const p of activeParties) {
    // 1) Direkt aday kontrolü
    if (directByParty[p.id]) {
      const dc = directByParty[p.id];
      partyAssignment[p.id] = {
        partyId: p.id,
        candId: dc.id,
        type: 'direct',
        viaAlliance: false,
        allianceName: null,
      };
      continue;
    }

    const row = normTransfers[p.id] || {};
    const allObj = partyToAlliance[p.id];
    let chosen = null;
    let viaAlliance = false;

    // 2) Öncelik: İttifak ortağı olan partilerin direkt adayları
    if (allObj) {
      const partnerDirectCandidates = [];
      for (const m of allObj.members) {
        if (m !== p.id && directByParty[m]) {
          partnerDirectCandidates.push(directByParty[m]);
        }
      }
      if (partnerDirectCandidates.length > 0) {
        partnerDirectCandidates.sort((a, b) => {
          const diffW = (row[b.id] || 0) - (row[a.id] || 0);
          if (Math.abs(diffW) > 1e-9) return diffW;
          const na = weightedNational?.[a.directPartyId] || 0;
          const nb = weightedNational?.[b.directPartyId] || 0;
          if (Math.abs(nb - na) > 1e-9) return nb - na;
          return candidates.indexOf(a) - candidates.indexOf(b);
        });
        chosen = partnerDirectCandidates[0];
        viaAlliance = true;
      }
    }

    // 3) Genel dolaylı atama: Partinin en çok oy verdiği aday
    if (!chosen && candidates.length > 0) {
      const rankedCands = candidates.slice().sort((a, b) => {
        const diffW = (row[b.id] || 0) - (row[a.id] || 0);
        if (Math.abs(diffW) > 1e-9) return diffW;
        return candidates.indexOf(a) - candidates.indexOf(b);
      });
      chosen = rankedCands[0];
    }

    if (chosen) {
      partyAssignment[p.id] = {
        partyId: p.id,
        candId: chosen.id,
        type: 'indirect',
        viaAlliance,
        allianceName: viaAlliance && allObj ? allObj.name : null,
      };
      candidateIndirectParties[chosen.id].push(p.id);
    }
  }

  return { partyAssignment, candidateIndirectParties, directByParty };
}

/**
 * Tek bir bölge (il veya ilçe) için ham CB oy dağılımını hesaplar:
 * - Her kaynak parti p için:
 *   - Kendi adayı h = partyAssignment[p].candId (direkt veya dolaylı)
 *   - Diğer her aday c != h:
 *     - c.directPartyId == null (partisiz; başka bir partinin dolaylı adayı olsa bile burada partisiz sayılır):
 *       oran = w_{p->c} (düz oran)
 *     - c.directPartyId == q (direkt partili aday):
 *       k_p = V_{r,p} / N_p, k_q = V_{r,q} / N_q
 *       a = k_q * w, b = k_p * (100 - w), oran = 100 * a / (a + b)
 *   - Kendi adayında kalan pay = 100 - sum_{c != h} oran_c
 *   - Minimum taban koruması: minHome = w_{p->h} / 10
 *     Eğer kalan < minHome ise: kendi adayı = minHome sabitlenir,
 *     diğer adaylara dağıtılan paylar toplamları (100 - minHome) olacak şekilde orantılı dengelenir.
 */
function computeRawPresidentialRegion(
  regionPartyVotes,
  nationalPartyVotes,
  candidates,
  normTransfers,
  partyAssignment,
  includeProof = false,
  activePartiesInput = null
) {
  const activeParties = activePartiesInput || (typeof getActiveParties === 'function' ? getActiveParties() : PARTIES);
  const activeSet = new Set(activeParties.map((p) => p.id));
  const candTotals = Object.fromEntries(candidates.map((c) => [c.id, 0]));
  const partyProofs = includeProof ? [] : null;

  // Bölgedeki her partinin katsayısı k_{r,p} = V_{r,p} / N_p
  const ratios = {};
  for (const p of activeParties) {
    const nat = nationalPartyVotes[p.id] || 0;
    const loc = regionPartyVotes[p.id] || 0;
    ratios[p.id] = nat > 1e-9 ? loc / nat : 1;
  }

  for (const p of activeParties) {
    const locVote = regionPartyVotes[p.id] || 0;
    const assign = partyAssignment[p.id];
    if (!assign) continue;
    const homeCandId = assign.candId;
    const wRow = normTransfers[p.id] || {};
    const kSrc = ratios[p.id];

    const rawShares = {};
    let outSum = 0;

    for (const c of candidates) {
      if (c.id === homeCandId) continue;
      const w = wRow[c.id] || 0;
      if (w <= 1e-9) {
        rawShares[c.id] = 0;
        continue;
      }
      if (!c.directPartyId || !PARTY_MAP[c.directPartyId] || !activeSet.has(c.directPartyId)) {
        // Partisiz aday -> düz girilmiş oran
        rawShares[c.id] = w;
      } else {
        const kTgt = ratios[c.directPartyId];
        const a = kTgt * w;
        const b = kSrc * (100 - w);
        rawShares[c.id] = a + b > 1e-12 ? (a / (a + b)) * 100 : w;
      }
      outSum += rawShares[c.id];
    }

    const wHome = wRow[homeCandId] || 0;
    const minHome = wHome / 10;
    const remHome = 100 - outSum;
    let floorTriggered = false;
    const finalShares = {};

    if (remHome < minHome - 1e-12) {
      floorTriggered = true;
      finalShares[homeCandId] = minHome;
      const budget = Math.max(0, 100 - minHome);
      for (const c of candidates) {
        if (c.id === homeCandId) continue;
        finalShares[c.id] = outSum > 1e-12 ? rawShares[c.id] * (budget / outSum) : 0;
      }
    } else {
      finalShares[homeCandId] = Math.max(0, remHome);
      for (const c of candidates) {
        if (c.id === homeCandId) continue;
        finalShares[c.id] = rawShares[c.id];
      }
    }

    const contributions = {};
    for (const c of candidates) {
      const pts = locVote * ((finalShares[c.id] || 0) / 100);
      candTotals[c.id] += pts;
      if (includeProof) contributions[c.id] = pts;
    }

    if (includeProof) {
      partyProofs.push({
        partyId: p.id,
        locVote,
        natVote: nationalPartyVotes[p.id] || 0,
        ratio: kSrc,
        homeCandId,
        assignType: assign.type,
        viaAlliance: assign.viaAlliance,
        allianceName: assign.allianceName,
        minHome,
        floorTriggered,
        rawOutSum: outSum,
        finalShares,
        contributions,
      });
    }
  }

  return { candTotals, partyProofs };
}

function runPresidentialSimulation(sim) {
  if (!sim || !state.presCandidates || state.presCandidates.length === 0) {
    return null;
  }

  const t0 = performance.now();
  const activeParties = typeof getActiveParties === 'function' ? getActiveParties() : PARTIES;
  const activeSet = new Set(activeParties.map((p) => p.id));
  for (const c of state.presCandidates) {
    if (c.directPartyId && !activeSet.has(c.directPartyId)) {
      c.directPartyId = null;
    }
  }
  const candidates = state.presCandidates;
  const candIds = candidates.map((c) => c.id);
  const candById = Object.fromEntries(candidates.map((c) => [c.id, c]));
  const natParty = sim.weightedNational;

  // 1) Normalize edilmiş parti -> aday dağılımları ve Direkt/Dolaylı atamalar
  const { norm: normTransfers, rowSums: transferRowSums } = getNormalizedPartyTransfers(
    candidates,
    state.presTransfers,
    activeParties
  );
  const { partyAssignment, candidateIndirectParties, directByParty } = resolvePartyCandidateAssignments(
    candidates,
    normTransfers,
    state.alliances,
    natParty,
    activeParties
  );

  // 2) Ülke geneli aday hedefleri (çıkan aktif parti oylarının düz dağıtımı)
  const nationalTargets = Object.fromEntries(candIds.map((id) => [id, 0]));
  const nationalBreakdownByCand = Object.fromEntries(candIds.map((id) => [id, {}]));
  for (const p of activeParties) {
    const np = natParty[p.id] || 0;
    for (const c of candidates) {
      const contrib = np * ((normTransfers[p.id][c.id] || 0) / 100);
      nationalTargets[c.id] += contrib;
      nationalBreakdownByCand[c.id][p.id] = contrib;
    }
  }

  // 3) 81 İl ham CB oy dağılımları
  const rawProvMatrix = {};
  const provProofs = {};
  for (const prov of PROVINCES) {
    const provRes = sim.provinceResults[prov.id];
    const { candTotals, partyProofs } = computeRawPresidentialRegion(
      provRes.simVotes,
      natParty,
      candidates,
      normTransfers,
      partyAssignment,
      true,
      activeParties
    );
    rawProvMatrix[prov.id] = candTotals;
    provProofs[prov.id] = partyProofs;
  }

  // 4) 81 İl CB oylarını önceden belirlenen ülke geneli CB hedeflerine IPF (RAS) ile dengele
  const provIpf = applyIPFMatrixForRegions(rawProvMatrix, PROVINCES, candIds, nationalTargets, null, 45, 0.001);
  const balancedProvMatrix = provIpf.result;

  const provinceResults = {};
  const provinceWinnersCount = Object.fromEntries(candIds.map((id) => [id, 0]));
  const weightedNatCheckSums = Object.fromEntries(candIds.map((id) => [id, 0]));
  let totalValidVotes = 0;

  for (const prov of PROVINCES) {
    const finalVotes = balancedProvMatrix[prov.id];
    const rawVotes = rawProvMatrix[prov.id];
    totalValidVotes += prov.votes;
    for (const cid of candIds) {
      weightedNatCheckSums[cid] += ((finalVotes[cid] || 0) / 100) * prov.votes;
    }

    const ranked = candidates
      .map((c) => ({
        id: c.id,
        val: finalVotes[c.id] || 0,
        rawVal: rawVotes[c.id] || 0,
        natVal: nationalTargets[c.id] || 0,
        diffNat: (finalVotes[c.id] || 0) - (nationalTargets[c.id] || 0),
      }))
      .sort((a, b) => b.val - a.val);

    const winnerId = ranked[0]?.id || candIds[0];
    provinceWinnersCount[winnerId] = (provinceWinnersCount[winnerId] || 0) + 1;

    provinceResults[prov.id] = {
      province: prov,
      simVotes: finalVotes,
      rawVotes,
      ranked,
      winnerId,
      partyProofs: provProofs[prov.id],
    };
  }

  const weightedNational = {};
  for (const cid of candIds) {
    weightedNational[cid] = totalValidVotes > 0 ? (weightedNatCheckSums[cid] / totalValidVotes) * 100 : 0;
  }

  const nationalRanked = candidates
    .map((c) => ({
      id: c.id,
      cand: c,
      targetPct: nationalTargets[c.id] || 0,
      pct: weightedNational[c.id] || 0,
      provinceWins: provinceWinnersCount[c.id] || 0,
      indirectParties: candidateIndirectParties[c.id] || [],
    }))
    .sort((a, b) => b.pct - a.pct);

  const top1 = nationalRanked[0] || null;
  const top2 = nationalRanked[1] || null;
  const firstRoundWinner = top1 && top1.pct > 50.0 ? top1 : null;

  // 5) 973 İlçe CB hesaplaması + İl CB sonucuna IPF ile dengeleme
  const districtResultsByProv = {};
  const nationalDistWinners = Object.fromEntries(candIds.map((id) => [id, 0]));
  let totalDistrictsCount = 0;

  if (sim.districtDemos) {
    for (const provKey of Object.keys(sim.districtDemos)) {
      const pid = Number(provKey);
      const dSim = sim.districtDemos[pid];
      const provPresVotes = provinceResults[pid]?.simVotes;
      if (!dSim || !provPresVotes) continue;

      const districts = dSim.districts || [];
      const isUniformFastPath = Boolean(dSim.isPlaceholder) && (dSim.districtUncertainty || 0) === 0;
      let balancedDistMatrix = {};
      let rawDistMatrix = {};
      let ipfIterations = 0;
      let ipfMaxErrPct = 0;

      if (isUniformFastPath) {
        for (const dist of districts) {
          rawDistMatrix[dist.id] = { ...provPresVotes };
          balancedDistMatrix[dist.id] = { ...provPresVotes };
        }
      } else {
        for (const dist of districts) {
          const dRes = dSim.districtResults[dist.id];
          const { candTotals } = computeRawPresidentialRegion(
            dRes.simVotes,
            natParty,
            candidates,
            normTransfers,
            partyAssignment,
            false,
            activeParties
          );
          rawDistMatrix[dist.id] = candTotals;
        }
        const dIpf = applyIPFMatrixForRegions(rawDistMatrix, districts, candIds, provPresVotes, null, 35, 0.002);
        balancedDistMatrix = dIpf.result;
        ipfIterations = dIpf.iterations;
        ipfMaxErrPct = dIpf.maxErrPct;
      }

      const distResults = {};
      const distWinnersCount = Object.fromEntries(candIds.map((id) => [id, 0]));
      const weightedProvSums = Object.fromEntries(candIds.map((id) => [id, 0]));
      let provDistVotesTotal = 0;

      for (const dist of districts) {
        const finalD = balancedDistMatrix[dist.id];
        const rawD = rawDistMatrix[dist.id];
        provDistVotesTotal += dist.votes;
        for (const cid of candIds) {
          weightedProvSums[cid] += ((finalD[cid] || 0) / 100) * dist.votes;
        }

        const ranked = candidates
          .map((c) => ({
            id: c.id,
            val: finalD[c.id] || 0,
            rawVal: rawD[c.id] || 0,
            provVal: provPresVotes[c.id] || 0,
            diffProv: (finalD[c.id] || 0) - (provPresVotes[c.id] || 0),
          }))
          .sort((a, b) => b.val - a.val);

        const winId = ranked[0]?.id || candIds[0];
        distWinnersCount[winId] = (distWinnersCount[winId] || 0) + 1;
        nationalDistWinners[winId] = (nationalDistWinners[winId] || 0) + 1;
        totalDistrictsCount += 1;

        distResults[dist.id] = {
          district: dist,
          simVotes: finalD,
          rawVotes: rawD,
          ranked,
          winnerId: winId,
        };
      }

      const weightedProvinceCheck = {};
      for (const cid of candIds) {
        weightedProvinceCheck[cid] =
          provDistVotesTotal > 0 ? (weightedProvSums[cid] / provDistVotesTotal) * 100 : 0;
      }

      districtResultsByProv[pid] = {
        provId: pid,
        provName: dSim.provName,
        isPlaceholder: dSim.isPlaceholder,
        viewBox: dSim.viewBox,
        defaultDistrictId: dSim.defaultDistrictId,
        districts,
        districtResults: distResults,
        districtWinnersCount: distWinnersCount,
        totalVotes: provDistVotesTotal,
        weightedProvinceCheck,
        provTargetVotes: provPresVotes,
        districtUncertainty: dSim.districtUncertainty || 0,
        ipfIterations,
        ipfMaxErrPct,
      };
    }
  }

  attachPresidentialRegions(provinceResults, districtResultsByProv, candidates, nationalTargets);

  const presResult = {
    isRunoff: false,
    candidates,
    candIds,
    candById,
    normTransfers,
    transferRowSums,
    partyAssignment,
    candidateIndirectParties,
    directByParty,
    nationalTargets,
    nationalBreakdownByCand,
    weightedNational,
    nationalRanked,
    top1,
    top2,
    firstRoundWinner,
    totalValidVotes,
    provinceResults,
    provinceWinnersCount,
    provIpfIterations: provIpf.iterations,
    provIpfMaxErrPct: provIpf.maxErrPct,
    districtDemos: districtResultsByProv,
    districtSummary: {
      totalDistricts: totalDistrictsCount,
      winnersCount: nationalDistWinners,
      realDataProvinces: sim.districtSummary?.realDataProvinces || 2,
      placeholderProvinces: sim.districtSummary?.placeholderProvinces || 79,
    },
    elapsedMs: performance.now() - t0,
  };
  presResult.runoff = computePresidentialRunoff(presResult);
  return presResult;
}


/*************************************************************************
 * 6D. CUMHURBAŞKANLIĞI 2. TUR HESAPLAMA MOTORU (DÜZ ORANSAL DAĞITIM)
 * - İlk turdaki 1. ve 2. adayı kapsar (1. turda %50 geçilse dahi hesaplanır)
 * - Parti oylarını değil, ilk turdaki aday oylarını düz oransal olarak
 *   ilk iki adaya dağıtır (Ülke, 81 İl ve 973 İlçe bazında)
 *************************************************************************/
function getRunoffCanonicalPair(idA, idB) {
  const sorted = [String(idA), String(idB)].sort();
  return {
    pairKey: `${sorted[0]}__${sorted[1]}`,
    firstId: sorted[0],
    secondId: sorted[1],
  };
}

function getRunoffShareToFinalistA(candId, finalistAId, finalistBId) {
  const { pairKey, firstId } = getRunoffCanonicalPair(finalistAId, finalistBId);
  const store = state.presRunoffShares?.[pairKey];
  let pctToFirst;
  if (store && store[candId] !== undefined && Number.isFinite(Number(store[candId]))) {
    pctToFirst = Math.max(0, Math.min(100, Number(store[candId])));
  } else if (candId === firstId) {
    pctToFirst = 100;
  } else if (candId === finalistAId || candId === finalistBId) {
    pctToFirst = 0;
  } else {
    pctToFirst = 50;
  }
  return finalistAId === firstId ? pctToFirst : 100 - pctToFirst;
}

function computePresidentialRunoff(presSim) {
  if (!presSim || !presSim.nationalRanked || presSim.nationalRanked.length < 2) {
    return null;
  }

  const top1 = presSim.nationalRanked[0];
  const top2 = presSim.nationalRanked[1];
  const candA = top1.cand;
  const candB = top2.cand;
  const idA = candA.id;
  const idB = candB.id;
  const { pairKey } = getRunoffCanonicalPair(idA, idB);

  const finalists = [candA, candB];
  const candIds = [idA, idB];
  const candById = { [idA]: candA, [idB]: candB };

  // İlk turdaki her aday için 2. tura düz oransal aktarım yüzdeleri
  const shareToA = {};
  const shareToB = {};
  const transfersList = [];
  let natRawA = 0;
  let natRawB = 0;

  for (const item of presSim.nationalRanked) {
    const cid = item.id;
    const sA = getRunoffShareToFinalistA(cid, idA, idB);
    const sB = 100 - sA;
    shareToA[cid] = sA;
    shareToB[cid] = sB;

    const r1Pct = item.pct || 0;
    const ptsToA = r1Pct * (sA / 100);
    const ptsToB = r1Pct * (sB / 100);
    natRawA += ptsToA;
    natRawB += ptsToB;

    transfersList.push({
      id: cid,
      cand: item.cand,
      r1Pct,
      isFinalist: cid === idA || cid === idB,
      finalistSlot: cid === idA ? 1 : cid === idB ? 2 : 0,
      shareA: sA,
      shareB: sB,
      ptsToA,
      ptsToB,
    });
  }

  const natSum = natRawA + natRawB;
  const natA = natSum > 1e-9 ? (natRawA / natSum) * 100 : 50;
  const natB = 100 - natA;
  const nationalTargets = { [idA]: natA, [idB]: natB };

  // 81 İl 2. Tur sonuçları (düz oransal dağıtım)
  const provinceResults = {};
  const provinceWinnersCount = { [idA]: 0, [idB]: 0 };
  let wSumA = 0;
  let wSumB = 0;
  let totalValidVotes = 0;

  for (const prov of PROVINCES) {
    const r1Prov = presSim.provinceResults[prov.id];
    if (!r1Prov) continue;
    let rawA = 0;
    let rawB = 0;
    const provTransfers = [];
    for (const item of presSim.nationalRanked) {
      const cid = item.id;
      const v = r1Prov.simVotes[cid] || 0;
      const pA = v * (shareToA[cid] / 100);
      const pB = v * (shareToB[cid] / 100);
      rawA += pA;
      rawB += pB;
      provTransfers.push({
        id: cid,
        cand: item.cand,
        r1Val: v,
        shareA: shareToA[cid],
        shareB: shareToB[cid],
        ptsToA: pA,
        ptsToB: pB,
        isFinalist: cid === idA || cid === idB,
      });
    }
    const pSum = rawA + rawB;
    const valA = pSum > 1e-9 ? (rawA / pSum) * 100 : 50;
    const valB = 100 - valA;
    const simVotes = { [idA]: valA, [idB]: valB };

    totalValidVotes += prov.votes;
    wSumA += (valA / 100) * prov.votes;
    wSumB += (valB / 100) * prov.votes;

    const ranked = [
      { id: idA, val: valA, rawVal: valA, natVal: natA, diffNat: valA - natA },
      { id: idB, val: valB, rawVal: valB, natVal: natB, diffNat: valB - natB },
    ].sort((a, b) => b.val - a.val);

    const winnerId = ranked[0].id;
    provinceWinnersCount[winnerId] = (provinceWinnersCount[winnerId] || 0) + 1;

    provinceResults[prov.id] = {
      province: prov,
      simVotes,
      rawVotes: simVotes,
      ranked,
      winnerId,
      runoffTransfers: provTransfers,
    };
  }

  const weightedNational = {
    [idA]: totalValidVotes > 0 ? (wSumA / totalValidVotes) * 100 : natA,
    [idB]: totalValidVotes > 0 ? (wSumB / totalValidVotes) * 100 : natB,
  };

  // 973 İlçe 2. Tur sonuçları (düz oransal dağıtım)
  const districtDemos = {};
  const nationalDistWinners = { [idA]: 0, [idB]: 0 };
  let totalDistrictsCount = 0;

  if (presSim.districtDemos) {
    for (const pk of Object.keys(presSim.districtDemos)) {
      const pid = Number(pk);
      const r1DistSim = presSim.districtDemos[pid];
      const provR2Votes = provinceResults[pid]?.simVotes;
      if (!r1DistSim || !provR2Votes) continue;

      const distResults = {};
      const distWinnersCount = { [idA]: 0, [idB]: 0 };
      let dSumA = 0;
      let dSumB = 0;
      let provDistVotesTotal = 0;

      for (const dist of r1DistSim.districts || []) {
        const r1Dist = r1DistSim.districtResults[dist.id];
        if (!r1Dist) continue;
        let rawA = 0;
        let rawB = 0;
        for (const item of presSim.nationalRanked) {
          const cid = item.id;
          const v = r1Dist.simVotes[cid] || 0;
          rawA += v * (shareToA[cid] / 100);
          rawB += v * (shareToB[cid] / 100);
        }
        const dSum = rawA + rawB;
        const valA = dSum > 1e-9 ? (rawA / dSum) * 100 : 50;
        const valB = 100 - valA;
        const simVotes = { [idA]: valA, [idB]: valB };

        provDistVotesTotal += dist.votes;
        dSumA += (valA / 100) * dist.votes;
        dSumB += (valB / 100) * dist.votes;

        const ranked = [
          { id: idA, val: valA, rawVal: valA, provVal: provR2Votes[idA], diffProv: valA - provR2Votes[idA] },
          { id: idB, val: valB, rawVal: valB, provVal: provR2Votes[idB], diffProv: valB - provR2Votes[idB] },
        ].sort((a, b) => b.val - a.val);

        const winId = ranked[0].id;
        distWinnersCount[winId] = (distWinnersCount[winId] || 0) + 1;
        nationalDistWinners[winId] = (nationalDistWinners[winId] || 0) + 1;
        totalDistrictsCount += 1;

        distResults[dist.id] = {
          district: dist,
          simVotes,
          rawVotes: simVotes,
          ranked,
          winnerId: winId,
        };
      }

      const weightedProvinceCheck = {
        [idA]: provDistVotesTotal > 0 ? (dSumA / provDistVotesTotal) * 100 : provR2Votes[idA],
        [idB]: provDistVotesTotal > 0 ? (dSumB / provDistVotesTotal) * 100 : provR2Votes[idB],
      };

      districtDemos[pid] = {
        provId: pid,
        provName: r1DistSim.provName,
        isPlaceholder: r1DistSim.isPlaceholder,
        viewBox: r1DistSim.viewBox,
        defaultDistrictId: r1DistSim.defaultDistrictId,
        districts: r1DistSim.districts,
        districtResults: distResults,
        districtWinnersCount: distWinnersCount,
        totalVotes: provDistVotesTotal,
        weightedProvinceCheck,
        provTargetVotes: provR2Votes,
        districtUncertainty: r1DistSim.districtUncertainty || 0,
        ipfIterations: 0,
        ipfMaxErrPct: 0,
        isRunoff: true,
      };
    }
  }

  const finalistEntryA = {
    id: idA,
    cand: candA,
    pct: weightedNational[idA],
    targetPct: natA,
    r1Pct: top1.pct,
    gain: weightedNational[idA] - top1.pct,
    provinceWins: provinceWinnersCount[idA] || 0,
    districtWins: nationalDistWinners[idA] || 0,
  };
  const finalistEntryB = {
    id: idB,
    cand: candB,
    pct: weightedNational[idB],
    targetPct: natB,
    r1Pct: top2.pct,
    gain: weightedNational[idB] - top2.pct,
    provinceWins: provinceWinnersCount[idB] || 0,
    districtWins: nationalDistWinners[idB] || 0,
  };

  const nationalRanked = [finalistEntryA, finalistEntryB].sort((a, b) => b.pct - a.pct);
  const r2Winner = nationalRanked[0];
  const r2RunnerUp = nationalRanked[1];
  const wonInFirstRound = Boolean(presSim.firstRoundWinner);
  const decidedRound = wonInFirstRound ? 1 : 2;
  const overallWinner = wonInFirstRound ? presSim.firstRoundWinner : r2Winner;

  attachPresidentialRegions(provinceResults, districtDemos, finalists, nationalTargets);

  return {
    isRunoff: true,
    pairKey,
    finalistA: finalistEntryA,
    finalistB: finalistEntryB,
    candidates: finalists,
    candIds,
    candById,
    shareToA,
    shareToB,
    transfersList,
    nationalTargets,
    weightedNational,
    nationalRanked,
    top1: r2Winner,
    top2: r2RunnerUp,
    winner: r2Winner,
    runnerUp: r2RunnerUp,
    firstRoundWinner: presSim.firstRoundWinner,
    wonInFirstRound,
    decidedRound,
    overallWinner,
    totalValidVotes,
    provinceResults,
    provinceWinnersCount,
    districtDemos,
    districtSummary: {
      totalDistricts: totalDistrictsCount,
      winnersCount: nationalDistWinners,
      realDataProvinces: presSim.districtSummary?.realDataProvinces || 2,
      placeholderProvinces: presSim.districtSummary?.placeholderProvinces || 79,
    },
  };
}

function getActivePresData() {
  if (!state.presSim) return null;
  if (state.presRoundView === 2 && state.presSim.runoff) {
    return state.presSim.runoff;
  }
  return state.presSim;
}

/**
 * Çoklu seçim bölgeli illerde (İstanbul, Ankara, İzmir, Bursa) her seçim bölgesinin
 * CB oy oranlarını o bölgedeki ilçelerin CB sonuçlarından (oy ağırlıklı) hesaplar.
 */
function attachPresidentialRegions(provinceResults, districtDemos, candidates, nationalTargets) {
  if (typeof getProvinceElectoralRegions !== 'function') return;
  for (const prov of PROVINCES) {
    const regConfigs = getProvinceElectoralRegions(prov.id);
    const pRes = provinceResults[prov.id];
    const pDist = districtDemos?.[prov.id];
    if (!regConfigs || !pRes || !pDist) continue;

    const regionList = [];
    for (const reg of regConfigs) {
      const sums = Object.fromEntries(candidates.map((c) => [c.id, 0]));
      let totalV = 0;
      for (const did of reg.districtIds) {
        const dRes = pDist.districtResults?.[did];
        if (!dRes) continue;
        const v = Math.max(0, Number(dRes.district?.votes) || 0);
        totalV += v;
        for (const c of candidates) {
          sums[c.id] += ((dRes.simVotes[c.id] || 0) / 100) * v;
        }
      }
      const simVotes = {};
      for (const c of candidates) {
        simVotes[c.id] = totalV > 0 ? (sums[c.id] / totalV) * 100 : (pRes.simVotes[c.id] || 0);
      }
      const ranked = candidates
        .map((c) => ({
          id: c.id,
          val: simVotes[c.id] || 0,
          provVal: pRes.simVotes[c.id] || 0,
          natVal: nationalTargets[c.id] || 0,
          diffProv: (simVotes[c.id] || 0) - (pRes.simVotes[c.id] || 0),
          diffNat: (simVotes[c.id] || 0) - (nationalTargets[c.id] || 0),
        }))
        .sort((a, b) => b.val - a.val);

      regionList.push({
        id: reg.id,
        provId: prov.id,
        regionNo: reg.regionNo,
        name: reg.name,
        shortName: reg.shortName,
        mv: reg.mv,
        votes: totalV || Math.round(prov.votes * (reg.mv / Math.max(1, prov.mv))),
        districtIds: reg.districtIds,
        simVotes,
        ranked,
        winnerId: ranked[0]?.id || candidates[0].id,
      });
    }
    pRes.regions = regionList;
    pRes.regionById = Object.fromEntries(regionList.map((r) => [r.id, r]));
  }
}
