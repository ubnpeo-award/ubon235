/**
 * Bua Boon 235 Ubon Ratchathani — Admin Verification & Analytics Controller
 */
(function () {
  'use strict';

  const CFG = window.BUABOON_CONFIG;
  const API = window.BuaBoonAPI;

  const state = {
    data: null,
    activeBookingRef: '',
  };

  function $(id) {
    return document.getElementById(id);
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatNumber(n) {
    return (Number(n) || 0).toLocaleString('th-TH');
  }

  function announce(msg) {
    const el = $('admin-announcer');
    if (!el) return;
    el.textContent = '';
    setTimeout(() => {
      el.textContent = msg;
    }, 60);
  }

  function statusBadgeHtml(status) {
    if (status === 'verified') return '<span class="status-stamp is-verified">ยืนยันแล้ว</span>';
    if (status === 'rejected') return '<span class="status-stamp is-rejected">ไม่อนุมัติ</span>';
    return '<span class="status-stamp is-pending">รอตรวจสอบ</span>';
  }

  function formatBoxes(bigQty, smallQty) {
    const parts = [];
    if (bigQty > 0) parts.push(`ใหญ่ ${bigQty}`);
    if (smallQty > 0) parts.push(`เล็ก ${smallQty}`);
    return parts.join(' / ') || '-';
  }

  function updateModeBadge() {
    const live = API.isLiveMode();
    $('admin-mode-badge').textContent = live ? 'โหมดเชื่อมต่อ Google Sheets' : 'โหมดทดสอบ (Demo Mode)';
    $('demo-pin-hint').hidden = live;
    $('demo-reset-section').hidden = live;
  }

  /* ==========================================================================
   * Dialog Setup (Safari closedby fallback + returnValue reset)
   * ======================================================================== */

  function setupDialogs() {
    const dialog = $('inspect-dialog');
    dialog.addEventListener('close', () => {
      dialog.returnValue = '';
    });

    document.querySelectorAll('[data-close-dialog]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = $(btn.getAttribute('data-close-dialog'));
        if (target && target.open) target.close();
      });
    });

    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const outside = (e, d) => {
        const r = d.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      let pressedOutside = false;
      dialog.addEventListener('pointerdown', (e) => {
        pressedOutside = outside(e, dialog);
      });
      dialog.addEventListener('pointerup', (e) => {
        if (pressedOutside && outside(e, dialog)) dialog.close();
      });
    }
  }

  /* ==========================================================================
   * Accessible Tabs
   * ======================================================================== */

  function setupTabs() {
    const tabs = Array.from(document.querySelectorAll('[role="tab"]'));

    function activateTab(tab) {
      tabs.forEach((t) => {
        const selected = t === tab;
        t.setAttribute('aria-selected', selected ? 'true' : 'false');
        const panel = $(t.getAttribute('aria-controls'));
        if (panel) panel.hidden = !selected;
      });
    }

    tabs.forEach((tab, idx) => {
      tab.addEventListener('click', () => activateTab(tab));
      tab.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          const next = tabs[(idx + 1) % tabs.length];
          next.focus();
          activateTab(next);
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          const prev = tabs[(idx - 1 + tabs.length) % tabs.length];
          prev.focus();
          activateTab(prev);
        }
      });
    });
  }

  /* ==========================================================================
   * Render Dashboard Data
   * ======================================================================== */

  function renderDashboard(data) {
    state.data = data;
    const stats = data.stats;
    const q = stats.quota;
    const f = stats.finance;
    const v = stats.visitors;
    const s = stats.survey;

    const pendingCount = data.bookings.filter((b) => b.status === 'pending').length;

    $('kpi-verified-baht').textContent = formatNumber(f.verifiedAmount);
    $('kpi-total-baht-sub').innerHTML = `ยอดรวมทั้งหมด <span class="nw">${formatNumber(f.totalAmount)} / 150,000 บาท</span>`;
    $('kpi-pending-count').textContent = formatNumber(pendingCount);
    $('kpi-pending-baht').innerHTML = `ยอดรอตรวจ <span class="nw">${formatNumber(f.pendingAmount)} บาท</span>`;
    $('kpi-big-booked').textContent = formatNumber(q.bigBooked);
    $('kpi-big-rem').innerHTML = `<span class="nw">ยืนยัน ${q.bigVerified}</span> • <span class="nw">รอตรวจ ${q.bigPending}</span> • <span class="nw">เหลือ ${q.bigRemaining}</span>`;
    $('kpi-small-booked').textContent = formatNumber(q.smallBooked);
    $('kpi-small-rem').innerHTML = `<span class="nw">ยืนยัน ${q.smallVerified}</span> • <span class="nw">รอตรวจ ${q.smallPending}</span> • <span class="nw">เหลือ ${q.smallRemaining}</span>`;
    $('kpi-visitors').textContent = formatNumber(v.total);
    $('kpi-survey-summary').innerHTML = `ประเมินเฉลี่ย <span class="nw">${s.count ? s.overallAverage.toFixed(2) : '0.00'} / 5.00</span> <span class="nw">(${s.count} ราย)</span>`;

    const timeStr = new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
    $('dash-sync-subtitle').textContent = `${API.isLiveMode() ? 'เชื่อมต่อฐานข้อมูล Google Sheets & Drive' : 'โหมดทดสอบในเครื่อง (Demo Mode)'} • อัปเดตล่าสุด ${timeStr} น.`;

    renderBookingsTable();
    renderExecutiveReportPreview();
    renderSurveyAnalytics();
    renderVisitorAnalytics();
  }

  function buildAdminReportPayload() {
    const includeTable = $('pdf-include-table') ? $('pdf-include-table').checked : true;
    return {
      stats: state.data.stats,
      dailyVisits: state.data.dailyVisits || [],
      bookings: state.data.bookings || [],
      includeAdminTable: includeTable,
    };
  }

  function renderExecutiveReportPreview() {
    if (!state.data || !window.BuaBoonReport) return;
    window.BuaBoonReport.renderExecutiveReport($('admin-report-preview'), {
      stats: state.data.stats,
      dailyVisits: state.data.dailyVisits || [],
      includeAdminTable: false,
    });
  }

  function getDuplicateSlipRefs() {
    const counts = {};
    if (!state.data || !state.data.bookings) return counts;
    state.data.bookings.forEach((b) => {
      if (b.status === 'rejected') return;
      const r = String(b.slipRefNo || '').trim().toUpperCase();
      if (!r) return;
      counts[r] = (counts[r] || 0) + 1;
    });
    return counts;
  }

  function getBookingRiskFlags(b, dupMap) {
    const flags = [];
    const paid = Number(b.transferredAmount) > 0 ? Number(b.transferredAmount) : Number(b.totalAmount);
    if (paid !== Number(b.totalAmount)) {
      flags.push(`ยอดสลิป ${formatNumber(paid)} ≠ ยอดจอง ${formatNumber(b.totalAmount)}`);
    }
    const refKey = String(b.slipRefNo || '').trim().toUpperCase();
    if (refKey && dupMap && dupMap[refKey] > 1 && b.status !== 'rejected') {
      flags.push(`เลขอ้างอิงสลิปซ้ำ (${dupMap[refKey]} รายการ)`);
    }
    return flags;
  }

  function getFilteredBookings() {
    if (!state.data) return [];
    const q = ($('filter-search').value || '').trim().toLowerCase();
    const status = $('filter-status').value;
    const tier = $('filter-tier').value;
    const dupMap = getDuplicateSlipRefs();

    return state.data.bookings.filter((b) => {
      if (status === 'flagged') {
        if (!getBookingRiskFlags(b, dupMap).length) return false;
      } else if (status !== 'all' && b.status !== status) {
        return false;
      }
      if (tier === 'big' && b.bigQty <= 0) return false;
      if (tier === 'small' && b.smallQty <= 0) return false;
      if (q) {
        const hay = `${b.ref} ${b.fullName} ${b.phone} ${b.organization} ${b.transferAccountName || ''} ${b.transferBank || ''} ${b.slipRefNo || ''} ${b.prayerNote}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function isProxyTransfer(b) {
    const donor = String(b.fullName || '').trim().replace(/\s+/g, '');
    const payer = String(b.transferAccountName || '').trim().replace(/\s+/g, '');
    if (!donor || !payer) return false;
    return !donor.includes(payer) && !payer.includes(donor);
  }

  function resolveCloudPocket(b) {
    if (b.bigQty === 1 && b.smallQty === 0) return 'กล่องบุญใหญ่ (2,000)';
    if (b.bigQty === 0 && b.smallQty === 1) return 'กล่องบุญเล็ก (1,000)';
    return 'กล่องบุญ (โอนรวม)';
  }

  function renderBookingsTable() {
    const tbody = $('bookings-tbody');
    const list = getFilteredBookings();
    const dupMap = getDuplicateSlipRefs();
    $('table-count').textContent = formatNumber(list.length);

    if (!list.length) {
      tbody.innerHTML = '<tr><td colspan="8" class="empty-state">ไม่พบรายการจองตามเงื่อนไขที่กรอง</td></tr>';
      return;
    }

    tbody.innerHTML = list
      .map((b) => {
        const flags = getBookingRiskFlags(b, dupMap);
        const paid = Number(b.transferredAmount) > 0 ? Number(b.transferredAmount) : Number(b.totalAmount);
        const proxy = isProxyTransfer(b);
        const flagHtml = flags.length
          ? flags.map((f) => `<div class="reconcile-flag">${escapeHtml(f)}</div>`).join('')
          : '';
        return `
      <tr>
        <th scope="row" class="tabular">${escapeHtml(b.ref)}</th>
        <td>
          <div style="font-weight: 700; color: var(--ink-900);">${escapeHtml(b.fullName)}</div>
          ${b.organization ? `<div style="font-size: 0.82rem; color: var(--ink-500);">${escapeHtml(b.organization)}</div>` : ''}
          <div class="tabular" style="font-size: 0.8rem; color: var(--ink-500);">${escapeHtml(b.phone)}</div>
          ${flagHtml}
        </td>
        <td>
          <div style="font-weight: 600; color: var(--plum-900);">${escapeHtml(b.transferAccountName || '-')}</div>
          ${b.transferBank ? `<div style="font-size: 0.8rem; color: var(--ink-500);">${escapeHtml(b.transferBank)}</div>` : ''}
          <div style="font-size: 0.76rem; color: var(--saffron-text); font-weight: 600; margin-top: 0.15rem;">กระเป๋า: ${escapeHtml(resolveCloudPocket(b))}</div>
          ${proxy ? '<span class="proxy-payer-tag">โอนแทนเจ้าภาพ</span>' : ''}
        </td>
        <td class="tabular">${escapeHtml(formatBoxes(b.bigQty, b.smallQty))}</td>
        <td class="tabular">
          <div style="font-weight: 700; color: var(--plum-900);">${formatNumber(b.totalAmount)} บาท</div>
          ${paid !== b.totalAmount ? `<div style="font-size: 0.78rem; color: var(--rejected-fg); font-weight: 600;">สลิป ${formatNumber(paid)} บาท</div>` : ''}
        </td>
        <td class="tabular" style="font-size: 0.84rem; color: var(--ink-700);">
          <div>${escapeHtml(b.transferDateTime || b.createdAt)}</div>
          ${b.slipRefNo ? `<div style="font-size: 0.78rem; color: var(--ink-500);">Ref: ${escapeHtml(b.slipRefNo)}</div>` : ''}
        </td>
        <td>${statusBadgeHtml(b.status)}</td>
        <td>
          <button type="button" class="btn btn-outline btn-sm" data-inspect-ref="${escapeHtml(b.ref)}">
            ตรวจสลิป
          </button>
        </td>
      </tr>`;
      })
      .join('');
  }

  function renderSurveyAnalytics() {
    const s = state.data.stats.survey;
    const surveys = state.data.surveys || [];
    $('survey-panel-meta').textContent = `คะแนนเฉลี่ยรวม ${s.count ? s.overallAverage.toFixed(2) : '0.00'} / 5.00 จากผู้ประเมินทั้งหมด ${formatNumber(s.count)} ราย`;

    const barsBox = $('survey-bars-container');
    barsBox.innerHTML = CFG.SURVEY_QUESTIONS.map((q, idx) => {
      const avg = s.questionAverages[idx] || 0;
      const pct = Math.min(100, (avg / 5) * 100);
      return `
        <div class="survey-bar-row">
          <div class="survey-bar-head">
            <span>ข้อ ${idx + 1}. ${escapeHtml(q.title)}</span>
            <span class="tabular" style="color: var(--plum-900); flex: none;">${avg.toFixed(2)} / 5.00</span>
          </div>
          <div class="progress-track" aria-hidden="true">
            <div class="progress-fill-saffron" style="width: ${pct}%;"></div>
          </div>
        </div>`;
    }).join('');

    const commentsList = $('survey-comments-list');
    const withComments = surveys.filter((item) => item.comment && item.comment.trim());
    if (!withComments.length) {
      commentsList.innerHTML = '<li class="empty-state">ยังไม่มีข้อเสนอแนะเพิ่มเติมจากผู้ร่วมบุญ</li>';
      return;
    }
    commentsList.innerHTML = withComments
      .map(
        (item) => `
      <li class="donor-entry">
        <div class="donor-info">
          <div class="donor-name">${escapeHtml(item.ref)} • เฉลี่ย ${Number(item.average).toFixed(2)} / 5.00</div>
          <p style="margin-top: 0.25rem; font-size: 0.92rem; color: var(--ink-700);">${escapeHtml(item.comment)}</p>
          <div class="donor-org">${escapeHtml(item.submittedAt)}</div>
        </div>
      </li>`
      )
      .join('');
  }

  function renderVisitorAnalytics() {
    const v = state.data.stats.visitors;
    const daily = state.data.dailyVisits || [];
    $('visitors-panel-total').textContent = formatNumber(v.total);
    $('visitors-panel-today').textContent = formatNumber(v.today);

    const container = $('visit-bars-container');
    if (!daily.length) {
      container.innerHTML = '<div class="empty-state">ยังไม่มีข้อมูลสถิติรายวัน</div>';
      return;
    }
    const maxVal = Math.max(1, ...daily.map((d) => Number(d.visits) || 0));
    container.innerHTML = daily
      .map((d) => {
        const h = Math.max(12, Math.round(((Number(d.visits) || 0) / maxVal) * 140));
        const shortDate = String(d.date || '').slice(5);
        return `
          <div class="visit-col">
            <span class="visit-col-val">${formatNumber(d.visits)}</span>
            <div class="visit-col-bar" style="height: ${h}px;" title="${escapeHtml(d.date)}: ${formatNumber(d.visits)} ครั้ง"></div>
            <span class="visit-col-date">${escapeHtml(shortDate)}</span>
          </div>`;
      })
      .join('');
  }

  /* ==========================================================================
   * Slip Inspection Modal & Status Update
   * ======================================================================== */

  function openInspectModal(ref) {
    const booking = state.data && state.data.bookings.find((b) => b.ref === ref);
    if (!booking) return;

    state.activeBookingRef = ref;
    $('inspect-title').textContent = `ตรวจสอบรายการ ${booking.ref}`;
    const slipSlot = $('inspect-slip-slot');
    slipSlot.innerHTML = '';
    if (booking.slipImageUrl) {
      const slipImg = document.createElement('img');
      slipImg.src = booking.slipImageUrl;
      slipImg.alt = `สลิปโอนเงินของ ${booking.fullName} รหัส ${booking.ref}`;
      slipSlot.appendChild(slipImg);
    } else {
      slipSlot.innerHTML = '<div class="empty-state">ไม่พบภาพสลิปในรายการนี้</div>';
    }

    const driveLink = $('inspect-drive-link');
    if (booking.slipViewUrl) {
      driveLink.href = booking.slipViewUrl;
      driveLink.hidden = false;
    } else {
      driveLink.hidden = true;
    }

    const dupMap = getDuplicateSlipRefs();
    const flags = getBookingRiskFlags(booking, dupMap);
    const paid = Number(booking.transferredAmount) > 0 ? Number(booking.transferredAmount) : Number(booking.totalAmount);
    const diff = paid - Number(booking.totalAmount);

    $('inspect-details').innerHTML = `
      <div class="voucher-stub">
        <div class="voucher-stub-head">
          <span class="voucher-ref">${escapeHtml(booking.ref)}</span>
          ${statusBadgeHtml(booking.status)}
        </div>
        <div class="voucher-stub-body">
          ${flags.length ? `<div class="form-alert is-error" style="padding:0.55rem 0.75rem; font-size:0.84rem;">${flags.map(escapeHtml).join(' • ')}</div>` : ''}
          <div class="voucher-row"><span class="voucher-key">เจ้าภาพผู้จอง</span><span class="voucher-val">${escapeHtml(booking.fullName)}</span></div>
          <div class="voucher-row"><span class="voucher-key">หน่วยงาน/โรงเรียน</span><span class="voucher-val">${escapeHtml(booking.organization || '-')}</span></div>
          <div class="voucher-row"><span class="voucher-key">เบอร์โทร</span><span class="voucher-val tabular">${escapeHtml(booking.phone)}</span></div>
          <div class="voucher-row"><span class="voucher-key">ชื่อบัญชีผู้โอน (ตามสลิป)</span><span class="voucher-val" style="color: var(--plum-900);">${escapeHtml(booking.transferAccountName || '-')}</span></div>
          <div class="voucher-row"><span class="voucher-key">กระเป๋า MAKE ที่รับโอน</span><span class="voucher-val" style="color: var(--saffron-text);">${escapeHtml(resolveCloudPocket(booking))}</span></div>
          <div class="voucher-row"><span class="voucher-key">ธนาคารต้นทาง</span><span class="voucher-val">${escapeHtml(booking.transferBank || '-')}</span></div>
          <div class="voucher-row"><span class="voucher-key">เลขที่อ้างอิงสลิป</span><span class="voucher-val tabular">${escapeHtml(booking.slipRefNo || '-')}</span></div>
          <div class="voucher-row"><span class="voucher-key">จำนวนกองบุญ</span><span class="voucher-val">${escapeHtml(formatBoxes(booking.bigQty, booking.smallQty))}</span></div>
          <div class="voucher-row"><span class="voucher-key">ยอดกองบุญ / ยอดตามสลิป</span><span class="voucher-val tabular" style="font-size: 1.02rem; color: ${diff === 0 ? 'var(--plum-900)' : 'var(--rejected-fg)'};">${formatNumber(booking.totalAmount)} / ${formatNumber(paid)} บาท</span></div>
          <div class="voucher-row"><span class="voucher-key">เวลาโอนตามสลิป</span><span class="voucher-val tabular">${escapeHtml(booking.transferDateTime || booking.createdAt)}</span></div>
          ${booking.prayerNote ? `<div class="voucher-row"><span class="voucher-key">คำอธิษฐาน</span><span class="voucher-val">${escapeHtml(booking.prayerNote)}</span></div>` : ''}
          ${booking.verifiedAt ? `<div class="voucher-row"><span class="voucher-key">ตรวจล่าสุดเมื่อ</span><span class="voucher-val tabular">${escapeHtml(booking.verifiedAt)}</span></div>` : ''}
        </div>
      </div>`;

    $('inspect-admin-note').value = booking.adminNote || '';
    $('inspect-alert').hidden = true;
    $('inspect-dialog').showModal();
  }

  async function handleStatusAction(newStatus) {
    if (!state.activeBookingRef) return;
    const note = $('inspect-admin-note').value.trim();
    const alertBox = $('inspect-alert');
    const buttons = document.querySelectorAll('[data-set-status]');
    buttons.forEach((b) => (b.disabled = true));
    alertBox.hidden = true;

    try {
      await API.adminUpdateStatus(state.activeBookingRef, newStatus, note);
      await loadAdminData();
      openInspectModal(state.activeBookingRef);
      alertBox.className = 'form-alert is-success';
      alertBox.textContent = 'อัปเดตสถานะการตรวจสอบเรียบร้อยแล้ว';
      alertBox.hidden = false;
      announce('อัปเดตสถานะเรียบร้อยแล้ว');
    } catch (err) {
      alertBox.className = 'form-alert is-error';
      alertBox.textContent = err.message || 'ไม่สามารถอัปเดตสถานะได้';
      alertBox.hidden = false;
    } finally {
      buttons.forEach((b) => (b.disabled = false));
    }
  }

  /* ==========================================================================
   * Real Multi-Sheet Excel (.xlsx) & UTF-8 BOM CSV Reconciliation Export
   * ======================================================================== */

  function exportBookingsExcel() {
    const rows = getFilteredBookings();
    if (!rows.length) {
      announce('ไม่มีข้อมูลรายการจองสำหรับส่งออก Excel');
      return;
    }

    if (typeof window.XLSX === 'undefined') {
      // Offline fallback if CDN script did not load
      exportBookingsCsv();
      return;
    }

    const dupMap = getDuplicateSlipRefs();
    const statusLabel = (s) => (s === 'verified' ? 'ยืนยันแล้ว' : s === 'rejected' ? 'ไม่อนุมัติ' : 'รอตรวจสอบ');

    // Sheet 1: Statement Reconciliation Ledger (sorted cleanly for bank cross-check)
    const sheet1Data = rows.map((b, idx) => {
      const paid = Number(b.transferredAmount) > 0 ? Number(b.transferredAmount) : Number(b.totalAmount);
      const diff = paid - Number(b.totalAmount);
      const flags = getBookingRiskFlags(b, dupMap);
      return {
        'ลำดับ': idx + 1,
        'รหัสจอง': b.ref,
        'สถานะ': statusLabel(b.status),
        'วัน-เวลาโอนตามสลิป': b.transferDateTime || b.createdAt,
        'กระเป๋า MAKE by KBank': resolveCloudPocket(b),
        'ชื่อเจ้าของบัญชีผู้โอน (ตามสลิป)': b.transferAccountName || '-',
        'ลักษณะการโอน': isProxyTransfer(b) ? 'โอนแทนเจ้าภาพ (คนละชื่อ)' : 'โอนเอง',
        'ธนาคารต้นทาง': b.transferBank || '-',
        'เลขที่อ้างอิงสลิป (Ref)': b.slipRefNo || '-',
        'ยอดโอนตามสลิป (บาท)': paid,
        'ยอดกองบุญที่ต้องชำระ (บาท)': b.totalAmount,
        'ผลต่างยอดเงิน (บาท)': diff,
        'ผลการตรวจอัตโนมัติ': flags.length ? flags.join(' | ') : 'ปกติ',
        'กองบุญใหญ่ (2,000)': b.bigQty,
        'กองบุญเล็ก (1,000)': b.smallQty,
        'ชื่อเจ้าภาพผู้จอง': b.fullName,
        'โรงเรียน/หน่วยงาน': b.organization || '',
        'เบอร์โทรติดต่อ': b.phone,
        'คำอธิษฐาน': b.prayerNote || '',
        'หมายเหตุแอดมิน': b.adminNote || '',
        'เวลาตรวจสอบ': b.verifiedAt || '',
        'ลิงก์สลิป Google Drive': b.slipViewUrl || '',
      };
    });

    // Sheet 2: Accounting Summary by Cloud Pocket, Status & Bank
    const stats = state.data.stats;
    const pocketAgg = {
      'กล่องบุญใหญ่ (2,000)': { count: 0, amount: 0, verified: 0, pending: 0 },
      'กล่องบุญเล็ก (1,000)': { count: 0, amount: 0, verified: 0, pending: 0 },
      'กล่องบุญ (โอนรวม)': { count: 0, amount: 0, verified: 0, pending: 0 },
    };
    const bankAgg = {};
    rows.forEach((b) => {
      if (b.status === 'rejected') return;
      const paid = Number(b.transferredAmount) > 0 ? Number(b.transferredAmount) : Number(b.totalAmount);
      const pocket = resolveCloudPocket(b);
      pocketAgg[pocket].count += 1;
      pocketAgg[pocket].amount += paid;
      if (b.status === 'verified') pocketAgg[pocket].verified += paid;
      else pocketAgg[pocket].pending += paid;

      const bank = b.transferBank || 'ไม่ระบุธนาคาร';
      if (!bankAgg[bank]) bankAgg[bank] = { count: 0, amount: 0, verified: 0, pending: 0 };
      bankAgg[bank].count += 1;
      bankAgg[bank].amount += paid;
      if (b.status === 'verified') bankAgg[bank].verified += paid;
      else bankAgg[bank].pending += paid;
    });

    const summaryRows = [
      ['รายงานสรุปยอดตรวจเทียบ MAKE by KBank — บัวบุญ ๒๓๕ อุบลราชธานี', '', '', ''],
      ['บัญชีรับโอน', 'น.ส. ตรงกมล บุตรโท (MAKE by KBank เลขที่บัญชี xxx-x-x2337-x)', '', ''],
      ['วันที่ส่งออกรายงาน', new Date().toLocaleString('th-TH'), '', ''],
      [],
      ['สรุปยอดแยกตาม 3 กระเป๋า MAKE by KBank (Cloud Pocket)', 'จำนวนรายการ', 'ยอดรวม (บาท)', 'ยืนยันแล้ว / รอตรวจ (บาท)'],
      ...Object.keys(pocketAgg).map((pk) => {
        const rec = pocketAgg[pk];
        return [
          pk,
          rec.count,
          rec.amount,
          `ยืนยัน ${rec.verified.toLocaleString('th-TH')} / รอตรวจ ${rec.pending.toLocaleString('th-TH')}`,
        ];
      }),
      [],
      ['หมวดสรุปยอดกองบุญ', 'จำนวน (กองบุญ)', 'ยอดเงิน (บาท)', 'หมายเหตุ'],
      ['กองบุญใหญ่ (2,000 บาท)', stats.quota.bigBooked, stats.quota.bigBooked * 2000, `ยืนยัน ${stats.quota.bigVerified} / รอตรวจ ${stats.quota.bigPending} / คงเหลือ ${stats.quota.bigRemaining}`],
      ['กองบุญเล็ก (1,000 บาท)', stats.quota.smallBooked, stats.quota.smallBooked * 1000, `ยืนยัน ${stats.quota.smallVerified} / รอตรวจ ${stats.quota.smallPending} / คงเหลือ ${stats.quota.smallRemaining}`],
      ['รวมกองบุญที่จองแล้วทั้งหมด', stats.quota.totalBooked, stats.finance.totalAmount, `ยืนยันแล้ว ${stats.finance.verifiedAmount.toLocaleString('th-TH')} บาท / รอตรวจ ${stats.finance.pendingAmount.toLocaleString('th-TH')} บาท`],
      [],
      ['สรุปยอดแยกตามธนาคารต้นทาง (เฉพาะรายการที่ยังไม่ถูกปฏิเสธ)', 'จำนวนรายการ', 'ยอดรวม (บาท)', 'ยืนยันแล้ว / รอตรวจ (บาท)'],
    ];
    Object.keys(bankAgg).forEach((bank) => {
      const rec = bankAgg[bank];
      summaryRows.push([
        bank,
        rec.count,
        rec.amount,
        `ยืนยัน ${rec.verified.toLocaleString('th-TH')} / รอตรวจ ${rec.pending.toLocaleString('th-TH')}`,
      ]);
    });

    // Sheet 3: 5-Question Satisfaction Survey
    const surveyRows = (state.data.surveys || []).map((s) => ({
      'รหัสจอง': s.ref,
      'วันที่ประเมิน': s.submittedAt,
      'ข้อ 1 สะดวกใช้งาน': s.q1,
      'ข้อ 2 ชัดเจนข้อมูล': s.q2,
      'ข้อ 3 โอนและแนบสลิป': s.q3,
      'ข้อ 4 สวยงามเหมาะสม': s.q4,
      'ข้อ 5 พึงพอใจโดยรวม': s.q5,
      'คะแนนเฉลี่ย': s.average,
      'ข้อเสนอแนะ': s.comment || '',
    }));

    const wb = window.XLSX.utils.book_new();
    const ws1 = window.XLSX.utils.json_to_sheet(sheet1Data);
    ws1['!cols'] = [
      { wch: 6 }, { wch: 13 }, { wch: 12 }, { wch: 19 }, { wch: 22 }, { wch: 28 }, { wch: 22 }, { wch: 24 },
      { wch: 18 }, { wch: 16 }, { wch: 18 }, { wch: 14 }, { wch: 26 },
      { wch: 12 }, { wch: 12 }, { wch: 26 }, { wch: 30 }, { wch: 14 },
      { wch: 30 }, { wch: 24 }, { wch: 19 }, { wch: 42 },
    ];
    window.XLSX.utils.book_append_sheet(wb, ws1, 'ตรวจยอดเทียบStatement');

    const ws2 = window.XLSX.utils.aoa_to_sheet(summaryRows);
    ws2['!cols'] = [{ wch: 46 }, { wch: 22 }, { wch: 18 }, { wch: 42 }];
    window.XLSX.utils.book_append_sheet(wb, ws2, 'สรุปยอดแยกกระเป๋า');

    const ws3 = window.XLSX.utils.json_to_sheet(
      surveyRows.length ? surveyRows : [{ 'รหัสจอง': '-', 'หมายเหตุ': 'ยังไม่มีข้อมูลแบบประเมิน' }]
    );
    ws3['!cols'] = [{ wch: 13 }, { wch: 19 }, { wch: 14 }, { wch: 14 }, { wch: 15 }, { wch: 15 }, { wch: 15 }, { wch: 12 }, { wch: 40 }];
    window.XLSX.utils.book_append_sheet(wb, ws3, 'ผลประเมินความพึงพอใจ');

    const dateTag = new Date().toISOString().slice(0, 10);
    window.XLSX.writeFile(wb, `ตรวจยอดกองบุญ-บัวบุญ235-${dateTag}.xlsx`);
    announce('ดาวน์โหลดไฟล์ Excel (.xlsx) สำหรับตรวจยอดเรียบร้อยแล้ว');
  }

  function exportBookingsCsv() {
    const rows = getFilteredBookings();
    if (!rows.length) {
      announce('ไม่มีข้อมูลรายการจองสำหรับส่งออก');
      return;
    }

    const dupMap = getDuplicateSlipRefs();
    const headers = [
      'รหัสจอง',
      'สถานะ',
      'วัน-เวลาโอนตามสลิป',
      'ชื่อเจ้าของบัญชีผู้โอน (ตามสลิป)',
      'ธนาคารต้นทาง',
      'เลขที่อ้างอิงสลิป',
      'ยอดโอนตามสลิป (บาท)',
      'ยอดกองบุญที่ต้องชำระ (บาท)',
      'ผลต่างยอดเงิน (บาท)',
      'ผลการตรวจอัตโนมัติ',
      'กองบุญใหญ่ (2,000)',
      'กองบุญเล็ก (1,000)',
      'ชื่อ-นามสกุลเจ้าภาพ',
      'โรงเรียน/หน่วยงาน',
      'เบอร์โทรศัพท์',
      'คำอธิษฐาน',
      'หมายเหตุแอดมิน',
      'ลิงก์สลิป Google Drive',
    ];

    const csvCell = (val) => `"${String(val == null ? '' : val).replace(/"/g, '""')}"`;
    const lines = [headers.map(csvCell).join(',')];

    rows.forEach((b) => {
      const statusTh = b.status === 'verified' ? 'ยืนยันแล้ว' : b.status === 'rejected' ? 'ไม่อนุมัติ' : 'รอตรวจสอบ';
      const paid = Number(b.transferredAmount) > 0 ? Number(b.transferredAmount) : Number(b.totalAmount);
      const flags = getBookingRiskFlags(b, dupMap);
      lines.push(
        [
          b.ref,
          statusTh,
          b.transferDateTime || b.createdAt,
          b.transferAccountName || '',
          b.transferBank || '',
          b.slipRefNo ? `'${b.slipRefNo}` : '',
          paid,
          b.totalAmount,
          paid - b.totalAmount,
          flags.length ? flags.join(' | ') : 'ปกติ',
          b.bigQty,
          b.smallQty,
          b.fullName,
          b.organization,
          `'${b.phone}`,
          b.prayerNote,
          b.adminNote,
          b.slipViewUrl || '',
        ]
          .map(csvCell)
          .join(',')
      );
    });

    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ตรวจยอดกองบุญ-บัวบุญ235-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  /* ==========================================================================
   * Auth & Settings Handlers
   * ======================================================================== */

  async function loadAdminData() {
    const btn = $('admin-refresh-btn');
    if (btn) btn.disabled = true;
    try {
      const data = await API.adminGetData();
      $('login-view').hidden = true;
      $('dashboard-view').hidden = false;
      $('logout-btn').hidden = false;
      $('gas-url-input').value = API.getEndpointUrl();
      renderDashboard(data);
    } catch (err) {
      API.clearAdminToken();
      $('dashboard-view').hidden = true;
      $('logout-btn').hidden = true;
      $('login-view').hidden = false;
      throw err;
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  function setupLogin() {
    const form = $('admin-login-form');
    const pinInput = $('admin-pin');
    const toggleBtn = $('toggle-pin-btn');

    toggleBtn.addEventListener('click', () => {
      const isText = pinInput.type === 'text';
      pinInput.type = isText ? 'password' : 'text';
      toggleBtn.setAttribute('aria-pressed', isText ? 'false' : 'true');
      toggleBtn.textContent = isText ? 'แสดง' : 'ซ่อน';
      toggleBtn.setAttribute('aria-label', isText ? 'แสดงรหัสผ่าน' : 'ซ่อนรหัสผ่าน');
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const errBox = $('login-error');
      errBox.hidden = true;
      const pin = pinInput.value.trim();
      if (!pin) {
        errBox.textContent = 'กรุณากรอกรหัสผ่านผู้ดูแลระบบ';
        errBox.hidden = false;
        pinInput.focus();
        return;
      }

      const submitBtn = $('login-submit-btn');
      submitBtn.disabled = true;
      submitBtn.textContent = 'กำลังตรวจสอบสิทธิ์...';

      try {
        await API.adminLogin(pin);
        pinInput.value = '';
        await loadAdminData();
        announce('เข้าสู่ระบบผู้ดูแลระบบเรียบร้อยแล้ว');
      } catch (err) {
        errBox.textContent = err.message || 'เข้าสู่ระบบไม่สำเร็จ';
        errBox.hidden = false;
        pinInput.focus();
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'เข้าสู่ระบบตรวจสอบยอด';
      }
    });

    $('logout-btn').addEventListener('click', () => {
      API.clearAdminToken();
      $('dashboard-view').hidden = true;
      $('logout-btn').hidden = true;
      $('login-view').hidden = false;
      $('admin-pin').focus();
    });
  }

  function setupSettings() {
    const alertBox = $('gas-status-alert');

    $('test-gas-btn').addEventListener('click', async () => {
      const url = $('gas-url-input').value.trim();
      alertBox.hidden = false;
      alertBox.className = 'form-alert';
      alertBox.textContent = 'กำลังทดสอบการเชื่อมต่อไปยัง Google Apps Script...';
      try {
        await API.testConnection(url);
        alertBox.className = 'form-alert is-success';
        alertBox.textContent = 'เชื่อมต่อ Google Apps Script สำเร็จ! พร้อมบันทึกใช้งาน';
      } catch (err) {
        alertBox.className = 'form-alert is-error';
        alertBox.textContent = err.message;
      }
    });

    $('gas-url-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const url = $('gas-url-input').value.trim();
      API.setCustomEndpointUrl(url);
      API.clearAdminToken();
      updateModeBadge();
      alertBox.className = 'form-alert is-success';
      alertBox.textContent = url
        ? 'บันทึก URL เรียบร้อยแล้ว กรุณาเข้าสู่ระบบใหม่ด้วยรหัสผ่านของ Google Sheet ของคุณ'
        : 'ล้าง URL แล้ว ระบบกลับมาใช้โหมดทดสอบ (Demo Mode)';
      alertBox.hidden = false;
      setTimeout(() => {
        window.location.reload();
      }, 1100);
    });

    $('clear-gas-btn').addEventListener('click', () => {
      API.setCustomEndpointUrl('');
      API.clearAdminToken();
      window.location.reload();
    });

    $('change-pin-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const newPin = $('new-pin-input').value.trim();
      const msgBox = $('pin-change-alert');
      msgBox.hidden = true;
      try {
        const res = await API.adminChangePin(newPin);
        $('new-pin-input').value = '';
        msgBox.className = 'form-alert is-success';
        msgBox.textContent = res.message || 'เปลี่ยนรหัสผ่านเรียบร้อยแล้ว';
        msgBox.hidden = false;
      } catch (err) {
        msgBox.className = 'form-alert is-error';
        msgBox.textContent = err.message;
        msgBox.hidden = false;
      }
    });

    $('reset-demo-btn').addEventListener('click', async () => {
      API.resetDemoDb();
      await loadAdminData();
      announce('รีเซ็ตข้อมูลตัวอย่างเรียบร้อยแล้ว');
    });
  }

  /* ==========================================================================
   * Init
   * ======================================================================== */

  async function init() {
    updateModeBadge();
    setupDialogs();
    setupTabs();
    setupLogin();
    setupSettings();

    $('filter-search').addEventListener('input', renderBookingsTable);
    $('filter-status').addEventListener('change', renderBookingsTable);
    $('filter-tier').addEventListener('change', renderBookingsTable);

    $('bookings-tbody').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-inspect-ref]');
      if (btn) openInspectModal(btn.getAttribute('data-inspect-ref'));
    });

    document.querySelectorAll('[data-set-status]').forEach((btn) => {
      btn.addEventListener('click', () => {
        handleStatusAction(btn.getAttribute('data-set-status'));
      });
    });

    $('admin-refresh-btn').addEventListener('click', () => {
      loadAdminData().catch(() => {});
    });
    const xlsxBtn = $('export-xlsx-btn');
    if (xlsxBtn) xlsxBtn.addEventListener('click', exportBookingsExcel);
    $('export-csv-btn').addEventListener('click', exportBookingsCsv);

    const triggerAdminPdf = () => {
      if (!state.data || !window.BuaBoonReport) return;
      window.BuaBoonReport.printPdfReport(buildAdminReportPayload());
    };

    const triggerAdminPng = async (btn) => {
      if (!state.data || !window.BuaBoonReport) return;
      if (btn) btn.disabled = true;
      try {
        await window.BuaBoonReport.downloadPngReport(buildAdminReportPayload());
        announce('บันทึกรูปภาพรายงานสถิติเรียบร้อยแล้ว');
      } finally {
        if (btn) btn.disabled = false;
      }
    };

    $('admin-print-pdf-btn').addEventListener('click', triggerAdminPdf);
    $('report-panel-pdf-btn').addEventListener('click', triggerAdminPdf);
    $('admin-save-png-btn').addEventListener('click', (e) => triggerAdminPng(e.currentTarget));
    $('report-panel-png-btn').addEventListener('click', (e) => triggerAdminPng(e.currentTarget));

    if (API.getSavedAdminToken()) {
      try {
        await loadAdminData();
      } catch (e) {
        // Session expired — stay on login view
      }
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
