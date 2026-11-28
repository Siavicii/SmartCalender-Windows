// Smart Cal Windows Desktop Bridge (v75.6)
(function() {
  if (!window.SmartCalDesktop) return;
  window.__SMARTCAL_PLATFORM__ = "windows";
  localStorage.setItem("pwa_install_dismissed", "1");

  try {
    Object.defineProperty(navigator, "serviceWorker", { configurable: true, get() { return undefined; } });
  } catch (e) {}

  function pushCurrentNotesAndPrefsToDesktop() {
    try {
      const c = JSON.parse(localStorage.getItem("cal_cfg_v4") || "{}");
      window.SmartCalDesktop.syncPrefs({
        calType: c.calType || "jalali",
        lang: c.lang || "fa",
        theme: c.theme || "auto",
        ui: c.ui || "ios26",
        font: c.font || "vazirmatn",
        fontScale: Number(c.fontScale) || 100,
        showG: c.showG !== false,
        color: Number(c.color) || 0,
        firstDay: Number(c.firstDay) || 0,
        weekends: Array.isArray(c.weekends) ? c.weekends : [6]
      });
    } catch (e) {}

    try {
      const rawNotes = JSON.parse(localStorage.getItem("cal_notes_v4") || "{}");
      const compact = {};
      Object.keys(rawNotes).forEach((k) => {
        const arr = Array.isArray(rawNotes[k]) ? rawNotes[k] : [];
        const titles = arr
          .map(x => (typeof x === "string") ? x : (x && !x.done ? String(x.t || x.text || "") : ""))
          .map(s => s.trim())
          .filter(Boolean);
        if (titles.length) compact[k] = titles.slice(0, 5);
      });
      window.SmartCalDesktop.syncNotesMap(compact);
    } catch (e) {}
  }

  const origSetItem = Storage.prototype.setItem;
  Storage.prototype.setItem = function(key, val) {
    origSetItem.apply(this, arguments);
    if (key === "cal_notes_v4" || key === "cal_cfg_v4") {
      clearTimeout(window.__winDeskSyncTimer);
      window.__winDeskSyncTimer = setTimeout(pushCurrentNotesAndPrefsToDesktop, 120);
    }
  };

  window.NativePlatformBridge = {
    platform: "windows",
    async fetchUrlAsync(url, timeoutMs = 8000) {
      const txt = await window.SmartCalDesktop.fetchUrlAsync(url, timeoutMs);
      return (typeof txt === "string" && txt.length > 120) ? txt : null;
    },
    showNotification(title, body) {
      window.SmartCalDesktop.showNotification(title, body).catch(() => {});
    },
    openExternalUrl(url) {
      window.SmartCalDesktop.openExternalUrl(url).catch(() => {});
    },
    syncPrefs(prefs) {
      window.SmartCalDesktop.syncPrefs(prefs).catch(() => {});
    },
    syncWidgetData(data) {
      window.SmartCalDesktop.syncWidgetData(data).catch(() => {});
    },
    saveTextFile(filename, mime, content) {
      window.SmartCalDesktop.saveTextFile(filename, mime, content).then((res) => {
        if (res && res.saved && typeof showToast === "function") {
          showToast(typeof tr === "function" ? tr("✅ فایل بکاپ ذخیره شد", "✅ پاشەکەوت کرا", "✅ Backup saved") : "Backup saved");
        }
      }).catch(() => {});
      return true;
    },
    pickTextFile(mime) {
      window.SmartCalDesktop.pickTextFile(mime).then((res) => {
        if (res && !res.canceled && typeof res.text === "string" && typeof window.onNativeJsonBackupPicked === "function") {
          window.onNativeJsonBackupPicked(res.text);
        }
      }).catch(() => {});
    }
  };

  window.SmartCalDesktop.onSystemThemeChanged(() => {
    if (typeof applyCfg === "function") applyCfg();
  });

  window.SmartCalDesktop.onMidnightRefresh(() => {
    if (typeof syncTodayReference === "function") syncTodayReference(true);
    if (typeof render === "function") render();
    pushCurrentNotesAndPrefsToDesktop();
  });

  window.SmartCalDesktop.onJumpToDate((jDate) => {
    if (jDate && jDate.jy && jDate.jm && jDate.jd && typeof jumpToNoteDate === "function") {
      jumpToNoteDate(jDate.jy, jDate.jm, jDate.jd);
    }
  });

  window.SmartCalDesktop.onOpenDesignStudio(() => {
    if (typeof window.openStyleStudioModal === "function") window.openStyleStudioModal();
  });

  function buildDesktopControlsCard(idPrefix) {
    const card = document.createElement("div");
    card.id = idPrefix + "WinDesktopCard";
    card.className = "sn-card";
    card.style.cssText = "margin-top:8px;padding:11px;display:flex;flex-direction:column;gap:7px";
    card.innerHTML = `
      <div style="font-size:12px;font-weight:800;color:var(--pri)">🖥️ طراحی و تنظیمات ویجت‌های دسکتاپ ویندوز</div>
      <div style="display:flex;flex-direction:column;gap:4px;padding-bottom:6px;border-bottom:1px dashed var(--brd)">
        <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px">
          <b>🪟 شفافیت شیشه‌ای ویجت‌های دسکتاپ</b>
          <span id="${idPrefix}WinOpVal" class="tag" style="font-size:10.5px;font-weight:800;color:var(--pri)">۸۸٪</span>
        </div>
        <input type="range" id="${idPrefix}WinOpRange" min="55" max="100" step="1" value="88">
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
        <div><b style="font-size:11.5px">🗓️ ویجت تقویم ماهانه روی دسکتاپ</b><div style="font-size:10px;color:var(--sec)">هماهنگ با فونت، تم و رنگ انتخابی شما</div></div>
        <label class="sc-switch"><input type="checkbox" id="${idPrefix}WinMVis"><span class="sc-switch-track"></span></label>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;border-top:1px solid var(--brd);padding-top:6px">
        <div><b style="font-size:11.5px">📌 سنجاق ویجت تقویم روی پنجره‌ها</b></div>
        <label class="sc-switch"><input type="checkbox" id="${idPrefix}WinMTop"><span class="sc-switch-track"></span></label>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;border-top:1px solid var(--brd);padding-top:6px">
        <div><b style="font-size:11.5px">💹 ویجت بازار و کارهای امروز</b></div>
        <label class="sc-switch"><input type="checkbox" id="${idPrefix}WinVis"><span class="sc-switch-track"></span></label>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;border-top:1px solid var(--brd);padding-top:6px">
        <div><b style="font-size:11.5px">📌 سنجاق ویجت بازار روی پنجره‌ها</b></div>
        <label class="sc-switch"><input type="checkbox" id="${idPrefix}WinTop"><span class="sc-switch-track"></span></label>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;border-top:1px solid var(--brd);padding-top:6px">
        <div><b style="font-size:11.5px">🚀 اجرای خودکار با روشن شدن ویندوز</b><div style="font-size:10px;color:var(--sec)">میانبر برنامه: Ctrl+Alt+S • میانبر ویجت‌ها: Ctrl+Alt+W</div></div>
        <label class="sc-switch"><input type="checkbox" id="${idPrefix}WinAuto"><span class="sc-switch-track"></span></label>
      </div>
    `;
    return card;
  }

  window.addEventListener("DOMContentLoaded", () => {
    setTimeout(pushCurrentNotesAndPrefsToDesktop, 300);

    const targets = [
      { prefix: "style", el: document.querySelector("#styleModal .sheet") },
      { prefix: "set", el: document.getElementById("setShowPrayer")?.closest(".pro-card")?.parentElement }
    ];
    const groups = [];
    targets.forEach(({ prefix, el }) => {
      if (!el || document.getElementById(prefix + "WinDesktopCard")) return;
      const card = buildDesktopControlsCard(prefix);
      el.appendChild(card);
      groups.push(prefix);
    });

    const syncAllWinInputs = (st) => {
      if (!st) return;
      const op = Number(st.widgetOpacity) || 88;
      groups.forEach(p => {
        const elOp = document.getElementById(p + "WinOpRange");
        const elOpV = document.getElementById(p + "WinOpVal");
        if (elOp) elOp.value = String(op);
        if (elOpV) elOpV.textContent = (typeof fa === "function" ? fa(op) : op) + "٪";
        const mv = document.getElementById(p + "WinMVis"); if (mv) mv.checked = !!st.monthWidgetVisible;
        const mt = document.getElementById(p + "WinMTop"); if (mt) mt.checked = !!st.monthWidgetAlwaysOnTop;
        const wv = document.getElementById(p + "WinVis"); if (wv) wv.checked = !!st.widgetVisible;
        const wt = document.getElementById(p + "WinTop"); if (wt) wt.checked = !!st.widgetAlwaysOnTop;
        const au = document.getElementById(p + "WinAuto"); if (au) au.checked = !!st.autoStart;
      });
    };

    window.SmartCalDesktop.getDesktopSettings().then(syncAllWinInputs).catch(() => {});

    groups.forEach(p => {
      document.getElementById(p + "WinOpRange")?.addEventListener("input", (e) => {
        window.SmartCalDesktop.updateDesktopSettings({ widgetOpacity: Number(e.target.value) }).then(syncAllWinInputs);
      });
      document.getElementById(p + "WinMVis")?.addEventListener("change", (e) => {
        window.SmartCalDesktop.updateDesktopSettings({ monthWidgetVisible: e.target.checked }).then(syncAllWinInputs);
      });
      document.getElementById(p + "WinMTop")?.addEventListener("change", (e) => {
        window.SmartCalDesktop.updateDesktopSettings({ monthWidgetAlwaysOnTop: e.target.checked }).then(syncAllWinInputs);
      });
      document.getElementById(p + "WinVis")?.addEventListener("change", (e) => {
        window.SmartCalDesktop.updateDesktopSettings({ widgetVisible: e.target.checked }).then(syncAllWinInputs);
      });
      document.getElementById(p + "WinTop")?.addEventListener("change", (e) => {
        window.SmartCalDesktop.updateDesktopSettings({ widgetAlwaysOnTop: e.target.checked }).then(syncAllWinInputs);
      });
      document.getElementById(p + "WinAuto")?.addEventListener("change", (e) => {
        window.SmartCalDesktop.updateDesktopSettings({ autoStart: e.target.checked }).then(syncAllWinInputs);
      });
    });
  });
})();
