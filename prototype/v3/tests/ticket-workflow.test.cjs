const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
function fixture() {
  const state = {
    session: { role: 'rp_admin', email: 'admin@demo', totpBound: true, totpVerified: true },
    tenants: [
      { id: 'a', name: 'Tenant A', ownerEmail: 'merchant@demo', status: 'FROZEN', members: [] },
      { id: 'b', name: 'Tenant B', ownerEmail: 'other@demo', status: 'FROZEN', members: [], availableCredits: 30 },
    ],
    appeals: [], orders: [{ id: 'oa', tenant: 'Tenant A', status: 'FROZEN_DISPUTE' }, { id: 'ob', tenantId: 'b', tenant: 'Tenant B', status: 'FROZEN_DISPUTE' }],
    assets: [{ id: 'ia', tenantId: 'a', locked: true }, { id: 'ib', tenantId: 'b', locked: true }],
    credits: { free_trial: 10, monthly_current: 40, monthly_rollover: 0, elastic_permanent: 0, frozen: 7 },
    ledger: [{ id: 'historical', type: 'CONSUMED', amount: 2 }], adminLedger: [], audit: [], systemLogs: [],
  };
  let sequence = 0;
  const context = { console, V3Ids: { make: () => 'id-' + ++sequence }, V3Store: { getState: () => state, ensureAdminShape() {}, isStorageCurrent: () => true, emit() {}, DEMO_ACCOUNT: { email: 'merchant@demo' } } };
  context.window = context;
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/store-tickets.js'), 'utf8'), context);
  const store = context.V3Store;
  const add = (type = 'OTHER', tenantId = 'a') => { const ticket = { id: 't-' + ++sequence, tenantId, tenant: tenantId === 'a' ? 'Tenant A' : 'Tenant B', submitterEmail: tenantId === 'a' ? 'merchant@demo' : 'other@demo', type, status: 'OPEN', version: 0, history: [] }; state.appeals.push(ticket); return ticket; };
  const run = (ticket, action, extra = {}) => store.processTicket(ticket.id, ticket.tenantId, { version: ticket.version, action, reply: 'Verified response', ...extra });
  const role = (value) => { state.session = { role: value, email: value === 'rp_merchant' ? 'merchant@demo' : value + '@demo', totpBound: true, totpVerified: true }; };
  return { state, context, store, add, run, role };
}

test('all five ticket types can be submitted and merchant reads only own account within own tenant', () => {
 const f = fixture(); f.role('rp_merchant');
 for (const type of ['LOCK_IMAGE','UNFREEZE','CREDIT_ISSUE','ACCOUNT_ISSUE','OTHER']) assert.equal(f.store.createMerchantTicket({type,summary:'Test',description:'Details'}).ok,true);
 f.add('OTHER','b'); const own = f.add(); own.submitterEmail = 'another@demo';
 assert.equal(f.store.listMyTickets().length,5);
 assert.equal(f.store.getTicket(own.id,'a'),null);
 assert.equal(f.store.listAdminTickets().length,0);
});

test('all five types support meaningful reply and resolved result visible to submitter', () => {
 for (const type of ['LOCK_IMAGE','UNFREEZE','CREDIT_ISSUE','ACCOUNT_ISSUE','OTHER']) {
  const f=fixture(),t=f.add(type); assert.equal(f.run(t,'ACCEPT').ok,true); assert.equal(t.status,'IN_REVIEW');
  assert.equal(f.run(t,'REPLY',{reply:'Investigating'}).ok,true);
  assert.equal(f.run(t,'RESOLVE',{reply:'Resolved after investigation'}).ok,true);
  assert.equal(t.resolution.reply,'Resolved after investigation'); assert.equal(t.history.length,3);
  f.role('rp_merchant'); assert.equal(f.store.getTicket(t.id,'a').resolution.reply,'Resolved after investigation');
 }
});

test('forged merchant, missing 2FA, wrong role and wrong tenant reject writes without effects', () => {
 const f=fixture(),t=f.add('CREDIT_ISSUE');
 f.role('rp_merchant'); assert.equal(f.run(t,'RESOLVE').ok,false);
 f.role('rp_admin'); f.state.session.totpVerified=false; assert.equal(f.run(t,'RESOLVE').ok,false);
 f.role('rp_tech_support'); assert.equal(f.run(t,'CREDIT_ADJUST',{amount:'5'}).ok,false);
 f.role('rp_admin'); assert.equal(f.store.processTicket(t.id,'b',{action:'RESOLVE',reply:'x',version:0}).ok,false);
 assert.equal(t.status,'OPEN'); assert.equal(f.state.ledger.length,1);
});

test('order support handles financial tickets while tech support handles image/account tickets', () => {
 const f=fixture(); f.role('rp_order_support');
 assert.equal(f.run(f.add('ACCOUNT_ISSUE'),'RESOLVE').ok,false);
 assert.equal(f.run(f.add('CREDIT_ISSUE'),'RESOLVE').ok,true);
 f.role('rp_tech_support');
 assert.equal(f.run(f.add('LOCK_IMAGE'),'RESOLVE').ok,true);
 assert.equal(f.run(f.add('UNFREEZE'),'UNFREEZE',{targetId:'oa'}).ok,false);
});

test('unfreeze updates exactly the selected tenant object without touching any other tenant or order', () => {
 const f=fixture(),t=f.add('UNFREEZE');
 assert.equal(f.run(t,'UNFREEZE',{targetId:'ob'}).ok,false);
 assert.equal(f.run(t,'UNFREEZE',{targetId:'TENANT'}).ok,true);
 assert.equal(f.state.tenants[0].status,'ACTIVE'); assert.equal(f.state.tenants[1].status,'FROZEN');
 assert.equal(f.state.orders[0].status,'FROZEN_DISPUTE'); assert.equal(f.state.orders[1].status,'FROZEN_DISPUTE');
});

test('financial unfreeze affects only one matching disputed order, never global subscription state', () => {
 const f=fixture(),t=f.add('UNFREEZE'); f.role('rp_order_support');
 assert.equal(f.run(t,'UNFREEZE',{targetId:'TENANT'}).ok,false);
 assert.equal(f.run(t,'UNFREEZE',{targetId:'oa'}).ok,true);
 assert.equal(f.state.orders[0].status,'SANDBOX_PAID'); assert.equal(f.state.orders[1].status,'FROZEN_DISPUTE');
 assert.equal(f.state.tenants[0].status,'FROZEN');
});

test('image unlocking requires a locked object in this ticket tenant', () => {
 const f=fixture(),t=f.add('LOCK_IMAGE');
 assert.equal(f.run(t,'UNLOCK_IMAGE',{targetId:'ib'}).ok,false);
 assert.equal(f.run(t,'UNLOCK_IMAGE',{targetId:'ia'}).ok,true);
 assert.equal(f.state.assets[0].locked,false); assert.equal(f.state.assets[1].locked,true);
});

test('existing demo installs gain actionable ticket targets without replacing current assets or reseeding resolved targets', () => {
 const f = fixture();
 f.state.tenants.push(
  { id: 'ten_01', ownerEmail: 'merchant@demo.mhyt', name: 'Merchant', status: 'ACTIVE' },
  { id: 'ten_02', ownerEmail: 'siqi@brand.demo', name: 'Brand', status: 'ACTIVE' },
  { id: 'ten_03', ownerEmail: 'xzb@shops.demo', name: 'Shop', status: 'ACTIVE' },
 );
 const originalAssets = JSON.stringify(f.state.assets);
 const unlock = f.add('LOCK_IMAGE', 'ten_01');
 const unfreeze = f.add('UNFREEZE', 'ten_01');
 const credit = f.add('CREDIT_ISSUE', 'ten_02');
 f.role('rp_order_support');
 assert.equal(f.store.ticketTargets(unlock, 'UNLOCK_IMAGE').length, 0);
 assert.equal(f.run(unfreeze, 'UNFREEZE', { targetId: 'ORD-DEMO-TK02' }).ok, false);
 assert.equal(f.run(unfreeze, 'UNFREEZE', { targetId: 'ORD-DEMO-TK01' }).ok, true);
 assert.equal(f.run(credit, 'CREDIT_ADJUST', { amount: '3' }).ok, true);
 assert.equal(f.state.tenants.find((tenant) => tenant.id === 'ten_02').availableCredits, 3);
 f.role('rp_tech_support');
 assert.equal(f.store.ticketTargets(unlock, 'UNLOCK_IMAGE')[0].id, 'AST-DEMO-TK01');
 assert.equal(f.run(unlock, 'UNLOCK_IMAGE', { targetId: 'AST-DEMO-TK01' }).ok, true);
 assert.equal(JSON.stringify(f.state.assets), originalAssets);
 Object.assign(f.state, JSON.parse(JSON.stringify(f.state)));
 assert.equal(f.store.ticketTargets(f.add('LOCK_IMAGE', 'ten_01'), 'UNLOCK_IMAGE').length, 0);
 assert.equal(f.state.ticketDemoTargets.orders.find((order) => order.id === 'ORD-DEMO-TK02').status, 'FROZEN_DISPUTE');
});

test('credit correction uses exact integers, appends scoped ledger, preserves historical consumption and frozen credits', () => {
 const f=fixture(),t=f.add('CREDIT_ISSUE');
 const history=JSON.stringify(f.state.ledger[0]);
 assert.equal(f.run(t,'CREDIT_ADJUST',{amount:'5'}).ok,true);
 assert.equal(f.state.credits.free_trial,15); assert.equal(f.state.credits.frozen,7);
 assert.equal(f.state.ledger[0].tenantId,'a'); assert.equal(f.state.ledger[0].ticketId,t.id);
 assert.equal(JSON.stringify(f.state.ledger[1]),history);
 const duplicate=f.store.processTicket(t.id,'a',{version:0,action:'CREDIT_ADJUST',amount:'5',reply:'duplicate'});
 assert.equal(duplicate.ok,false); assert.equal(f.state.credits.free_trial,15);
});

test('other tenant adjustment cannot affect the built-in merchant global demo balance', () => {
 const f=fixture(),t=f.add('CREDIT_ISSUE','b');
 assert.equal(f.run(t,'CREDIT_ADJUST',{amount:'-3'}).ok,true);
 assert.equal(f.state.tenants[1].availableCredits,27); assert.equal(f.state.credits.free_trial,10);
 assert.equal(f.state.ledger.length,1);
 assert.equal(f.state.adminLedger[0].ticketId,t.id);
});

test('merchant ledger isolates scoped adjustments and preserves the primary legacy ledger', () => {
  const f = fixture();
  const ticket = f.add('CREDIT_ISSUE','b');
  assert.equal(f.run(ticket, 'CREDIT_ADJUST', { amount: '3' }).ok, true);
  const adjustment = f.state.adminLedger[0];
  const older = { id: 'older-b', tenantId: 'b', ticketId: 'older-ticket', note: 'Older persisted adjustment' };
  f.state.ledger.push({ ...adjustment }, older);

  f.role('rp_merchant');
  assert.deepEqual(Array.from(f.store.listMerchantLedger(), (entry) => entry.id), ['historical']);

  f.state.session.email = 'other@demo';
  assert.deepEqual(Array.from(f.store.listMerchantLedger(), (entry) => entry.id), [adjustment.id, older.id]);
});

test('linked legacy ticket is readable by the verified owner and limits unfreeze to its one order', () => {
  const f = fixture();
  const ticket = f.add('UNFREEZE');
  delete ticket.submitterEmail;
  ticket.relatedOrderId = 'oa';
  f.state.orders[0].type = 'SANDBOX_SUB';
  f.state.orders.push({ id: 'second', tenantId: 'a', status: 'FROZEN_DISPUTE' });
  f.state.subscription = { status: 'FROZEN_DISPUTE', disputeTenantId: 'a', disputeOrderId: 'oa' };
  f.state.tenants[0].members.push({ email: 'member@demo' });

  f.role('rp_merchant');
  assert.equal(f.store.getTicket(ticket.id, 'a').id, ticket.id);
  f.state.session.email = 'member@demo';
  assert.equal(f.store.getTicket(ticket.id, 'a'), null);
  f.state.session.email = 'other@demo';
  assert.equal(f.store.getTicket(ticket.id, 'a'), null);
  f.role('rp_admin');
  assert.deepEqual(Array.from(f.store.ticketTargets(ticket, 'UNFREEZE'), (order) => order.id), ['oa']);
  for (const targetId of ['TENANT', 'second', 'ob']) {
    assert.equal(f.run(ticket, 'UNFREEZE', { targetId }).ok, false);
  }
  assert.equal(f.run(ticket, 'UNFREEZE', { targetId: 'oa' }).ok, true);
  assert.equal(f.state.subscription.status, 'ACTIVE');
  assert.equal(f.state.orders[2].status, 'FROZEN_DISPUTE');
  assert.equal(f.state.orders[1].status, 'FROZEN_DISPUTE');
});

test('legacy order can be resolved without guessing unbound or mismatched subscription ownership', () => {
  for (const links of [{}, { disputeTenantId: 'b', disputeOrderId: 'oa' }]) {
    const f = fixture();
    const ticket = f.add('UNFREEZE');
    delete ticket.submitterEmail;
    ticket.relatedOrderId = 'oa';
    f.state.orders[0].type = 'SANDBOX_SUB';
    f.state.subscription = { status: 'FROZEN_DISPUTE', ...links };
    assert.equal(f.run(ticket, 'UNFREEZE', { targetId: 'oa' }).ok, true);
    assert.equal(f.state.orders[0].status, 'SANDBOX_PAID');
    assert.equal(f.state.subscription.status, 'FROZEN_DISPUTE');
  }
});

test('a stale tab cannot overwrite a newer ticket adjustment saved in shared storage', () => {
  const f = fixture();
  const ticket = f.add('CREDIT_ISSUE', 'b');
  let raw = JSON.stringify(f.state);
  const storage = { getItem: () => raw, setItem: (_key, value) => { raw = value; } };
  function openTab() {
    const tab = { console, localStorage: storage };
    tab.window = tab;
    vm.createContext(tab);
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/ids.js'), 'utf8'), tab);
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/store.js'), 'utf8'), tab);
    tab.V3Store.ensureAdminShape = () => {};
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/store-tickets.js'), 'utf8'), tab);
    return tab.V3Store;
  }
  const first = openTab();
  const stale = openTab();
  const input = { version: 0, action: 'CREDIT_ADJUST', amount: '4', reply: 'Verified correction' };
  assert.equal(first.processTicket(ticket.id, ticket.tenantId, input).ok, true);
  const saved = raw;
  const conflict = stale.processTicket(ticket.id, ticket.tenantId, input);
  assert.equal(conflict.code, 'TICKET_STORAGE_CONFLICT');
  assert.match(conflict.message, /刷新/);
  assert.equal(raw, saved);
  assert.equal(stale.getState().tenants[1].availableCredits, 30);
  assert.equal(openTab().getState().tenants[1].availableCredits, 34);
});

test('fractional, zero, unsafe, unknown balance and overdraft requests fail without a financial write', () => {
 for (const amount of ['0','-0','1.5','1e3','9007199254740992','-51']) {
  const f=fixture(),t=f.add('CREDIT_ISSUE'); assert.equal(f.run(t,'CREDIT_ADJUST',{amount}).ok,false); assert.equal(f.state.ledger.length,1);
 }
 const f=fixture(),t=f.add('CREDIT_ISSUE','b'); delete f.state.tenants[1].availableCredits;
 assert.equal(f.run(t,'CREDIT_ADJUST',{amount:'3'}).ok,false);
});

test('empty replies, stale versions, rejected or legacy closed tickets cannot be processed again', () => {
 const f=fixture(),t=f.add(); assert.equal(f.run(t,'RESOLVE',{reply:' '}).ok,false);
 assert.equal(f.run(t,'ACCEPT').ok,true); assert.equal(f.run(t,'REPLY',{version:0}).ok,false);
 assert.equal(f.run(t,'REJECT').ok,true); assert.equal(f.run(t,'RESOLVE').ok,false);
 const closed=f.add();closed.status='CLOSED';assert.equal(f.run(closed,'REPLY').ok,false);
});

test('ambiguous legacy tenant mapping fails closed; valid legacy ticket keeps its status and upgrades metadata', () => {
 const f=fixture(),t=f.add();delete t.tenantId;
 assert.equal(f.store.getTicket(t.id,'a').version,0);
 delete t.tenantId;f.state.tenants.push({id:'duplicate',name:'Tenant A'});
 assert.equal(f.store.getTicket(t.id,'a'),null);assert.equal(t.status,'OPEN');
});

test('storage failures roll back ticket creation and all financial effects', () => {
 const f=fixture(),t=f.add('CREDIT_ISSUE');f.store.emit=()=>{throw new Error('QuotaExceeded');};
 assert.equal(f.run(t,'CREDIT_ADJUST',{amount:'5'}).code,'TICKET_SAVE_FAILED');
 assert.equal(f.state.credits.free_trial,10);assert.equal(f.state.appeals[0].status,'OPEN');assert.equal(f.state.ledger.length,1);
 f.role('rp_merchant');const count=f.state.appeals.length;
 assert.equal(f.store.createMerchantTicket({type:'OTHER',summary:'Test'}).code,'TICKET_SAVE_FAILED');assert.equal(f.state.appeals.length,count);
});

test('screenshots persist as data instead of expiring object URLs and arbitrary links are rejected', () => {
 const f=fixture(); f.role('rp_merchant');
 assert.equal(f.store.createMerchantTicket({type:'OTHER',summary:'Test',screenshots:[{name:'test.png',url:'data:image/png;base64,AAAA'}]}).ok,true);
 assert.equal(f.store.createMerchantTicket({type:'OTHER',summary:'Test',screenshots:[{url:'javascript:alert(1)'}]}).ok,false);
 assert.match(JSON.parse(JSON.stringify(f.state.appeals[0])).screenshots[0].url,/^data:image/);
});

test('detail renderer escapes ticket content and excludes dangerous or legacy screenshot URLs', () => {
 const f=fixture(); f.context.V3UI={formatDateTime:(v)=>v||'—',appealTypeLabel:(v)=>v,appealStatusLabel:(v)=>v};
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/ticket-ui.js'),'utf8'),f.context);
 const html=f.context.V3UI.renderTicketDetailHtml({summary:'<img src=x onerror=alert(1)>',description:'</textarea><script>alert(1)</script>',screenshots:[{url:'javascript:alert(1)'}],history:[{reply:'<script>x</script>',result:'ok'}]});
 assert.ok(!html.includes('<script>'));assert.ok(!html.includes('<img src=x'));assert.ok(!html.includes('href="javascript:'));assert.ok(html.includes('&lt;script&gt;'));assert.ok(html.includes('&lt;img src=x'));
});
