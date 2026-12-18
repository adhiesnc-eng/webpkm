import { simpanKeFirebaseDanSheets } from "./storage.js";

let jadwalCache = [];

document.addEventListener("DOMContentLoaded", () => {
  // 1. Daftarkan Service Worker PWA & auto-reload saat versi baru aktif
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./service-worker.js").catch(() => {});
    });

    let refreshing = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (!refreshing) {
        refreshing = true;
        window.location.reload();
      }
    });
  }

  // 2. Menu mobile & tautan aktif
  const toggleBtn = document.getElementById("navToggle");
  const navMenu = document.getElementById("mainNav");
  if (toggleBtn && navMenu) {
    toggleBtn.addEventListener("click", () => navMenu.classList.toggle("open"));
  }

  const currentPage = window.location.pathname.split("/").pop() || "index.html";
  document.querySelectorAll("#mainNav a").forEach((link) => {
    if (link.getAttribute("href") === currentPage) link.classList.add("active");
  });

  // 3. Tombol Cetak / PDF
  const printBtn = document.getElementById("btnPrint");
  if (printBtn) {
    printBtn.addEventListener("click", () => window.print());
  }

  // 4. Status Buka/Tutup Real-Time WITA
  renderStatusLayananWita();

  // 5. Tombol Salin Kontak Darurat & Toast
  initCopyButtons();

  // 6. Tombol Back to Top & Scroll Reveal
  initBackToTop();
  initScrollReveal();

  // 7. Muat Data JSON
  loadJadwalPuskesmas();
  loadNakesPuskesmas();

  // 8. Filter Edukasi
  initFilterEdukasi();

  // 9. Kartu Kepuasan SKM + Form Submit
  initSkmForm();

  // 10. Form Pengaduan Submit
  initPengaduanForm();
});

function renderStatusLayananWita() {
  const els = document.querySelectorAll(".js-status-wita");
  if (!els.length) return;

  const witaStr = new Date().toLocaleString("en-US", { timeZone: "Asia/Makassar" });
  const nowWita = new Date(witaStr);
  const day = nowWita.getDay(); // 0=Min, 1=Sen ... 6=Sab
  const mins = nowWita.getHours() * 60 + nowWita.getMinutes();

  let poliBuka = false;
  if (day >= 1 && day <= 4) poliBuka = mins >= 480 && mins <= 840; // 08.00 - 14.00
  else if (day === 5) poliBuka = mins >= 480 && mins <= 690; // 08.00 - 11.30
  else if (day === 6) poliBuka = mins >= 480 && mins <= 780; // 08.00 - 13.00

  els.forEach((el) => {
    if (poliBuka) {
      el.className = "status-pill status-open js-status-wita";
      el.textContent = "Poli Buka Sekarang (WITA)";
    } else {
      el.className = "status-pill status-ugd js-status-wita";
      el.textContent = "Poli Tutup — UGD & Persalinan Siaga 24 Jam";
    }
  });
}

function initCopyButtons() {
  document.querySelectorAll("[data-copy]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const val = btn.getAttribute("data-copy");
      try {
        await navigator.clipboard.writeText(val);
        showToast(`Nomor tersalin: ${val}`);
      } catch (_) {
        showToast(`Kontak: ${val}`);
      }
    });
  });
}

function showToast(msg) {
  let toast = document.getElementById("appToast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "appToast";
    toast.className = "toast";
    document.body.appendChild(toast);
  }
  toast.textContent = msg;
  toast.classList.add("show");
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => toast.classList.remove("show"), 2200);
}

function initBackToTop() {
  const btn = document.createElement("button");
  btn.className = "back-to-top no-print";
  btn.setAttribute("aria-label", "Kembali ke atas");
  btn.innerHTML = "&#8593;";
  document.body.appendChild(btn);

  window.addEventListener("scroll", () => {
    btn.classList.toggle("show", window.scrollY > 320);
  });
  btn.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
}

function initScrollReveal() {
  const targets = document.querySelectorAll(".card, .table-wrap, .section");
  targets.forEach((el) => el.classList.add("reveal"));

  if (!("IntersectionObserver" in window)) {
    targets.forEach((el) => el.classList.add("visible"));
    return;
  }

  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
          io.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.08 }
  );
  targets.forEach((el) => io.observe(el));
}

function initFilterEdukasi() {
  const chips = document.querySelectorAll("[data-edu-filter]");
  const cards = document.querySelectorAll("[data-edu-cat]");
  if (!chips.length || !cards.length) return;

  chips.forEach((chip) => {
    chip.addEventListener("click", () => {
      chips.forEach((c) => c.classList.remove("active"));
      chip.classList.add("active");
      const filter = chip.getAttribute("data-edu-filter");
      cards.forEach((card) => {
        const match = filter === "all" || card.getAttribute("data-edu-cat") === filter;
        card.style.display = match ? "" : "none";
      });
    });
  });
}

function initSkmForm() {
  const skmForm = document.getElementById("skmForm");
  if (!skmForm) return;

  const nilaiSelect = document.getElementById("skmNilai");
  const ratingCards = document.querySelectorAll(".rating-card");

  ratingCards.forEach((card) => {
    card.addEventListener("click", () => {
      const val = card.getAttribute("data-nilai");
      ratingCards.forEach((c) => c.classList.remove("selected"));
      card.classList.add("selected");
      if (nilaiSelect) nilaiSelect.value = val;
    });
  });

  if (nilaiSelect) {
    nilaiSelect.addEventListener("change", () => {
      ratingCards.forEach((c) => {
        c.classList.toggle("selected", c.getAttribute("data-nilai") === nilaiSelect.value);
      });
    });
  }

  skmForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const submitBtn = skmForm.querySelector('button[type="submit"]');
    const poli = document.getElementById("skmPoli").value;
    const nilai = nilaiSelect.value;
    const saranEl = document.getElementById("skmSaran");
    const saran = saranEl ? (saranEl.value.trim().slice(0, 600) || "-") : "-";

    setButtonLoading(submitBtn, true, "Mengirim...");
    const hasil = await simpanKeFirebaseDanSheets("skm", { poli, nilai, saran });

    const statusBox = document.getElementById("skmStatus");
    statusBox.className = "alert alert-success";
    statusBox.style.display = "block";
    statusBox.innerHTML = `
      <strong>Terima kasih atas penilaian Anda!</strong><br>
      Unit Layanan: <b>${escapeHtml(poli)}</b> | Penilaian: <b>${escapeHtml(nilai)}</b><br>
      Status penyimpanan: ${formatStatusPenyimpanan(hasil)}.
    `;

    skmForm.reset();
    ratingCards.forEach((c) => c.classList.remove("selected"));
    setButtonLoading(submitBtn, false, "Kirim Penilaian");
  });
}

function initPengaduanForm() {
  const aduanForm = document.getElementById("aduanForm");
  if (!aduanForm) return;

  aduanForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const submitBtn = aduanForm.querySelector('button[type="submit"]');
    const nama = document.getElementById("aduanNama").value.trim().slice(0, 80) || "Anonim";
    const kategori = document.getElementById("aduanKategori").value;
    const isi = document.getElementById("aduanIsi").value.trim().slice(0, 1200);

    setButtonLoading(submitBtn, true, "Mengirim...");
    const hasil = await simpanKeFirebaseDanSheets("pengaduan", { nama, kategori, isi });

    const statusBox = document.getElementById("aduanStatus");
    statusBox.className = "alert alert-success";
    statusBox.style.display = "block";
    statusBox.innerHTML = `
      <strong>Laporan / saran Anda telah dikirim.</strong><br>
      Kategori: <b>${escapeHtml(kategori)}</b><br>
      Status penyimpanan: ${formatStatusPenyimpanan(hasil)}.
    `;

    aduanForm.reset();
    setButtonLoading(submitBtn, false, "Kirim Pengaduan / Saran");
  });
}

function setButtonLoading(btn, isLoading, text) {
  if (!btn) return;
  btn.disabled = isLoading;
  btn.textContent = text;
}

function formatStatusPenyimpanan(hasil) {
  const bagian = [];
  if (hasil.sheetsSent) bagian.push("Google Sheets & Notifikasi");
  if (hasil.firebaseSaved) bagian.push(`Firebase (ID: ${escapeHtml(hasil.firebaseId)})`);
  return bagian.length > 0 ? bagian.join(" + ") : "Terkirim";
}

async function loadJadwalPuskesmas() {
  const heroList = document.getElementById("heroJamList");
  const tableBody = document.getElementById("jadwalTableBody");
  const updatedEl = document.getElementById("jadwalUpdatedAt");
  if (!heroList && !tableBody) return;

  try {
    const res = await fetch("data/jadwal.json", { cache: "no-store" });
    if (!res.ok) throw new Error("Gagal memuat jadwal.json");
    const data = await res.json();

    if (heroList && Array.isArray(data.jam_operasional_ringkas)) {
      heroList.innerHTML = data.jam_operasional_ringkas
        .map((item) => `<li><span>${escapeHtml(item.hari)}</span><strong>${escapeHtml(item.jam)}</strong></li>`)
        .join("");
    }

    if (tableBody && Array.isArray(data.jadwal_layanan)) {
      jadwalCache = data.jadwal_layanan;
      renderJadwalRows(tableBody, jadwalCache);
      initFilterJadwal(tableBody);
    }

    if (updatedEl && data.terakhir_diperbarui) {
      updatedEl.textContent = `Terakhir diperbarui: ${data.terakhir_diperbarui} (${data.zona_waktu || "WITA"})`;
    }
  } catch (_) {
    // Tetap gunakan isi bawaan HTML bila offline/file://
  }
}

function renderJadwalRows(tbody, list) {
  if (!list.length) {
    tbody.innerHTML = `<tr><td colspan="4" style="text-align:center;color:#64748b;">Tidak ada unit yang cocok dengan pencarian.</td></tr>`;
    return;
  }
  tbody.innerHTML = list
    .map(
      (row) => `
      <tr>
        <td><strong>${escapeHtml(row.unit)}</strong></td>
        <td>${escapeHtml(row.hari)}</td>
        <td>${escapeHtml(row.jam)}</td>
        <td>${escapeHtml(row.keterangan)}</td>
      </tr>
    `
    )
    .join("");
}

function initFilterJadwal(tbody) {
  const searchEl = document.getElementById("searchJadwal");
  const chips = document.querySelectorAll("[data-jadwal-filter]");
  let activeFilter = "all";

  const applyFilter = () => {
    const q = (searchEl ? searchEl.value : "").trim().toLowerCase();
    const filtered = jadwalCache.filter((row) => {
      const catMatch = activeFilter === "all" || (row.kategori || "poli") === activeFilter;
      const textMatch =
        !q ||
        row.unit.toLowerCase().includes(q) ||
        row.keterangan.toLowerCase().includes(q) ||
        row.hari.toLowerCase().includes(q);
      return catMatch && textMatch;
    });
    renderJadwalRows(tbody, filtered);
  };

  if (searchEl) searchEl.addEventListener("input", applyFilter);
  chips.forEach((chip) => {
    chip.addEventListener("click", () => {
      chips.forEach((c) => c.classList.remove("active"));
      chip.classList.add("active");
      activeFilter = chip.getAttribute("data-jadwal-filter");
      applyFilter();
    });
  });
}

async function loadNakesPuskesmas() {
  const kapusNamaEl = document.getElementById("kapusNama");
  const kapusJabatanEl = document.getElementById("kapusJabatan");
  const kapusCatatanEl = document.getElementById("kapusCatatan");
  const nakesGridEl = document.getElementById("nakesGrid");
  const nakesUpdatedEl = document.getElementById("nakesUpdatedAt");
  if (!kapusNamaEl && !nakesGridEl) return;

  try {
    const res = await fetch("data/nakes.json", { cache: "no-store" });
    if (!res.ok) throw new Error("Gagal memuat nakes.json");
    const data = await res.json();

    if (data.kepala_puskesmas) {
      if (kapusNamaEl && data.kepala_puskesmas.nama) kapusNamaEl.textContent = data.kepala_puskesmas.nama;
      if (kapusJabatanEl) {
        kapusJabatanEl.textContent = `${data.kepala_puskesmas.jabatan || "Kepala UPTD Puskesmas Sampanahan"} — ${data.kepala_puskesmas.instansi || "Dinas Kesehatan Kabupaten Kotabaru"}`;
      }
      if (kapusCatatanEl && data.kepala_puskesmas.catatan) kapusCatatanEl.textContent = data.kepala_puskesmas.catatan;
    }

    if (nakesGridEl && Array.isArray(data.kelompok_nakes)) {
      nakesGridEl.innerHTML = data.kelompok_nakes
        .map(
          (item) => `
          <div class="card">
            <span class="badge badge-soft">${escapeHtml(item.profesi)}</span>
            <h3>${escapeHtml(item.profesi)}</h3>
            <p>${escapeHtml(item.peran)}</p>
          </div>
        `
        )
        .join("");
    }

    if (nakesUpdatedEl && data.terakhir_diperbarui) {
      nakesUpdatedEl.textContent = `Terakhir diperbarui: ${data.terakhir_diperbarui}. Informasi disusun berdasarkan kelompok profesi/unit pelayanan.`;
    }
  } catch (_) {
    // Fallback bawaan HTML
  }
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (m) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[m]));
}
