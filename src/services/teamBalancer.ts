import type { DrawMode, IncompatibilityRule, Player, SportType, TeamPlayerSlot } from '../types/pelada';

export interface TeamDrawOptions {
  activePlayers: Player[];
  playersPerTeam: number;
  mode: DrawMode;
  incompatibilities: IncompatibilityRule[];
  sport?: SportType;
  keepGoalkeepers?: boolean;
}

export function drawBalancedTeams({
  activePlayers,
  playersPerTeam,
  mode,
  incompatibilities,
  sport,
  keepGoalkeepers,
}: TeamDrawOptions): TeamPlayerSlot[][] {
  if (activePlayers.length < 2) return [];

  const targetSizes: number[] = [];
  let remaining = activePlayers.length;
  while (remaining > 0) {
    if (remaining >= playersPerTeam) {
      targetSizes.push(playersPerTeam);
      remaining -= playersPerTeam;
    } else {
      targetSizes.push(remaining);
      remaining = 0;
    }
  }

  const numTeams = targetSizes.length;
  const isRandomMode = mode === 'random';
  const iterations = isRandomMode ? 120 : 12000;

  let bestTeams: Player[][] = [];
  let minPenalty = Infinity;

  for (let i = 0; i < iterations; i++) {
    const pool = [...activePlayers].sort(() => Math.random() - 0.5);
    let draftPool: Player[];

    if (isRandomMode) {
      if (sport === 'futebol' && keepGoalkeepers) {
        const gks = pool.filter((p) => Boolean(p.isSpecial));
        const others = pool.filter((p) => !p.isSpecial);
        draftPool = [...gks, ...others];
      } else {
        draftPool = pool;
      }
    } else {
      const women = pool.filter((p) => p.gender === 'F');
      const specials = pool.filter((p) => p.gender !== 'F' && p.isSpecial);
      const men = pool.filter((p) => p.gender !== 'F' && !p.isSpecial);
      draftPool = [...women, ...specials, ...men];
    }

    const currentTeams: Player[][] = Array.from({ length: numTeams }, () => []);
    let teamIndex = 0;

    for (const p of draftPool) {
      const startIdx = teamIndex;
      while (currentTeams[teamIndex].length >= targetSizes[teamIndex]) {
        teamIndex = (teamIndex + 1) % numTeams;
        if (teamIndex === startIdx) break;
      }
      if (currentTeams[teamIndex].length < targetSizes[teamIndex]) {
        currentTeams[teamIndex].push(p);
      }
      teamIndex = (teamIndex + 1) % numTeams;
    }

    const totalSkills: number[] = [];
    const starCounts: number[] = [];
    const womenCounts: number[] = [];
    const specCounts: number[] = [];
    let incompPenalty = 0;

    for (const team of currentTeams) {
      let skill = 0;
      let stars = 0;
      let womenCount = 0;
      let specCount = 0;
      const teamIds = team.map((p) => Number(p.id));

      for (const p of team) {
        skill += Number(p.rating || 3);
        if (Number(p.rating || 0) >= 5) stars++;
        if (p.gender === 'F') womenCount++;
        if (p.isSpecial) specCount++;
      }

      for (const pair of incompatibilities) {
        const id1 = Number(pair.p1);
        const id2 = Number(pair.p2);
        if (teamIds.includes(id1) && teamIds.includes(id2)) {
          incompPenalty += 50_000_000;
        }
      }

      if (team.length === playersPerTeam) {
        const normalizedSkill = team.length > 0 ? (skill / team.length) * playersPerTeam : 0;
        totalSkills.push(normalizedSkill);
        starCounts.push(stars);
        womenCounts.push(womenCount);
        specCounts.push(specCount);
      }
    }

    const skillDiff = totalSkills.length > 0 ? Math.max(...totalSkills) - Math.min(...totalSkills) : 0;
    const starsDiff = starCounts.length > 0 ? Math.max(...starCounts) - Math.min(...starCounts) : 0;
    const womenDiff = womenCounts.length > 0 ? Math.max(...womenCounts) - Math.min(...womenCounts) : 0;
    const specDiff = specCounts.length > 0 ? Math.max(...specCounts) - Math.min(...specCounts) : 0;

    const penalty = isRandomMode
      ? incompPenalty
      : starsDiff * 1_000_000 +
        womenDiff * 500_000 +
        specDiff * 100_000 +
        skillDiff * 500 +
        incompPenalty;

    if (penalty < minPenalty) {
      minPenalty = penalty;
      bestTeams = currentTeams;
    }
    if (penalty === 0) break;
  }

  const pinSpecialFirst = sport === 'futebol';

  // For Football with fixed goalkeepers, place teams that have a GK first (Time 1, Time 2...)
  const orderedBestTeams =
    sport === 'futebol' && keepGoalkeepers
      ? [
          ...bestTeams.filter((team) => team.some((p) => Boolean(p.isSpecial))),
          ...bestTeams.filter((team) => !team.some((p) => Boolean(p.isSpecial))),
        ]
      : bestTeams;

  return orderedBestTeams.map((team) => {
    const orderedTeam = pinSpecialFirst
      ? [
          ...team.filter((p) => Boolean(p.isSpecial)),
          ...team.filter((p) => !p.isSpecial),
        ]
      : team;

    const slots: TeamPlayerSlot[] = orderedTeam.map((p) => ({
      id: p.id,
      name: p.name,
      rating: p.rating,
      gender: p.gender,
      isSpecial: p.isSpecial,
      type: p.type,
    }));
    while (slots.length < playersPerTeam) {
      slots.push({
        id: `vaga_${Math.random().toString(36).substring(2, 9)}`,
        name: 'Vaga Livre',
        isGhost: true,
      });
    }
    return slots;
  });
}

export async function exportTeamsAsImage(
  peladaName: string,
  sport: SportType,
  teams: TeamPlayerSlot[][],
  showRatings: boolean,
  teamNames: string[] = []
): Promise<Blob | null> {
  const cols = teams.length === 1 ? 1 : 2;
  const rows = Math.ceil(teams.length / cols);
  const maxPlayersInTeam = Math.max(...teams.map((t) => t.length), 4);

  const cardWidth = 440;
  const cardHeight = 96 + maxPlayersInTeam * 42;
  const gap = 24;
  const padding = 40;
  const headerHeight = 104;
  const footerHeight = 48;

  const width = padding * 2 + cols * cardWidth + (cols - 1) * gap;
  const height = headerHeight + rows * cardHeight + (rows - 1) * gap + footerHeight + padding;

  const canvas = document.createElement('canvas');
  const scale = 2;
  canvas.width = width * scale;
  canvas.height = height * scale;

  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.scale(scale, scale);

  const isVolley = sport === 'volei';
  const accent = isVolley ? '#1D4ED8' : '#047857';
  const accentSoft = isVolley ? '#EFF6FF' : '#ECFDF5';

  // Background
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, width, height);

  // Header bar
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, width, headerHeight);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 28px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(peladaName, padding, 48);

  const todayStr = new Date().toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
  });
  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  ctx.font = '500 15px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(`Escalação Oficial · ${todayStr}`, padding, 78);

  const teamLetters = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

  teams.forEach((team, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const x = padding + col * (cardWidth + gap);
    const y = headerHeight + padding * 0.6 + row * (cardHeight + gap);

    // Card surface
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x, y, cardWidth, cardHeight, 16);
    ctx.fill();
    ctx.stroke();

    // Card header band
    ctx.fillStyle = accentSoft;
    ctx.beginPath();
    ctx.roundRect(x + 1, y + 1, cardWidth - 2, 54, [15, 15, 0, 0]);
    ctx.fill();

    const realPlayers = team.filter((p) => !p.isGhost);
    ctx.fillStyle = '#64748B';
    ctx.font = '600 13px "JetBrains Mono", monospace';
    const metaText = `${realPlayers.length} jogadores`;
    const metaW = ctx.measureText(metaText).width;
    ctx.fillText(metaText, x + cardWidth - 20 - metaW, y + 34);

    const rawTeamTitle = (teamNames[idx] || '').trim() || `Time ${idx + 1}`;
    const maxTitleW = cardWidth - 48 - metaW;
    ctx.fillStyle = accent;
    ctx.font = '700 20px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(rawTeamTitle, x + 20, y + 35, Math.max(120, maxTitleW));

    // Players
    team.forEach((p, pIdx) => {
      const py = y + 84 + pIdx * 42;
      if (pIdx > 0) {
        ctx.strokeStyle = '#F1F5F9';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x + 20, py - 24);
        ctx.lineTo(x + cardWidth - 20, py - 24);
        ctx.stroke();
      }

      ctx.fillStyle = p.isGhost ? '#94A3B8' : '#0F172A';
      ctx.font = p.isGhost ? '500 15px "Plus Jakarta Sans", sans-serif' : '600 16px "Plus Jakarta Sans", sans-serif';
      const label = `${pIdx + 1}. ${p.name}`;
      ctx.fillText(label, x + 20, py);

      if (!p.isGhost && p.isSpecial) {
        const rightStr = isVolley ? 'Líbero' : '🧤 Goleiro';
        ctx.fillStyle = '#64748B';
        ctx.font = '600 13px "JetBrains Mono", monospace';
        const rw = ctx.measureText(rightStr).width;
        ctx.fillText(rightStr, x + cardWidth - 20 - rw, py);
      }
    });
  });

  // Footer
  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 13px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('Pelada Manager', padding, height - 22);

  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}
