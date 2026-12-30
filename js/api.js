/**
 * Bua Boon 235 API Client
 * เชื่อมต่อ Google Apps Script Web App (Google Sheets + Google Drive)
 * พร้อม Demo/LocalStorage Fallback อัตโนมัติเมื่อยังไม่ได้ตั้งค่า GAS_WEB_APP_URL
 */
(function (global) {
  'use strict';

  const STORAGE_KEYS = {
    CUSTOM_URL: 'buaboon235_custom_gas_url',
    DEMO_DB: 'buaboon235_demo_db_v2',
    ADMIN_TOKEN: 'buaboon235_admin_token',
    VISIT_SESSION: 'buaboon235_visited_day',
  };

  function getEndpointUrl() {
    const custom = (localStorage.getItem(STORAGE_KEYS.CUSTOM_URL) || '').trim();
    if (custom) return custom;
    return (global.BUABOON_CONFIG && global.BUABOON_CONFIG.GAS_WEB_APP_URL || '').trim();
  }

  function isLiveMode() {
    return /^https:\/\/script\.google\.com\/macros\/s\/.+\/exec/i.test(getEndpointUrl());
  }

  function setCustomEndpointUrl(url) {
    const cleaned = String(url || '').trim();
    if (cleaned) {
      localStorage.setItem(STORAGE_KEYS.CUSTOM_URL, cleaned);
    } else {
      localStorage.removeItem(STORAGE_KEYS.CUSTOM_URL);
    }
  }

  /* ==========================================================================
   * Demo Database (ใช้สำหรับทดสอบก่อนเชื่อมต่อ Google Apps Script จริง)
   * ======================================================================== */

  function createSeedDemoDb() {
    const today = new Date().toISOString().slice(0, 10);
    const d1 = shiftDate(-4);
    const d2 = shiftDate(-3);
    const d3 = shiftDate(-2);
    const d4 = shiftDate(-1);

    const demoSlipSvg = (ref, amount, timeText) =>
      'data:image/svg+xml;charset=utf-8,' +
      encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" width="520" height="720" viewBox="0 0 520 720">
          <rect width="520" height="720" rx="18" fill="#FAF7F0"/>
          <rect x="0" y="0" width="520" height="112" rx="18" fill="#133D66"/>
          <text x="260" y="54" text-anchor="middle" fill="#FFFFFF" font-family="sans-serif" font-size="22" font-weight="700">สลิปโอนเงินตัวอย่าง (Demo Slip)</text>
          <text x="260" y="86" text-anchor="middle" fill="#CFE4FA" font-family="sans-serif" font-size="15">โอนเงินสำเร็จ • PromptPay</text>
          <circle cx="260" cy="176" r="34" fill="#1F7A4C"/>
          <path d="M244 176l11 11 22-24" fill="none" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
          <text x="260" y="242" text-anchor="middle" fill="#2B1638" font-family="sans-serif" font-size="34" font-weight="700">${amount.toLocaleString('th-TH')}.00 บาท</text>
          <text x="260" y="274" text-anchor="middle" fill="#6B5A73" font-family="sans-serif" font-size="15">${timeText}</text>
          <line x1="44" y1="312" x2="476" y2="312" stroke="#E5DEC9" stroke-width="2" stroke-dasharray="6 6"/>
          <text x="48" y="360" fill="#6B5A73" font-family="sans-serif" font-size="16">ผู้รับโอน</text>
          <text x="472" y="360" text-anchor="end" fill="#2B1638" font-family="sans-serif" font-size="18" font-weight="700">นางสาวชญานิศา พงษ์กิ่ง (SCB)</text>
          <text x="48" y="404" fill="#6B5A73" font-family="sans-serif" font-size="16">พร้อมเพย์</text>
          <text x="472" y="404" text-anchor="end" fill="#2B1638" font-family="sans-serif" font-size="17">x-xxxx-xxxx168-7</text>
          <text x="48" y="448" fill="#6B5A73" font-family="sans-serif" font-size="16">เลขที่บัญชี</text>
          <text x="472" y="448" text-anchor="end" fill="#2B1638" font-family="sans-serif" font-size="17">0200xxxx9757</text>
          <text x="48" y="492" fill="#6B5A73" font-family="sans-serif" font-size="16">รหัสอ้างอิงกองบุญ</text>
          <text x="472" y="492" text-anchor="end" fill="#B83B67" font-family="sans-serif" font-size="18" font-weight="700">${ref}</text>
          <rect x="44" y="556" width="432" height="108" rx="12" fill="#F2EBD9" stroke="#DFC996"/>
          <text x="260" y="598" text-anchor="middle" fill="#6E4E13" font-family="sans-serif" font-size="15" font-weight="700">ข้อมูลตัวอย่างในโหมดทดสอบ (Demo Mode)</text>
          <text x="260" y="628" text-anchor="middle" fill="#7D6A4E" font-family="sans-serif" font-size="13">เมื่อเชื่อม Google Apps Script รูปสลิปจริงจะถูกเก็บใน Google Drive</text>
        </svg>`
      );

    return {
      adminPin: (global.BUABOON_CONFIG && global.BUABOON_CONFIG.DEMO_ADMIN_PIN) || 'ubon235admin',
      lastSeq: 6,
      totalVisits: 486,
      dailyVisits: [
        { date: d1, visits: 74 },
        { date: d2, visits: 98 },
        { date: d3, visits: 126 },
        { date: d4, visits: 112 },
        { date: today, visits: 76 },
      ],
      bookings: [
        {
          ref: 'BB235-0001',
          createdAt: '22/12/2569 09:14:20',
          fullName: 'ผอ.สุภาวดี ศรีอุบล',
          phone: '0819245102',
          organization: 'โรงเรียนเบ็ญจะมะมหาราช',
          bigQty: 5,
          smallQty: 2,
          totalAmount: 12000,
          transferredAmount: 12000,
          transferDateTime: '22/12/2569 09:11',
          transferAccountName: 'นางสุภาวดี ศรีอุบล',
          transferBank: 'กรุงไทย (Krungthai NEXT)',
          slipRefNo: '691222091142',
          prayerNote: 'ขออนุโมทนาบุญในวาระฉลอง 235 ปี เมืองอุบลราชธานี และวันครูแห่งชาติ ครั้งที่ 71',
          slipImageUrl: demoSlipSvg('BB235-0001', 12000, '22/12/2569 09:11'),
          slipViewUrl: '',
          status: 'verified',
          adminNote: 'ตรวจสอบยอดเข้าบัญชีตรงตามสลิปเรียบร้อย',
          verifiedAt: '22/12/2569 10:02:11',
          showPublicName: true,
        },
        {
          ref: 'BB235-0002',
          createdAt: '23/12/2569 11:32:05',
          fullName: 'ครูสมชาย วัฒนธรรม',
          phone: '0897123408',
          organization: 'โรงเรียนนารีนุกูล',
          bigQty: 3,
          smallQty: 4,
          totalAmount: 10000,
          transferredAmount: 10000,
          transferDateTime: '23/12/2569 11:29',
          transferAccountName: 'นายสมชาย วัฒนธรรม',
          transferBank: 'กสิกรไทย (K PLUS)',
          slipRefNo: '691223112988',
          prayerNote: 'อุทิศส่วนกุศลแด่บูรพาจารย์ทุกท่าน',
          slipImageUrl: demoSlipSvg('BB235-0002', 10000, '23/12/2569 11:29'),
          slipViewUrl: '',
          status: 'verified',
          adminNote: 'ยืนยันยอดแล้ว',
          verifiedAt: '23/12/2569 13:15:40',
          showPublicName: true,
        },
        {
          ref: 'BB235-0003',
          createdAt: '24/12/2569 14:48:19',
          fullName: 'คุณกัลยาณี ธรรมรักษ์ และครอบครัว',
          phone: '0864521190',
          organization: 'ชมรมสร้างสรรค์คนดีศรีอุบล',
          bigQty: 4,
          smallQty: 3,
          totalAmount: 11000,
          transferredAmount: 11000,
          transferDateTime: '24/12/2569 14:45',
          transferAccountName: 'นางกัลยาณี ธรรมรักษ์',
          transferBank: 'ไทยพาณิชย์ (SCB EASY)',
          slipRefNo: '691224144501',
          prayerNote: 'ขอให้ครอบครัวมีความสุขความเจริญ สุขภาพแข็งแรง',
          slipImageUrl: demoSlipSvg('BB235-0003', 11000, '24/12/2569 14:45'),
          slipViewUrl: '',
          status: 'verified',
          adminNote: 'ตรวจรับสลิปเรียบร้อย',
          verifiedAt: '24/12/2569 15:20:03',
          showPublicName: true,
        },
        {
          ref: 'BB235-0004',
          createdAt: '25/12/2569 08:25:44',
          fullName: 'กลุ่มสาระการเรียนรู้ภาษาไทย',
          phone: '0925568123',
          organization: 'สำนักงานศึกษาธิการจังหวัดอุบลราชธานี',
          bigQty: 6,
          smallQty: 5,
          totalAmount: 17000,
          transferredAmount: 17000,
          transferDateTime: '25/12/2569 08:21',
          transferAccountName: 'นางสาวรัตนาภรณ์ สุขใจ (เหรัญญิก)',
          transferBank: 'กรุงไทย (Krungthai NEXT)',
          slipRefNo: '691225082177',
          prayerNote: 'ร่วมบุญใหญ่ตักบาตรพระ 235 รูป',
          slipImageUrl: demoSlipSvg('BB235-0004', 17000, '25/12/2569 08:21'),
          slipViewUrl: '',
          status: 'verified',
          adminNote: 'ยอดเข้าเรียบร้อย',
          verifiedAt: '25/12/2569 09:05:18',
          showPublicName: true,
        },
        {
          ref: 'BB235-0005',
          createdAt: '26/12/2569 06:40:12',
          fullName: 'ครูพรทิพย์ บัวทอง',
          phone: '0843129987',
          organization: 'โรงเรียนอนุบาลอุบลราชธานี',
          bigQty: 2,
          smallQty: 3,
          totalAmount: 7000,
          transferredAmount: 7000,
          transferDateTime: '26/12/2569 06:38',
          transferAccountName: 'นางพรทิพย์ บัวทอง',
          transferBank: 'ออมสิน (MyMo)',
          slipRefNo: '691226063819',
          prayerNote: 'น้อมรำลึกพระคุณครูและร่วมสร้างบุญใหญ่เมืองอุบล',
          slipImageUrl: demoSlipSvg('BB235-0005', 7000, '26/12/2569 06:38'),
          slipViewUrl: '',
          status: 'pending',
          adminNote: '',
          verifiedAt: '',
          showPublicName: true,
        },
        {
          ref: 'BB235-0006',
          createdAt: '26/12/2569 07:05:51',
          fullName: 'นายวีระพงษ์ พันธุ์อุบล',
          phone: '0951142289',
          organization: 'โรงเรียนเตรียมอุดมศึกษาพัฒนาการ อุบลราชธานี',
          bigQty: 1,
          smallQty: 2,
          totalAmount: 4000,
          transferredAmount: 4000,
          transferDateTime: '26/12/2569 07:03',
          transferAccountName: 'นายวีระพงษ์ พันธุ์อุบล',
          transferBank: 'กรุงเทพ (Bualuang mBanking)',
          slipRefNo: '691226070355',
          prayerNote: 'ขอร่วมบุญกล่องตักบาตรวันครูแห่งชาติ',
          slipImageUrl: demoSlipSvg('BB235-0006', 4000, '26/12/2569 07:03'),
          slipViewUrl: '',
          status: 'pending',
          adminNote: '',
          verifiedAt: '',
          showPublicName: true,
        },
      ],
      surveys: [
        { ref: 'BB235-0001', submittedAt: '22/12/2569 09:14:20', q1: 5, q2: 5, q3: 5, q4: 5, q5: 5, average: 5.0, comment: 'ระบบใช้ง่ายมาก ตัวหนังสืออ่านชัด สวยสมกับงาน 235 ปี เมืองอุบลฯ' },
        { ref: 'BB235-0002', submittedAt: '23/12/2569 11:32:05', q1: 5, q2: 5, q3: 4, q4: 5, q5: 5, average: 4.8, comment: 'สแกน QR โอนสะดวกมากครับ' },
        { ref: 'BB235-0003', submittedAt: '24/12/2569 14:48:19', q1: 5, q2: 4, q3: 5, q4: 5, q5: 5, average: 4.8, comment: 'เปิดในมือถือเป็นระเบียบดีมาก อนุโมทนาบุญครับ' },
        { ref: 'BB235-0004', submittedAt: '25/12/2569 08:25:44', q1: 5, q2: 5, q3: 5, q4: 5, q5: 5, average: 5.0, comment: 'เห็นจำนวนกองบุญคงเหลือชัดเจนดีมาก' },
        { ref: 'BB235-0005', submittedAt: '26/12/2569 06:40:12', q1: 4, q2: 5, q3: 5, q4: 5, q5: 5, average: 4.8, comment: 'อยากให้มีกิจกรรมบุญแบบนี้ทุกปีค่ะ' },
        { ref: 'BB235-0006', submittedAt: '26/12/2569 07:05:51', q1: 5, q2: 5, q3: 4, q4: 5, q5: 4, average: 4.6, comment: '' },
      ],
    };
  }

  function shiftDate(deltaDays) {
    const d = new Date();
    d.setDate(d.getDate() + deltaDays);
    return d.toISOString().slice(0, 10);
  }

  function loadDemoDb() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.DEMO_DB);
      if (raw) return JSON.parse(raw);
    } catch (e) {
      // ignore corrupted storage
    }
    const seed = createSeedDemoDb();
    saveDemoDb(seed);
    return seed;
  }

  function saveDemoDb(db) {
    try {
      localStorage.setItem(STORAGE_KEYS.DEMO_DB, JSON.stringify(db));
    } catch (e) {
      // storage quota fallback
    }
  }

  function resetDemoDb() {
    const seed = createSeedDemoDb();
    saveDemoDb(seed);
    return computeDemoStats(seed);
  }

  function formatThaiNow() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const yearBE = d.getFullYear() + 543;
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${yearBE} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  }

  function normalizePhone(phone) {
    return String(phone || '').replace(/\D/g, '');
  }

  function maskPhone(phone) {
    const digits = normalizePhone(phone);
    if (digits.length < 7) return '***';
    return `${digits.slice(0, 3)}-xxx-${digits.slice(-4)}`;
  }

  function computeDemoStats(db) {
    const q = global.BUABOON_CONFIG.QUOTA;
    let bigVerified = 0;
    let bigPending = 0;
    let smallVerified = 0;
    let smallPending = 0;
    let verifiedAmount = 0;
    let pendingAmount = 0;
    let activeDonors = 0;
    const orgSet = new Set();
    const recentDonors = [];

    for (const b of db.bookings) {
      if (b.status === 'rejected') continue;
      activeDonors++;
      if (b.organization && b.organization.trim()) {
        orgSet.add(b.organization.trim().toLowerCase());
      }
      if (b.status === 'verified') {
        bigVerified += b.bigQty;
        smallVerified += b.smallQty;
        verifiedAmount += b.totalAmount;
      } else {
        bigPending += b.bigQty;
        smallPending += b.smallQty;
        pendingAmount += b.totalAmount;
      }
      if (b.showPublicName !== false) {
        recentDonors.push({
          ref: b.ref,
          name: b.fullName,
          organization: b.organization,
          bigQty: b.bigQty,
          smallQty: b.smallQty,
          totalAmount: b.totalAmount,
          status: b.status,
          createdAt: b.createdAt,
        });
      }
    }

    recentDonors.reverse();

    const bigBooked = bigVerified + bigPending;
    const smallBooked = smallVerified + smallPending;
    const totalBooked = bigBooked + smallBooked;
    const totalMax = q.BIG_MAX + q.SMALL_MAX;
    const targetAmount = q.BIG_MAX * q.BIG_PRICE + q.SMALL_MAX * q.SMALL_PRICE;

    const todayKey = new Date().toISOString().slice(0, 10);
    const todayRec = (db.dailyVisits || []).find((r) => r.date === todayKey);

    const sCount = db.surveys.length;
    const sums = [0, 0, 0, 0, 0];
    let avgSum = 0;
    for (const s of db.surveys) {
      sums[0] += s.q1;
      sums[1] += s.q2;
      sums[2] += s.q3;
      sums[3] += s.q4;
      sums[4] += s.q5;
      avgSum += s.average;
    }

    return {
      ok: true,
      mode: 'demo',
      updatedAt: new Date().toISOString(),
      quota: {
        bigMax: q.BIG_MAX,
        bigPrice: q.BIG_PRICE,
        bigBooked,
        bigVerified,
        bigPending,
        bigRemaining: Math.max(0, q.BIG_MAX - bigBooked),

        smallMax: q.SMALL_MAX,
        smallPrice: q.SMALL_PRICE,
        smallBooked,
        smallVerified,
        smallPending,
        smallRemaining: Math.max(0, q.SMALL_MAX - smallBooked),

        totalMax,
        totalBooked,
        totalVerified: bigVerified + smallVerified,
        totalPending: bigPending + smallPending,
        totalRemaining: Math.max(0, totalMax - totalBooked),
        percentFilled: Math.min(100, Math.round((totalBooked / totalMax) * 1000) / 10),
      },
      finance: {
        targetAmount,
        totalAmount: verifiedAmount + pendingAmount,
        verifiedAmount,
        pendingAmount,
      },
      participation: {
        totalDonors: activeDonors,
        totalOrganizations: orgSet.size,
      },
      visitors: {
        total: db.totalVisits || 0,
        today: todayRec ? todayRec.visits : 0,
      },
      dailyVisits: (db.dailyVisits || []).slice(-14),
      survey: {
        count: sCount,
        overallAverage: sCount ? Math.round((avgSum / sCount) * 100) / 100 : 0,
        questionAverages: sCount
          ? sums.map((v) => Math.round((v / sCount) * 100) / 100)
          : [0, 0, 0, 0, 0],
      },
      recentDonors: recentDonors.slice(0, 12),
    };
  }

  /* ==========================================================================
   * Network Helpers (GAS CORS-safe text/plain JSON)
   * ======================================================================== */

  async function gasGet(params) {
    const base = getEndpointUrl();
    const qs = new URLSearchParams(params).toString();
    const res = await fetch(`${base}?${qs}`, {
      method: 'GET',
      redirect: 'follow',
    });
    if (!res.ok) throw new Error(`เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ (HTTP ${res.status})`);
    const data = await res.json();
    if (data && data.ok === false) throw new Error(data.error || 'เกิดข้อผิดพลาดจากระบบหลังบ้าน');
    return data;
  }

  async function gasPost(payload) {
    const base = getEndpointUrl();
    const res = await fetch(base, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
      redirect: 'follow',
    });
    if (!res.ok) throw new Error(`ส่งข้อมูลไม่สำเร็จ (HTTP ${res.status})`);
    const data = await res.json();
    if (data && data.ok === false) throw new Error(data.error || 'เกิดข้อผิดพลาดจากระบบหลังบ้าน');
    return data;
  }

  /* ==========================================================================
   * Public API Methods
   * ======================================================================== */

  async function getStats() {
    if (isLiveMode()) {
      const data = await gasGet({ action: 'getStats' });
      data.mode = 'live';
      return data;
    }
    return computeDemoStats(loadDemoDb());
  }

  async function trackVisit() {
    const todayKey = new Date().toISOString().slice(0, 10);
    const alreadyCounted = sessionStorage.getItem(STORAGE_KEYS.VISIT_SESSION) === todayKey;

    if (alreadyCounted) {
      return null;
    }
    sessionStorage.setItem(STORAGE_KEYS.VISIT_SESSION, todayKey);

    if (isLiveMode()) {
      return gasPost({ action: 'trackVisit' });
    }

    const db = loadDemoDb();
    db.totalVisits = (db.totalVisits || 0) + 1;
    let rec = db.dailyVisits.find((r) => r.date === todayKey);
    if (rec) {
      rec.visits += 1;
    } else {
      db.dailyVisits.push({ date: todayKey, visits: 1 });
    }
    saveDemoDb(db);
    return {
      ok: true,
      visitors: {
        total: db.totalVisits,
        today: rec ? rec.visits : 1,
      },
    };
  }

  async function submitBooking(payload) {
    if (isLiveMode()) {
      return gasPost(Object.assign({ action: 'submitBooking' }, payload));
    }

    const db = loadDemoDb();
    const stats = computeDemoStats(db);
    const q = global.BUABOON_CONFIG.QUOTA;
    const bigQty = Math.max(0, parseInt(payload.bigQty, 10) || 0);
    const smallQty = Math.max(0, parseInt(payload.smallQty, 10) || 0);
    const slipRefClean = String(payload.slipRefNo || '').trim().toUpperCase().replace(/\s+/g, '');

    if (!String(payload.transferAccountName || '').trim()) {
      throw new Error('กรุณากรอกชื่อเจ้าของบัญชีธนาคารที่โอนเงินตามสลิป');
    }
    if (!String(payload.transferBank || '').trim()) {
      throw new Error('กรุณาเลือกธนาคารต้นทางที่โอนเงิน');
    }
    if (slipRefClean.length < 4) {
      throw new Error('กรุณากรอกเลขที่อ้างอิงสลิปอย่างน้อย 4 ตัวอักษร');
    }

    const dup = db.bookings.find(
      (b) => b.status !== 'rejected' && b.slipRefNo && b.slipRefNo.toUpperCase() === slipRefClean
    );
    if (dup) {
      throw new Error(`เลขที่อ้างอิงสลิป "${slipRefClean}" ถูกใช้แจ้งโอนแล้วในรหัส ${dup.ref} กรุณาตรวจสอบสลิปอีกครั้ง`);
    }

    if (bigQty > stats.quota.bigRemaining) {
      throw new Error(`กองบุญใหญ่คงเหลือเพียง ${stats.quota.bigRemaining} กองบุญ กรุณาปรับจำนวน`);
    }
    if (smallQty > stats.quota.smallRemaining) {
      throw new Error(`กองบุญเล็กคงเหลือเพียง ${stats.quota.smallRemaining} กองบุญ กรุณาปรับจำนวน`);
    }

    db.lastSeq = (db.lastSeq || 0) + 1;
    const ref = 'BB235-' + String(db.lastSeq).padStart(4, '0');
    const createdAt = formatThaiNow();
    const totalAmount = bigQty * q.BIG_PRICE + smallQty * q.SMALL_PRICE;
    const transferredAmount = Number(payload.transferredAmount) > 0 ? Number(payload.transferredAmount) : totalAmount;
    const phone = normalizePhone(payload.phone);

    const record = {
      ref,
      createdAt,
      fullName: String(payload.fullName || '').trim(),
      phone,
      organization: String(payload.organization || '').trim(),
      bigQty,
      smallQty,
      totalAmount,
      transferredAmount,
      transferDateTime: String(payload.transferDateTime || '').trim() || createdAt,
      transferAccountName: String(payload.transferAccountName || '').trim(),
      transferBank: String(payload.transferBank || '').trim(),
      slipRefNo: slipRefClean,
      prayerNote: String(payload.prayerNote || '').trim(),
      slipImageUrl: payload.slipBase64,
      slipViewUrl: '',
      status: 'pending',
      adminNote: '',
      verifiedAt: '',
      showPublicName: payload.showPublicName !== false,
    };
    db.bookings.push(record);

    const s = payload.survey || {};
    const scores = [Number(s.q1), Number(s.q2), Number(s.q3), Number(s.q4), Number(s.q5)];
    const avg = Math.round((scores.reduce((a, b) => a + b, 0) / 5) * 100) / 100;
    db.surveys.push({
      ref,
      submittedAt: createdAt,
      q1: scores[0],
      q2: scores[1],
      q3: scores[2],
      q4: scores[3],
      q5: scores[4],
      average: avg,
      comment: String(s.comment || '').trim(),
    });

    saveDemoDb(db);
    return {
      ok: true,
      booking: Object.assign({}, record, { phoneMasked: maskPhone(phone) }),
      stats: computeDemoStats(db),
    };
  }

  async function lookupBooking(query) {
    if (isLiveMode()) {
      return gasGet({ action: 'lookupBooking', query });
    }
    const db = loadDemoDb();
    const qClean = String(query || '').trim();
    if (!qClean) throw new Error('กรุณากรอกรหัสจองหรือเบอร์โทรศัพท์');
    const qUpper = qClean.toUpperCase();
    const qDigits = normalizePhone(qClean);

    const results = db.bookings
      .slice()
      .reverse()
      .filter((b) => b.ref.toUpperCase() === qUpper || (qDigits.length >= 9 && normalizePhone(b.phone) === qDigits))
      .map((b) => ({
        ref: b.ref,
        createdAt: b.createdAt,
        fullName: b.fullName,
        phoneMasked: maskPhone(b.phone),
        organization: b.organization,
        bigQty: b.bigQty,
        smallQty: b.smallQty,
        totalAmount: b.totalAmount,
        transferredAmount: b.transferredAmount || b.totalAmount,
        transferDateTime: b.transferDateTime,
        transferAccountName: b.transferAccountName || '',
        transferBank: b.transferBank || '',
        slipRefNo: b.slipRefNo || '',
        prayerNote: b.prayerNote,
        status: b.status,
        adminNote: b.adminNote,
        verifiedAt: b.verifiedAt,
      }));

    return { ok: true, results };
  }

  /* ==========================================================================
   * Admin API Methods
   * ======================================================================== */

  function getSavedAdminToken() {
    return sessionStorage.getItem(STORAGE_KEYS.ADMIN_TOKEN) || '';
  }

  function clearAdminToken() {
    sessionStorage.removeItem(STORAGE_KEYS.ADMIN_TOKEN);
  }

  async function adminLogin(pin) {
    if (isLiveMode()) {
      const data = await gasPost({ action: 'adminLogin', pin });
      sessionStorage.setItem(STORAGE_KEYS.ADMIN_TOKEN, data.token);
      return data;
    }
    const db = loadDemoDb();
    if (String(pin || '').trim() !== String(db.adminPin).trim()) {
      throw new Error('รหัสผ่านผู้ดูแลระบบไม่ถูกต้อง (รหัสทดสอบเริ่มต้น: ubon235admin)');
    }
    const token = 'demo-token-' + Date.now();
    sessionStorage.setItem(STORAGE_KEYS.ADMIN_TOKEN, token);
    return { ok: true, token };
  }

  async function adminGetData() {
    const token = getSavedAdminToken();
    if (!token) throw new Error('กรุณาเข้าสู่ระบบผู้ดูแลระบบ');
    if (isLiveMode()) {
      const data = await gasPost({ action: 'adminGetData', token });
      data.mode = 'live';
      return data;
    }
    const db = loadDemoDb();
    return {
      ok: true,
      mode: 'demo',
      stats: computeDemoStats(db),
      bookings: db.bookings.slice().reverse(),
      surveys: db.surveys.slice().reverse(),
      dailyVisits: db.dailyVisits.slice(-14),
    };
  }

  async function adminUpdateStatus(ref, status, adminNote) {
    const token = getSavedAdminToken();
    if (!token) throw new Error('กรุณาเข้าสู่ระบบผู้ดูแลระบบ');
    if (isLiveMode()) {
      return gasPost({ action: 'adminUpdateStatus', token, ref, status, adminNote });
    }
    const db = loadDemoDb();
    const target = db.bookings.find((b) => b.ref === ref);
    if (!target) throw new Error('ไม่พบรายการจองรหัส ' + ref);
    target.status = status;
    target.adminNote = String(adminNote || '').trim();
    target.verifiedAt = status === 'pending' ? '' : formatThaiNow();
    saveDemoDb(db);
    return {
      ok: true,
      ref,
      status,
      adminNote: target.adminNote,
      verifiedAt: target.verifiedAt,
      stats: computeDemoStats(db),
    };
  }

  async function adminChangePin(newPin) {
    const token = getSavedAdminToken();
    if (!token) throw new Error('กรุณาเข้าสู่ระบบผู้ดูแลระบบ');
    if (isLiveMode()) {
      return gasPost({ action: 'adminChangePin', token, newPin });
    }
    const cleaned = String(newPin || '').trim();
    if (cleaned.length < 6) throw new Error('รหัสผ่านใหม่ต้องมีอย่างน้อย 6 ตัวอักษร');
    const db = loadDemoDb();
    db.adminPin = cleaned;
    saveDemoDb(db);
    return { ok: true, message: 'เปลี่ยนรหัสผ่านโหมดทดสอบเรียบร้อยแล้ว' };
  }

  async function testConnection(url) {
    const cleaned = String(url || '').trim();
    if (!cleaned) throw new Error('กรุณากรอก URL ของ Google Apps Script Web App');
    const res = await fetch(`${cleaned}?action=health`, { method: 'GET', redirect: 'follow' });
    if (!res.ok) throw new Error(`ไม่สามารถเชื่อมต่อได้ (HTTP ${res.status})`);
    const data = await res.json();
    if (!data || !data.ok) throw new Error('ปลายทางไม่ตอบกลับในรูปแบบของระบบ บัวบุญ 235');
    return data;
  }

  global.BuaBoonAPI = {
    getEndpointUrl,
    setCustomEndpointUrl,
    isLiveMode,
    getStats,
    trackVisit,
    submitBooking,
    lookupBooking,
    getSavedAdminToken,
    clearAdminToken,
    adminLogin,
    adminGetData,
    adminUpdateStatus,
    adminChangePin,
    testConnection,
    resetDemoDb,
  };
})(window);
