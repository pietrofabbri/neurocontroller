// Finestra "Classifica e dati": giocatori, schede, storico, CSV, cancellazione. Niente di tutto questo serve per giocare.
import * as api from './api.mjs';
const $ = (id) => document.getElementById(id);
const msg = (t, cls = '') => { const m = $('arch-msg'); m.textContent = t; m.className = 'msg ' + cls; };
const CONTROLLO = { tasto: 'tasto', misto: 'sensore con aiuto', sensore: 'solo sensore', computer: 'computer' };
const comandata = (g) => CONTROLLO[g.b_control] || (g.source === 'simulata' ? 'simulato' : 'sensore');
const durata = (s) => (!s ? '' : s >= 60 ? Math.round(s / 60) + ' min' : Math.round(s) + ' s');

function riempi(sel, codici, scelto) {
  sel.replaceChildren(...(codici.length ? codici : ['']).map((c) => { const o = document.createElement('option'); o.value = c; o.textContent = c || 'nessuno'; return o; }));
  if (scelto && codici.includes(scelto)) sel.value = scelto;
}
function riga(testo, valore) {
  const li = document.createElement('li'), s = document.createElement('span'), b = document.createElement('b');
  s.textContent = testo; b.textContent = valore; li.append(s, b); return li;
}
const vuota = (t) => { const li = document.createElement('li'); li.textContent = t; return li; };

/** Servono almeno due codici: li crea da sola. Restituisce [A, B]. */
export async function coppia(persone) {
  let c = (await api.giocatori()).map((p) => p.code);
  while (c.length < 2) { await api.nuovoGiocatore(); c = (await api.giocatori()).map((p) => p.code); }
  const a = c.includes($('selA').value) ? $('selA').value : c[0];
  let b = c.includes($('selB').value) ? $('selB').value : c[1];
  if (persone === 1) b = a; else if (a === b) b = c.find((x) => x !== a);
  return [a, b];
}
export async function aggiorna() {
  const modo = await api.rileva();
  $('modo').hidden = modo === 'server';
  $('modo').textContent = modo === 'browser' ? 'Le partite restano solo in questo browser. Se cancelli i dati del sito si perdono: ogni tanto scarica il CSV.'
    : 'Questo browser non permette di salvare: le partite durano finché la pagina resta aperta.';
  const c = (await api.giocatori()).map((p) => p.code);
  riempi($('selA'), c, $('selA').value || localStorage_('A') || c[0]); riempi($('selB'), c, $('selB').value || localStorage_('B') || c[1]); riempi($('selDel'), c, $('selDel').value);
  await classifica(); await storico();
}
function localStorage_(k, v) { try { if (v === undefined) return localStorage.getItem('talpa.' + k); localStorage.setItem('talpa.' + k, v); } catch (e) { return null; } return null; }
async function classifica() {
  const d = +$('cl-durata').value, g = (await api.classifica(200)).filter((x) => !d || Math.round(x.duration_planned_s || 0) === d).slice(0, 8);
  $('classifica').replaceChildren(...(g.length ? g.map((x, i) => riga((i + 1) + '. ' + (x.player_a === x.player_b ? x.player_a : x.player_a + ' e ' + x.player_b) + ' · ' + [durata(x.duration_planned_s), comandata(x)].filter(Boolean).join(' · '), x.depth_m.toFixed(0) + ' m, ' + Math.round(x.score) + ' punti')) : [vuota('Ancora nessuna discesa. La prima sarà un record.')]));
}
async function storico() {
  const chi = $('selA').value || null, g = await api.partite(chi, 6);
  $('storico-chi').textContent = chi ? 'di ' + chi : '';
  $('storico').replaceChildren(...(g.length ? g.map((x) => riga(new Date(x.played_at).toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + ' · ' + comandata(x), x.depth_m.toFixed(0) + ' m')) : [vuota('Nessuna partita.')]));
}
const err = (e) => msg(e.message, 'err');
$('cl-durata').onchange = () => classifica().catch(err);
$('selA').onchange = () => { localStorage_('A', $('selA').value); storico().catch(err); }; $('selB').onchange = () => localStorage_('B', $('selB').value);
$('nuovo').onclick = async () => { try { const p = await api.nuovoGiocatore(); await aggiorna(); msg('Creato ' + p.code + '.', 'ok'); } catch (e) { err(e); } };
let daCancellare = null;                                            // conferma con un secondo clic, senza finestre del browser
$('del').onclick = async () => {
  const c = $('selDel').value; if (!c) return;
  if (daCancellare !== c) { daCancellare = c; $('del').textContent = 'Sì, cancella ' + c; msg('Cancelli ' + c + ' e tutte le sue partite. Non si può annullare.', 'err'); return; }
  try { await api.cancellaGiocatore(c); await aggiorna(); msg(c + ' cancellato.', 'ok'); } catch (e) { err(e); }
  daCancellare = null; $('del').textContent = 'Cancella';
};
$('selDel').onchange = () => { daCancellare = null; $('del').textContent = 'Cancella'; msg(''); };
export function scarica(testo, nome, tipo = 'text/csv') {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([testo], { type: tipo })); a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
for (const [id, testo, nome] of [['csv', api.csvTesto, 'partite-talpa.csv'], ['csv-serie', api.csvSerieTesto, 'serie-talpa.csv']])
  $(id).onclick = async (e) => { if (api.modoAttuale() === 'server') return; e.preventDefault(); try { scarica(await testo(), nome); } catch (x) { err(x); } };

/* ---- scheda del partecipante (tutta facoltativa) ---- */
let codice = null;
const CAMPI = { gender: 'sc-genere', handedness: 'sc-mano', gaming: 'sc-gaming', music_training: 'sc-musica', education: 'sc-studio' };
async function apri(c) {
  const p = (await api.giocatori()).find((x) => x.code === c); if (!p) { msg('Prima crea un codice.', 'err'); return; }
  codice = c; $('sc-codice').textContent = c; $('sc-eta').value = p.age_years == null ? '' : p.age_years;
  for (const [k, id] of Object.entries(CAMPI)) $(id).value = p[k] || '';
  $('sc-consenso').checked = !!p.consent; $('sc-da').value = p.consent_by || 'persona';
  $('sc-stato').textContent = p.consent ? 'Registrato il ' + (p.consent_at || '').slice(0, 10) + '.' : 'Non registrato.';
  $('sc-msg').textContent = ''; $('scheda').showModal();
}
$('schedaA').onclick = () => apri($('selA').value).catch(err); $('schedaB').onclick = () => apri($('selB').value).catch(err);
$('sc-annulla').onclick = () => $('scheda').close();
$('sc-form').onsubmit = (e) => { e.preventDefault(); $('sc-salva').click(); };
$('sc-salva').onclick = async () => {
  const dati = { age_years: $('sc-eta').value === '' ? null : Number($('sc-eta').value), consent: $('sc-consenso').checked ? 1 : 0 };
  for (const [k, id] of Object.entries(CAMPI)) dati[k] = $(id).value || null;
  if (dati.consent) dati.consent_by = $('sc-da').value;
  try { await api.aggiornaGiocatore(codice, dati); $('scheda').close(); msg('Scheda di ' + codice + ' salvata.', 'ok'); } catch (x) { $('sc-msg').className = 'msg err'; $('sc-msg').textContent = x.message; }
};
