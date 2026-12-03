// Testes ponta a ponta contra o servidor rodando (BASE). Uso: node tests/e2e.js
const { chromium } = require('playwright');
require('../scripts/env').load();
const B = process.env.BASE || 'http://localhost:3000';
const SHOT = process.env.SHOT || '/tmp/claude-0/-home-user/f11b438e-ccf9-5e2d-8fda-0b1c0b942c9a/scratchpad/';
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('  ✓', m); } else { fail++; console.log('  ✗', m); } };
const stamp = Date.now().toString(36);

async function login(p, email, pw) {
  await p.goto(B + '/login'); await p.fill('#email', email); await p.fill('#password', pw);
  await Promise.all([p.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 15000 }), p.click('button.btn.full')]);
}
(async () => {
  const b = await chromium.launch(require('fs').existsSync('/opt/pw-browsers/chromium') ? { executablePath: '/opt/pw-browsers/chromium' } : {});
  const errs = [];
  const ctx = async (vp = { width: 1280, height: 860 }) => { const c = await b.newContext({ viewport: vp }); const p = await c.newPage(); p.on('pageerror', (e) => errs.push(e.message)); return { c, p }; };

  console.log('Site público');
  { const { c, p } = await ctx();
    await p.goto(B + '/'); ok((await p.title()).length > 0, 'site carrega em /');
    const html = await p.content();
    ok(!html.includes(process.env.ADMIN_EMAIL) && !html.includes(process.env.TEST_ENTERPRISE_EMAIL), 'site não expõe e-mails das contas internas');
    await p.evaluate(() => document.querySelector('[data-buy="office"]').click()); await p.waitForURL(/cadastro\?plano=office/); ok(true, 'botão Assinar Office leva ao cadastro');
    await p.goto(B + '/'); await p.evaluate(() => document.querySelector('a[data-p="entrar"]').click()); await p.waitForURL(/\/login/); ok(true, '"Já sou cliente" leva ao login');
    const r = await p.goto(B + '/app'); ok(p.url().includes('/login'), 'sem login, /app redireciona para o login');
    await p.goto(B + '/admin'); ok(p.url().includes('/login') || (await p.content()).includes('não encontrada'), 'sem login, /admin bloqueado');
    const h = await p.request.get(B + '/api/health'); ok(h.status() === 200 && (await h.json()).db === true, '/api/health responde com banco ok');
    await c.close(); }

  console.log('Cadastro, plano e isolamento');
  const emailA = `dono.${stamp}@exemplo.com`, pwA = 'SenhaForte123';
  const A = await ctx();
  { const p = A.p;
    await p.goto(B + '/cadastro?plano=office');
    await p.fill('#name', 'Ana Prado'); await p.fill('#org', 'Prado Advocacia ' + stamp); await p.fill('#email', emailA); await p.fill('#password', 'curta');
    await p.check('input[name=terms]'); await p.click('button.btn.full'); await p.waitForTimeout(500);
    ok(p.url().includes('/cadastro'), 'senha fraca é recusada pelo navegador/servidor');
    await p.fill('#password', pwA); await Promise.all([p.waitForURL(/assinatura/), p.click('button.btn.full')]);
    ok(true, 'cadastro cria conta e leva para a assinatura');
    if (!process.env.STRIPE_SECRET_KEY) ok((await p.content()).includes('não configurad'), 'sem Stripe, a tela avisa que o pagamento não está configurado');
    await p.goto(B + '/app/tarefas'); ok((await p.content()).includes('Não incluído no plano'), 'sem plano ativo, módulos ficam bloqueados');
    await p.goto(B + '/app/m/financeiro'); ok((await p.content()).includes('Não incluído'), 'módulo Business bloqueado');
    await p.screenshot({ path: SHOT + 'e-semplano.png' });
  }

  console.log('Conta de teste Enterprise');
  const T = await ctx();
  { const p = T.p;
    await login(p, process.env.TEST_ENTERPRISE_EMAIL, process.env.TEST_ENTERPRISE_PASSWORD);
    ok(p.url().endsWith('/app'), 'conta de teste entra no app');
    await p.goto(B + '/app/m/integracoes'); ok((await p.content()).includes('Em desenvolvimento'), 'módulo Enterprise liberado e marcado honestamente como em desenvolvimento');
    const r = await p.goto(B + '/admin'); ok(r.status() === 404, 'conta de teste NÃO tem acesso administrativo (404)');
    const r2 = await p.goto(B + '/admin/clientes'); ok(r2.status() === 404, 'sub-rotas admin também 404');
    // tarefas
    await p.goto(B + '/app/tarefas?nova=1'); await p.fill('input[name=title]', 'Recurso ' + stamp); await p.click('.drawer button.btn'); await p.waitForURL(/t=/);
    const taskUrl = p.url(); ok(true, 'cria tarefa');
    await p.reload(); ok((await p.content()).includes('Recurso ' + stamp), 'tarefa persiste após recarregar');
    await p.selectOption('.drawer select[name=status]', 'doing'); await p.click('text=Salvar alterações'); await p.waitForSelector('.alert.ok');
    ok((await p.textContent('.drawer')).includes('moveu para'), 'histórico registra a mudança');
    // isolamento: usuário A não pode abrir a tarefa do escritório de teste
    await A.p.goto(taskUrl.replace(B, B)); ok(!(await A.p.content()).includes('Recurso ' + stamp), 'outro escritório não vê a tarefa (isolamento)');
    // calendário
    await p.goto(B + '/app/calendario'); await p.fill('input[name=title]', 'Prazo contestação ' + stamp); await p.selectOption('select[name=type]', 'prazo');
    await p.click('form button.btn:has-text("Salvar")'); await p.waitForSelector('.alert.ok'); await p.reload();
    ok((await p.content()).includes('Prazo contestação ' + stamp), 'compromisso salvo');
    await p.click('text=Validar prazo'); await p.waitForTimeout(800); await p.reload(); ok((await p.content()).includes('Validado por'), 'prazo validado por advogado');
    // equipe + convite
    await p.goto(B + '/app/equipe'); await p.fill('input[name=name]', 'Bruno Lima'); await p.fill('input[name=email]', `bruno.${stamp}@exemplo.com`); await p.fill('input[name=title]', 'Estagiário');
    await p.click('text=Adicionar e gerar convite'); await p.waitForSelector('.alert.ok input');
    const invite = await p.inputValue('.alert.ok input'); ok(invite.includes('/redefinir?token='), 'convite gera link de criação de senha');
    // novo membro cria senha pelo link e entra
    const M = await ctx(); await M.p.goto(invite); await M.p.fill('#password', 'BrunoSenha2026'); await Promise.all([M.p.waitForURL(/login\?ok=senha/), M.p.click('button.btn.full')]);
    ok(true, 'membro define a própria senha'); await M.p.goto(invite); await M.p.fill('#password', 'OutraSenha2026'); await M.p.click('button.btn.full'); await M.p.waitForSelector('.alert.err');
    ok(true, 'link de convite é de uso único');
    await login(M.p, `bruno.${stamp}@exemplo.com`, 'BrunoSenha2026'); ok(M.p.url().endsWith('/app'), 'membro entra');
    // chat
    await p.goto(B + '/app/chat'); await p.check('input[name=members]'); await p.click('text=Começar'); await p.waitForURL(/c=/);
    await p.fill('input[aria-label=Mensagem]', 'Olá Bruno ' + stamp); await p.click('button:has-text("Enviar")'); await p.waitForSelector('text=Olá Bruno ' + stamp);
    await M.p.goto(p.url()); await M.p.waitForSelector('text=Olá Bruno ' + stamp, { timeout: 8000 }); ok(true, 'mensagem chega para o outro membro');
    await M.p.fill('input[aria-label=Mensagem]', 'Recebido ' + stamp); await M.p.click('button:has-text("Enviar")');
    await p.waitForSelector('text=Recebido ' + stamp, { timeout: 9000 }); ok(true, 'resposta aparece sozinha (atualização periódica)');
    const evil = await A.p.request.get(B + '/api/chat?c=' + new URL(p.url()).searchParams.get('c')); ok(evil.status() === 400, 'outro escritório não lê a conversa pela API');
    const csrf = await p.request.post(B + '/api/chat', { headers: { Origin: 'https://site-malicioso.com', 'Content-Type': 'application/json' }, data: { c: 'x', body: 'oi' } }); ok(csrf.status() === 403, 'POST de outra origem é bloqueado');
    // membro não gerencia equipe
    await M.p.goto(B + '/app/equipe'); ok((await M.p.content()).includes('Somente o responsável'), 'membro comum não gerencia a equipe');
    // avaliação
    await p.goto(B + '/app/avaliar'); await p.click('label[for=r5]'); await p.fill('textarea[name=comment]', 'Ótimo ' + stamp); await p.click('text=Enviar avaliação'); await p.waitForSelector('.alert.ok'); ok(true, 'avaliação registrada');
    await p.goto(B + '/app/historico'); ok((await p.content()).includes('avaliou a plataforma'), 'histórico mostra as ações');
    await p.setViewportSize({ width: 390, height: 844 }); await p.goto(B + '/app'); await p.screenshot({ path: SHOT + 'e-mobile.png' });
    const ov = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(ov <= 1, 'sem rolagem horizontal no celular');
    await p.click('.mbtn'); await p.waitForTimeout(400); ok(await p.isVisible('.side a.it'), 'menu abre no celular');
    await M.c.close();
  }

  console.log('Administrador');
  const D = await ctx();
  { const p = D.p;
    await login(p, process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD); ok(p.url().endsWith('/admin'), 'admin entra no painel');
    const html = await p.content(); ok(html.includes('Clientes ativos') && html.includes('Receita por mês'), 'métricas exibidas');
    await p.screenshot({ path: SHOT + 'e-admin.png', fullPage: true });
    await p.goto(B + '/admin/clientes?q=' + stamp); ok((await p.content()).includes('Prado Advocacia ' + stamp), 'novo cliente aparece na lista');
    await p.click(`text=Prado Advocacia ${stamp}`); await p.waitForURL(/clientes\//);
    await p.selectOption('select[name=plan]', 'office'); await p.click('text=Aplicar'); await p.waitForSelector('.alert.ok');
    await A.p.goto(B + '/app/tarefas'); ok(!(await A.p.content()).includes('Não incluído no plano'), 'plano manual libera os módulos do cliente');
    await p.goto(B + '/admin/feedback'); ok((await p.content()).includes('Ótimo ' + stamp), 'admin vê avaliações');
    await p.goto(B + '/admin/logs?t=admin'); ok((await p.content()).includes('ativou manualmente'), 'ação administrativa auditada');
    await p.goto(B + '/admin/sistema'); ok((await p.content()).includes('respondendo em'), 'página de disponibilidade');
    await p.goto(B + '/app'); ok(p.url().endsWith('/admin'), 'admin em /app é levado ao painel admin');
  }

  console.log('Segurança de login');
  { const { c, p } = await ctx();
    for (let i = 0; i < 6; i++) { await p.goto(B + '/login'); await p.fill('#email', emailA); await p.fill('#password', 'Errada' + i + 'xxxxx'); await p.click('button.btn.full'); await p.waitForSelector('.alert.err'); }
    ok((await p.textContent('.alert.err')).includes('Muitas tentativas'), 'bloqueio após várias senhas erradas');
    await p.goto(B + '/recuperar'); await p.fill('#email', 'naoexiste.' + stamp + '@x.com'); await p.click('button.btn.full'); await p.waitForSelector('.alert.ok');
    ok((await p.textContent('.alert.ok')).includes('Se houver uma conta'), 'recuperação não revela se o e-mail existe');
    await p.goto(B + '/redefinir?token=' + 'x'.repeat(40)); await p.fill('#password', 'NovaSenha2026'); await p.click('button.btn.full'); await p.waitForSelector('.alert.err'); ok(true, 'token inválido é recusado');
    const cookies = await A.c.cookies(); const ck = cookies.find((x) => x.name === 'nx_session'); ok(ck && ck.httpOnly && ck.sameSite === 'Lax', 'cookie de sessão httpOnly + SameSite');
    await c.close(); }

  ok(errs.length === 0, 'nenhum erro de JavaScript nas páginas' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  console.log(`\n${pass} passaram, ${fail} falharam`);
  await b.close(); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('ERRO NO TESTE:', e.message); process.exit(1); });
