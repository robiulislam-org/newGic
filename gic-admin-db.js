// ══════════════════════════════════════════════════════════════════════
// GIC অ্যাডমিন ডাটাবেস সেতু (dashboard)
// নিরাপত্তা আপডেটের পর ওয়েবসাইটের পাবলিক চাবি দিয়ে শিক্ষক/আবেদন/বুকিং/রিভিউ
// সরাসরি বদলানো যায় না। ড্যাশবোর্ড যেন আগের মতোই কাজ করে, তাই এই ফাইল
// ড্যাশবোর্ডের db.from(...) কাজগুলোকে অ্যাডমিন পাসওয়ার্ডসহ নিরাপদ ফাংশন
// gic_admin_db দিয়ে পাঠায়। ফাংশনটি এখনো ডাটাবেসে না থাকলে আগের পদ্ধতিতেই চলে।
// ══════════════════════════════════════════════════════════════════════
(function () {
  const ADMIN_TABLES = new Set(['teachers', 'teacher_applications', 'teacher_bookings', 'teacher_reviews', 'institution_reviews', 'analytics_events']);
  let rpcMissing = false;

  function adminPass() {
    try { if (typeof authPwd !== 'undefined' && authPwd) return authPwd; } catch (e) {}
    try { return sessionStorage.getItem('gic_admin_pwd') || localStorage.getItem('gic_admin_pwd_persist'); } catch (e) { return null; }
  }

  class AdminQuery {
    constructor(client, origFrom, table) {
      this.c = client; this.origFrom = origFrom; this.t = table;
      this.op = 'select'; this.values = null; this.filters = []; this.orders = []; this.lim = null;
      this.join = false; this.one = null; this.calls = [];
    }
    _rec(name, args) { this.calls.push([name, args]); return this; }
    select(cols) { if (this.op === 'select') this.join = /teachers\s*\(/.test(cols || ''); return this._rec('select', [...arguments]); }
    insert(v) { this.op = 'insert'; this.values = v; return this._rec('insert', [...arguments]); }
    update(v) { this.op = 'update'; this.values = v; return this._rec('update', [...arguments]); }
    delete() { this.op = 'delete'; return this._rec('delete', [...arguments]); }
    eq(col, val) { this.filters.push({ col, op: 'eq', val }); return this._rec('eq', [...arguments]); }
    neq(col, val) { this.filters.push({ col, op: 'neq', val }); return this._rec('neq', [...arguments]); }
    ilike(col, val) { this.filters.push({ col, op: 'ilike', val }); return this._rec('ilike', [...arguments]); }
    gte(col, val) { this.filters.push({ col, op: 'gte', val }); return this._rec('gte', [...arguments]); }
    lte(col, val) { this.filters.push({ col, op: 'lte', val }); return this._rec('lte', [...arguments]); }
    is(col, val) { this.filters.push({ col, op: 'is', val: String(val) }); return this._rec('is', [...arguments]); }
    order(col, opts) { this.orders.push({ col, asc: !(opts && opts.ascending === false) }); return this._rec('order', [...arguments]); }
    limit(n) { this.lim = n; return this._rec('limit', [...arguments]); }
    single() { this.one = 'single'; return this._rec('single', [...arguments]); }
    maybeSingle() { this.one = 'maybe'; return this._rec('maybeSingle', [...arguments]); }

    // আগের পদ্ধতিতে (সরাসরি টেবিলে) একই কাজ চালানো
    _fallback() {
      let q = this.origFrom(this.t);
      for (const [name, args] of this.calls) q = q[name](...args);
      return q;
    }

    async _run() {
      const pass = adminPass();
      if (rpcMissing || !pass) return this._fallback();
      const { data, error } = await this.c.rpc('gic_admin_db', {
        pass_code: pass, p_table: this.t, p_op: this.op,
        p_values: this.values ?? null, p_filters: this.filters, p_order: this.orders,
        p_limit: this.lim, p_join_teacher: this.join
      });
      if (error) {
        const msg = error.message || '';
        if (error.code === 'PGRST202' || /Could not find the function|gic_admin_db/i.test(msg) && /not find|does not exist/i.test(msg)) {
          rpcMissing = true;
          return this._fallback();
        }
        return { data: null, error, count: null, status: 400 };
      }
      let rows = Array.isArray(data) ? data : [];
      if (this.one === 'single') {
        if (rows.length !== 1) return { data: null, error: { message: 'JSON object requested, multiple (or no) rows returned', code: 'PGRST116' }, status: 406 };
        return { data: rows[0], error: null, status: 200 };
      }
      if (this.one === 'maybe') return { data: rows[0] || null, error: null, status: 200 };
      return { data: rows, error: null, count: rows.length, status: 200 };
    }

    then(resolve, reject) { return this._run().then(resolve, reject); }
    catch(reject) { return this._run().catch(reject); }
  }

  window.gicWrapAdminDb = function (client) {
    if (!client || client.__gicWrapped) return client;
    const origFrom = client.from.bind(client);
    client.from = function (table) {
      return ADMIN_TABLES.has(table) ? new AdminQuery(client, origFrom, table) : origFrom(table);
    };
    client.__gicWrapped = true;
    return client;
  };
})();
