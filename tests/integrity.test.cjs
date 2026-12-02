const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const ts = require('typescript');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');

function load(file, mocks = {}) {
  const filename = path.resolve(file);
  const code = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  }).outputText;
  const module = { exports: {} };
  const context = { module, exports: module.exports, console, Date, URL, setTimeout, window: { location: { href: '' } } };
  context.require = (name) => {
    if (name in mocks) return mocks[name];
    if (name.startsWith('@/')) return load(`src/${name.slice(2)}.ts`, mocks);
    if (name.startsWith('.')) return load(path.resolve(path.dirname(filename), `${name}.ts`), mocks);
    return require(name);
  };
  vm.runInNewContext(code, context, { filename });
  return module.exports;
}

test('WhatsApp mantém acentos, emoji, quebras de linha e parâmetros sem dupla codificação', () => {
  const { whatsappRequestUrl } = load('src/lib/whatsapp.ts', { './config': { DEFAULT_WHATSAPP_NUMBER: '5522000000000' } });
  const message = 'Olá! São João ⛵\nDescrição: hóspedes & crianças + 2?';
  const url = new URL(whatsappRequestUrl('(22) 90000-0000', message));
  assert.equal(url.hostname, 'wa.me');
  assert.equal(url.pathname, '/5522900000000');
  assert.equal(url.searchParams.get('text'), message);
});

test('redirecionamentos preservam a separação entre perfis e rejeitam destino externo', () => {
  const { postLoginPath, canAccessPath } = load('src/lib/access-control.ts');
  assert.equal(postLoginPath('owner', '/anuncie/propriedade'), '/anuncie/propriedade');
  assert.equal(postLoginPath('customer', '/admin'), '/minhas-viagens');
  assert.equal(postLoginPath('owner', '//externo.example'), '/painel/owner');
  assert.equal(canAccessPath('provider', '/painel/owner/imoveis'), false);
  assert.equal(canAccessPath('admin', '/painel/provider'), true);
});

test('onboarding comercial envia o identificador autenticado ao criar a organização', () => {
  const source = fs.readFileSync(path.resolve('src/app/painel/layout.tsx'), 'utf8');
  assert.match(source, /<Onboarding userId=\{user\.id\}/);
  assert.match(source, /\{ id: userId, name: userName/);
  assert.doesNotMatch(source, /\{ id: ["']{2}, name: userName/);
});

test('onboarding comercial usa operação atômica compatível com a contenção administrativa', () => {
  const source = fs.readFileSync(path.resolve('src/lib/panel-ops.ts'), 'utf8');
  const onboarding = source.slice(source.indexOf('export async function createOrganization'), source.indexOf('export async function syncExternalCalendar'));
  assert.match(onboarding, /\.rpc\("create_supplier_organization"/);
  assert.doesNotMatch(onboarding, /\.from\("organizations"\)\.insert/);
  assert.doesNotMatch(onboarding, /\.from\("organization_members"\)\.insert/);
});

test('storage limita a mídia do fornecedor à pasta do próprio usuário', () => {
  const sql = fs.readFileSync(path.resolve('supabase/migrations/20261201163500_restore_supplier_media_uploads.sql'), 'utf8');
  assert.match(sql, /storage\.foldername\(name\)\)\[1\] = auth\.uid\(\)::text/);
  assert.match(sql, /\('rascunhos', 'imoveis', 'passeios'\)/);
  assert.match(sql, /p\.role in \('owner', 'provider'\)/);
  assert.doesNotMatch(sql, /bucket_id = 'media'\s*\);/);
});

test('curadoria converte solicitação em rascunho e reaproveita as fotos', () => {
  const sql = fs.readFileSync(path.resolve('supabase/migrations/20261201190000_property_submission_to_listing.sql'), 'utf8');
  assert.match(sql, /approve_property_submission/);
  assert.match(sql, /0, 0, 1, false, 'draft'/);
  assert.match(sql, /unnest\(v_submission\.photo_urls\)/);
  assert.match(sql, /property_id = v_property_id/);
});

test('publicação de hospedagem exige fornecedor ativo, preço e foto', () => {
  const sql = fs.readFileSync(path.resolve('supabase/migrations/20261201190000_property_submission_to_listing.sql'), 'utf8');
  assert.match(sql, /o\.status = 'active'/);
  assert.match(sql, /new\.base_price_cents <= 0/);
  assert.match(sql, /from public\.property_photos/);
  assert.match(sql, /PHOTO_REQUIRED/);
});

test('cadastro iniciado pelo anúncio preserva o destino e seleciona proprietário', () => {
  const source = fs.readFileSync(path.resolve('src/app/(site)/entrar/page.tsx'), 'utf8');
  assert.match(source, /next === "\/anuncie\/propriedade" \? \{ role: "owner" \}/);
  assert.match(source, /<Link href=\{registrationHref\}/);
});

test('prestador envia serviço para curadoria e o anúncio nasce como rascunho', () => {
  const sql = fs.readFileSync(path.resolve('supabase/migrations/20261201194500_service_submission_to_listing.sql'), 'utf8');
  assert.match(sql, /submit_service_interest/);
  assert.match(sql, /approve_service_submission/);
  assert.match(sql, /'draft', v_submission\.photo_urls\[1\]/);
  assert.match(sql, /insert into public\.service_media/);
  assert.match(sql, /service_id=v_service_id/);
});

test('cadastro de serviço preserva o destino e seleciona prestador', () => {
  const login = fs.readFileSync(path.resolve('src/app/(site)/entrar/page.tsx'), 'utf8');
  const signup = fs.readFileSync(path.resolve('src/app/(site)/cadastro/page.tsx'), 'utf8');
  assert.match(login, /next === "\/anuncie\/servico" \? \{ role: "provider" \}/);
  assert.match(signup, /requestedRole === "owner" \|\| requestedRole === "provider"/);
});

test('publicação de serviço exige prestador ativo, preço e foto', () => {
  const sql = fs.readFileSync(path.resolve('supabase/migrations/20261201194500_service_submission_to_listing.sql'), 'utf8');
  assert.match(sql, /guard_service_publication/);
  assert.match(sql, /new\.price_per_person_cents <= 0/);
  assert.match(sql, /from public\.service_media/);
  assert.match(sql, /PHOTO_REQUIRED/);
});

for (const role of ['owner', 'provider']) test(`organização recuperada corresponde ao perfil ${role} e prioriza o proprietário`, async () => {
  let effect;
  const states = [];
  const memberships = [
    { member_role: 'staff', organization: { id: 'operator-staff', name: 'Passeios', kind: 'operator' } },
    { member_role: 'staff', organization: { id: 'host-staff', name: 'Casa', kind: 'host' } },
    { member_role: 'owner', organization: { id: 'host-owner', name: 'Casa principal', kind: 'host' } },
    { member_role: 'owner', organization: { id: 'operator-owner', name: 'Passeios principal', kind: 'operator' } },
    { member_role: 'owner', organization: null },
  ];
  const sb = {
    auth: { getUser: async () => ({ data: { user: { id: 'fictional', email: 'fixture@example.invalid' } } }) },
    from: (table) => ({ select: () => ({ eq: () => table === 'profiles' ? { single: async () => ({ data: { full_name: 'Fixture', role } }) } : Promise.resolve({ data: memberships }) }) }),
  };
  const hooks = {
    useState: (initial) => { const slot = states.length; states.push(initial); return [initial, (v) => { states[slot] = v; }]; },
    useEffect: (fn) => { effect = fn; },
  };
  const { usePanelUser } = load('src/lib/use-panel-user.ts', {
    react: hooks, './config': { DEMO_MODE: false }, './supabase/client': { getSupabaseBrowserClient: () => sb }, './demo-store': {},
  });
  usePanelUser(); effect();
  await new Promise((done) => setImmediate(done));
  assert.equal(states[0].orgId, role === 'owner' ? 'host-owner' : 'operator-owner');
  assert.equal(states[1], false);
});

test('agenda sem bloqueios continua exigindo confirmação e não libera contato sem datas', () => {
  const { StayInquiryWidget } = load('src/components/booking/InquiryWidgets.tsx', {
    './CalendarMonth': { CalendarMonth: () => React.createElement('div', null, 'Calendário isolado') },
    '@/lib/config': { DEFAULT_WHATSAPP_NUMBER: '5522000000000' },
    './config': { DEFAULT_WHATSAPP_NUMBER: '5522000000000' },
  });
  const props = { name: 'Hospedagem fictícia', blockedDates: [], minNights: 2, capacity: 4, basePriceCents: 10000, priceRules: [] };
  const html = renderToStaticMarkup(React.createElement(StayInquiryWidget, props));
  assert.match(html, /Sem bloqueio na agenda/);
  assert.match(html, /Datas sem bloqueio estão sujeitas à confirmação/);
  assert.match(html, /disabled=""/);
  assert.doesNotMatch(html, /href="https:\/\/wa.me/);
  const error = renderToStaticMarkup(React.createElement(StayInquiryWidget, { ...props, availabilityError: true }));
  assert.match(error, /Não foi possível carregar a disponibilidade/);
  assert.doesNotMatch(error, /Calendário isolado/);
});

test('SEO preserva canonical próprio e não consolida páginas públicas na home', () => {
  const root = fs.readFileSync(path.resolve('src/app/layout.tsx'), 'utf8');
  const partner = fs.readFileSync(path.resolve('src/app/(site)/anuncie/page.tsx'), 'utf8');
  assert.doesNotMatch(root, /alternates:\s*\{\s*canonical:\s*["']\/["']/);
  assert.match(partner, /alternates:\s*\{\s*canonical:\s*["']\/anuncie["']/);
  assert.match(partner, /"@type": "FAQPage"/);
  assert.match(partner, /"@type": "BreadcrumbList"/);
});

test('sitemap inclui somente combos publicados e rotas privadas ficam fora da indexação', () => {
  const sitemap = fs.readFileSync(path.resolve('src/app/sitemap.ts'), 'utf8');
  const robots = fs.readFileSync(path.resolve('src/app/robots.ts'), 'utf8');
  assert.match(sitemap, /\.from\("combos"\)/);
  assert.match(sitemap, /\.eq\("status", "published"\)/);
  assert.match(sitemap, /\/combo\/\$\{combo\.slug\}/);
  assert.match(robots, /"\/anuncie\/propriedade"/);
  assert.match(robots, /"\/perfil"/);
});

test('funil de proprietários mede conversões sem conteúdo dos campos', () => {
  const analytics = fs.readFileSync(path.resolve('src/lib/analytics.ts'), 'utf8');
  const form = fs.readFileSync(path.resolve('src/app/(site)/anuncie/propriedade/page.tsx'), 'utf8');
  assert.match(analytics, /partner_page_view/);
  assert.match(analytics, /partner_signup_click/);
  assert.match(analytics, /partner_form_start/);
  assert.match(analytics, /partner_form_submit/);
  assert.match(analytics, /lodging_inquiry/);
  assert.match(form, /trackEvent\("generate_lead"/);
  assert.doesNotMatch(form, /trackEvent\([^\n]*(contact_name|contact_phone|contact_email|property_name)/);
});

function loadAnalyticsFixture(consent) {
  const filename = path.resolve('src/lib/analytics.ts');
  const code = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const module = { exports: {} };
  const storage = { getItem: (key) => key === 'vivian.analytics.consent' ? consent : null };
  const context = {
    module,
    exports: module.exports,
    console,
    process: { env: {} },
    window: { location: { hostname: 'viviantour.com.br' }, localStorage: storage },
  };
  vm.runInNewContext(code, context, { filename });
  return { analytics: module.exports, window: context.window };
}

test('evento consentido entra na fila mesmo antes do carregamento do gtag', () => {
  const fixture = loadAnalyticsFixture('granted');
  const accepted = fixture.analytics.trackEvent('partner_page_view', { page_type: 'partner_landing' });
  assert.equal(accepted, true);
  assert.equal(typeof fixture.window.gtag, 'function');
  assert.equal(fixture.window.dataLayer.length, 1);
  assert.equal(fixture.window.dataLayer[0][0], 'event');
  assert.equal(fixture.window.dataLayer[0][1], 'partner_page_view');
});

test('evento sem consentimento não cria fila nem envia dados', () => {
  const fixture = loadAnalyticsFixture(null);
  const accepted = fixture.analytics.trackEvent('partner_page_view', { page_type: 'partner_landing' });
  assert.equal(accepted, false);
  assert.equal(fixture.window.gtag, undefined);
  assert.equal(fixture.window.dataLayer, undefined);
});

test('visualização de parceiro só conclui após enfileiramento e reage ao consentimento', () => {
  const source = fs.readFileSync(path.resolve('src/components/analytics/PartnerAnalytics.tsx'), 'utf8');
  const provider = fs.readFileSync(path.resolve('src/components/analytics/AnalyticsProvider.tsx'), 'utf8');
  assert.match(source, /tracked\.current = trackEvent\(ANALYTICS_EVENTS\.partnerPageView/);
  assert.match(source, /addEventListener\(ANALYTICS_CONSENT_EVENT, trackPageView\)/);
  assert.match(provider, /dispatchEvent\(new Event\(ANALYTICS_CONSENT_EVENT\)\)/);
  assert.match(provider, /setConsent\(window\.localStorage\.getItem\(CONSENT_KEY\)\)/);
});
