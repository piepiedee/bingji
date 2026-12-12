// 简记 · 主脚本（M1：标签切换 + 轻提示）

// 顶部月份标签：显示当前月份
(function initMonth() {
  var now = new Date();
  var el = document.getElementById('monthLabel');
  if (el) el.textContent = (now.getMonth() + 1) + '月';
})();

// 底部导航切换
(function initTabs() {
  var tabs = document.querySelectorAll('.tab');
  tabs.forEach(function (tab) {
    tab.addEventListener('click', function () {
      tabs.forEach(function (t) { t.classList.remove('active'); });
      tab.classList.add('active');
      var pages = document.querySelectorAll('.page');
      pages.forEach(function (p) { p.classList.remove('active'); });
      var target = document.getElementById(tab.dataset.page);
      if (target) target.classList.add('active');
    });
  });
})();

// 轻提示
var toastTimer = null;
function showToast(msg) {
  var toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = msg;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () {
    toast.classList.remove('show');
  }, 1800);
}

// 记一笔按钮（M2 再接真实功能）
(function initFab() {
  var fab = document.getElementById('fabAdd');
  if (fab) {
    fab.addEventListener('click', function () {
      showToast('「记一笔」功能 M2 上线，先看看骨架吧');
    });
  }
})();