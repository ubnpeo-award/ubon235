/**
 * Bua Boon 235 Ubon Ratchathani — Executive Bento Charts, Print PDF & 2x PNG Exporter
 * ------------------------------------------------------------------------------------
 * - Renders crisp inline SVG Donut Charts, Tier Comparison Bars, 5-Question Satisfaction
 *   Profile, Daily Visitor Trend Chart, and 100-Lot Visual Quorum Board.
 * - Provides dedicated A4 Print-to-PDF layout (@media print) with exact colors.
 * - Generates an untainted High-Resolution PNG (1600x2180) via pure Canvas 2D vector
 *   rendering so "บันทึกเป็นภาพ" works reliably on BOTH file:/// and GitHub Pages HTTPS.
 */
(function (global) {
  'use strict';

  const CFG = global.BUABOON_CONFIG;

  const COLORS = {
    plum950: '#1D0D28',
    plum900: '#2B1638',
    plum700: '#542F6B',
    ground: '#F6F2F8',
    surface: '#FFFFFF',
    tint: '#EEE7F3',
    gold400: '#D8A640',
    gold200: '#F4DC9F',
    goldBg: '#FBF4E4',
    saffron500: '#9B5507',
    saffronBar: '#C87B16',
    saffronPending: '#E5B563',
    lotus500: '#A72C58',
    lotusPending: '#DF92AE',
    emptySlice: '#E7DFEE',
    ink900: '#21122B',
    ink700: '#463452',
    ink500: '#634F70',
    line: '#DFD5E6',
    verified: '#125635',
    verifiedBg: '#E7F6EE',
    pending: '#7D4405',
    pendingBg: '#FDF2DC',
  };

  function fmt(n) {
    return (Number(n) || 0).toLocaleString('th-TH');
  }

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatThaiTimestamp() {
    const d = new Date();
    const months = [
      'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
      'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.',
    ];
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear() + 543} เวลา ${pad(d.getHours())}:${pad(d.getMinutes())} น.`;
  }

  /* ==========================================================================
   * 1. Crisp Inline SVG Donut Chart Builder (used on web + A4 Print PDF)
   * ======================================================================== */

  function buildDonutSvg(segments, centerMain, centerSub, size) {
    const dim = size || 176;
    const cx = dim / 2;
    const cy = dim / 2;
    const r = dim * 0.37;
    const strokeW = dim * 0.145;
    const circ = 2 * Math.PI * r;
    const total = segments.reduce((sum, s) => sum + Math.max(0, Number(s.value) || 0), 0);

    let offset = 0;
    const arcs = segments
      .filter((s) => (Number(s.value) || 0) > 0)
      .map((s) => {
        const val = Number(s.value) || 0;
        const frac = total > 0 ? val / total : 0;
        const dash = frac * circ;
        const gap = Math.max(0, circ - dash);
        const rot = (offset / (total || 1)) * 360 - 90;
        offset += val;
        return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${s.color}" stroke-width="${strokeW}" stroke-dasharray="${dash.toFixed(2)} ${gap.toFixed(2)}" transform="rotate(${rot.toFixed(2)} ${cx} ${cy})" />`;
      })
      .join('');

    return `
      <svg class="donut-svg" width="${dim}" height="${dim}" viewBox="0 0 ${dim} ${dim}" role="img" aria-label="${esc(centerMain)} ${esc(centerSub)}">
        <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${COLORS.emptySlice}" stroke-width="${strokeW}" />
        ${arcs}
        <text x="${cx}" y="${cy - 4}" text-anchor="middle" fill="${COLORS.ink900}" font-family="Google Sans, Noto Sans Thai, sans-serif" font-size="${Math.round(dim * 0.155)}" font-weight="700">${esc(centerMain)}</text>
        <text x="${cx}" y="${cy + Math.round(dim * 0.115)}" text-anchor="middle" fill="${COLORS.ink500}" font-family="Google Sans, Noto Sans Thai, sans-serif" font-size="${Math.round(dim * 0.078)}" font-weight="600">${esc(centerSub)}</text>
      </svg>`;
  }

  /* ==========================================================================
   * 2. Public Inline Donut Pair Widget (used inside index.html Bento Grid)
   * ======================================================================== */

  function renderPublicDonuts(containerEl, stats) {
    if (!containerEl || !stats) return;
    const q = stats.quota;
    const f = stats.finance;

    const quotaSegments = [
      { label: 'กองบุญใหญ่ (ยืนยันแล้ว)', value: q.bigVerified, color: COLORS.saffron500 },
      { label: 'กองบุญใหญ่ (รอตรวจ)', value: q.bigPending, color: COLORS.saffronPending },
      { label: 'กองบุญเล็ก (ยืนยันแล้ว)', value: q.smallVerified, color: COLORS.lotus500 },
      { label: 'กองบุญเล็ก (รอตรวจ)', value: q.smallPending, color: COLORS.lotusPending },
      { label: 'กองบุญคงเหลือ', value: q.totalRemaining, color: COLORS.emptySlice },
    ];

    const fundRemain = Math.max(0, f.targetAmount - f.totalAmount);
    const fundPct = f.targetAmount > 0 ? Math.min(100, Math.round((f.totalAmount / f.targetAmount) * 1000) / 10) : 0;
    const fundSegments = [
      { label: 'ยืนยันยอดแล้ว', value: f.verifiedAmount, color: COLORS.plum900 },
      { label: 'รอตรวจสลิป', value: f.pendingAmount, color: COLORS.gold400 },
      { label: 'คงเหลือสู่เป้าหมาย', value: fundRemain, color: COLORS.emptySlice },
    ];

    containerEl.innerHTML = `
      <div class="donut-dual-grid">
        <div class="donut-panel">
          <div class="donut-panel-title">สัดส่วนสถานะ <span class="nw">100 กองบุญ</span></div>
          <div class="donut-body">
            ${buildDonutSvg(quotaSegments, `${q.percentFilled.toFixed(0)}%`, `${fmt(q.totalBooked)} / 100 กองบุญ`, 156)}
            <ul class="donut-legend" role="list">
              ${quotaSegments
                .map(
                  (s) => `
                <li>
                  <span class="donut-legend-left"><span class="legend-swatch" style="background:${s.color};"></span><span>${esc(s.label)}</span></span>
                  <strong class="tabular nw">${fmt(s.value)} กอง</strong>
                </li>`
                )
                .join('')}
            </ul>
          </div>
        </div>

        <div class="donut-panel">
          <div class="donut-panel-title">ความคืบหน้ายอดปัจจัย <span class="nw">(เป้า 150,000 บาท)</span></div>
          <div class="donut-body">
            ${buildDonutSvg(fundSegments, `${fundPct.toFixed(0)}%`, `${fmt(f.totalAmount)} บาท`, 156)}
            <ul class="donut-legend" role="list">
              ${fundSegments
                .map(
                  (s) => `
                <li>
                  <span class="donut-legend-left"><span class="legend-swatch" style="background:${s.color};"></span><span>${esc(s.label)}</span></span>
                  <strong class="tabular nw">${fmt(s.value)} บาท</strong>
                </li>`
                )
                .join('')}
            </ul>
          </div>
        </div>
      </div>`;
  }

  /* ==========================================================================
   * 3. Full Executive Bento Report HTML (Used in Admin Studio Tab + A4 Print PDF)
   * ======================================================================== */

  function buildLotCellsHtml(maxCount, verifiedCount, pendingCount, kind) {
    const vCap = Math.min(maxCount, verifiedCount);
    const pCap = Math.min(maxCount - vCap, pendingCount);
    let out = '';
    for (let i = 0; i < maxCount; i++) {
      let cls = 'lot-cell';
      if (i < vCap) cls += kind === 'big' ? ' is-big-verified' : ' is-small-verified';
      else if (i < vCap + pCap) cls += kind === 'big' ? ' is-big-pending' : ' is-small-pending';
      out += `<span class="${cls}"></span>`;
    }
    return out;
  }

  function buildDailyVisitorSvg(dailyVisits) {
    const items = (dailyVisits && dailyVisits.length ? dailyVisits.slice(-10) : [{ date: new Date().toISOString().slice(0, 10), visits: 0 }]);
    const w = 440;
    const h = 152;
    const padL = 12;
    const padR = 12;
    const padT = 24;
    const padB = 26;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;
    const maxV = Math.max(1, ...items.map((d) => Number(d.visits) || 0));
    const slotW = plotW / items.length;
    const barW = Math.min(28, Math.max(12, slotW * 0.56));

    const pts = [];
    const bars = items
      .map((d, i) => {
        const val = Number(d.visits) || 0;
        const bh = Math.max(6, (val / maxV) * plotH);
        const cx = padL + slotW * i + slotW / 2;
        const x = cx - barW / 2;
        const y = padT + plotH - bh;
        pts.push(`${cx.toFixed(1)},${y.toFixed(1)}`);
        const labelDate = String(d.date || '').slice(5);
        return `
          <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" rx="4" fill="${COLORS.lotus500}" opacity="0.86" />
          <text x="${cx.toFixed(1)}" y="${(y - 5).toFixed(1)}" text-anchor="middle" fill="${COLORS.ink900}" font-size="10.5" font-weight="700" font-family="Google Sans, Noto Sans Thai, sans-serif">${fmt(val)}</text>
          <text x="${cx.toFixed(1)}" y="${(h - 6).toFixed(1)}" text-anchor="middle" fill="${COLORS.ink500}" font-size="10" font-family="Google Sans, Noto Sans Thai, sans-serif">${esc(labelDate)}</text>`;
      })
      .join('');

    const trend = items.length > 1
      ? `<polyline points="${pts.join(' ')}" fill="none" stroke="${COLORS.saffron500}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />`
      : '';

    return `
      <svg viewBox="0 0 ${w} ${h}" class="report-chart-svg" role="img" aria-label="กราฟจำนวนผู้เข้าชมรายวัน">
        <line x1="${padL}" y1="${padT + plotH}" x2="${w - padR}" y2="${padT + plotH}" stroke="${COLORS.line}" stroke-width="1" />
        ${bars}
        ${trend}
      </svg>`;
  }

  function buildExecutiveReportHtml(payload) {
    const stats = payload.stats;
    const dailyVisits = payload.dailyVisits || [];
    const bookings = payload.bookings || null; // non-null only for admin PDF table page 2
    const includeAdminTable = Boolean(payload.includeAdminTable && bookings && bookings.length);

    const q = stats.quota;
    const f = stats.finance;
    const p = stats.participation;
    const v = stats.visitors;
    const s = stats.survey;

    const quotaSegments = [
      { label: 'กองบุญใหญ่ (ยืนยันแล้ว)', value: q.bigVerified, color: COLORS.saffron500 },
      { label: 'กองบุญใหญ่ (รอตรวจ)', value: q.bigPending, color: COLORS.saffronPending },
      { label: 'กองบุญเล็ก (ยืนยันแล้ว)', value: q.smallVerified, color: COLORS.lotus500 },
      { label: 'กองบุญเล็ก (รอตรวจ)', value: q.smallPending, color: COLORS.lotusPending },
      { label: 'กองบุญคงเหลือ', value: q.totalRemaining, color: COLORS.emptySlice },
    ];

    const fundRemain = Math.max(0, f.targetAmount - f.totalAmount);
    const fundPct = f.targetAmount > 0 ? Math.min(100, Math.round((f.totalAmount / f.targetAmount) * 1000) / 10) : 0;
    const fundSegments = [
      { label: 'ยืนยันยอดแล้ว', value: f.verifiedAmount, color: COLORS.plum900 },
      { label: 'รอตรวจสอบสลิป', value: f.pendingAmount, color: COLORS.gold400 },
      { label: 'คงเหลือสู่เป้า 150,000', value: fundRemain, color: COLORS.emptySlice },
    ];

    const bigVerPct = Math.min(100, (q.bigVerified / q.bigMax) * 100);
    const bigPenPct = Math.min(100 - bigVerPct, (q.bigPending / q.bigMax) * 100);
    const smallVerPct = Math.min(100, (q.smallVerified / q.smallMax) * 100);
    const smallPenPct = Math.min(100 - smallVerPct, (q.smallPending / q.smallMax) * 100);

    const surveyBarsHtml = CFG.SURVEY_QUESTIONS.map((item, idx) => {
      const avg = (s.questionAverages && s.questionAverages[idx]) || 0;
      const pct = Math.min(100, (avg / 5) * 100);
      return `
        <div class="rep-bar-row">
          <div class="rep-bar-head">
            <span>ข้อ ${idx + 1}. ${esc(item.shortLabel)}</span>
            <strong class="tabular">${avg.toFixed(2)} / 5.00</strong>
          </div>
          <div class="rep-bar-track"><div class="rep-bar-fill" style="width:${pct}%; background:${COLORS.saffronBar};"></div></div>
        </div>`;
    }).join('');

    const adminTablePageHtml = includeAdminTable
      ? `
      <div class="print-page-break">
        <div class="rep-table-header">
          <div>
            <h3>ทะเบียนรายนามเจ้าภาพและสถานะการตรวจสอบสลิป</h3>
            <p>รายการทั้งหมด ${fmt(bookings.length)} รายการ • พิมพ์เมื่อ ${esc(formatThaiTimestamp())}</p>
          </div>
          <div class="rep-table-totals tabular">
            ยืนยันยอดแล้ว <strong>${fmt(f.verifiedAmount)} บาท</strong> • รอตรวจ <strong>${fmt(f.pendingAmount)} บาท</strong>
          </div>
        </div>
        <table class="rep-print-table">
          <thead>
            <tr>
              <th>รหัสจอง</th>
              <th>เจ้าภาพ / หน่วยงาน</th>
              <th>บัญชีผู้โอน (ตามสลิป) / Ref</th>
              <th>กองบุญ</th>
              <th>ยอดเงิน (บาท)</th>
              <th>สถานะ</th>
            </tr>
          </thead>
          <tbody>
            ${bookings
              .map((b) => {
                const st = b.status === 'verified' ? 'ยืนยันแล้ว' : b.status === 'rejected' ? 'ไม่อนุมัติ' : 'รอตรวจ';
                const payerInfo = b.transferAccountName
                  ? `${esc(b.transferAccountName)}${b.transferBank ? ` (${esc(b.transferBank)})` : ''}`
                  : '-';
                const refLine = b.slipRefNo ? `<div class="rep-org-sub tabular">Ref: ${esc(b.slipRefNo)} • ${esc(b.transferDateTime || '')}</div>` : '';
                return `
                <tr>
                  <td class="tabular"><strong>${esc(b.ref)}</strong></td>
                  <td>${esc(b.fullName)}${b.organization ? `<div class="rep-org-sub">${esc(b.organization)}</div>` : ''}</td>
                  <td>${payerInfo}${refLine}</td>
                  <td class="tabular" style="text-align:center;">ใหญ่ ${fmt(b.bigQty)} / เล็ก ${fmt(b.smallQty)}</td>
                  <td class="tabular" style="text-align:right;"><strong>${fmt(b.totalAmount)}</strong></td>
                  <td>${st}</td>
                </tr>`;
              })
              .join('')}
          </tbody>
        </table>
      </div>`
      : '';

    return `
      <div class="report-sheet-card">
        <!-- Official Pha Kab Bua Header -->
        <div class="rep-header">
          <div class="rep-header-left">
            <div class="rep-crest">
              <img src="assets/logo-ubnpeo.png" alt="ตราสัญลักษณ์สำนักงานศึกษาธิการจังหวัดอุบลราชธานี" class="rep-crest-img" width="50" height="50">
            </div>
            <div>
              <h2 class="rep-title">รายงานสรุปสถิติกองบุญ บัวบุญ ๒๓๕ อุบลราชธานี</h2>
              <p class="rep-subtitle">งานตักบาตรพระ 235 รูป ฉลอง 235 ปี เมืองอุบลราชธานี เนื่องในวันครูแห่งชาติ ครั้งที่ 71</p>
            </div>
          </div>
          <div class="rep-header-meta">
            <div>ข้อมูล ณ วันที่ ${esc(formatThaiTimestamp())}</div>
            <div>วันเสาร์ที่ 16 มกราคม 2570 • ชั้น 3 สุนีย์ทาวเวอร์</div>
          </div>
        </div>

        <!-- Bento KPI Strip -->
        <div class="rep-kpi-row">
          <div class="rep-kpi rep-kpi-plum">
            <div class="rep-kpi-label">ยอดปัจจัยร่วมบุญรวม</div>
            <div class="rep-kpi-val tabular">${fmt(f.totalAmount)} <span>บาท</span></div>
            <div class="rep-kpi-sub">ยืนยันแล้ว ${fmt(f.verifiedAmount)} • รอตรวจ ${fmt(f.pendingAmount)}</div>
          </div>
          <div class="rep-kpi">
            <div class="rep-kpi-label">ความคืบหน้ากองบุญรวม</div>
            <div class="rep-kpi-val tabular">${fmt(q.totalBooked)} <span>/ 100 กองบุญ</span></div>
            <div class="rep-kpi-sub">สำเร็จ ${q.percentFilled.toFixed(1)}% • คงเหลือ ${fmt(q.totalRemaining)} กองบุญ</div>
          </div>
          <div class="rep-kpi">
            <div class="rep-kpi-label">เจ้าภาพ &amp; สถานศึกษา</div>
            <div class="rep-kpi-val tabular">${fmt(p.totalDonors)} <span>คณะ</span></div>
            <div class="rep-kpi-sub">ครอบคลุม ${fmt(p.totalOrganizations)} สถานศึกษา/หน่วยงาน</div>
          </div>
          <div class="rep-kpi">
            <div class="rep-kpi-label">ผู้เข้าชม &amp; ความพึงพอใจ</div>
            <div class="rep-kpi-val tabular">${fmt(v.total)} <span>ครั้ง</span></div>
            <div class="rep-kpi-sub">เฉลี่ย ${s.count ? s.overallAverage.toFixed(2) : '0.00'} / 5.00 (${fmt(s.count)} ราย)</div>
          </div>
        </div>

        <!-- Row 2: Two Donut Charts Side-by-Side -->
        <div class="rep-grid-2">
          <div class="rep-box">
            <h3 class="rep-box-title">กราฟโดนัทสัดส่วนสถานะ 100 กองบุญ</h3>
            <div class="donut-body">
              ${buildDonutSvg(quotaSegments, `${q.percentFilled.toFixed(0)}%`, `${fmt(q.totalBooked)} / 100 กอง`, 164)}
              <ul class="donut-legend" role="list">
                ${quotaSegments
                  .map(
                    (seg) => `
                  <li>
                    <span class="donut-legend-left"><span class="legend-swatch" style="background:${seg.color};"></span><span>${esc(seg.label)}</span></span>
                    <strong class="tabular nw">${fmt(seg.value)} กอง</strong>
                  </li>`
                  )
                  .join('')}
              </ul>
            </div>
          </div>

          <div class="rep-box">
            <h3 class="rep-box-title">กราฟโดนัทเป้าหมายปัจจัย (150,000 บาท)</h3>
            <div class="donut-body">
              ${buildDonutSvg(fundSegments, `${fundPct.toFixed(0)}%`, `${fmt(f.totalAmount)} บาท`, 164)}
              <ul class="donut-legend" role="list">
                ${fundSegments
                  .map(
                    (seg) => `
                  <li>
                    <span class="donut-legend-left"><span class="legend-swatch" style="background:${seg.color};"></span><span>${esc(seg.label)}</span></span>
                    <strong class="tabular nw">${fmt(seg.value)} บาท</strong>
                  </li>`
                  )
                  .join('')}
              </ul>
            </div>
          </div>
        </div>

        <!-- Row 3: Tier Comparison Stacked Bars + 5-Question Satisfaction -->
        <div class="rep-grid-2">
          <div class="rep-box">
            <h3 class="rep-box-title">เปรียบเทียบยอดจองกองบุญใหญ่ และกองบุญเล็ก</h3>
            <div class="rep-tier-list">
              <div class="rep-tier-item">
                <div class="rep-bar-head">
                  <span>กองบุญใหญ่ (2,000 บาท • 50 กองบุญ)</span>
                  <strong class="tabular">${fmt(q.bigBooked)} / 50 (เหลือ ${fmt(q.bigRemaining)})</strong>
                </div>
                <div class="rep-bar-track rep-bar-tall">
                  <div class="rep-bar-fill" style="width:${bigVerPct}%; background:${COLORS.saffron500};"></div>
                  <div class="rep-bar-fill" style="width:${bigPenPct}%; background:${COLORS.saffronPending};"></div>
                </div>
                <div class="rep-tier-sub tabular">ยืนยันแล้ว ${fmt(q.bigVerified)} กอง • รอตรวจ ${fmt(q.bigPending)} กอง • มูลค่า ${fmt(q.bigBooked * q.bigPrice)} บาท</div>
              </div>

              <div class="rep-tier-item">
                <div class="rep-bar-head">
                  <span>กองบุญเล็ก (1,000 บาท • 50 กองบุญ)</span>
                  <strong class="tabular">${fmt(q.smallBooked)} / 50 (เหลือ ${fmt(q.smallRemaining)})</strong>
                </div>
                <div class="rep-bar-track rep-bar-tall">
                  <div class="rep-bar-fill" style="width:${smallVerPct}%; background:${COLORS.lotus500};"></div>
                  <div class="rep-bar-fill" style="width:${smallPenPct}%; background:${COLORS.lotusPending};"></div>
                </div>
                <div class="rep-tier-sub tabular">ยืนยันแล้ว ${fmt(q.smallVerified)} กอง • รอตรวจ ${fmt(q.smallPending)} กอง • มูลค่า ${fmt(q.smallBooked * q.smallPrice)} บาท</div>
              </div>
            </div>
          </div>

          <div class="rep-box">
            <h3 class="rep-box-title">ผลประเมินความพึงพอใจ 5 ด้าน (เฉลี่ย ${s.count ? s.overallAverage.toFixed(2) : '0.00'} / 5.00)</h3>
            <div class="rep-bars-stack">${surveyBarsHtml}</div>
          </div>
        </div>

        <!-- Row 4: 100-Lot Visual Quorum + Visitor Trend Chart -->
        <div class="rep-grid-2">
          <div class="rep-box">
            <h3 class="rep-box-title">ผังนับสถานะครบ 100 กองบุญ</h3>
            <div class="lot-board" style="padding-top:0;">
              <div class="lot-group-label">
                <span>กองบุญใหญ่ (50 กองบุญ)</span>
                <span class="tabular">${fmt(q.bigBooked)} / 50</span>
              </div>
              <div class="lot-cells rep-lot-cells">${buildLotCellsHtml(q.bigMax, q.bigVerified, q.bigPending, 'big')}</div>
              <div class="lot-group-label" style="margin-top:0.2rem;">
                <span>กองบุญเล็ก (50 กองบุญ)</span>
                <span class="tabular">${fmt(q.smallBooked)} / 50</span>
              </div>
              <div class="lot-cells rep-lot-cells">${buildLotCellsHtml(q.smallMax, q.smallVerified, q.smallPending, 'small')}</div>
            </div>
          </div>

          <div class="rep-box">
            <h3 class="rep-box-title">แนวโน้มผู้เข้าใช้งานเว็บไซต์ (สะสม ${fmt(v.total)} ครั้ง • วันนี้ ${fmt(v.today)} ครั้ง)</h3>
            ${buildDailyVisitorSvg(dailyVisits)}
          </div>
        </div>

        <div class="rep-footer">
          <span>จัดโดย สำนักงานศึกษาธิการจังหวัดอุบลราชธานี กระทรวงศึกษาธิการ ร่วมกับ ชมรมสร้างสรรค์คนดีศรีอุบล</span>
          <span>ติดต่อสอบถาม พระฉันทวัฒน์ สุรปญฺโญ โทร. 088-002-6301</span>
        </div>
      </div>
      ${adminTablePageHtml}`;
  }

  function renderExecutiveReport(containerEl, payload) {
    if (!containerEl || !payload || !payload.stats) return;
    containerEl.innerHTML = buildExecutiveReportHtml(payload);
  }

  /* ==========================================================================
   * 4. Print A4 PDF Handler (Dedicated Clean Print Sheet)
   * ======================================================================== */

  function printPdfReport(payload) {
    let root = document.getElementById('print-report-root');
    if (!root) {
      root = document.createElement('section');
      root.id = 'print-report-root';
      root.className = 'print-report-sheet';
      root.setAttribute('aria-hidden', 'true');
      document.body.appendChild(root);
    }
    root.innerHTML = buildExecutiveReportHtml(payload);
    document.body.classList.add('is-printing-report');

    const cleanup = () => {
      document.body.classList.remove('is-printing-report');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);

    setTimeout(() => {
      window.print();
      // Fallback cleanup in case afterprint doesn't fire in some browsers
      setTimeout(cleanup, 1500);
    }, 120);
  }

  /* ==========================================================================
   * 5. High-Resolution 2x PNG Infographic Exporter (Pure Untainted Canvas 2D)
   *    Works 100% on file:/// AND https:// (GitHub Pages) with zero CORS issues!
   * ======================================================================== */

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawCard(ctx, x, y, w, h, fill, stroke) {
    roundRect(ctx, x, y, w, h, 18);
    ctx.fillStyle = fill || COLORS.surface;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  function drawCanvasDonut(ctx, cx, cy, r, lineW, segments, centerMain, centerSub) {
    const total = segments.reduce((s, item) => s + Math.max(0, Number(item.value) || 0), 0);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = COLORS.emptySlice;
    ctx.lineWidth = lineW;
    ctx.stroke();

    let start = -Math.PI / 2;
    segments.forEach((seg) => {
      const val = Number(seg.value) || 0;
      if (val <= 0 || total <= 0) return;
      const angle = (val / total) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(cx, cy, r, start, start + angle);
      ctx.strokeStyle = seg.color;
      ctx.lineWidth = lineW;
      ctx.stroke();
      start += angle;
    });

    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.ink900;
    ctx.font = '700 40px "Google Sans", "Noto Sans Thai", sans-serif';
    ctx.fillText(centerMain, cx, cy + 4);

    ctx.fillStyle = COLORS.ink500;
    ctx.font = '600 20px "Google Sans", "Noto Sans Thai", sans-serif';
    ctx.fillText(centerSub, cx, cy + 34);
  }

  function loadSameOriginImage(src) {
    return new Promise((resolve) => {
      if (window.location && window.location.protocol === 'file:') {
        resolve(null);
        return;
      }
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  function drawOfficialCrest(ctx, x, y, logoImg) {
    ctx.save();
    const r = 42;
    const cx = x + r;
    const cy = y + r;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = COLORS.gold200;
    ctx.lineWidth = 3;
    ctx.stroke();

    if (logoImg) {
      ctx.beginPath();
      ctx.arc(cx, cy, r - 3, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(logoImg, x + 3, y + 3, (r - 3) * 2, (r - 3) * 2);
    } else {
      // Offline file:/// fallback keeps canvas untainted
      ctx.beginPath();
      ctx.arc(cx, cy, r - 7, 0, Math.PI * 2);
      ctx.strokeStyle = '#6E2269';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#6E2269';
      ctx.textAlign = 'center';
      ctx.font = '700 18px "Google Sans", "Noto Sans Thai", sans-serif';
      ctx.fillText('ศธจ.', cx, cy - 2);
      ctx.font = '600 14px "Google Sans", "Noto Sans Thai", sans-serif';
      ctx.fillText('อุบลฯ', cx, cy + 18);
    }
    ctx.restore();
  }

  async function downloadPngReport(payload) {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }

    const stats = payload.stats;
    const dailyVisits = (payload.dailyVisits && payload.dailyVisits.length)
      ? payload.dailyVisits.slice(-8)
      : [{ date: new Date().toISOString().slice(0, 10), visits: stats.visitors.today || 0 }];

    const q = stats.quota;
    const f = stats.finance;
    const p = stats.participation;
    const v = stats.visitors;
    const s = stats.survey;

    const W = 1600;
    const H = 2160;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    // Ground fill
    ctx.fillStyle = COLORS.ground;
    ctx.fillRect(0, 0, W, H);

    // Top Pha Kab Bua ceremonial header banner
    ctx.fillStyle = COLORS.plum900;
    ctx.fillRect(0, 0, W, 232);
    ctx.fillStyle = COLORS.gold400;
    ctx.fillRect(0, 232, W, 8);

    // Subtle woven gold geometric accents on right side of header
    ctx.save();
    ctx.strokeStyle = 'rgba(244, 220, 159, 0.14)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const cx = W - 90 - i * 86;
      const cy = 62 + (i % 2) * 84;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 26);
      ctx.lineTo(cx + 26, cy);
      ctx.lineTo(cx, cy + 26);
      ctx.lineTo(cx - 26, cy);
      ctx.closePath();
      ctx.stroke();
    }
    ctx.restore();

    const logoImg = await loadSameOriginImage('assets/logo-ubnpeo.png');
    drawOfficialCrest(ctx, 60, 70, logoImg);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 44px "Google Sans", "Noto Sans Thai", sans-serif';
    ctx.fillText('รายงานสรุปสถิติกองบุญ บัวบุญ ๒๓๕ อุบลราชธานี', 164, 106);

    ctx.fillStyle = COLORS.gold200;
    ctx.font = '600 24px "Google Sans", "Noto Sans Thai", sans-serif';
    ctx.fillText('ตักบาตรพระ 235 รูป ฉลอง 235 ปี เมืองอุบลราชธานี เนื่องในวันครูแห่งชาติ ครั้งที่ 71', 164, 148);

    ctx.fillStyle = 'rgba(255, 245, 226, 0.86)';
    ctx.font = '500 20px "Google Sans", "Noto Sans Thai", sans-serif';
    ctx.fillText(`ข้อมูล ณ วันที่ ${formatThaiTimestamp()}  •  วันเสาร์ที่ 16 มกราคม 2570 ณ ชั้น 3 สุนีย์ทาวเวอร์ จ.อุบลราชธานี`, 164, 190);

    // ---- Row 1: 4 Bento KPI Cards ----
    const padX = 56;
    const gap = 24;
    const kpiY = 276;
    const kpiW = (W - padX * 2 - gap * 3) / 4;
    const kpiH = 196;

    const kpis = [
      {
        dark: true,
        title: 'ยอดปัจจัยร่วมบุญรวม',
        value: fmt(f.totalAmount),
        unit: 'บาท',
        sub: `ยืนยันแล้ว ${fmt(f.verifiedAmount)} • รอตรวจ ${fmt(f.pendingAmount)}`,
      },
      {
        title: 'กองบุญที่จองแล้ว',
        value: fmt(q.totalBooked),
        unit: '/ 100 กองบุญ',
        sub: `สำเร็จ ${q.percentFilled.toFixed(1)}% • คงเหลือ ${fmt(q.totalRemaining)} กอง`,
      },
      {
        title: 'เจ้าภาพและสถานศึกษา',
        value: fmt(p.totalDonors),
        unit: 'คณะเจ้าภาพ',
        sub: `ครอบคลุม ${fmt(p.totalOrganizations)} สถานศึกษา/หน่วยงาน`,
      },
      {
        title: 'ผู้เข้าชม & ความพึงพอใจ',
        value: fmt(v.total),
        unit: 'ครั้งทั้งหมด',
        sub: `ประเมินเฉลี่ย ${s.count ? s.overallAverage.toFixed(2) : '0.00'} / 5.00 (${fmt(s.count)} ราย)`,
      },
    ];

    kpis.forEach((k, idx) => {
      const x = padX + idx * (kpiW + gap);
      drawCard(ctx, x, kpiY, kpiW, kpiH, k.dark ? COLORS.plum900 : COLORS.surface, k.dark ? COLORS.plum900 : COLORS.line);

      ctx.textAlign = 'left';
      ctx.fillStyle = k.dark ? COLORS.gold200 : COLORS.ink700;
      ctx.font = '600 22px "Google Sans", "Noto Sans Thai", sans-serif';
      ctx.fillText(k.title, x + 26, kpiY + 46);

      ctx.fillStyle = k.dark ? '#FFFFFF' : COLORS.ink900;
      ctx.font = '700 50px "Google Sans", "Noto Sans Thai", sans-serif';
      const valMetrics = ctx.measureText(k.value);
      ctx.fillText(k.value, x + 26, kpiY + 114);

      ctx.fillStyle = k.dark ? 'rgba(255,245,226,0.82)' : COLORS.ink500;
      ctx.font = '600 20px "Google Sans", "Noto Sans Thai", sans-serif';
      ctx.fillText(k.unit, x + 36 + valMetrics.width, kpiY + 112);

      ctx.fillStyle = k.dark ? 'rgba(255,245,226,0.88)' : COLORS.ink700;
      ctx.font = '500 18px "Google Sans", "Noto Sans Thai", sans-serif';
      ctx.fillText(k.sub, x + 26, kpiY + 162);
    });

    // ---- Row 2: Two Donut Chart Cards ----
    const row2Y = kpiY + kpiH + gap;
    const halfW = (W - padX * 2 - gap) / 2;
    const row2H = 420;

    // Donut 1: 100 Merit Boxes
    drawCard(ctx, padX, row2Y, halfW, row2H, COLORS.surface, COLORS.line);
    ctx.textAlign = 'left';
    ctx.fillStyle = COLORS.plum900;
    ctx.font = '700 26px "Google Sans", "Noto Sans Thai", sans-serif';
    ctx.fillText('กราฟโดนัทสัดส่วนสถานะ 100 กองบุญ', padX + 30, row2Y + 48);

    const quotaSegs = [
      { label: 'กองบุญใหญ่ (ยืนยันแล้ว)', value: q.bigVerified, color: COLORS.saffron500 },
      { label: 'กองบุญใหญ่ (รอตรวจ)', value: q.bigPending, color: COLORS.saffronPending },
      { label: 'กองบุญเล็ก (ยืนยันแล้ว)', value: q.smallVerified, color: COLORS.lotus500 },
      { label: 'กองบุญเล็ก (รอตรวจ)', value: q.smallPending, color: COLORS.lotusPending },
      { label: 'กองบุญคงเหลือ', value: q.totalRemaining, color: COLORS.emptySlice },
    ];
    drawCanvasDonut(ctx, padX + 172, row2Y + 236, 114, 38, quotaSegs, `${q.percentFilled.toFixed(0)}%`, `${fmt(q.totalBooked)} / 100 กอง`);

    quotaSegs.forEach((seg, i) => {
      const ly = row2Y + 122 + i * 56;
      const lx = padX + 332;
      roundRect(ctx, lx, ly - 15, 18, 18, 4);
      ctx.fillStyle = seg.color;
      ctx.fill();

      ctx.textAlign = 'left';
      ctx.fillStyle = COLORS.ink700;
      ctx.font = '500 20px "Google Sans", "Noto Sans Thai", sans-serif';
      ctx.fillText(seg.label, lx + 28, ly);

      ctx.textAlign = 'right';
      ctx.fillStyle = COLORS.ink900;
      ctx.font = '700 21px "Google Sans", "Noto Sans Thai", sans-serif';
      ctx.fillText(`${fmt(seg.value)} กอง`, padX + halfW - 30, ly);
    });

    // Donut 2: Fund Target 150,000 THB
    const r2RightX = padX + halfW + gap;
    drawCard(ctx, r2RightX, row2Y, halfW, row2H, COLORS.surface, COLORS.line);
    ctx.textAlign = 'left';
    ctx.fillStyle = COLORS.plum900;
    ctx.font = '700 26px "Google Sans", "Noto Sans Thai", sans-serif';
    ctx.fillText('กราฟโดนัทความคืบหน้ายอดปัจจัย (เป้า 150,000 บาท)', r2RightX + 30, row2Y + 48);

    const fundRemain = Math.max(0, f.targetAmount - f.totalAmount);
    const fundPct = f.targetAmount > 0 ? Math.min(100, Math.round((f.totalAmount / f.targetAmount) * 1000) / 10) : 0;
    const fundSegs = [
      { label: 'ยืนยันยอดแล้ว', value: f.verifiedAmount, color: COLORS.plum900 },
      { label: 'รอตรวจสอบสลิป', value: f.pendingAmount, color: COLORS.gold400 },
      { label: 'คงเหลือสู่เป้าหมาย', value: fundRemain, color: COLORS.emptySlice },
    ];
    drawCanvasDonut(ctx, r2RightX + 172, row2Y + 236, 114, 38, fundSegs, `${fundPct.toFixed(0)}%`, `${fmt(f.totalAmount)} บาท`);

    fundSegs.forEach((seg, i) => {
      const ly = row2Y + 158 + i * 72;
      const lx = r2RightX + 332;
      roundRect(ctx, lx, ly - 15, 18, 18, 4);
      ctx.fillStyle = seg.color;
      ctx.fill();

      ctx.textAlign = 'left';
      ctx.fillStyle = COLORS.ink700;
      ctx.font = '500 20px "Google Sans", "Noto Sans Thai", sans-serif';
      ctx.fillText(seg.label, lx + 28, ly);

      ctx.textAlign = 'right';
      ctx.fillStyle = COLORS.ink900;
      ctx.font = '700 22px "Google Sans", "Noto Sans Thai", sans-serif';
      ctx.fillText(`${fmt(seg.value)} บาท`, r2RightX + halfW - 30, ly);
    });

    // ---- Row 3: Tier Comparison + 5-Question Satisfaction Bars ----
    const row3Y = row2Y + row2H + gap;
    const row3H = 440;

    // Left: Big vs Small Comparison Bars
    drawCard(ctx, padX, row3Y, halfW, row3H, COLORS.surface, COLORS.line);
    ctx.textAlign = 'left';
    ctx.fillStyle = COLORS.plum900;
    ctx.font = '700 26px "Google Sans", "Noto Sans Thai", sans-serif';
    ctx.fillText('เปรียบเทียบกองบุญใหญ่ และกองบุญเล็ก', padX + 30, row3Y + 48);

    const tiers = [
      {
        title: 'กองบุญกล่องตักบาตร กองบุญใหญ่ (2,000 บาท)',
        booked: q.bigBooked,
        verified: q.bigVerified,
        pending: q.bigPending,
        rem: q.bigRemaining,
        max: q.bigMax,
        price: q.bigPrice,
        cVer: COLORS.saffron500,
        cPen: COLORS.saffronPending,
      },
      {
        title: 'กองบุญกล่องตักบาตร กองบุญเล็ก (1,000 บาท)',
        booked: q.smallBooked,
        verified: q.smallVerified,
        pending: q.smallPending,
        rem: q.smallRemaining,
        max: q.smallMax,
        price: q.smallPrice,
        cVer: COLORS.lotus500,
        cPen: COLORS.lotusPending,
      },
    ];

    tiers.forEach((t, idx) => {
      const ty = row3Y + 114 + idx * 160;
      const barX = padX + 30;
      const barW = halfW - 60;
      ctx.textAlign = 'left';
      ctx.fillStyle = COLORS.ink900;
      ctx.font = '700 21px "Google Sans", "Noto Sans Thai", sans-serif';
      ctx.fillText(t.title, barX, ty);

      ctx.textAlign = 'right';
      ctx.fillStyle = COLORS.plum900;
      ctx.font = '700 21px "Google Sans", "Noto Sans Thai", sans-serif';
      ctx.fillText(`${fmt(t.booked)} / ${t.max} กองบุญ`, padX + halfW - 30, ty);

      // Track
      roundRect(ctx, barX, ty + 18, barW, 28, 14);
      ctx.fillStyle = COLORS.tint;
      ctx.fill();

      const wVer = Math.min(barW, (t.verified / t.max) * barW);
      const wPen = Math.min(barW - wVer, (t.pending / t.max) * barW);
      if (wVer > 0) {
        roundRect(ctx, barX, ty + 18, wVer, 28, 14);
        ctx.fillStyle = t.cVer;
        ctx.fill();
      }
      if (wPen > 0) {
        roundRect(ctx, barX + wVer, ty + 18, wPen, 28, 6);
        ctx.fillStyle = t.cPen;
        ctx.fill();
      }

      ctx.textAlign = 'left';
      ctx.fillStyle = COLORS.ink700;
      ctx.font = '500 19px "Google Sans", "Noto Sans Thai", sans-serif';
      ctx.fillText(`ยืนยันแล้ว ${fmt(t.verified)}  •  รอตรวจ ${fmt(t.pending)}  •  คงเหลือ ${fmt(t.rem)} กองบุญ`, barX, ty + 78);

      ctx.textAlign = 'right';
      ctx.fillStyle = COLORS.saffron500;
      ctx.font = '700 19px "Google Sans", "Noto Sans Thai", sans-serif';
      ctx.fillText(`มูลค่ารวม ${fmt(t.booked * t.price)} บาท`, padX + halfW - 30, ty + 78);
    });

    // Right: 5-Question Satisfaction Profile
    drawCard(ctx, r2RightX, row3Y, halfW, row3H, COLORS.surface, COLORS.line);
    ctx.textAlign = 'left';
    ctx.fillStyle = COLORS.plum900;
    ctx.font = '700 26px "Google Sans", "Noto Sans Thai", sans-serif';
    ctx.fillText(`ผลประเมินความพึงพอใจ 5 ข้อ (เฉลี่ย ${s.count ? s.overallAverage.toFixed(2) : '0.00'}/5.00)`, r2RightX + 30, row3Y + 48);

    CFG.SURVEY_QUESTIONS.forEach((item, idx) => {
      const avg = (s.questionAverages && s.questionAverages[idx]) || 0;
      const sy = row3Y + 106 + idx * 64;
      const bx = r2RightX + 30;
      const bw = halfW - 60;

      ctx.textAlign = 'left';
      ctx.fillStyle = COLORS.ink900;
      ctx.font = '600 19px "Google Sans", "Noto Sans Thai", sans-serif';
      ctx.fillText(`ข้อ ${idx + 1}. ${item.shortLabel}`, bx, sy);

      ctx.textAlign = 'right';
      ctx.fillStyle = COLORS.plum900;
      ctx.font = '700 19px "Google Sans", "Noto Sans Thai", sans-serif';
      ctx.fillText(`${avg.toFixed(2)} / 5.00`, r2RightX + halfW - 30, sy);

      roundRect(ctx, bx, sy + 12, bw, 16, 8);
      ctx.fillStyle = COLORS.tint;
      ctx.fill();

      const fw = Math.min(bw, (avg / 5) * bw);
      if (fw > 0) {
        roundRect(ctx, bx, sy + 12, fw, 16, 8);
        ctx.fillStyle = COLORS.saffronBar;
        ctx.fill();
      }
    });

    // ---- Row 4: 100-Lot Visual Quorum + Daily Visitor Trend ----
    const row4Y = row3Y + row3H + gap;
    const row4H = 440;

    // Left: 100-Lot Visual Quorum Board
    drawCard(ctx, padX, row4Y, halfW, row4H, COLORS.surface, COLORS.line);
    ctx.textAlign = 'left';
    ctx.fillStyle = COLORS.plum900;
    ctx.font = '700 26px "Google Sans", "Noto Sans Thai", sans-serif';
    ctx.fillText('ผังนับสถานะครบ 100 กองบุญ', padX + 30, row4Y + 48);

    function drawLotBlock(startY, label, maxC, verC, penC, cVer, cPen) {
      ctx.textAlign = 'left';
      ctx.fillStyle = COLORS.ink700;
      ctx.font = '600 19px "Google Sans", "Noto Sans Thai", sans-serif';
      ctx.fillText(label, padX + 30, startY);

      ctx.textAlign = 'right';
      ctx.fillStyle = COLORS.ink900;
      ctx.font = '700 19px "Google Sans", "Noto Sans Thai", sans-serif';
      ctx.fillText(`${fmt(verC + penC)} / ${maxC}`, padX + halfW - 30, startY);

      const cols = 25;
      const cellGap = 5;
      const cellSize = Math.floor((halfW - 60 - cellGap * (cols - 1)) / cols);
      for (let i = 0; i < maxC; i++) {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const cx = padX + 30 + col * (cellSize + cellGap);
        const cy = startY + 14 + row * (cellSize + cellGap);
        roundRect(ctx, cx, cy, cellSize, cellSize, 4);
        if (i < verC) ctx.fillStyle = cVer;
        else if (i < verC + penC) ctx.fillStyle = cPen;
        else ctx.fillStyle = COLORS.emptySlice;
        ctx.fill();
      }
    }

    drawLotBlock(row4Y + 102, 'กองบุญใหญ่ 2,000 บาท (50 กองบุญ)', q.bigMax, q.bigVerified, q.bigPending, COLORS.saffron500, COLORS.saffronPending);
    drawLotBlock(row4Y + 236, 'กองบุญเล็ก 1,000 บาท (50 กองบุญ)', q.smallMax, q.smallVerified, q.smallPending, COLORS.lotus500, COLORS.lotusPending);

    // Legend under lots
    const lotLeg = [
      ['ใหญ่ยืนยัน', COLORS.saffron500],
      ['ใหญ่รอตรวจ', COLORS.saffronPending],
      ['เล็กยืนยัน', COLORS.lotus500],
      ['เล็กรอตรวจ', COLORS.lotusPending],
      ['ยังว่าง', COLORS.emptySlice],
    ];
    let lxCursor = padX + 30;
    lotLeg.forEach(([txt, col]) => {
      roundRect(ctx, lxCursor, row4Y + 378, 16, 16, 4);
      ctx.fillStyle = col;
      ctx.fill();
      ctx.textAlign = 'left';
      ctx.fillStyle = COLORS.ink500;
      ctx.font = '500 17px "Google Sans", "Noto Sans Thai", sans-serif';
      ctx.fillText(txt, lxCursor + 22, row4Y + 392);
      lxCursor += ctx.measureText(txt).width + 44;
    });

    // Right: Daily Visitor Column + Trend Chart
    drawCard(ctx, r2RightX, row4Y, halfW, row4H, COLORS.surface, COLORS.line);
    ctx.textAlign = 'left';
    ctx.fillStyle = COLORS.plum900;
    ctx.font = '700 26px "Google Sans", "Noto Sans Thai", sans-serif';
    ctx.fillText('แนวโน้มผู้เข้าใช้งานเว็บไซต์รายวัน', r2RightX + 30, row4Y + 48);

    ctx.fillStyle = COLORS.ink700;
    ctx.font = '500 19px "Google Sans", "Noto Sans Thai", sans-serif';
    ctx.fillText(`ผู้เข้าชมสะสมทั้งหมด ${fmt(v.total)} ครั้ง  •  วันนี้ ${fmt(v.today)} ครั้ง`, r2RightX + 30, row4Y + 84);

    const chartX = r2RightX + 44;
    const chartY = row4Y + 132;
    const chartW = halfW - 88;
    const chartH = 236;
    const maxVisits = Math.max(1, ...dailyVisits.map((d) => Number(d.visits) || 0));
    const slot = chartW / dailyVisits.length;
    const bw = Math.min(54, Math.max(24, slot * 0.56));

    // Baseline
    ctx.strokeStyle = COLORS.line;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(chartX, chartY + chartH);
    ctx.lineTo(chartX + chartW, chartY + chartH);
    ctx.stroke();

    const linePts = [];
    dailyVisits.forEach((d, idx) => {
      const val = Number(d.visits) || 0;
      const bh = Math.max(12, (val / maxVisits) * (chartH - 34));
      const cx = chartX + idx * slot + slot / 2;
      const bx = cx - bw / 2;
      const by = chartY + chartH - bh;
      linePts.push([cx, by]);

      roundRect(ctx, bx, by, bw, bh, 8);
      ctx.fillStyle = COLORS.lotus500;
      ctx.fill();

      ctx.textAlign = 'center';
      ctx.fillStyle = COLORS.ink900;
      ctx.font = '700 19px "Google Sans", "Noto Sans Thai", sans-serif';
      ctx.fillText(fmt(val), cx, by - 10);

      ctx.fillStyle = COLORS.ink500;
      ctx.font = '500 17px "Google Sans", "Noto Sans Thai", sans-serif';
      ctx.fillText(String(d.date || '').slice(5), cx, chartY + chartH + 28);
    });

    if (linePts.length > 1) {
      ctx.strokeStyle = COLORS.saffron500;
      ctx.lineWidth = 3.5;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      linePts.forEach(([px, py], i) => {
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
    }

    // ---- Footer Official Banner ----
    const footY = H - 118;
    ctx.fillStyle = COLORS.plum950;
    ctx.fillRect(0, footY, W, 118);
    ctx.fillStyle = COLORS.gold400;
    ctx.fillRect(0, footY, W, 5);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 22px "Google Sans", "Noto Sans Thai", sans-serif';
    ctx.fillText('จัดโดย สำนักงานศึกษาธิการจังหวัดอุบลราชธานี กระทรวงศึกษาธิการ ร่วมกับ ชมรมสร้างสรรค์คนดีศรีอุบล', W / 2, footY + 48);

    ctx.fillStyle = COLORS.gold200;
    ctx.font = '500 20px "Google Sans", "Noto Sans Thai", sans-serif';
    ctx.fillText('ร่วมโอนปัจจัยผ่าน MAKE by KBank น.ส. ตรงกมล บุตรโท (xxx-x-x2337-x)  •  สอบถาม พระฉันทวัฒน์ สุรปญฺโญ โทร. 088-002-6301', W / 2, footY + 86);

    const dateTag = new Date().toISOString().slice(0, 10);
    const link = document.createElement('a');
    link.download = `รายงานสถิติ-บัวบุญ235-${dateTag}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    return true;
  }

  global.BuaBoonReport = {
    renderPublicDonuts,
    renderExecutiveReport,
    printPdfReport,
    downloadPngReport,
  };
})(window);
