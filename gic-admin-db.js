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

  // ── শুধু পড়ার কাজে: সংযোগ কেটে গেলে বা সার্ভার ব্যস্ত থাকলে নিজে থেকে আবার চেষ্টা, আর একই জিনিস একসাথে দুইবার না আনা ──
  const READS = new Set(['get_admin_auth', 'get_analytics_summary', 'get_teacher_applications', 'get_teachers_admin', 'get_teacher_bookings',
    'get_teacher_reviews_admin', 'get_students_list', 'get_student_activity', 'gic_admin_lock_seconds', 'gic_course_public_info', 'admin_overview',
    'admin_applications_list', 'admin_application_full', 'admin_application_photos', 'admin_teachers_list', 'admin_teacher_photos', 'admin_email_events',
    'admin_app_installs', 'admin_course_comments', 'admin_course_feedback', 'admin_course_orders', 'admin_course_reviews', 'admin_course_stats',
    'admin_email_access_list', 'admin_gift_requests', 'admin_list_teacher_edits', 'admin_pay_auto_list', 'admin_pay_sms_list', 'admin_pending_teacher_certificates',
    'admin_sales_summary', 'admin_student_requests', 'admin_students_v2', 'admin_teacher_certificates', 'admin_teacher_contact_clicks', 'admin_teacher_contacts',
    'admin_teacher_fees', 'admin_teacher_interest', 'admin_teacher_logins', 'admin_teacher_papers', 'admin_teacher_requests', 'admin_teacher_reviews',
    'admin_teacher_verifications', 'admin_traffic', 'admin_backup']);
  const isRead = (fn, a) => READS.has(fn) || (fn === 'gic_admin_db' && a && a.p_op === 'select');
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  // বারবার চেষ্টা করলে ঠিক হতে পারে এমন সমস্যা (ভুল পাসওয়ার্ড বা ফাংশন না থাকা নয়)
  const temporary = (res) => {
    const e = res && res.error; if (!e) return false;
    if (e.code === '57014' || res.status === 0 || res.status >= 500 && e.code !== 'P0001') return true;
    return /statement timeout|failed to fetch|networkerror|load failed|timeout|fetch/i.test(e.message || '');
  };
  const inFlight = new Map();

  window.gicWrapAdminDb = function (client) {
    if (!client || client.__gicWrapped) return client;
    const origRpc = client.rpc.bind(client);
    client.rpc = function (fn, args, opts) {
      if (!isRead(fn, args)) {
        const p = Promise.resolve(origRpc(fn, args, opts));
        // কিছু বদলালে "আজকের কাজ"-এর সংখ্যা নতুন করে আনা
        p.then((r) => { if (r && !r.error && window.GD && window.GD.soon) window.GD.soon(); }, () => {});
        return p;
      }
      const key = fn + '|' + JSON.stringify(args || {});
      if (inFlight.has(key)) return inFlight.get(key);
      const run = (async () => {
        let res;
        for (let i = 0; i < 3; i++) {
          if (i) await wait(i === 1 ? 700 : 2000);
          try { res = await origRpc(fn, args, opts); } catch (e) { res = { data: null, error: { message: (e && e.message) || 'fetch' }, status: 0 }; }
          if (!temporary(res)) break;
        }
        return res;
      })();
      inFlight.set(key, run);
      const done = () => inFlight.delete(key); run.then(done, done);
      return run;
    };
    const origFrom = client.from.bind(client);
    client.from = function (table) {
      return ADMIN_TABLES.has(table) ? new AdminQuery(client, origFrom, table) : origFrom(table);
    };
    client.__gicWrapped = true;
    return client;
  };
})();
