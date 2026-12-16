/* Lumen — super lightweight music player. Zero dependencies, 100% local. */
(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const audio = $("audio");

  const el = {
    art: $("art"), eq: $("eq"), artHint: $("artHint"),
    title: $("npTitle"), sub: $("npSub"),
    seek: $("seek"), cur: $("cur"), dur: $("dur"),
    play: $("btnPlay"), iconPlay: $("iconPlay"), iconPause: $("iconPause"),
    prev: $("btnPrev"), next: $("btnNext"),
    shuffle: $("btnShuffle"), repeat: $("btnRepeat"), repeatBadge: $("repeatBadge"),
    mute: $("btnMute"), iconVol: $("iconVol"), iconMute: $("iconMute"),
    volume: $("volume"),
    list: $("list"), count: $("plCount"), empty: $("empty"),
    fileInput: $("fileInput"), folderInput: $("folderInput"),
    btnFiles: $("btnFiles"), btnFolder: $("btnFolder"), btnClear: $("btnClear"),
    overlay: $("dropOverlay"),
  };

  const palettes = [
    ["#3a44a8", "#6d3fa8", "#2a6f86"],
    ["#8a3a6d", "#a83a44", "#2a6f86"],
    ["#2f6d5f", "#3a8a6d", "#6d8a3a"],
    ["#7a4bdf", "#4b5bdf", "#9f7cff"],
    ["#8f5a2f", "#a8763a", "#5f8a86"],
    ["#3a5aa8", "#3a8aa8", "#7c8cff"],
  ];

  const state = {
    tracks: [],          // { name, full, url, file, duration }
    index: -1,
    shuffle: false,
    repeat: 0,           // 0 off · 1 all · 2 one
    lastVolume: 0.8,
    drag: null,          // status tahan-geser urutan
    justDragged: false,  // cegah klik play setelah selesai geser
  };

  /* ---------- helpers ---------- */
  const fmt = (s) => {
    if (!isFinite(s) || s < 0) return "0:00";
    const m = Math.floor(s / 60), sec = Math.floor(s % 60);
    return `${m}:${String(sec).padStart(2, "0")}`;
  };
  const prettyName = (file) => file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim();
  const isAudio = (f) => (f.type && f.type.startsWith("audio/")) || /\.(mp3|wav|ogg|oga|m4a|flac|aac|opus|webm)$/i.test(f.name);

  function setArt(i) {
    const p = palettes[i % palettes.length];
    el.art.style.background = `linear-gradient(135deg, ${p[0]}, ${p[1]} 48%, ${p[2]})`;
  }

  /* ---------- playlist ---------- */
  async function addFiles(fileList) {
    const files = Array.from(fileList).filter(isAudio);
    if (!files.length) return;
    for (const file of files) {
      const url = URL.createObjectURL(file);
      let duration = 0;
      try {
        const probe = new Audio();
        probe.preload = "metadata";
        probe.src = url;
        await new Promise((res) => {
          probe.onloadedmetadata = res;
          probe.onerror = res;
          setTimeout(res, 1500);
        });
        duration = probe.duration || 0;
      } catch { /* keep 0 */ }
      state.tracks.push({ name: prettyName(file), full: file.name, url, file, duration });
    }
    render();
    if (state.index === -1 && state.tracks.length) playAt(0);
  }

  function render() {
    el.list.innerHTML = "";
    state.tracks.forEach((t, i) => {
      const li = document.createElement("li");
      li.className = "item" + (i === state.index ? " active" : "");
      li.dataset.index = i;
      li.innerHTML = `
        <span class="num">${i === state.index ? "▶" : i + 1}</span>
        <span class="name"></span>
        <span class="dur">${t.duration ? fmt(t.duration) : "--:--"}</span>
        <span class="grip" aria-hidden="true">⠿</span>
        <button class="del" title="Hapus lagu ini" aria-label="Hapus">×</button>`;
      li.querySelector(".name").textContent = t.name;
      li.addEventListener("click", () => {
        if (state.justDragged) { state.justDragged = false; return; }
        playAt(i);
      });
      const del = li.querySelector(".del");
      del.addEventListener("click", (e) => { e.stopPropagation(); removeTrack(i); });
      del.addEventListener("pointerdown", (e) => e.stopPropagation());
      attachRowDrag(li, i);
      el.list.appendChild(li);
    });
    el.count.textContent = `${state.tracks.length} lagu`;
    el.empty.style.display = state.tracks.length ? "none" : "block";
  }

  /* ---------- tahan-geser untuk mengubah urutan ---------- */
  function clearDragIndicators() {
    el.list.querySelectorAll(".drop-before, .drop-after").forEach((n) =>
      n.classList.remove("drop-before", "drop-after"));
  }

  function attachRowDrag(li, i) {
    let timer = null;
    let moved = false;
    let pointerId = null;

    const cleanupMove = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
    const onMove = (e) => {
      if (!state.drag || state.drag.from !== i) return;
      if (Math.hypot(e.clientX - state.drag.x0, e.clientY - state.drag.y0) > 10) moved = true;
    };
    const onUp = () => {
      clearTimeout(timer);
      cleanupMove();
      if (moved) state.justDragged = true;
      state.drag = null;
    };

    li.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      pointerId = e.pointerId;
      moved = false;
      state.drag = { from: i, row: li, pointerId, x0: e.clientX, y0: e.clientY, to: null };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onUp);
      timer = setTimeout(() => startDrag(e), 360);
    });
    li.addEventListener("pointermove", (e) => {
      if (!state.drag || state.drag.row !== li || state.drag.to === null) return;
      const rows = [...el.list.children];
      let target = state.drag.from;
      let before = true;
      rows.forEach((row, idx) => {
        if (row === li) return;
        const r = row.getBoundingClientRect();
        if (e.clientY < r.top + r.height / 2) { target = idx; before = true; }
        else { target = idx + 1; before = false; }
      });
      state.drag.to = target;
      state.drag.before = before;
      clearDragIndicators();
      const showRow = rows[Math.min(target, rows.length - 1)];
      if (showRow && showRow !== li) showRow.classList.add(before ? "drop-before" : "drop-after");
    });
    li.addEventListener("pointerup", () => endDrag());
    li.addEventListener("pointercancel", () => endDrag());

    function startDrag(e) {
      if (!state.drag || state.drag.row !== li) return;
      try { li.setPointerCapture(pointerId); } catch { /* tidak didukung */ }
      li.classList.add("dragging");
      if (navigator.vibrate) navigator.vibrate(12);
    }

    function endDrag() {
      clearTimeout(timer);
      cleanupMove();
      clearDragIndicators();
      li.classList.remove("dragging");
      const d = state.drag;
      state.drag = null;
      if (!d || d.to === null || d.to === d.from) return;
      const to = Math.max(0, Math.min(state.tracks.length - 1, d.to));
      if (to === d.from) return;
      const [movedTrack] = state.tracks.splice(d.from, 1);
      state.tracks.splice(to, 0, movedTrack);
      if (state.index === d.from) state.index = to;
      else if (d.from < state.index && state.index <= to) state.index -= 1;
      else if (to <= state.index && state.index < d.from) state.index += 1;
      state.justDragged = true;
      render();
    }
  }

  function resetPlayerUI() {
    el.title.textContent = "Belum ada lagu";
    el.sub.textContent = "Buka file audio atau seret ke jendela ini";
    el.art.classList.remove("playing");
    el.cur.textContent = "0:00";
    el.dur.textContent = "0:00";
    el.seek.value = 0;
    el.seek.style.setProperty("--fill", "0%");
    setPlayIcon(false);
  }

  function clearAll() {
    audio.pause();
    state.tracks.forEach((t) => { if (t.url && t.url.indexOf("blob:") === 0) URL.revokeObjectURL(t.url); });
    state.tracks = [];
    state.index = -1;
    render();
    resetPlayerUI();
  }

  function removeTrack(i) {
    const t = state.tracks[i];
    if (!t) return;
    if (!window.confirm(`Hapus "${t.name}" dari daftar putar?`)) return;
    if (t.url && t.url.indexOf("blob:") === 0) URL.revokeObjectURL(t.url);
    audio.pause();
    state.tracks.splice(i, 1);
    if (!state.tracks.length) {
      state.index = -1;
      render();
      resetPlayerUI();
    } else if (i < state.index) {
      state.index--;
      render();
    } else if (i === state.index) {
      state.index = Math.min(state.index, state.tracks.length - 1);
      playAt(state.index);
    } else {
      render();
    }
  }

  /* ---------- playback ---------- */
  function playAt(i) {
    if (i < 0 || i >= state.tracks.length) return;
    state.index = i;
    const t = state.tracks[i];
    audio.src = t.url;
    audio.play().catch(() => {});
    el.title.textContent = t.name;
    el.sub.textContent = `${t.full} · diputar lokal`;
    setArt(i);
    render();
  }

  function togglePlay() {
    if (state.index === -1) {
      if (state.tracks.length) playAt(0);
      return;
    }
    if (audio.paused) audio.play().catch(() => {});
    else audio.pause();
  }

  function next(auto = false) {
    if (!state.tracks.length) return;
    if (state.shuffle && state.tracks.length > 1) {
      let n;
      do { n = Math.floor(Math.random() * state.tracks.length); } while (n === state.index);
      playAt(n);
      return;
    }
    if (state.index + 1 < state.tracks.length) playAt(state.index + 1);
    else if (state.repeat === 1) playAt(0);
    else if (!auto) playAt(0);
    else audio.pause();
  }

  function prev() {
    if (!state.tracks.length) return;
    if (audio.currentTime > 4) { audio.currentTime = 0; return; }
    playAt(state.index > 0 ? state.index - 1 : state.tracks.length - 1);
  }

  function setPlayIcon(playing) {
    el.iconPlay.hidden = playing;
    el.iconPause.hidden = !playing;
    el.art.classList.toggle("playing", playing);
  }

  /* ---------- events: audio ---------- */
  audio.addEventListener("play", () => setPlayIcon(true));
  audio.addEventListener("pause", () => setPlayIcon(false));
  audio.addEventListener("loadedmetadata", () => {
    el.dur.textContent = fmt(audio.duration);
    if (state.tracks[state.index]) state.tracks[state.index].duration = audio.duration || 0;
    render();
  });
  audio.addEventListener("timeupdate", () => {
    if (!isFinite(audio.duration) || audio.duration === 0) return;
    const pct = (audio.currentTime / audio.duration) * 100;
    el.seek.value = Math.round(pct * 10);
    el.seek.style.setProperty("--fill", pct + "%");
    el.cur.textContent = fmt(audio.currentTime);
  });
  audio.addEventListener("ended", () => {
    if (state.repeat === 2) { audio.currentTime = 0; audio.play().catch(() => {}); return; }
    next(true);
  });

  /* ---------- controls ---------- */
  el.play.addEventListener("click", togglePlay);
  el.next.addEventListener("click", () => next());
  el.prev.addEventListener("click", prev);

  el.shuffle.addEventListener("click", () => {
    state.shuffle = !state.shuffle;
    el.shuffle.classList.toggle("on", state.shuffle);
  });

  el.repeat.addEventListener("click", () => {
    state.repeat = (state.repeat + 1) % 3;
    el.repeat.classList.toggle("on", state.repeat > 0);
    el.repeatBadge.hidden = state.repeat !== 2;
    el.repeat.title = ["Ulangi: mati (R)", "Ulangi: semua (R)", "Ulangi: satu (R)"][state.repeat];
  });

  el.seek.addEventListener("input", () => {
    if (!isFinite(audio.duration)) return;
    audio.currentTime = (el.seek.value / 1000) * audio.duration;
  });

  el.volume.addEventListener("input", () => {
    audio.volume = el.volume.value / 100;
    audio.muted = false;
    el.iconVol.hidden = audio.volume === 0;
    el.iconMute.hidden = audio.volume !== 0;
    if (audio.volume > 0) state.lastVolume = audio.volume;
    el.volume.style.setProperty("--fill", el.volume.value + "%");
  });

  el.mute.addEventListener("click", () => {
    if (audio.volume > 0) { state.lastVolume = audio.volume; audio.volume = 0; }
    else audio.volume = state.lastVolume || 0.8;
    el.volume.value = Math.round(audio.volume * 100);
    el.iconVol.hidden = audio.volume === 0;
    el.iconMute.hidden = audio.volume !== 0;
    el.volume.style.setProperty("--fill", el.volume.value + "%");
  });

  /* ---------- file picking ---------- */
  const native = typeof window.LumenNative !== "undefined";
  if (native) el.btnFolder.style.display = "none";
  el.btnFiles.addEventListener("click", () => {
    if (native) { try { LumenNative.pickAudio(); } catch (e) { /* noop */ } return; }
    el.fileInput.click();
  });
  el.btnFolder.addEventListener("click", () => el.folderInput.click());
  el.fileInput.addEventListener("change", () => { addFiles(el.fileInput.files); el.fileInput.value = ""; });
  el.folderInput.addEventListener("change", () => { addFiles(el.folderInput.files); el.folderInput.value = ""; });
  el.btnClear.addEventListener("click", () => {
    if (!state.tracks.length) return;
    if (!window.confirm(`Kosongkan ${state.tracks.length} lagu dari daftar putar?`)) return;
    if (native) { try { LumenNative.clearCache(); } catch (e) { /* noop */ } }
    clearAll();
  });

  /* Android WebView bridge: lagu dipilih lewat pemilih file sistem, lalu dikirim ke sini */
  window.lumenOnPicked = (arr) => {
    if (!Array.isArray(arr) || !arr.length) return;
    arr.forEach((f) => state.tracks.push({
      name: f.name || "Lagu",
      full: f.name || "Lagu",
      url: "file://" + f.path,
      file: null,
      duration: (f.durationMs || 0) / 1000,
    }));
    render();
    if (state.index === -1 && state.tracks.length) playAt(0);
  };

  /* ---------- drag & drop ---------- */
  let dragDepth = 0;
  window.addEventListener("dragenter", (e) => {
    e.preventDefault(); dragDepth++;
    el.overlay.classList.add("show");
  });
  window.addEventListener("dragover", (e) => e.preventDefault());
  window.addEventListener("dragleave", (e) => {
    e.preventDefault(); dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) el.overlay.classList.remove("show");
  });
  window.addEventListener("drop", (e) => {
    e.preventDefault(); dragDepth = 0;
    el.overlay.classList.remove("show");
    if (e.dataTransfer?.files?.length) addFiles(e.dataTransfer.files);
  });

  /* ---------- keyboard ---------- */
  window.addEventListener("keydown", (e) => {
    if (["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) return;
    switch (e.code) {
      case "Space": e.preventDefault(); togglePlay(); break;
      case "ArrowRight": next(); break;
      case "ArrowLeft": prev(); break;
      case "KeyS": el.shuffle.click(); break;
      case "KeyR": el.repeat.click(); break;
      case "KeyM": el.mute.click(); break;
    }
  });

  /* init */
  audio.volume = el.volume.value / 100;
  el.volume.style.setProperty("--fill", el.volume.value + "%");
})();
