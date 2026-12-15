import { getAvulsoPlans, getNextDayOfWeek, type Pelada, type Player } from '../types/pelada';

export function normalizeEventDayMonth(dateStr?: string, isoDate?: string): string {
  if (isoDate && /^\d{4}-\d{2}-\d{2}$/.test(isoDate.trim())) {
    const [, mm, dd] = isoDate.trim().split('-');
    return `${dd}/${mm}`;
  }
  if (!dateStr) return '';
  const clean = dateStr.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    const [, mm, dd] = clean.split('-');
    return `${dd}/${mm}`;
  }
  const parts = clean.split('/');
  if (parts.length >= 2) {
    const dd = parts[0].replace(/\D/g, '').padStart(2, '0');
    const mm = parts[1].replace(/\D/g, '').padStart(2, '0');
    if (dd.length === 2 && mm.length === 2) return `${dd}/${mm}`;
  }
  return '';
}

export function shouldIncludeScheduledEvent(pelada: Pelada, gameDayMonth: string): boolean {
  if (!pelada.event?.isActive) return false;
  const scheduledDM = normalizeEventDayMonth(pelada.event.date, pelada.event.isoDate);
  // If no date is set, include immediately; if a date is set, match against the list's DD/MM date
  if (!scheduledDM) return true;
  return scheduledDM === gameDayMonth;
}

export function formatEventBlockText(pelada: Pelada): string {
  if (!pelada.event) return '';
  const ev = pelada.event;
  const formattedDate = normalizeEventDayMonth(ev.date, ev.isoDate) || ev.date || '';

  let block = `\n--------------------------------------\n`;
  block += `🍻 *EVENTO: ${ev.name || 'Churrasco'}*\n`;
  if (formattedDate) block += `📅 Data: ${formattedDate}\n`;
  if (ev.description?.trim()) block += `📝 ${ev.description.trim()}\n`;

  const showMen = ev.hasFeeMen !== undefined ? ev.hasFeeMen : Number(ev.feeMen || 0) > 0;
  const showAv = ev.hasFeeAv !== undefined ? ev.hasFeeAv : Number(ev.feeAv || 0) > 0;
  const feeMenVal = Number(ev.feeMen || 0);
  const feeAvVal = Number(ev.feeAv || 0);

  const feeParts: string[] = [];
  if (showMen && feeMenVal > 0) feeParts.push(`Mensalista R$ ${feeMenVal}`);
  if (showAv && feeAvVal > 0) feeParts.push(`Avulso R$ ${feeAvVal}`);

  if (feeParts.length > 0) {
    block += `💰 ${feeParts.length > 1 ? 'Valores' : 'Valor'}: ${feeParts.join(' | ')}\n`;
  }

  block += `\n_Coloque seu nome abaixo se for participar:_\n1.\n2.\n3.\n4.\n5.\n`;
  return block;
}

export function generateWeeklyListText(pelada: Pelada, peladaPlayers: Player[]): string {
  const gameDayNum = pelada.gameDay !== undefined ? pelada.gameDay : 3;
  const diaDataFormatada = getNextDayOfWeek(gameDayNum);
  const mensalistas = peladaPlayers
    .filter((p) => p.type === 'mensalista')
    .sort((a, b) => String(a.name).localeCompare(String(b.name)));
  const isVolley = String(pelada.sport || 'volei').trim().toLowerCase() === 'volei';

  let texto = `*${pelada.name} - ${diaDataFormatada}`;
  if (pelada.startTime && pelada.endTime) {
    texto += ` - ${pelada.startTime} às ${pelada.endTime}`;
  }
  texto += `*\n`;

  if (pelada.location || pelada.court) {
    let locStr = pelada.location || '';
    if (pelada.court) {
      locStr += locStr ? ` - Quadra ${pelada.court}` : `Quadra ${pelada.court}`;
    }
    texto += locStr ? `*${locStr}*\n\n` : '\n';
  } else {
    texto += '\n';
  }

  texto += `Valores:\nMensalidade: R$ ${pelada.monthlyFee || 0},00\n`;
  const plans = getAvulsoPlans(pelada);
  plans.forEach((plan) => {
    if (plan.name !== 'Avulso' || plan.fee > 0) {
      texto += `${plan.name}: R$ ${plan.fee},00\n`;
    }
  });

  texto += `\n*- Pagar até a segunda pelada do mês.*\n\n`;
  texto += pelada.paymentMethod ? `Pix: ${pelada.paymentMethod}\n\n` : `Pix: XXX.XXX.XXX-XX\n\n`;

  const max = pelada.maxPlayers ? Number(pelada.maxPlayers) : 18;

  if (isVolley) {
    if (pelada.dropoutPenaltyActive && pelada.dropoutPenaltyHours && pelada.dropoutPenaltyFee) {
      texto += `⚠️ *Aviso:* Desistências com menos de ${pelada.dropoutPenaltyHours}h do jogo pagam multa de R$ ${pelada.dropoutPenaltyFee},00.\n\n`;
    }
    for (let i = 0; i < max; i++) {
      if (mensalistas[i]) {
        texto += `${i + 1}. *${mensalistas[i].name}*\n`;
      } else {
        texto += `${i + 1}. \n`;
      }
    }
  } else {
    texto += `*Goleiros*\n`;
    if (pelada.gkPenaltyActive && pelada.gkPenaltyHours && pelada.gkPenaltyFee) {
      texto += `🧤 Desistências com menos de ${pelada.gkPenaltyHours}h pagam multa de R$ ${pelada.gkPenaltyFee},00.\n`;
    }
    const goleirosFiltrados = mensalistas.filter((p) => p.isSpecial);
    const numGoleiros = 3;
    for (let i = 0; i < numGoleiros; i++) {
      texto += goleirosFiltrados[i] ? `${i + 1}- *${goleirosFiltrados[i].name}*\n` : `${i + 1}- \n`;
    }

    texto += `\n*Linha*\n`;
    if (pelada.dropoutPenaltyActive && pelada.dropoutPenaltyHours && pelada.dropoutPenaltyFee) {
      texto += `⚠️ Desistências com menos de ${pelada.dropoutPenaltyHours}h pagam multa de R$ ${pelada.dropoutPenaltyFee},00.\n`;
    }
    const linha = mensalistas.filter((p) => !p.isSpecial);
    const numLinha = max - numGoleiros > 0 ? max - numGoleiros : 15;
    for (let i = 0; i < numLinha; i++) {
      texto += linha[i] ? `${i + 1}- *${linha[i].name}*\n` : `${i + 1}- \n`;
    }
  }

  texto += `\nEspera\n1- \n2- \n3- \n4- \n5- \n`;

  if (shouldIncludeScheduledEvent(pelada, diaDataFormatada)) {
    texto += formatEventBlockText(pelada);
  }

  return texto;
}

export function generateRenewalListText(pelada: Pelada, peladaPlayers: Player[]): string {
  const meses = [
    'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
    'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
  ];
  const gameDayNum = pelada.gameDay !== undefined ? pelada.gameDay : 3;
  const hoje = new Date();
  let diasAteJogo = gameDayNum - hoje.getDay();
  if (diasAteJogo <= 0) diasAteJogo += 7;
  const proximoJogo = new Date(hoje);
  proximoJogo.setDate(hoje.getDate() + diasAteJogo);
  const nomeMes = meses[proximoJogo.getMonth()];

  const mensalistas = peladaPlayers
    .filter((p) => p.type === 'mensalista')
    .sort((a, b) => String(a.name).localeCompare(String(b.name)));
  const isVolley = String(pelada.sport || 'volei').trim().toLowerCase() === 'volei';

  let texto = `\`\`\`Quem vai continuar/virar mensalista de ${nomeMes}?\`\`\`\n\n`;
  const max = pelada.maxPlayers ? Number(pelada.maxPlayers) : 18;

  if (isVolley) {
    for (let i = 0; i < max; i++) {
      texto += mensalistas[i] ? `${i + 1}. *${mensalistas[i].name}*\n` : `${i + 1}. \n`;
    }
  } else {
    const linha = mensalistas.filter((p) => !p.isSpecial);
    const numLinha = max > 3 ? max - 3 : 15;
    for (let i = 0; i < numLinha; i++) {
      texto += linha[i] ? `${i + 1}- *${linha[i].name}*\n` : `${i + 1}- \n`;
    }
  }

  texto += `\n------------------------\nLista de espera pra mensalista\n1. \n2. \n3. \n\nQuem for continuar dá um 👍🏻, quem quiser virar coloca o nome e quem for sair tira o nome.`;
  return texto;
}

export function generateDebtListText(pelada: Pelada, peladaPlayers: Player[]): string | null {
  const devedores = peladaPlayers.filter((p) => Number(p.debt || 0) > 0);
  if (devedores.length === 0) return null;

  let texto = `*💰 Pendências Financeiras - ${pelada.name}*\n\n`;
  let totalDivida = 0;
  devedores.forEach((p, idx) => {
    const val = Number(p.debt || 0);
    texto += `${idx + 1}. *${p.name}* - R$ ${val.toFixed(2)}\n`;
    totalDivida += val;
  });

  texto += `\n*Total a receber:* R$ ${totalDivida.toFixed(2)}\n`;
  if (pelada.paymentMethod) {
    texto += `----------------------\n*Pagamento (Pix):*\n${pelada.paymentMethod}\n`;
  }
  texto += `_Após o pagamento, mandem o comprovante para darmos baixa no app!_`;
  return texto;
}
