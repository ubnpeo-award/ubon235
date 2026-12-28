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

  function getFilteredBookings() {
    if (!state.data) return [];
    const q = ($('filter-search').value || '').trim().toLowerCase();
    const status = $('filter-status').value;
    const tier = $('filter-tier').value;

    return state.data.bookings.filter((b) => {
      if (status !== 'all' && b.status !== status) return false;
      if (tier === 'big' && b.bigQty <= 0) return false;
      if (tier === 'small' && b.smallQty <= 0) return false;
      if (q) {
        const hay = `${b.ref} ${b.fullName} ${b.phone} ${b.organization} ${b.prayerNote}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderBookingsTable() {
    const tbody = $('bookings-tbody');
    const list = getFilteredBookings();
    $('table-count').textContent = formatNumber(list.length);

    if (!list.length) {
      tbody.innerHTML = '<tr><td colspan="8" class="empty-state">ไม่พบรายการจองตามเงื่อนไขที่กรอง</td></tr>';
      return;
    }

    tbody.innerHTML = list
      .map(
        (b) => `
      <tr>
        <th scope="row" class="tabular">${escapeHtml(b.ref)}</th>
        <td>
          <div style="font-weight: 700; color: var(--ink-900);">${escapeHtml(b.fullName)}</div>
          ${b.organization ? `<div style="font-size: 0.82rem; color: var(--ink-500);">${escapeHtml(b.organization)}</div>` : ''}
        </td>
        <td class="tabular">${escapeHtml(b.phone)}</td>
        <td class="tabular">${escapeHtml(formatBoxes(b.bigQty, b.smallQty))}</td>
        <td class="tabular" style="font-weight: 700; color: var(--plum-900);">${formatNumber(b.totalAmount)} บาท</td>
        <td class="tabular" style="font-size: 0.84rem; color: var(--ink-700);">${escapeHtml(b.transferDateTime || b.createdAt)}</td>
        <td>${statusBadgeHtml(b.status)}</td>
        <td>
          <button type="button" class="btn btn-outline btn-sm" data-inspect-ref="${escapeHtml(b.ref)}">
            ตรวจสลิป
          </button>
        </td>
      </tr>`
      )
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

    $('inspect-details').innerHTML = `
      <div class="voucher-stub">
        <div class="voucher-stub-head">
          <span class="voucher-ref">${escapeHtml(booking.ref)}</span>
          ${statusBadgeHtml(booking.status)}
        </div>
        <div class="voucher-stub-body">
          <div class="voucher-row"><span class="voucher-key">เจ้าภาพ</span><span class="voucher-val">${escapeHtml(booking.fullName)}</span></div>
          <div class="voucher-row"><span class="voucher-key">หน่วยงาน/โรงเรียน</span><span class="voucher-val">${escapeHtml(booking.organization || '-')}</span></div>
          <div class="voucher-row"><span class="voucher-key">เบอร์โทร</span><span class="voucher-val tabular">${escapeHtml(booking.phone)}</span></div>
          <div class="voucher-row"><span class="voucher-key">จำนวนกองบุญ</span><span class="voucher-val">${escapeHtml(formatBoxes(booking.bigQty, booking.smallQty))}</span></div>
          <div class="voucher-row"><span class="voucher-key">ยอดเงิน</span><span class="voucher-val tabular" style="font-size: 1.05rem; color: var(--plum-900);">${formatNumber(booking.totalAmount)} บาท</span></div>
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
   * UTF-8 BOM CSV Export (Opens Cleanly in Microsoft Excel with Thai)
   * ======================================================================== */

  function exportBookingsCsv() {
    const rows = getFilteredBookings();
    if (!rows.length) {
      announce('ไม่มีข้อมูลรายการจองสำหรับส่งออก');
      return;
    }

    const headers = [
      'รหัสจอง',
      'วันเวลาจอง',
      'ชื่อ-นามสกุลเจ้าภาพ',
      'เบอร์โทรศัพท์',
      'โรงเรียน/หน่วยงาน',
      'กองบุญใหญ่ (2,000)',
      'กองบุญเล็ก (1,000)',
      'ยอดเงินรวม (บาท)',
      'เวลาโอนตามสลิป',
      'สถานะ',
      'คำอธิษฐาน',
      'หมายเหตุแอดมิน',
      'ลิงก์สลิป Google Drive',
    ];

    const csvCell = (val) => `"${String(val == null ? '' : val).replace(/"/g, '""')}"`;
    const lines = [headers.map(csvCell).join(',')];

    rows.forEach((b) => {
      const statusTh = b.status === 'verified' ? 'ยืนยันแล้ว' : b.status === 'rejected' ? 'ไม่อนุมัติ' : 'รอตรวจสอบ';
      lines.push(
        [
          b.ref,
          b.createdAt,
          b.fullName,
          `'${b.phone}`,
          b.organization,
          b.bigQty,
          b.smallQty,
          b.totalAmount,
          b.transferDateTime,
          statusTh,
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
    link.download = `รายงานกองบุญ-บัวบุญ235-${new Date().toISOString().slice(0, 10)}.csv`;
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
