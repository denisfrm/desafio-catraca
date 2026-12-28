// Passos 2 a 16 do "Fluxo do avaliador" (docs/BRIEF.md), contra o produto em $WEB.
// Lê as páginas como uma pessoa: segue links, preenche campos pelo rótulo e confere o texto.
// Contas e chave vêm do README.md. Chamado por scripts/flow.sh.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { isDeepStrictEqual } from 'node:util';

const WEB = process.env.WEB;
if (!WEB) throw new Error('Defina WEB com o endereço do produto');
const API = WEB;

const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
const KEY = fromReadme(/^Chave de parceiro .*: `(\S+)`$/m)[0];
const ORGANIZER_A = fromReadme(/^\| Organizador A \| `(\S+)` \| `(\S+)` \|$/m);
const ORGANIZER_B = fromReadme(/^\| Organizador B \| `(\S+)` \| `(\S+)` \|$/m);
const PARTICIPANT = fromReadme(/^\| Participante \| `(\S+)` \| `(\S+)` \|$/m);

const RUN = Date.now().toString(36);
const APPROVED = '4000000000000001';
const SLOW_APPROVED = '4000000000000003';
const SLOW_DECLINED = '4000000000000004';
const CHECKIN_MESSAGES = [
  'Ingresso inválido para este evento',
  'Evento cancelado',
  'Ingresso não confirmado',
  'Ingresso já utilizado',
  'Entrada liberada',
];
const DASHBOARD_LABELS = [
  'Confirmados',
  'Pendentes',
  'Check-ins',
  'Vagas disponíveis',
  'Receita',
  'Estornados',
];

let step = 0;
let passed = 0;
let failed = 0;

function check(description, ok, got) {
  const shown = typeof got === 'string' ? got : JSON.stringify(got);
  console.log(`${ok ? 'ok    ' : 'FALHOU'} passo ${step}: ${description} [${shown}]`);
  if (ok) passed++;
  else failed++;
}

function checkEqual(description, got, wanted) {
  const ok = isDeepStrictEqual(got, wanted);
  check(
    description,
    ok,
    ok ? got : `obtido ${JSON.stringify(got)}, esperado ${JSON.stringify(wanted)}`,
  );
}

// Páginas

const ENTITIES = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" };
const decode = (text) => text.replace(/&(?:amp|lt|gt|quot|#39);/g, (entity) => ENTITIES[entity]);
const visibleText = (html) =>
  decode(html.replace(/<(head|style|script)\b[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
const attribute = (tag, name) => decode(new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1] ?? '');

class Page {
  constructor(status, url, html) {
    this.status = status;
    this.url = url;
    this.html = html;
    this.text = visibleText(html);
    this.title = visibleText(/<h1>([\s\S]*?)<\/h1>/.exec(html)?.[1] ?? '');
    this.alerts = [...html.matchAll(/<p[^>]*role="alert">([\s\S]*?)<\/p>/g)]
      .map(([, alert]) => visibleText(alert))
      .join('; ');
  }

  /** Os blocos de uma lista, como os eventos da vitrine, pelo título de cada um. */
  article(heading) {
    const articles = [...this.html.matchAll(/<article>([\s\S]*?)<\/article>/g)].map(([, a]) => a);
    const found = articles.filter(
      (a) => visibleText(/<h2>([\s\S]*?)<\/h2>/.exec(a)?.[1] ?? '') === heading,
    );
    if (found.length > 1)
      throw new Error(`"${heading}" aparece ${found.length} vezes em ${this.url}`);
    return found[0] === undefined ? undefined : new Page(this.status, this.url, found[0]);
  }

  /** O valor ao lado de um rótulo. O mesmo rótulo com dois valores confundiria quem lê. */
  value(label) {
    const values = [...this.html.matchAll(/<dt>([\s\S]*?)<\/dt>\s*<dd>([\s\S]*?)<\/dd>/g)]
      .filter(([, term]) => visibleText(term) === label)
      .map(([, , value]) => visibleText(value));
    return values.length === 1 ? values[0] : `${values.length} valores na página`;
  }

  dashboard() {
    return Object.fromEntries(DASHBOARD_LABELS.map((label) => [label, this.value(label)]));
  }

  form(button) {
    return [...this.html.matchAll(/<form\b[^>]*>[\s\S]*?<\/form>/g)]
      .map(([form]) => form)
      .find(
        (form) =>
          visibleText(/<button\b[^>]*>([\s\S]*?)<\/button>/.exec(form)?.[1] ?? '') === button,
      );
  }

  hasField(label) {
    return [...this.html.matchAll(/<label>([\s\S]*?)<\/label>/g)].some(([, field]) =>
      visibleText(field).startsWith(label),
    );
  }

  checkinMessages() {
    return CHECKIN_MESSAGES.filter((message) => this.text.includes(message));
  }
}

/** Uma pessoa com o próprio navegador: guarda os cookies e segue redirecionamentos. */
class Person {
  #cookies = new Map();

  async open(url, init = {}) {
    const target = new URL(url, WEB);
    const cookie = [...this.#cookies].map(([name, value]) => `${name}=${value}`).join('; ');
    const response = await fetch(target, {
      ...init,
      headers: cookie ? { cookie } : {},
      redirect: 'manual',
      signal: AbortSignal.timeout(10_000),
    });
    for (const line of response.headers.getSetCookie()) {
      const [, name, value] = /^([^=]+)=([^;]*)/.exec(line);
      if (value === '' || /max-age=0/i.test(line)) this.#cookies.delete(name);
      else this.#cookies.set(name, value);
    }
    const html = await response.text();
    const location = response.headers.get('location');
    if (response.status >= 300 && response.status < 400 && location) {
      return this.open(new URL(location, target));
    }
    return new Page(response.status, target.href, html);
  }

  follow(page, text) {
    const link = [...page.html.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/g)].find(
      ([, content]) => visibleText(content) === text,
    );
    if (!link)
      throw new Error(`Não há link "${text}" em ${page.url} (${page.status}): ${page.text}`);
    return this.open(new URL(attribute(link[0], 'href'), page.url));
  }

  /** Preenche os campos pelo começo do rótulo e aperta o botão. O resto vai como está na página. */
  submit(page, button, fields = {}) {
    const form = page.form(button);
    if (!form)
      throw new Error(`Não há botão "${button}" em ${page.url} (${page.status}): ${page.text}`);
    const body = new URLSearchParams();
    const missing = new Set(Object.keys(fields));
    for (const [, label] of form.matchAll(/<label>([\s\S]*?)<\/label>/g)) {
      const name = Object.keys(fields).find((field) => visibleText(label).startsWith(field));
      const input = /<input\b[^>]*>/.exec(label)[0];
      body.set(attribute(input, 'name'), name ? fields[name] : attribute(input, 'value'));
      missing.delete(name);
    }
    if (missing.size > 0) throw new Error(`Não há campo "${[...missing]}" em ${page.url}`);
    const action = new URL(attribute(form, 'action'), page.url);
    return this.open(action, { method: 'POST', body });
  }

  async logIn([email, password]) {
    const page = await this.follow(await this.open('/'), 'Entrar');
    const landed = await this.submit(page, 'Entrar', { 'E-mail': email, Senha: password });
    if (!landed.form('Sair')) throw new Error(`${email} não entrou: ${landed.text}`);
  }

  async logOut() {
    const page = await this.submit(await this.open('/'), 'Sair');
    if (page.form('Sair')) throw new Error('A sessão continua aberta depois de sair');
  }

  async ownEvents() {
    return this.follow(await this.open('/'), 'Área do organizador');
  }

  async fillNewEvent(event) {
    return this.submit(
      await this.follow(await this.ownEvents(), 'Criar evento'),
      'Criar rascunho',
      {
        Nome: event.name,
        'Data e hora': event.startsAt,
        Local: event.location,
        Lotação: event.capacity,
        Preço: event.price,
      },
    );
  }

  async createEvent(event) {
    const page = await this.fillNewEvent(event);
    if (page.title !== event.name || page.value('Estado') !== 'Rascunho') {
      throw new Error(`Evento não criado (${page.status}): ${page.text}`);
    }
    return page;
  }

  async createPublished(event) {
    const page = await this.submit(await this.createEvent(event), 'Publicar');
    if (page.value('Estado') !== 'Publicado') throw new Error(`Não publicou: ${page.text}`);
    return { page, id: (await listedEvent(event.name)).id };
  }

  checkIn(managePage, code) {
    return this.submit(managePage, 'Validar entrada', { 'Código do ingresso': code });
  }
}

async function showcase(person = new Person()) {
  const page = await person.open('/');
  if (page.status !== 200 || page.title !== 'Eventos') {
    throw new Error(`A vitrine não abriu (${page.status}): ${page.text}`);
  }
  return page;
}

// API de parceiros

async function api(path, { body, key = KEY } = {}) {
  const headers = {};
  if (key !== null) headers['X-Api-Key'] = key;
  if (body) headers['Content-Type'] = 'application/json';
  const response = await fetch(`${API}/api/partner${path}`, {
    method: body ? 'POST' : 'GET',
    headers,
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  });
  return { status: response.status, body: await response.json() };
}

const buy = (eventId, cardNumber, buyerEmail = 't2@example.com') =>
  api(`/events/${eventId}/purchases`, { body: { buyerEmail, cardNumber } });

async function listing() {
  const { status, body } = await api('/events');
  if (status !== 200 || !Array.isArray(body)) {
    throw new Error(`A listagem respondeu ${status}: ${JSON.stringify(body)}`);
  }
  return body;
}

async function listedEvent(name) {
  const event = (await listing()).find((item) => item.name === name);
  if (!event) throw new Error(`"${name}" não está na listagem da API`);
  return event;
}

const isListed = async (name) => (await listing()).some((event) => event.name === name);
const seatsOnApi = async (name) => (await listedEvent(name)).availableSeats;
const ticketStatus = async (id) => (await api(`/tickets/${id}`)).body.status;

/** Compra que precisa ser aceita: 202, com os três campos do contrato. */
async function buyAccepted(label, eventId, cardNumber) {
  const at = Date.now();
  const { status, body } = await buy(eventId, cardNumber);
  const accepted =
    status === 202 &&
    isDeepStrictEqual(Object.keys(body).sort(), ['code', 'status', 'ticketId']) &&
    body.status === 'pending' &&
    [body.ticketId, body.code].every((text) => typeof text === 'string' && text !== '');
  check(`compra de ${label} pela API responde 202 com pending`, accepted, { status, ...body });
  if (!accepted) throw new Error(`Sem o ingresso ${label} não dá para continuar`);
  return { id: body.ticketId, code: body.code, at };
}

// Prazos

const seconds = (ms) => `${(ms / 1000).toFixed(1)} s`;

/** Relê até obter o valor. Só vale o que foi lido até `limit` ms depois de `since`. */
async function checkWithin(description, { limit, since, read, wanted }) {
  let got;
  let elapsed;
  do {
    if (got !== undefined) await sleep(200);
    got = await read();
    elapsed = Date.now() - since;
  } while (!isDeepStrictEqual(got, wanted) && elapsed < limit);
  const ok = isDeepStrictEqual(got, wanted) && elapsed <= limit;
  check(
    `${description} em até ${limit / 1000} s`,
    ok,
    `${JSON.stringify(got)} em ${seconds(elapsed)}`,
  );
}

function checkStillBefore(limit, since, what) {
  const elapsed = Date.now() - since;
  check(
    `tudo isso antes de completar ${limit / 1000} s da compra de ${what}`,
    elapsed < limit,
    seconds(elapsed),
  );
}

const waitUntil = (instant) => sleep(Math.max(0, instant - Date.now()));

const checkConfirmed = (label, ticket) =>
  checkWithin(`${label} fica confirmed`, {
    limit: 5000,
    since: ticket.at,
    read: () => ticketStatus(ticket.id),
    wanted: 'confirmed',
  });

// Datas, no horário de Brasília, que é o que o produto usa.

const brasilia = (date) => new Date(date.getTime() - 3 * 60 * 60 * 1000).toISOString().slice(0, 16);

function nextMonth() {
  const [year, month] = brasilia(new Date()).split('-').map(Number);
  // `month` conta a partir de 1 e `Date.UTC` a partir de 0, então já é o mês seguinte.
  return `${new Date(Date.UTC(year, month, 15)).toISOString().slice(0, 10)}T21:00`;
}

const newEvent = (label, capacity, price) => ({
  name: `${label} do fluxo ${RUN}`,
  startsAt: nextMonth(),
  location: `Palco ${label} ${RUN}`,
  capacity,
  price,
});

const E1 = newEvent('E1', '2', '100,00');
const E2 = newEvent('E2', '1', '20,00');
const E3 = newEvent('E3', '5', '50,00');

const steps = {
  async 2(s) {
    s.a = new Person();
    await s.a.logIn(ORGANIZER_A);
    s.manageE1 = (await s.a.createEvent(E1)).url;
    await s.a.logOut();
    check(
      'deslogado, a vitrine não mostra E1',
      !(await showcase(s.a)).text.includes(E1.name),
      'ausente',
    );
    check('a listagem da API não mostra E1', !(await isListed(E1.name)), 'ausente');
  },

  async 3(s) {
    await s.a.logIn(ORGANIZER_A);
    const name = `Evento de ontem ${RUN}`;
    const yesterday = brasilia(new Date(Date.now() - 24 * 60 * 60 * 1000));
    const page = await s.a.fillNewEvent({ ...E1, name, startsAt: yesterday });
    check(
      'criar evento com a data de ontem é rejeitado',
      page.status >= 400 && page.alerts !== '',
      page.alerts,
    );
    check(
      'o evento de ontem não foi criado',
      !(await s.a.ownEvents()).text.includes(name),
      'fora da lista de A',
    );
  },

  async 4(s) {
    const page = await s.a.submit(await s.a.open(s.manageE1), 'Publicar');
    checkEqual('E1 fica publicado', page.value('Estado'), 'Publicado');
    const article = (await showcase()).article(E1.name);
    check('E1 aparece na vitrine', article !== undefined, article?.text ?? 'ausente');
    const { id, startsAt, ...event } = await listedEvent(E1.name);
    check('E1 aparece na listagem da API com id', typeof id === 'string' && id !== '', id);
    checkEqual('E1 na API tem 2 vagas, 10000 centavos e só os campos do contrato', event, {
      name: E1.name,
      priceCents: 10000,
      availableSeats: 2,
    });
    checkEqual(
      'E1 na API tem a data de início em ISO 8601 com fuso',
      startsAt,
      `${E1.startsAt}:00-03:00`,
    );
    s.e1 = id;
  },

  async 5(s) {
    s.buyer = new Person();
    const signUp = await s.buyer.follow(await s.buyer.open('/'), 'Criar conta');
    const home = await s.buyer.submit(signUp, 'Criar conta', {
      Nome: 'Pessoa do fluxo',
      'E-mail': `fluxo-${RUN}@example.com`,
      Senha: 'senha-do-fluxo',
    });
    check('a conta nova é criada e entra', home.form('Sair') !== undefined, home.url);

    const eventPage = await s.buyer.follow(await showcase(s.buyer), E1.name);
    const at = Date.now();
    await s.buyer.submit(eventPage, 'Comprar', { 'Número do cartão': APPROVED });
    const ticket = async () => {
      const page = await s.buyer.follow(await s.buyer.open('/'), 'Meus ingressos');
      const text = page.article(E1.name)?.text;
      if (!text) return { status: 'ausente' };
      return {
        status: /Status: (\S+)/.exec(text)?.[1] ?? text,
        code: /Código: (\S+)/.exec(text)?.[1] ?? '',
      };
    };
    const { status, code } = await ticket();
    checkEqual('em "Meus ingressos", o ingresso de E1 aparece pendente', status, 'pendente');
    check('"Meus ingressos" mostra o código C1', Boolean(code), code ?? 'ausente');
    s.c1 = code;
    await checkWithin('o ingresso C1 aparece confirmado', {
      limit: 5000,
      since: at,
      read: ticket,
      wanted: { status: 'confirmado', code },
    });
  },

  async 6(s) {
    s.t2 = await buyAccepted('T2', s.e1, SLOW_DECLINED);
    checkEqual('a listagem mostra E1 com availableSeats 0', await seatsOnApi(E1.name), 0);
  },

  async 7(s) {
    checkEqual('outra compra de E1 pela API responde 409 sold_out', await buy(s.e1, APPROVED), {
      status: 409,
      body: { error: 'sold_out' },
    });
    const home = await showcase(s.buyer);
    const pages = {
      'na lista da vitrine': home.article(E1.name),
      'na página de E1': await s.buyer.follow(home, E1.name),
    };
    for (const [where, page] of Object.entries(pages)) {
      const text = page?.text ?? 'ausente';
      check(
        `o participante vê Ingressos esgotados ${where}`,
        text.includes('Ingressos esgotados'),
        text,
      );
    }
    checkStillBefore(30_000, s.t2.at, 'T2');
  },

  async 8(s) {
    await waitUntil(s.t2.at + 45_000);
    checkEqual(
      '45 s depois da compra, T2 está declined, com os campos do contrato',
      await api(`/tickets/${s.t2.id}`),
      {
        status: 200,
        body: {
          ticketId: s.t2.id,
          code: s.t2.code,
          eventId: s.e1,
          status: 'declined',
          checkedIn: false,
        },
      },
    );
    checkEqual('E1 volta a ter availableSeats 1', await seatsOnApi(E1.name), 1);
    s.t3 = await buyAccepted('T3', s.e1, APPROVED);
    await checkConfirmed('T3', s.t3);
  },

  async 9(s) {
    const sold = async () => {
      const page = await s.a.open(s.manageE1);
      return { Lotação: page.value('Lotação'), Preço: page.value('Preço') };
    };
    const rejected = await s.a.submit(await s.a.open(s.manageE1), 'Salvar', { Lotação: '1' });
    check(
      'reduzir a lotação de E1 para 1 é rejeitado',
      rejected.status >= 400 && rejected.alerts !== '',
      rejected.alerts,
    );
    checkEqual('E1 continua como estava', await sold(), { Lotação: '2', Preço: 'R$ 100,00' });
    await s.a.submit(await s.a.open(s.manageE1), 'Salvar', { Lotação: '3', Preço: '150,00' });
    checkEqual('mudar o preço para R$ 150,00 e a lotação para 3 é aceito', await sold(), {
      Lotação: '3',
      Preço: 'R$ 150,00',
    });
    s.t4 = await buyAccepted('T4', s.e1, APPROVED);
    await checkConfirmed('T4', s.t4);
    checkEqual('painel de E1', (await s.a.open(s.manageE1)).dashboard(), {
      Confirmados: '3',
      Pendentes: '0',
      'Check-ins': '0',
      'Vagas disponíveis': '0',
      Receita: 'R$ 350,00',
      Estornados: '0',
    });
  },

  async 10(s) {
    const page = await s.a.open(s.manageE1);
    for (const [label, code, message] of [
      ['C1', s.c1, 'Entrada liberada'],
      ['C1 de novo', s.c1, 'Ingresso já utilizado'],
      ['C2', s.t2.code, 'Ingresso não confirmado'],
      ['ZZZZZZZZ', 'ZZZZZZZZ', 'Ingresso inválido para este evento'],
    ]) {
      const result = await s.a.checkIn(page, code);
      checkEqual(`check-in de ${label} em E1`, result.checkinMessages(), [message]);
    }
    checkEqual(
      'o painel de E1 passa a mostrar Check-ins 1',
      (await s.a.open(s.manageE1)).value('Check-ins'),
      '1',
    );
  },

  async 11(s) {
    const secrets = [
      E1.name,
      E1.location,
      'R$ 350,00',
      'R$ 150,00',
      s.c1,
      s.t2.code,
      s.t3.code,
      s.t4.code,
    ];
    secrets.push(
      E1.startsAt,
      E1.startsAt.slice(0, 10).split('-').reverse().join('/'),
      ...DASHBOARD_LABELS,
    );
    const checkHidden = async (who, person) => {
      const page = await person.open(s.manageE1);
      // Pelo HTML inteiro, para pegar também o valor de um campo de formulário.
      const leaked = secrets.filter((secret) => decode(page.html).includes(secret));
      check(`${who}, o endereço da gestão de E1 não exibe dados dele`, leaked.length === 0, {
        status: page.status,
        título: page.title,
        vazou: leaked,
      });
    };
    const b = new Person();
    await b.logIn(ORGANIZER_B);
    check(
      'a lista de eventos de B não mostra E1',
      !(await b.ownEvents()).text.includes(E1.name),
      'ausente',
    );
    await checkHidden('como organizador B', b);
    const { id } = await b.createPublished(E2);
    const { code: c3 } = await buyAccepted('E2 (código C3)', id, APPROVED);

    const participant = new Person();
    await participant.logIn(PARTICIPANT);
    await checkHidden('como o participante da seed', participant);
    await participant.logOut();
    await checkHidden('deslogado', participant);

    const result = await s.a.checkIn(await s.a.open(s.manageE1), c3);
    checkEqual('de volta como A, check-in de C3 em E1', result.checkinMessages(), [
      'Ingresso inválido para este evento',
    ]);
  },

  async 12(s) {
    const { page, id } = await s.a.createPublished(E3);
    s.e3 = id;
    s.openPageE3 = page;
    s.t5 = await buyAccepted('T5', id, SLOW_APPROVED);
    s.t6 = await buyAccepted('T6 (código C6)', id, APPROVED);
    await checkConfirmed('T6', s.t6);
    checkEqual('T5 ainda está pending', await ticketStatus(s.t5.id), 'pending');
    const confirmation = await s.a.follow(s.openPageE3, 'Cancelar evento');
    s.cancelledAt = Date.now();
    const cancelled = await s.a.submit(confirmation, 'Confirmar cancelamento');
    checkEqual('E3 fica cancelado', cancelled.value('Estado'), 'Cancelado');
    checkStillBefore(30_000, s.t5.at, 'T5');
  },

  async 13(s) {
    await checkWithin('T6 está refunded e T5 está cancelled', {
      limit: 10_000,
      since: s.cancelledAt,
      read: async () => ({ T6: await ticketStatus(s.t6.id), T5: await ticketStatus(s.t5.id) }),
      wanted: { T6: 'refunded', T5: 'cancelled' },
    });
    check('E3 sai da vitrine', !(await showcase()).text.includes(E3.name), 'ausente');
    check('E3 sai da listagem da API', !(await isListed(E3.name)), 'ausente');
    checkEqual(
      'compra de E3 pela API responde 404 event_not_available',
      await buy(s.e3, APPROVED),
      {
        status: 404,
        body: { error: 'event_not_available' },
      },
    );
    const read = async () => {
      const page = await s.a.open(s.openPageE3.url);
      return {
        página: page,
        nome: page.title,
        Lotação: page.value('Lotação'),
        Preço: page.value('Preço'),
      };
    };
    const { página: page, ...before } = await read();
    const editable =
      page.form('Salvar') !== undefined || page.hasField('Lotação') || page.hasField('Preço');
    check('a gestão de E3 não oferece edição', page.status === 200 && !editable, page.title);
    const stale = await s.a.submit(s.openPageE3, 'Salvar', {
      Nome: 'Editado',
      Lotação: '9',
      Preço: '1,00',
    });
    const { página: _, ...after } = await read();
    checkEqual(
      `salvar pela página que já estava aberta não muda E3 (${stale.status})`,
      after,
      before,
    );
    checkEqual('E3 mantém os dados com que foi criado', after, {
      nome: E3.name,
      Lotação: '5',
      Preço: 'R$ 50,00',
    });
  },

  async 14(s) {
    await waitUntil(s.t5.at + 45_000);
    checkEqual(
      '45 s depois da compra, T5 continua cancelled',
      await ticketStatus(s.t5.id),
      'cancelled',
    );
    checkEqual('T6 continua refunded', await ticketStatus(s.t6.id), 'refunded');
    let page = await s.a.open(s.openPageE3.url);
    checkEqual('painel de E3', page.dashboard(), {
      Confirmados: '0',
      Pendentes: '0',
      'Check-ins': '0',
      'Vagas disponíveis': '0',
      Receita: 'R$ 0,00',
      Estornados: '1',
    });
    if (page.form('Validar entrada')) page = await s.a.checkIn(page, s.t6.code);
    checkEqual('check-in de C6 em E3', page.checkinMessages(), ['Evento cancelado']);
  },

  async 15(s) {
    for (const label of ['E4', 'E5']) {
      const event = newEvent(label, '5', '10,00');
      const { page, id } = await s.a.createPublished(event);
      const at = Date.now();
      checkEqual(
        `30 compras simultâneas de ${label}: 5 respostas 202 e 25 respostas 409`,
        burst(id),
        {
          202: 5,
          409: 25,
        },
      );
      await checkWithin(`o painel de ${label} mostra Confirmados 5 e Vagas disponíveis 0`, {
        limit: 10_000,
        since: at,
        read: async () => {
          const { Confirmados, 'Vagas disponíveis': vagas } = (
            await s.a.open(page.url)
          ).dashboard();
          return { Confirmados, vagas };
        },
        wanted: { Confirmados: '5', vagas: '0' },
      });
    }
  },

  async 16(s) {
    const body = { buyerEmail: 't2@example.com', cardNumber: APPROVED };
    const routes = {
      'GET /events': ['/events'],
      'POST /events/{id}/purchases': [`/events/${s.e1}/purchases`, { body }],
      'GET /tickets/{id}': [`/tickets/${s.t2.id}`],
    };
    for (const [route, [path, options]] of Object.entries(routes)) {
      for (const [how, key] of [
        ['sem o cabeçalho', null],
        ['com chave errada', 'chave-errada'],
      ]) {
        checkEqual(
          `${route} ${how} responde 401 unauthorized`,
          await api(path, { ...options, key }),
          {
            status: 401,
            body: { error: 'unauthorized' },
          },
        );
      }
    }
    checkEqual(
      'compra com "cardNumber":"123" responde 422 invalid_request',
      await buy(s.e1, '123'),
      {
        status: 422,
        body: { error: 'invalid_request' },
      },
    );
    checkEqual(
      'consulta de ticketId inexistente responde 404 ticket_not_found',
      await api('/tickets/tkt_naoexiste'),
      {
        status: 404,
        body: { error: 'ticket_not_found' },
      },
    );
  },
};

/** O comando do passo 15, como está no brief. Devolve quantas respostas houve de cada código. */
function burst(eventId) {
  const command = `seq 30 | xargs -P 30 -I{} curl -s -o /dev/null -w "%{http_code}\\n" \\
  -X POST "$API/api/partner/events/$EVENT/purchases" \\
  -H "X-Api-Key: $KEY" -H "Content-Type: application/json" \\
  -d '{"buyerEmail":"carga{}@example.com","cardNumber":"4000000000000001"}' | sort | uniq -c`;
  const { stdout } = spawnSync('sh', ['-c', command], {
    env: { ...process.env, API, KEY, EVENT: eventId },
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
    timeout: 60_000,
  });
  const lines = stdout.trim().split('\n');
  return Object.fromEntries(
    lines.map((line) => line.trim().split(/\s+/).reverse()).map(([code, n]) => [code, Number(n)]),
  );
}

function fromReadme(pattern) {
  const match = pattern.exec(readme);
  if (!match) throw new Error(`O README.md não tem ${pattern}`);
  return match.slice(1);
}

const state = {};
for (const [number, run] of Object.entries(steps)) {
  step = Number(number);
  try {
    await run(state);
  } catch (error) {
    check('o passo foi até o fim', false, error.message);
  }
  // Cada passo usa o que os anteriores deixaram.
  if (failed > 0) {
    console.log(`Parou no passo ${step}, com ${failed} verificação(ões) reprovada(s)`);
    process.exit(1);
  }
}
console.log(`Passos 2 a 16: ${passed} verificações aprovadas`);
