/**
 * Bua Boon 235 Ubon Ratchathani — Public Booking & Statistics Application
 */
(function () {
  'use strict';

  const CFG = window.BUABOON_CONFIG;
  const API = window.BuaBoonAPI;

  const state = {
    stats: null,
    slipBase64: '',
    slipMimeType: 'image/jpeg',
    slipFileName: '',
    lastBooking: null,
    submitting: false,
    amountManuallyEdited: false,
  };

  const RATING_WORDS = {
    1: 'น้อยที่สุด',
    2: 'พอใช้',
    3: 'ปานกลาง',
    4: 'ดี',
    5: 'ดีมาก',
  };

  /* ==========================================================================
   * Helpers
   * ======================================================================== */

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

  function announce(message) {
    const el = $('a11y-announcer');
    if (!el) return;
    el.textContent = '';
    setTimeout(() => {
      el.textContent = message;
    }, 60);
  }

  function statusBadgeHtml(status) {
    if (status === 'verified') {
      return '<span class="status-stamp is-verified">ยืนยันการจองแล้ว</span>';
    }
    if (status === 'rejected') {
      return '<span class="status-stamp is-rejected">ไม่อนุมัติ / ติดต่อเจ้าหน้าที่</span>';
    }
    return '<span class="status-stamp is-pending">รอตรวจสอบสลิป</span>';
  }

  function formatBoxBreakdown(bigQty, smallQty) {
    const parts = [];
    if (bigQty > 0) parts.push(`กองบุญใหญ่ ${bigQty} กองบุญ`);
    if (smallQty > 0) parts.push(`กองบุญเล็ก ${smallQty} กองบุญ`);
    return parts.length ? parts.join(' + ') : 'ยังไม่ได้เลือกกองบุญ';
  }

  function setDefaultTransferTime() {
    const input = $('transferDateTime');
    if (!input) return;
    const now = new Date();
    const offsetMs = now.getTimezoneOffset() * 60000;
    const localIso = new Date(now.getTime() - offsetMs).toISOString().slice(0, 16);
    input.value = localIso;
  }

  function formatDateTimeInputThai(val) {
    if (!val) return '';
    const d = new Date(val);
    if (Number.isNaN(d.getTime())) return val;
    const pad = (n) => String(n).padStart(2, '0');
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear() + 543} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  /* ==========================================================================
   * Dialog Fallback (closedby="any" for Safari) + ReturnValue Hygiene
   * ======================================================================== */

  function setupDialogs() {
    const dialogs = document.querySelectorAll('dialog.modal');
    dialogs.forEach((dialog) => {
      dialog.addEventListener('close', () => {
        dialog.returnValue = '';
      });
    });

    document.querySelectorAll('[data-close-dialog]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = $(btn.getAttribute('data-close-dialog'));
        if (target && target.open) target.close();
      });
    });

    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const outside = (e, dialog) => {
        const r = dialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      document.querySelectorAll('dialog[closedby="any"]').forEach((dialog) => {
        let pressedOutside = false;
        dialog.addEventListener('pointerdown', (e) => {
          pressedOutside = outside(e, dialog);
        });
        dialog.addEventListener('pointerup', (e) => {
          if (pressedOutside && outside(e, dialog)) dialog.close();
        });
      });
    }
  }

  /* ==========================================================================
   * Accessible :user-invalid + aria-invalid Synchronization
   * ======================================================================== */

  function setupAccessibleValidation(form) {
    const linkError = (el, shown) => {
      const errorId = el.dataset.error;
      if (!errorId) return;
      const ids = (el.getAttribute('aria-describedby') || '')
        .split(/\s+/)
        .filter((id) => id && id !== errorId);
      if (shown) ids.push(errorId);
      if (ids.length) el.setAttribute('aria-describedby', ids.join(' '));
      else el.removeAttribute('aria-describedby');
    };

    const syncField = (el) => {
      if (!el.matches?.('input:not([type="file"]):not([type="checkbox"]):not([type="radio"]), textarea, select')) return;
      let isInvalid = false;
      if (CSS.supports('selector(:user-invalid)')) {
        isInvalid = el.matches(':user-invalid');
      } else {
        isInvalid = el.classList.contains('user-invalid-fallback');
      }
      el.setAttribute('aria-invalid', isInvalid ? 'true' : 'false');
      linkError(el, isInvalid);
    };

    form.querySelectorAll('input, textarea, select').forEach((el) => {
      if (el.type !== 'file' && el.type !== 'checkbox' && el.type !== 'radio') {
        el.setAttribute('aria-invalid', 'false');
      }
    });

    form.addEventListener(
      'blur',
      (e) => {
        const el = e.target;
        if (!el.checkValidity) return;
        if (!CSS.supports('selector(:user-invalid)') && el.value.trim() !== '') {
          el.classList.toggle('user-invalid-fallback', !el.validity.valid);
        }
        syncField(el);
      },
      true
    );

    form.addEventListener('input', (e) => {
      const el = e.target;
      if (!el.checkValidity) return;
      if (el.id === 'phone') {
        const digits = el.value.replace(/\D/g, '');
        el.setCustomValidity(digits.length >= 9 && digits.length <= 10 ? '' : 'กรุณากรอกเบอร์โทร 9-10 หลัก');
      }
      if (!CSS.supports('selector(:user-invalid)')) {
        el.classList.toggle('user-invalid-fallback', !el.validity.valid);
      }
      if (el.getAttribute('aria-invalid') === 'true' && el.validity.valid) {
        el.setAttribute('aria-invalid', 'false');
        linkError(el, false);
      }
    });
  }

  /* ==========================================================================
   * Bento Statistics & 100-Lot Merit Registry Rendering
   * ======================================================================== */

  function renderRemainingBadge(el, remaining) {
    if (!el) return;
    el.classList.remove('is-low', 'is-soldout');
    if (remaining <= 0) {
      el.textContent = 'เต็มครบจำนวนแล้ว';
      el.classList.add('is-soldout');
    } else if (remaining <= 8) {
      el.textContent = `คงเหลือ ${formatNumber(remaining)} กองบุญ`;
      el.classList.add('is-low');
    } else {
      el.textContent = `คงเหลือ ${formatNumber(remaining)} กองบุญ`;
    }
  }

  function renderLotGrid(containerId, maxCount, verifiedCount, pendingCount, kind) {
    const container = $(containerId);
    if (!container) return;
    const frag = document.createDocumentFragment();
    const vCap = Math.min(maxCount, verifiedCount);
    const pCap = Math.min(maxCount - vCap, pendingCount);

    for (let i = 0; i < maxCount; i++) {
      const cell = document.createElement('span');
      cell.className = 'lot-cell';
      if (i < vCap) {
        cell.classList.add(kind === 'big' ? 'is-big-verified' : 'is-small-verified');
      } else if (i < vCap + pCap) {
        cell.classList.add(kind === 'big' ? 'is-big-pending' : 'is-small-pending');
      }
      frag.appendChild(cell);
    }
    container.innerHTML = '';
    container.appendChild(frag);
  }

  function renderStats(stats) {
    state.stats = stats;
    const q = stats.quota;
    const f = stats.finance;
    const p = stats.participation;
    const v = stats.visitors;
    const s = stats.survey;

    // Mode ribbon visibility
    const ribbon = $('demo-mode-ribbon');
    if (ribbon) ribbon.hidden = API.isLiveMode();

    // Header visitor count
    $('header-visitor-count').textContent = formatNumber(v.total);

    // Sync time
    const nowTime = new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
    $('stats-sync-time').textContent = `${API.isLiveMode() ? 'เชื่อมต่อ Google Sheets' : 'โหมดทดสอบ'} • อัปเดต ${nowTime} น.`;

    // Tile 1: Overall Quorum & 100-Lot Strip
    $('stat-total-booked').textContent = formatNumber(q.totalBooked);
    $('stat-percent-filled').textContent = q.percentFilled.toFixed(1).replace(/\.0$/, '');
    renderRemainingBadge($('stat-total-remaining-badge'), q.totalRemaining);
    $('lot-big-summary').textContent = `จองแล้ว ${formatNumber(q.bigBooked)} / ${q.bigMax} (เหลือ ${formatNumber(q.bigRemaining)})`;
    $('lot-small-summary').textContent = `จองแล้ว ${formatNumber(q.smallBooked)} / ${q.smallMax} (เหลือ ${formatNumber(q.smallRemaining)})`;
    renderLotGrid('lot-grid-big', q.bigMax, q.bigVerified, q.bigPending, 'big');
    renderLotGrid('lot-grid-small', q.smallMax, q.smallVerified, q.smallPending, 'small');

    // Donut Charts inside Public Bento Grid
    if (window.BuaBoonReport) {
      window.BuaBoonReport.renderPublicDonuts($('public-donuts-slot'), stats);
    }

    // Tile 2: Finance
    $('stat-total-amount').textContent = formatNumber(f.totalAmount);
    $('stat-verified-amount').textContent = `${formatNumber(f.verifiedAmount)} บาท`;
    $('stat-pending-amount').textContent = `${formatNumber(f.pendingAmount)} บาท`;
    const verPct = Math.min(100, (f.verifiedAmount / f.targetAmount) * 100);
    const penPct = Math.min(100 - verPct, (f.pendingAmount / f.targetAmount) * 100);
    $('bar-finance-verified').style.width = `${verPct}%`;
    $('bar-finance-pending').style.width = `${penPct}%`;

    // Tile 3 & 4: Big & Small Merit Boxes
    $('stat-big-booked').textContent = formatNumber(q.bigBooked);
    $('bar-big-progress').style.width = `${Math.min(100, (q.bigBooked / q.bigMax) * 100)}%`;
    renderRemainingBadge($('stat-big-remaining'), q.bigRemaining);

    $('stat-small-booked').textContent = formatNumber(q.smallBooked);
    $('bar-small-progress').style.width = `${Math.min(100, (q.smallBooked / q.smallMax) * 100)}%`;
    renderRemainingBadge($('stat-small-remaining'), q.smallRemaining);

    // Tile 6, 7, 8
    $('stat-donors-count').textContent = formatNumber(p.totalDonors);
    $('stat-org-count').textContent = formatNumber(p.totalOrganizations);
    $('stat-visitors-total').textContent = formatNumber(v.total);
    $('stat-visitors-today').textContent = formatNumber(v.today);
    $('stat-survey-avg').textContent = s.count > 0 ? s.overallAverage.toFixed(2) : '0.00';
    $('stat-survey-count').textContent = formatNumber(s.count);

    // Update form remaining counters & clamp current selection
    $('form-big-remaining').textContent = formatNumber(q.bigRemaining);
    $('form-small-remaining').textContent = formatNumber(q.smallRemaining);

    const bigInput = $('bigQty');
    const smallInput = $('smallQty');
    let curBig = parseInt(bigInput.value, 10) || 0;
    let curSmall = parseInt(smallInput.value, 10) || 0;
    if (curBig > q.bigRemaining) curBig = q.bigRemaining;
    if (curSmall > q.smallRemaining) curSmall = q.smallRemaining;
    if (curBig === 0 && curSmall === 0) {
      if (q.bigRemaining > 0) curBig = 1;
      else if (q.smallRemaining > 0) curSmall = 1;
    }
    bigInput.value = String(curBig);
    smallInput.value = String(curSmall);
    updateBookingTotalUI();

    renderRecentDonors(stats.recentDonors || []);
  }

  function renderRecentDonors(list) {
    const ul = $('recent-donors-list');
    if (!ul) return;
    if (!list.length) {
      ul.innerHTML = '<li class="empty-state">ยังไม่มีรายนามผู้ร่วมบุญ เชิญร่วมเป็นเจ้าภาพท่านแรก</li>';
      return;
    }
    ul.innerHTML = list
      .map(
        (d) => `
      <li class="donor-entry">
        <div class="donor-info">
          <div class="donor-name">${escapeHtml(d.name)}</div>
          ${d.organization ? `<div class="donor-org">${escapeHtml(d.organization)}</div>` : ''}
          <div style="margin-top: 0.35rem;">${statusBadgeHtml(d.status)}</div>
        </div>
        <div class="donor-summary">
          <div class="donor-baht">${formatNumber(d.totalAmount)} บาท</div>
          <div class="donor-boxes">${escapeHtml(formatBoxBreakdown(d.bigQty, d.smallQty))}</div>
        </div>
      </li>`
      )
      .join('');
  }

  /* ==========================================================================
   * Countdown Timer (16 January 2027, 06:00 Bangkok Time)
   * ======================================================================== */

  function updateCountdown() {
    const targetMs = new Date(CFG.EVENT.DATE_ISO).getTime();
    const diff = targetMs - Date.now();
    if (diff <= 0) {
      $('cd-days').textContent = '0';
      $('cd-hours').textContent = '00';
      $('cd-mins').textContent = '00';
      $('cd-note').textContent = 'ถึงวันงานตักบาตรพระ 235 รูปแล้ว ณ ชั้น 3 สุนีย์ทาวเวอร์';
      return;
    }
    const days = Math.floor(diff / 86400000);
    const hours = Math.floor((diff % 86400000) / 3600000);
    const mins = Math.floor((diff % 3600000) / 60000);
    $('cd-days').textContent = formatNumber(days);
    $('cd-hours').textContent = String(hours).padStart(2, '0');
    $('cd-mins').textContent = String(mins).padStart(2, '0');
  }

  /* ==========================================================================
   * Merit Box Quantity Steppers & Totals
   * ======================================================================== */

  function updateBookingTotalUI() {
    const bigQty = parseInt($('bigQty').value, 10) || 0;
    const smallQty = parseInt($('smallQty').value, 10) || 0;
    const total = bigQty * CFG.QUOTA.BIG_PRICE + smallQty * CFG.QUOTA.SMALL_PRICE;
    const bigRem = state.stats ? state.stats.quota.bigRemaining : CFG.QUOTA.BIG_MAX;
    const smallRem = state.stats ? state.stats.quota.smallRemaining : CFG.QUOTA.SMALL_MAX;

    $('row-big').classList.toggle('is-selected', bigQty > 0);
    $('row-small').classList.toggle('is-selected', smallQty > 0);

    $('form-qty-breakdown').textContent = formatBoxBreakdown(bigQty, smallQty);
    $('form-total-amount').textContent = `${formatNumber(total)} บาท`;
    $('aside-due-amount').textContent = `${formatNumber(total)} บาท`;
    const mobileDue = $('mobile-due-amount');
    if (mobileDue) mobileDue.textContent = `${formatNumber(total)} บาท`;
    $('submit-btn-label').textContent =
      total > 0
        ? `ยืนยันการจองกองบุญและส่งสลิป (${formatNumber(total)} บาท)`
        : 'กรุณาเลือกจำนวนกองบุญ';

    const amtInput = $('transferredAmount');
    if (amtInput && !state.amountManuallyEdited) {
      amtInput.value = total > 0 ? String(total) : '';
    }
    updateSmartQrDisplay(bigQty, smallQty, total);
    checkAmountMismatch();

    if (bigQty + smallQty > 0) {
      $('qty-error').classList.remove('is-visible');
    }

    // Update stepper disabled states
    document.querySelectorAll('[data-step-target]').forEach((btn) => {
      const targetId = btn.getAttribute('data-step-target');
      const delta = parseInt(btn.getAttribute('data-step-delta'), 10);
      const val = parseInt($(targetId).value, 10) || 0;
      const maxVal = targetId === 'bigQty' ? bigRem : smallRem;
      btn.disabled = (delta < 0 && val <= 0) || (delta > 0 && val >= maxVal);
    });
  }

  function resolveQrMode(bigQty, smallQty) {
    const modes = CFG.PAYMENT.QR_MODES;
    if (bigQty === 1 && smallQty === 0) return { mode: modes.BIG_SINGLE, cls: 'is-big' };
    if (bigQty === 0 && smallQty === 1) return { mode: modes.SMALL_SINGLE, cls: 'is-small' };
    return { mode: modes.MULTI_BOX, cls: 'is-multi' };
  }

  function updateSmartQrDisplay(bigQty, smallQty, total) {
    const { mode, cls } = resolveQrMode(bigQty, smallQty);
    const pillText = mode.lockedAmount
      ? mode.badgeText
      : total > 0
        ? `QR "กล่องบุญ" โอนยอดรวม ${formatNumber(total)} บาท (กรอกยอดเองในแอปธนาคาร)`
        : mode.badgeText;
    const helperText = mode.lockedAmount
      ? mode.helperText
      : total > 0
        ? `จองรวม ${bigQty + smallQty} กล่อง (${formatNumber(total)} บาท) — สแกน QR กระเป๋า "กล่องบุญ" นี้แล้วกรอกยอด ${formatNumber(total)} บาท โอนรวมครั้งเดียวได้เลย (หรือหากสะดวกโอนทีละ 1 กล่อง ให้จองแยกทีละรายการ)`
        : mode.helperText;

    ['aside', 'mobile'].forEach((prefix) => {
      const pill = $(`${prefix}-qr-mode-pill`);
      if (pill) {
        pill.className = `qr-mode-pill ${cls}`;
        pill.textContent = pillText;
      }
      const img = $(`${prefix}-qr-img`);
      if (img && img.getAttribute('src') !== mode.imagePath) {
        img.src = mode.imagePath;
        img.alt = `QR Code MAKE by KBank กระเป๋า${mode.pocketName} ชื่อบัญชี ${CFG.PAYMENT.ACCOUNT_NAME} เลขบัญชี ${CFG.PAYMENT.ACCOUNT_NO_MASKED}`;
      }
      const pocket = $(`${prefix}-qr-pocket`);
      if (pocket) pocket.textContent = mode.pocketName;
      const ref = $(`${prefix}-qr-ref`);
      if (ref) ref.textContent = mode.refNo;
      const dl = $(`${prefix}-qr-download`);
      if (dl) {
        dl.href = mode.imagePath;
        dl.download = mode.downloadName;
      }
      const helper = $(`${prefix}-qr-helper`);
      if (helper) helper.textContent = helperText;
    });
  }

  function parseMoneyInput(val) {
    const num = Number(String(val || '').replace(/,/g, '').trim());
    return Number.isFinite(num) && num > 0 ? num : 0;
  }

  function checkAmountMismatch() {
    const warn = $('amount-mismatch-warn');
    const amtInput = $('transferredAmount');
    if (!warn || !amtInput) return;
    const bigQty = parseInt($('bigQty').value, 10) || 0;
    const smallQty = parseInt($('smallQty').value, 10) || 0;
    const expected = bigQty * CFG.QUOTA.BIG_PRICE + smallQty * CFG.QUOTA.SMALL_PRICE;
    const entered = parseMoneyInput(amtInput.value);
    if (expected > 0 && entered > 0 && entered !== expected) {
      warn.textContent = `คำเตือน: ยอดโอนตามสลิป (${formatNumber(entered)} บาท) ไม่ตรงกับยอดกองบุญที่เลือก (${formatNumber(expected)} บาท) กรุณาตรวจสอบว่าไม่ได้เลือกสลิปจากโครงการอื่น (เช่น ค่าโล่)`;
      warn.hidden = false;
    } else {
      warn.hidden = true;
    }
  }

  function setupSteppers() {
    document.querySelectorAll('[data-step-target]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetId = btn.getAttribute('data-step-target');
        const delta = parseInt(btn.getAttribute('data-step-delta'), 10);
        const input = $(targetId);
        const maxVal = state.stats
          ? targetId === 'bigQty'
            ? state.stats.quota.bigRemaining
            : state.stats.quota.smallRemaining
          : 50;
        const nextVal = Math.max(0, Math.min(maxVal, (parseInt(input.value, 10) || 0) + delta));
        input.value = String(nextVal);
        updateBookingTotalUI();
      });
    });

    // Quick select buttons inside Bento Grid
    document.querySelectorAll('[data-quick-select]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tier = btn.getAttribute('data-quick-select');
        const bigRem = state.stats ? state.stats.quota.bigRemaining : 50;
        const smallRem = state.stats ? state.stats.quota.smallRemaining : 50;
        if (tier === 'big' && bigRem > 0) {
          $('bigQty').value = String(Math.max(1, parseInt($('bigQty').value, 10) || 0));
        } else if (tier === 'small' && smallRem > 0) {
          $('smallQty').value = String(Math.max(1, parseInt($('smallQty').value, 10) || 0));
        }
        updateBookingTotalUI();
        $('booking').scrollIntoView({ behavior: 'smooth' });
      });
    });
  }

  /* ==========================================================================
   * Slip Image Upload + Client-Side Canvas Compression (Fast Drive Upload)
   * ======================================================================== */

  function compressImageFile(file) {
    return new Promise((resolve, reject) => {
      if (!file.type || !file.type.startsWith('image/')) {
        reject(new Error('กรุณาเลือกไฟล์รูปภาพเท่านั้น (JPG, PNG หรือ WebP)'));
        return;
      }
      if (file.size > 15 * 1024 * 1024) {
        reject(new Error('ขนาดไฟล์ภาพใหญ่เกิน 15 MB กรุณาเลือกภาพสลิปที่มีขนาดเล็กลง'));
        return;
      }

      const reader = new FileReader();
      reader.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์ภาพได้ กรุณาลองใหม่'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('ไฟล์ภาพไม่สมบูรณ์ กรุณาเลือกสลิปใหม่อีกครั้ง'));
        img.onload = () => {
          const maxDim = 1280;
          let width = img.naturalWidth || img.width;
          let height = img.naturalHeight || img.height;
          if (width > maxDim || height > maxDim) {
            if (width >= height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
          const approxKb = Math.round((dataUrl.length * 3) / 4 / 1024);
          resolve({
            dataUrl,
            mimeType: 'image/jpeg',
            fileName: file.name,
            sizeKb: approxKb,
            width,
            height,
          });
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function clearSlipSelection() {
    state.slipBase64 = '';
    state.slipFileName = '';
    $('slipFile').value = '';
    $('slip-preview-slot').innerHTML = '';
    $('slip-preview-wrap').hidden = true;
    $('upload-empty-ui').hidden = false;
    $('upload-zone').classList.remove('has-file');
  }

  function setupSlipUpload() {
    const fileInput = $('slipFile');
    const zone = $('upload-zone');

    async function handleFile(file) {
      if (!file) return;
      try {
        const result = await compressImageFile(file);
        state.slipBase64 = result.dataUrl;
        state.slipMimeType = result.mimeType;
        state.slipFileName = result.fileName;

        const previewImg = document.createElement('img');
        previewImg.className = 'slip-preview-img';
        previewImg.src = result.dataUrl;
        previewImg.alt = 'ภาพตัวอย่างสลิปโอนเงินที่เลือก';
        const slot = $('slip-preview-slot');
        slot.innerHTML = '';
        slot.appendChild(previewImg);
        $('slip-preview-meta').textContent = `พร้อมส่งสลิป: ${result.fileName} (${result.sizeKb} KB)`;
        $('upload-empty-ui').hidden = true;
        $('slip-preview-wrap').hidden = false;
        zone.classList.add('has-file');
        zone.classList.remove('is-error');
        $('slip-error').classList.remove('is-visible');
        announce('แนบภาพสลิปโอนเงินเรียบร้อยแล้ว');
      } catch (err) {
        clearSlipSelection();
        zone.classList.add('is-error');
        $('slip-error').textContent = err.message;
        $('slip-error').classList.add('is-visible');
      }
    }

    fileInput.addEventListener('change', (e) => {
      if (e.target.files && e.target.files[0]) {
        handleFile(e.target.files[0]);
      }
    });

    $('remove-slip-btn').addEventListener('click', () => {
      clearSlipSelection();
    });

    ['dragenter', 'dragover'].forEach((evt) => {
      zone.addEventListener(evt, (e) => {
        e.preventDefault();
        zone.classList.add('is-dragover');
      });
    });

    ['dragleave', 'drop'].forEach((evt) => {
      zone.addEventListener(evt, (e) => {
        e.preventDefault();
        zone.classList.remove('is-dragover');
      });
    });

    zone.addEventListener('drop', (e) => {
      const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (file) handleFile(file);
    });
  }

  /* ==========================================================================
   * 5-Question Satisfaction Survey UI
   * ======================================================================== */

  function renderSurveyQuestions() {
    const container = $('survey-questions-container');
    if (!container) return;

    container.innerHTML = CFG.SURVEY_QUESTIONS.map((q, idx) => {
      const choices = [1, 2, 3, 4, 5]
        .map(
          (val) => `
        <div class="rating-choice">
          <input type="radio" id="survey-${q.id}-${val}" name="survey_${q.id}" value="${val}" required>
          <label for="survey-${q.id}-${val}">
            <span class="rating-num">${val}</span>
            <span class="rating-word">${RATING_WORDS[val]}</span>
          </label>
        </div>`
        )
        .join('');

      return `
      <fieldset class="survey-item" id="fieldset-${q.id}">
        <legend>ข้อที่ ${idx + 1}. ${escapeHtml(q.title)} <span class="req-star" aria-hidden="true">*</span></legend>
        <div class="rating-options">${choices}</div>
      </fieldset>`;
    }).join('');

    container.addEventListener('change', (e) => {
      if (e.target.matches('input[type="radio"]')) {
        const fs = e.target.closest('.survey-item');
        if (fs) {
          fs.classList.add('is-answered');
          fs.classList.remove('is-missing');
        }
        updateSurveyProgress();
      }
    });
  }

  function updateSurveyProgress() {
    let answered = 0;
    CFG.SURVEY_QUESTIONS.forEach((q) => {
      if (document.querySelector(`input[name="survey_${q.id}"]:checked`)) {
        answered++;
      }
    });
    const pill = $('survey-progress-pill');
    pill.textContent = `ตอบแล้ว ${answered} / 5 ข้อ`;
    pill.classList.toggle('is-complete', answered === 5);
    if (answered === 5) {
      $('survey-error').classList.remove('is-visible');
    }
    return answered;
  }

  /* ==========================================================================
   * Form Submission + Voucher Modal & Downloadable PNG Pass
   * ======================================================================== */

  function renderVoucherHtml(b) {
    return `
      <div class="voucher-stub">
        <div class="voucher-stub-head">
          <div>
            <div style="font-size: 0.76rem; color: rgba(255,245,226,0.78);">บัตรยืนยันการจองกองบุญ</div>
            <div class="voucher-ref">${escapeHtml(b.ref)}</div>
          </div>
          ${statusBadgeHtml(b.status)}
        </div>
        <div class="voucher-stub-body">
          <div class="voucher-row">
            <span class="voucher-key">เจ้าภาพผู้ร่วมบุญ</span>
            <span class="voucher-val">${escapeHtml(b.fullName)}</span>
          </div>
          ${
            b.organization
              ? `<div class="voucher-row"><span class="voucher-key">โรงเรียน / หน่วยงาน</span><span class="voucher-val">${escapeHtml(b.organization)}</span></div>`
              : ''
          }
          <div class="voucher-row">
            <span class="voucher-key">เบอร์โทรติดต่อ</span>
            <span class="voucher-val tabular">${escapeHtml(b.phoneMasked || b.phone)}</span>
          </div>
          <div class="voucher-row">
            <span class="voucher-key">รายการกองบุญ</span>
            <span class="voucher-val">${escapeHtml(formatBoxBreakdown(b.bigQty, b.smallQty))}</span>
          </div>
          <div class="voucher-row">
            <span class="voucher-key">ยอดปัจจัยร่วมบุญ</span>
            <span class="voucher-val tabular" style="color: var(--plum-900); font-size: 1.05rem;">${formatNumber(b.totalAmount)} บาท</span>
          </div>
          ${
            b.transferAccountName
              ? `<div class="voucher-row"><span class="voucher-key">ชื่อบัญชีผู้โอน (ตามสลิป)</span><span class="voucher-val">${escapeHtml(b.transferAccountName)}${b.transferBank ? ` (${escapeHtml(b.transferBank)})` : ''}</span></div>`
              : ''
          }
          ${
            b.slipRefNo
              ? `<div class="voucher-row"><span class="voucher-key">เลขที่อ้างอิงสลิป</span><span class="voucher-val tabular">${escapeHtml(b.slipRefNo)}</span></div>`
              : ''
          }
          <div class="voucher-row">
            <span class="voucher-key">เวลาโอนตามสลิป</span>
            <span class="voucher-val tabular">${escapeHtml(b.transferDateTime || b.createdAt)}</span>
          </div>
          <div class="voucher-row">
            <span class="voucher-key">กำหนดการงานตักบาตร</span>
            <span class="voucher-val">เสาร์ 16 ม.ค. 2570 • ชั้น 3 สุนีย์ทาวเวอร์</span>
          </div>
          ${
            b.adminNote
              ? `<div class="voucher-row"><span class="voucher-key">หมายเหตุเจ้าหน้าที่</span><span class="voucher-val">${escapeHtml(b.adminNote)}</span></div>`
              : ''
          }
        </div>
      </div>`;
  }

  function downloadVoucherImage(booking) {
    const canvas = document.createElement('canvas');
    canvas.width = 960;
    canvas.height = 1180;
    const ctx = canvas.getContext('2d');

    // Warm ivory background
    ctx.fillStyle = '#FAF6EE';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Outer gold border
    ctx.strokeStyle = '#D8A640';
    ctx.lineWidth = 6;
    ctx.strokeRect(26, 26, canvas.width - 52, canvas.height - 52);

    // Header plum band
    ctx.fillStyle = '#2B1638';
    ctx.fillRect(26, 26, canvas.width - 52, 240);
    ctx.fillStyle = '#D8A640';
    ctx.fillRect(26, 266, canvas.width - 52, 6);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#F4DC9F';
    ctx.font = '600 26px "Google Sans", "Noto Sans Thai", sans-serif';
    ctx.fillText('บัตรยืนยันการจองกองบุญกล่องตักบาตร', 480, 96);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 44px "Google Sans", "Noto Sans Thai", sans-serif';
    ctx.fillText('บัวบุญ ๒๓๕ อุบลราชธานี', 480, 158);

    ctx.fillStyle = '#FDF2DA';
    ctx.font = '500 24px "Google Sans", "Noto Sans Thai", sans-serif';
    ctx.fillText('ตักบาตรพระ 235 รูป • ฉลอง 235 ปี เมืองอุบลฯ วันครูแห่งชาติ ครั้งที่ 71', 480, 214);

    // Ref code box
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(72, 316, 816, 128);
    ctx.strokeStyle = '#E4D9C6';
    ctx.lineWidth = 2;
    ctx.strokeRect(72, 316, 816, 128);

    ctx.fillStyle = '#6B5778';
    ctx.font = '500 22px "Google Sans", "Noto Sans Thai", sans-serif';
    ctx.fillText('รหัสอ้างอิงการจอง', 480, 356);

    ctx.fillStyle = '#2B1638';
    ctx.font = '700 48px "Google Sans", "Noto Sans Thai", sans-serif';
    ctx.fillText(booking.ref, 480, 418);

    // Details ledger rows
    const rows = [
      ['เจ้าภาพผู้ร่วมบุญ', booking.fullName],
      ['โรงเรียน / หน่วยงาน', booking.organization || '-'],
      ['เบอร์โทรศัพท์', booking.phoneMasked || booking.phone],
      ['รายการกองบุญ', formatBoxBreakdown(booking.bigQty, booking.smallQty)],
      ['ยอดปัจจัยร่วมบุญ', `${formatNumber(booking.totalAmount)} บาท`],
      ['เวลาโอนตามสลิป', booking.transferDateTime || booking.createdAt],
      ['สถานะการตรวจสอบ', booking.status === 'verified' ? 'ยืนยันการจองแล้ว' : 'รอเจ้าหน้าที่ตรวจสอบสลิป'],
    ];

    let y = 508;
    rows.forEach(([k, v]) => {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#6B5778';
      ctx.font = '500 24px "Google Sans", "Noto Sans Thai", sans-serif';
      ctx.fillText(k, 84, y);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#23142C';
      ctx.font = '700 25px "Google Sans", "Noto Sans Thai", sans-serif';
      ctx.fillText(String(v).slice(0, 42), 876, y);

      ctx.strokeStyle = '#E4D9C6';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(84, y + 22);
      ctx.lineTo(876, y + 22);
      ctx.stroke();

      y += 66;
    });

    // Event details footer card
    ctx.fillStyle = '#F4ECDD';
    ctx.fillRect(72, 982, 816, 134);
    ctx.strokeStyle = '#DFC48D';
    ctx.strokeRect(72, 982, 816, 134);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#2B1638';
    ctx.font = '700 24px "Google Sans", "Noto Sans Thai", sans-serif';
    ctx.fillText('วันเสาร์ที่ 16 มกราคม 2570 • เวลา 06.00 – 08.00 น. ณ ชั้น 3 สุนีย์ทาวเวอร์ จ.อุบลราชธานี', 480, 1030);

    ctx.fillStyle = '#4A3856';
    ctx.font = '500 21px "Google Sans", "Noto Sans Thai", sans-serif';
    ctx.fillText('จัดโดย สำนักงานศึกษาธิการจังหวัดอุบลราชธานี ร่วมกับ ชมรมสร้างสรรค์คนดีศรีอุบล', 480, 1068);
    ctx.fillText('ติดต่อสอบถาม พระฉันทวัฒน์ สุรปญฺโญ โทร. 088-002-6301', 480, 1098);

    const link = document.createElement('a');
    link.download = `บัตรยืนยันกองบุญ-${booking.ref}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }

  function setupBookingForm() {
    const form = $('booking-form');
    setupAccessibleValidation(form);

    const copyNameBtn = $('copy-donor-name-btn');
    if (copyNameBtn) {
      copyNameBtn.addEventListener('click', () => {
        const donorName = $('fullName').value.trim();
        if (!donorName) {
          $('fullName').focus();
          announce('กรุณากรอกชื่อ-นามสกุลผู้ร่วมบุญก่อน');
          return;
        }
        const accInput = $('transferAccountName');
        accInput.value = donorName;
        accInput.dispatchEvent(new Event('input', { bubbles: true }));
        accInput.focus();
      });
    }

    const amtInput = $('transferredAmount');
    if (amtInput) {
      amtInput.addEventListener('input', () => {
        state.amountManuallyEdited = true;
        const parsed = parseMoneyInput(amtInput.value);
        amtInput.setCustomValidity(parsed > 0 ? '' : 'กรุณากรอกยอดเงินที่โอนตามสลิป');
        checkAmountMismatch();
      });
    }

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (state.submitting) return;

      const alertBox = $('form-submit-alert');
      alertBox.hidden = true;

      const bigQty = parseInt($('bigQty').value, 10) || 0;
      const smallQty = parseInt($('smallQty').value, 10) || 0;

      // 1. Validate box quantity
      if (bigQty + smallQty <= 0) {
        $('qty-error').classList.add('is-visible');
        $('row-big').scrollIntoView({ behavior: 'smooth', block: 'center' });
        announce('กรุณาเลือกจำนวนกองบุญอย่างน้อย 1 กองบุญ');
        return;
      }

      // 2. Validate standard fields
      const phoneInput = $('phone');
      const phoneDigits = phoneInput.value.replace(/\D/g, '');
      phoneInput.setCustomValidity(phoneDigits.length >= 9 && phoneDigits.length <= 10 ? '' : 'กรุณากรอกเบอร์โทร 9-10 หลัก');

      const requiredTextFields = [
        $('fullName'),
        phoneInput,
        $('transferAccountName'),
        $('transferBank'),
        $('slipRefNo'),
        $('transferredAmount'),
        $('transferDateTime'),
      ];
      let firstInvalid = null;
      requiredTextFields.forEach((field) => {
        if (!field.checkValidity()) {
          field.classList.add('user-invalid-fallback');
          field.setAttribute('aria-invalid', 'true');
          if (!firstInvalid) firstInvalid = field;
        }
      });

      if (firstInvalid) {
        firstInvalid.focus();
        firstInvalid.scrollIntoView({ behavior: 'smooth', block: 'center' });
        announce('กรุณาตรวจสอบข้อมูลที่จำเป็นให้ครบถ้วน');
        return;
      }

      // 3. Validate slip upload
      if (!state.slipBase64) {
        $('upload-zone').classList.add('is-error');
        $('slip-error').textContent = 'กรุณาแนบรูปสลิปการโอนเงินก่อนยืนยันการจอง';
        $('slip-error').classList.add('is-visible');
        $('upload-zone').scrollIntoView({ behavior: 'smooth', block: 'center' });
        announce('กรุณาแนบรูปสลิปการโอนเงิน');
        return;
      }

      // 4. Validate mandatory 5-question satisfaction survey
      const surveyPayload = { comment: $('surveyComment').value.trim() };
      let firstMissingSurvey = null;
      CFG.SURVEY_QUESTIONS.forEach((q) => {
        const checked = document.querySelector(`input[name="survey_${q.id}"]:checked`);
        const fs = $(`fieldset-${q.id}`);
        if (!checked) {
          fs.classList.add('is-missing');
          if (!firstMissingSurvey) firstMissingSurvey = fs;
        } else {
          fs.classList.remove('is-missing');
          surveyPayload[q.id] = Number(checked.value);
        }
      });

      if (firstMissingSurvey) {
        $('survey-error').classList.add('is-visible');
        firstMissingSurvey.scrollIntoView({ behavior: 'smooth', block: 'center' });
        const firstRadio = firstMissingSurvey.querySelector('input[type="radio"]');
        if (firstRadio) firstRadio.focus();
        announce('กรุณาทำแบบประเมินความพึงพอใจให้ครบทั้ง 5 ข้อก่อนยืนยันการจอง');
        return;
      }

      // Submit to Google Apps Script (or Demo DB)
      state.submitting = true;
      const btn = $('submit-booking-btn');
      const label = $('submit-btn-label');
      const prevLabel = label.textContent;
      btn.disabled = true;
      label.textContent = 'กำลังบันทึกการจองและอัปโหลดสลิป...';

      try {
        const res = await API.submitBooking({
          fullName: $('fullName').value.trim(),
          phone: phoneDigits,
          organization: $('organization').value.trim(),
          bigQty,
          smallQty,
          transferDateTime: formatDateTimeInputThai($('transferDateTime').value),
          transferAccountName: $('transferAccountName').value.trim(),
          transferBank: $('transferBank').value,
          slipRefNo: $('slipRefNo').value.trim().toUpperCase(),
          transferredAmount: parseMoneyInput($('transferredAmount').value),
          prayerNote: $('prayerNote').value.trim(),
          showPublicName: $('showPublicName').checked,
          slipBase64: state.slipBase64,
          slipMimeType: state.slipMimeType,
          slipFileName: state.slipFileName,
          survey: surveyPayload,
        });

        state.lastBooking = res.booking;
        if (res.stats) renderStats(res.stats);

        // Reset form cleanly for next booking
        form.reset();
        state.amountManuallyEdited = false;
        clearSlipSelection();
        setDefaultTransferTime();
        document.querySelectorAll('.survey-item').forEach((el) => el.classList.remove('is-answered', 'is-missing'));
        updateSurveyProgress();
        updateBookingTotalUI();

        // Show official voucher dialog
        $('receipt-voucher-container').innerHTML = renderVoucherHtml(res.booking);
        $('receipt-dialog').showModal();
        announce(`บันทึกการจองสำเร็จ รหัสอ้างอิง ${res.booking.ref}`);
      } catch (err) {
        alertBox.textContent = err.message || 'ไม่สามารถบันทึกการจองได้ กรุณาลองใหม่อีกครั้ง';
        alertBox.hidden = false;
        alertBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
        announce(alertBox.textContent);
      } finally {
        state.submitting = false;
        btn.disabled = false;
        label.textContent = prevLabel;
        updateBookingTotalUI();
      }
    });

    $('download-voucher-btn').addEventListener('click', () => {
      if (state.lastBooking) {
        downloadVoucherImage(state.lastBooking);
      }
    });
  }

  /* ==========================================================================
   * Booking Status Lookup & Poster Lightbox
   * ======================================================================== */

  function setupLookup() {
    const form = $('lookup-form');
    const resultsBox = $('lookup-results');

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const q = $('lookup-query').value.trim();
      if (!q) {
        resultsBox.innerHTML = '<div class="form-alert is-error">กรุณากรอกรหัสการจอง (เช่น BB235-0001) หรือเบอร์โทรศัพท์</div>';
        return;
      }
      const btn = $('lookup-btn');
      btn.disabled = true;
      resultsBox.innerHTML = '<p style="color: var(--ink-500); font-size: 0.92rem;">กำลังค้นหารายการจอง...</p>';
      try {
        const res = await API.lookupBooking(q);
        if (!res.results || !res.results.length) {
          resultsBox.innerHTML =
            '<div class="empty-state" style="background: var(--ground); border-radius: 10px; border: 1px solid var(--line);">ไม่พบรายการจองที่ตรงกับรหัสหรือเบอร์โทรนี้ กรุณาตรวจสอบตัวสะกดอีกครั้ง</div>';
        } else {
          resultsBox.innerHTML = res.results.map(renderVoucherHtml).join('');
        }
      } catch (err) {
        resultsBox.innerHTML = `<div class="form-alert is-error">${escapeHtml(err.message)}</div>`;
      } finally {
        btn.disabled = false;
      }
    });
  }

  function setupPosters() {
    const dialog = $('poster-dialog');
    const img = $('poster-dialog-img');
    const title = $('poster-dialog-title');

    function openPoster(src, caption) {
      img.src = src;
      title.textContent = caption;
      dialog.showModal();
    }

    document.querySelectorAll('[data-poster-src]').forEach((btn) => {
      btn.addEventListener('click', () => {
        openPoster(btn.getAttribute('data-poster-src'), btn.getAttribute('data-poster-title'));
      });
    });

    $('hero-view-poster-btn').addEventListener('click', () => {
      openPoster('assets/poster-1.jpg', 'โปสเตอร์งานตักบาตรพระ 235 รูป ฉลอง 235 ปี เมืองอุบล ในวันครูแห่งชาติ ครั้งที่ 71');
    });

    $('poster-switch-1').addEventListener('click', () => {
      img.src = 'assets/poster-1.jpg';
      title.textContent = 'โปสเตอร์งานตักบาตรพระ 235 รูป ฉลอง 235 ปี เมืองอุบล ในวันครูแห่งชาติ ครั้งที่ 71';
    });

    $('poster-switch-2').addEventListener('click', () => {
      img.src = 'assets/poster-2.jpg';
      title.textContent = 'โปสเตอร์รายละเอียดกองบุญกล่องตักบาตร 235 รูป (100 กองบุญ)';
    });
  }

  /* ==========================================================================
   * Initialization
   * ======================================================================== */

  async function refreshAllStats() {
    const btn = $('refresh-stats-btn');
    if (btn) btn.disabled = true;
    try {
      const stats = await API.getStats();
      renderStats(stats);
    } catch (err) {
      $('stats-sync-time').textContent = `โหลดข้อมูลไม่สำเร็จ: ${err.message}`;
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  async function init() {
    setupDialogs();
    renderSurveyQuestions();
    setupSteppers();
    setupSlipUpload();
    setupBookingForm();
    setupLookup();
    setupPosters();
    setDefaultTransferTime();
    updateCountdown();
    setInterval(updateCountdown, 30000);

    $('refresh-stats-btn').addEventListener('click', refreshAllStats);

    // Public Print PDF & Save PNG Infographic buttons
    const pubPdfBtn = $('public-print-pdf-btn');
    if (pubPdfBtn) {
      pubPdfBtn.addEventListener('click', () => {
        if (!state.stats || !window.BuaBoonReport) return;
        window.BuaBoonReport.printPdfReport({
          stats: state.stats,
          dailyVisits: state.stats.dailyVisits || [],
          includeAdminTable: false,
        });
      });
    }

    const pubPngBtn = $('public-save-png-btn');
    if (pubPngBtn) {
      pubPngBtn.addEventListener('click', async () => {
        if (!state.stats || !window.BuaBoonReport) return;
        const prevText = pubPngBtn.textContent;
        pubPngBtn.disabled = true;
        try {
          await window.BuaBoonReport.downloadPngReport({
            stats: state.stats,
            dailyVisits: state.stats.dailyVisits || [],
          });
          announce('บันทึกรูปภาพรายงานสถิติเรียบร้อยแล้ว');
        } finally {
          pubPngBtn.disabled = false;
        }
      });
    }

    // Track visit once per browser session/day, then load live stats
    try {
      await API.trackVisit();
    } catch (e) {
      // Do not block page if visit counter ping fails
    }
    await refreshAllStats();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
