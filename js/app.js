// === MemoPro PWA - 完整应用逻辑 ===

const STORAGE_KEY = 'memopro_data';
const SETTINGS_KEY = 'memopro_settings';

// ============================================================
// 数据管理
// ============================================================
class MemoStore {
  constructor() {
    this.memos = [];
    this.settings = { dark: false, fontSize: 16 };
    this.listeners = [];
    this.load();
  }

  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      this.memos = raw ? JSON.parse(raw) : [];
    } catch { this.memos = []; }

    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      this.settings = raw ? JSON.parse(raw) : { dark: false, fontSize: 16 };
    } catch {}
  }

  save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(this.memos));
    this.notify();
  }

  saveSettings() {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings));
    this.notify();
  }

  add(memo) {
    memo.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    memo.createdAt = memo.createdAt || new Date().toISOString();
    memo.updatedAt = new Date().toISOString();
    memo.pinned = memo.pinned || false;
    memo.reminder = memo.reminder || null; // { time: ISO string, notified: bool }
    this.memos.unshift(memo);
    this.save();
    return memo;
  }

  update(id, updates) {
    const idx = this.memos.findIndex(m => m.id === id);
    if (idx === -1) return null;
    this.memos[idx] = { ...this.memos[idx], ...updates, updatedAt: new Date().toISOString() };
    this.save();
    return this.memos[idx];
  }

  delete(id) {
    const memo = this.memos.find(m => m.id === id);
    this.memos = this.memos.filter(m => m.id !== id);
    this.save();
    return memo;
  }

  get(id) {
    return this.memos.find(m => m.id === id) || null;
  }

  getAll() {
    return [...this.memos].sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  }

  getPinned() {
    return this.memos.filter(m => m.pinned).sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  }

  getUnpinned() {
    return this.memos.filter(m => !m.pinned).sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  }

  search(query) {
    const q = query.toLowerCase();
    return this.memos.filter(m =>
      (m.title || '').toLowerCase().includes(q) ||
      (m.content || '').toLowerCase().includes(q)
    ).sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  }

  subscribe(fn) {
    this.listeners.push(fn);
  }

  notify() {
    this.listeners.forEach(fn => fn(this.memos));
  }

  toggleDark() {
    this.settings.dark = !this.settings.dark;
    this.saveSettings();
    return this.settings.dark;
  }
}

const store = new MemoStore();

// ============================================================
// 工具函数
// ============================================================
function formatDate(iso) {
  const d = new Date(iso);
  const now = new Date();
  const diff = now - d;
  const min = Math.floor(diff / 60000);
  if (min < 1) return '刚刚';
  if (min < 60) return `${min} 分钟前`;
  const hrs = Math.floor(min / 60);
  if (hrs < 24) return `${hrs} 小时前`;
  if (hrs < 48) return '昨天';
  if (hrs < 168) return `${Math.floor(hrs / 24)} 天前`;
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function formatReminder(iso) {
  const d = new Date(iso);
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function isOverdue(memo) {
  if (!memo.reminder || memo.reminder.notified) return false;
  return new Date(memo.reminder.time) < new Date();
}

function displayTitle(memo) {
  if (memo.title && memo.title.trim()) return memo.title.trim();
  if (memo.content && memo.content.trim()) {
    return memo.content.trim().length > 50
      ? memo.content.trim().slice(0, 50) + '...'
      : memo.content.trim();
  }
  return '新建备忘录';
}

function defaultReminderTime() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(9, 0, 0, 0);
  return d;
}

function formatDateTimeLocal(d) {
  const pad = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// ============================================================
// 主题管理
// ============================================================
function applyTheme(dark) {
  document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = dark ? '#000000' : '#F2F2F7';
}

applyTheme(store.settings.dark);

// ============================================================
// UI 渲染
// ============================================================
const $ = sel => document.querySelector(sel);
const $$ = sel => document.querySelectorAll(sel);

function renderMemoList(memos) {
  const list = $('.memo-list');
  const pinned = memos.filter(m => m.pinned);
  const unpinned = memos.filter(m => !m.pinned);

  if (memos.length === 0) {
    list.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">📝</div>
        <div class="empty-title">${$('.search-input').value ? '没有找到相关备忘录' : '还没有备忘录'}</div>
        <div class="empty-sub">${$('.search-input').value ? '换个关键词试试' : '点击右下角 + 创建第一个'}</div>
      </div>`;
    return;
  }

  let html = '';
  if (pinned.length > 0) {
    html += `<div class="section-header">📌 置顶</div>`;
    pinned.forEach(m => html += renderCard(m));
  }
  if (unpinned.length > 0 && pinned.length > 0) {
    html += `<div class="section-header">📝 全部</div>`;
  }
  unpinned.forEach(m => html += renderCard(m));
  list.innerHTML = html;

  // 绑定卡片点击事件
  $$('.memo-card').forEach(card => {
    card.addEventListener('click', e => {
      if (e.target.closest('.card-delete-bg')) return;
      openEditor(card.dataset.id);
    });

    // 滑动删除 (触摸)
    setupSwipe(card);
  });
}

function renderCard(memo) {
  const overdue = isOverdue(memo);
  const hasReminder = memo.reminder && memo.reminder.time;
  return `
    <div class="memo-card" data-id="${memo.id}">
      <div class="card-delete-bg">删除</div>
      <div class="card-row">
        <span class="card-title">${escapeHtml(displayTitle(memo))}</span>
        <span class="card-icons">
          ${memo.pinned ? '📌' : ''}
          ${hasReminder ? (overdue ? '<span style="color:var(--danger)">⏰</span>' : '⏰') : ''}
        </span>
      </div>
      ${memo.content ? `<div class="card-content">${escapeHtml(memo.content)}</div>` : ''}
      <div class="card-footer">
        <span>${formatDate(memo.updatedAt)}</span>
        ${hasReminder ? `<span class="card-reminder ${overdue ? 'overdue' : ''}">${formatReminder(memo.reminder.time)}</span>` : ''}
      </div>
    </div>`;
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// ============================================================
// 滑动删除
// ============================================================
function setupSwipe(card) {
  let startX = 0, currentX = 0, swiping = false;
  const threshold = 80;

  card.addEventListener('touchstart', e => {
    startX = e.touches[0].clientX;
    swiping = true;
  }, { passive: true });

  card.addEventListener('touchmove', e => {
    if (!swiping) return;
    currentX = e.touches[0].clientX;
    const dx = startX - currentX;
    if (dx > 0) {
      card.style.transform = `translateX(${-Math.min(dx, threshold)}px)`;
      card.style.opacity = 1 - (dx / threshold) * 0.3;
    }
  }, { passive: true });

  card.addEventListener('touchend', () => {
    if (!swiping) return;
    swiping = false;
    const dx = startX - currentX;
    if (dx > threshold) {
      confirmDelete(card.dataset.id, card);
    } else {
      card.style.transform = '';
      card.style.opacity = '';
    }
  });
}

function confirmDelete(id, cardEl) {
  showDialog(
    '删除备忘录',
    `确定要删除「${displayTitle(store.get(id) || {})}」吗？`,
    [
      { text: '取消' },
      { text: '删除', cls: 'danger', action: () => deleteMemo(id, cardEl) }
    ]
  );
}

function deleteMemo(id, cardEl) {
  const memo = store.delete(id);
  if (memo && cardEl) {
    cardEl.style.transform = 'translateX(120%)';
    cardEl.style.opacity = '0';
    setTimeout(() => {
      renderMemoList(getCurrentMemos());
    }, 300);
  } else {
    renderMemoList(getCurrentMemos());
  }
  showToast(`已删除「${displayTitle(memo)}」`, '撤销', () => {
    store.add(memo);
    renderMemoList(getCurrentMemos());
  });
}

function getCurrentMemos() {
  const q = $('.search-input').value.trim();
  return q ? store.search(q) : store.getAll();
}

// ============================================================
// 编辑器
// ============================================================
let editingMemo = null;

function openEditor(id) {
  editingMemo = id ? store.get(id) : null;
  const screen = $('.editor-screen');

  if (editingMemo) {
    $('.editor-title-input').value = editingMemo.title || '';
    $('.editor-content-input').value = editingMemo.content || '';
    const reminder = editingMemo.reminder;
    if (reminder && reminder.time) {
      $('.reminder-toggle').classList.add('on');
      $('.reminder-detail').classList.add('active');
      $('.datetime-input').value = formatDateTimeLocal(new Date(reminder.time));
    } else {
      $('.reminder-toggle').classList.remove('on');
      $('.reminder-detail').classList.remove('active');
      $('.datetime-input').value = formatDateTimeLocal(defaultReminderTime());
    }
  } else {
    $('.editor-title-input').value = '';
    $('.editor-content-input').value = '';
    $('.reminder-toggle').classList.remove('on');
    $('.reminder-detail').classList.remove('active');
    $('.datetime-input').value = formatDateTimeLocal(defaultReminderTime());
  }

  screen.classList.add('open');
  setTimeout(() => $('.editor-content-input').focus(), 300);
}

function closeEditor() {
  $('.editor-screen').classList.remove('open');
  editingMemo = null;
}

function saveMemo() {
  const title = $('.editor-title-input').value.trim();
  const content = $('.editor-content-input').value.trim();
  const reminderOn = $('.reminder-toggle').classList.contains('on');
  const reminderTime = $('.datetime-input').value;

  const data = { title, content };

  if (reminderOn && reminderTime) {
    data.reminder = { time: new Date(reminderTime).toISOString(), notified: false };
  } else {
    data.reminder = null;
  }

  if (editingMemo) {
    store.update(editingMemo.id, data);
  } else {
    const memo = store.add(data);
    if (reminderOn && reminderTime) scheduleNotification(memo);
  }

  closeEditor();
  renderMemoList(getCurrentMemos());
}

// ============================================================
// 提醒通知
// ============================================================
function scheduleNotification(memo) {
  if (!memo.reminder || !memo.reminder.time) return;
  if (!('Notification' in window)) return;

  const targetTime = new Date(memo.reminder.time).getTime();
  const delay = targetTime - Date.now();
  if (delay <= 0) return;

  setTimeout(() => {
    if (Notification.permission === 'granted') {
      new Notification('⏰ 备忘录提醒', {
        body: displayTitle(memo),
        icon: './icons/icon-192.png',
        tag: memo.id,
        vibrate: [200, 100, 200],
      });
    }
    store.update(memo.id, { reminder: { ...memo.reminder, notified: true } });
    renderMemoList(getCurrentMemos());
  }, delay);
}

function checkReminders() {
  const now = new Date();
  store.memos.forEach(memo => {
    if (!memo.reminder || memo.reminder.notified) return;
    if (new Date(memo.reminder.time) < now) {
      if (Notification.permission === 'granted') {
        new Notification('⏰ 备忘录提醒', {
          body: displayTitle(memo),
          icon: './icons/icon-192.png',
          tag: memo.id,
          vibrate: [200, 100, 200],
        });
      }
      store.update(memo.id, { reminder: { ...memo.reminder, notified: true } });
    }
  });
  renderMemoList(getCurrentMemos());
}

// 每 15 秒检查一次
setInterval(checkReminders, 15000);

// ============================================================
// Dialog
// ============================================================
function showDialog(title, msg, buttons) {
  const overlay = $('.dialog-overlay');
  overlay.innerHTML = `
    <div class="dialog-box">
      <div class="dialog-title">${escapeHtml(title)}</div>
      <div class="dialog-msg">${escapeHtml(msg)}</div>
      <div class="dialog-btns">
        ${buttons.map((b, i) => `<button class="dialog-btn ${b.cls || ''}" data-idx="${i}">${b.text}</button>`).join('')}
      </div>
    </div>`;
  overlay.classList.add('open');

  overlay.querySelectorAll('.dialog-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const idx = parseInt(btn.dataset.idx);
      overlay.classList.remove('open');
      if (buttons[idx].action) buttons[idx].action();
    });
  });

  overlay.addEventListener('click', e => {
    if (e.target === overlay) overlay.classList.remove('open');
  });
}

// ============================================================
// Toast
// ============================================================
function showToast(msg, actionLabel, actionFn) {
  const toast = $('.toast');
  toast.innerHTML = `
    <span>${escapeHtml(msg)}</span>
    ${actionLabel ? `<span class="toast-action">${actionLabel}</span>` : ''}`;
  toast.classList.add('show');

  if (actionLabel && actionFn) {
    toast.querySelector('.toast-action').addEventListener('click', () => {
      actionFn();
      toast.classList.remove('show');
    });
  }

  setTimeout(() => toast.classList.remove('show'), 3000);
}

// ============================================================
// 事件绑定
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
  // 主题切换
  $('.theme-toggle').addEventListener('click', () => {
    const dark = store.toggleDark();
    applyTheme(dark);
    $('.theme-toggle').textContent = dark ? '☀️' : '🌙';
  });
  $('.theme-toggle').textContent = store.settings.dark ? '☀️' : '🌙';

  // 搜索
  $('.search-toggle').addEventListener('click', () => {
    const bar = $('.search-bar');
    bar.classList.toggle('active');
    if (bar.classList.contains('active')) {
      $('.search-input').focus();
    } else {
      $('.search-input').value = '';
      renderMemoList(store.getAll());
    }
  });

  $('.search-input').addEventListener('input', () => {
    renderMemoList(getCurrentMemos());
  });

  // 更多菜单
  $('.more-btn').addEventListener('click', () => {
    showDialog('关于 MemoPro',
      `<div class="about-icon">📝</div>
       <strong>MemoPro v1.0</strong><br>
       <div class="about-features">
       • 亮暗主题切换<br>
       • 自定义标题与内容<br>
       • 时间提醒闹钟通知<br>
       • 置顶 / 搜索 / 滑动删除<br>
       • iOS & Android 双端适配<br>
       • 离线可用 (PWA)
       </div>`,
      [{ text: '确定' }]);
  });

  // FAB 新建
  $('.fab').addEventListener('click', () => openEditor(null));

  // 编辑器关闭
  $('.editor-close').addEventListener('click', closeEditor);
  $('.editor-save').addEventListener('click', saveMemo);

  // 提醒开关
  $('.reminder-toggle').addEventListener('click', function() {
    this.classList.toggle('on');
    $('.reminder-detail').classList.toggle('active', this.classList.contains('on'));
  });

  // 快捷按钮
  $$('.quick-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const offset = parseInt(btn.dataset.offset);
      const unit = btn.dataset.unit;
      const d = new Date();
      if (unit === 'min') d.setMinutes(d.getMinutes() + offset);
      if (unit === 'hour') d.setHours(d.getHours() + offset);
      if (unit === 'today18') { d.setHours(18, 0, 0, 0); }
      if (unit === 'tomorrow9') { d.setDate(d.getDate() + 1); d.setHours(9, 0, 0, 0); }
      $('.datetime-input').value = formatDateTimeLocal(d);
    });
  });

  // 初始化列表
  renderMemoList(store.getAll());
  store.subscribe(() => renderMemoList(getCurrentMemos()));

  // 请求通知权限
  if ('Notification' in window && Notification.permission === 'default') {
    Notification.requestPermission();
  }

  // 注册 Service Worker
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
});
