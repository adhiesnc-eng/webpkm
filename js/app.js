import { simpanKeFirebaseDanSheets } from "./storage.js";

const CUSTOM_LOGO_PNG = "img/logo-puskesmas.png";

document.addEventListener("DOMContentLoaded", () => {
  // 0. Terapkan logo PNG secara otomatis ke seluruh halaman yang memuat app.js
  applyCustomLogo(CUSTOM_LOGO_PNG);

  // 1. Scroll progress bar tipis di atas layar
  initScrollProgress();

  // 2. Daftarkan Service Worker PWA & auto-reload saat versi baru aktif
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

  // 3. Toggle menu mobile
  const toggleBtn = document.getElementById("navToggle");
  const navMenu = document.getElementById("mainNav");
  if (toggleBtn && navMenu) {
    toggleBtn.addEventListener("click", () => {
      navMenu.classList.toggle("open");
    });
  }

  // 4. Tandai link navigasi aktif
  const currentPage = window.location.pathname.split("/").pop() || "index.html";
  document.querySelectorAll("#mainNav a").forEach((link) => {
    if (link.getAttribute("href") === currentPage) {
      link.classList.add("active");
    }
  });

  // 5. Tombol Cetak / Simpan PDF
  const printBtn = document.getElementById("btnPrint");
  if (printBtn) {
    printBtn.addEventListener("click", () => window.print());
  }

  // 6. Indikator Status Buka / Tutup Real-Time (WITA / UTC+8)
  updateLiveStatusWita();

  // 7. Tombol Salin Kontak Darurat + Toast Notification
  initCopyButtons();

  // 8. Tombol Bagikan Halaman ke WhatsApp
  initWhatsAppShare();

  // 9. Banner Pengumuman Layanan
  initAnnouncementBanner();

  // 10. Tombol Back to Top & Animasi Scroll Reveal Ringan
  initBackToTop();
  initScrollReveal();

  // 11. Muat data jadwal & nakes otomatis (dengan skeleton loading)
  loadJadwalPuskesmas();
  loadNakesPuskesmas();

  // 12. Filter & Pencarian pada halaman Jadwal dan Edukasi
  initJadwalFilter();
  initEdukasiFilter();

  // 13. Pilihan Kartu Emoji SKM yang sinkron dengan select #skmNilai
  initSkmRatingCards();

  // 14. Handler Form SKM
  const skmForm = document.getElementById("skmForm");
  if (skmForm) {
    skmForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const submitBtn = skmForm.querySelector('button[type="submit"]');
      const poli = document.getElementById("skmPoli").value;
      const nilai = document.getElementById("skmNilai").value;
      const saranEl = document.getElementById("skmSaran");
      const saran = saranEl ? (saranEl.value.trim().slice(0, 600) || "-") : "-";

      if (!nilai) {
        showToast("Pilih tingkat kepuasan terlebih dahulu.");
        return;
      }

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
      document.querySelectorAll(".rating-card").forEach((c) => c.classList.remove("selected"));
      setButtonLoading(submitBtn, false, "Kirim Penilaian");
    });
  }

  // 15. Handler Form Pengaduan
  const aduanForm = document.getElementById("aduanForm");
  if (aduanForm) {
    aduanForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const submitBtn = aduanForm.querySelector('button[type="submit"]');
      const nama = (document.getElementById("aduanNama").value.trim().slice(0, 80)) || "Anonim";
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
});

function applyCustomLogo(logoUrl) {
  if (!logoUrl) return;

  document.querySelectorAll(".brand img").forEach((img) => {
    img.src = logoUrl;
  });

  const iconLink = document.querySelector('link[rel="icon"]');
  if (iconLink) {
    iconLink.href = logoUrl;
    iconLink.type = "image/png";
  }

  const ogImage = document.querySelector('meta[property="og:image"]');
  if (ogImage) {
    ogImage.setAttribute("content", logoUrl);
  }
}

function initScrollProgress() {
  const bar = document.createElement("div");
  bar.className = "scroll-progress";
  bar.setAttribute("aria-hidden", "true");
  document.body.prepend(bar);

  const update = () => {
    const scrollTop = window.scrollY;
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    const pct = docHeight > 0 ? Math.min(100, Math.max(0, (scrollTop / docHeight) * 100)) : 0;
    bar.style.width = `${pct}%`;
  };

  window.addEventListener("scroll", update, { passive: true });
  update();
}

function updateLiveStatusWita() {
  const statusEls = document.querySelectorAll("[data-live-status]");
  if (statusEls.length === 0) return;

  const now = new Date();
  const witaStr = now.toLocaleString("en-US", { timeZone: "Asia/Makassar" });
  const wita = new Date(witaStr);
  const day = wita.getDay(); // 0=Min, 1=Sen, ..., 5=Jum, 6=Sab
  const mins = wita.getHours() * 60 + wita.getMinutes();

  let poliBuka = false;
  if (day >= 1 && day <= 4) {
    poliBuka = mins >= 8 * 60 && mins < 14 * 60;
  } else if (day === 5) {
    poliBuka = mins >= 8 * 60 && mins < 11 * 60 + 30;
  } else if (day === 6) {
    poliBuka = mins >= 8 * 60 && mins < 13 * 60;
  }

  statusEls.forEach((el) => {
    if (poliBuka) {
      el.className = "live-status open";
      el.innerHTML = `<span class="dot"></span> Poli Buka Sekarang &bull; UGD Siaga 24 Jam (WITA)`;
    } else {
      el.className = "live-status ugd-only";
      el.innerHTML = `<span class="dot"></span> Di Luar Jam Poli &bull; UGD &amp; Persalinan Siaga 24 Jam`;
    }
  });
}

function initCopyButtons() {
  document.querySelectorAll("[data-copy]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const value = btn.getAttribute("data-copy");
      try {
        await navigator.clipboard.writeText(value);
        showToast(`Nomor tersalin: ${value}`);
      } catch (_) {
        showToast(`Salin manual: ${value}`);
      }
    });
  });
}

function initWhatsAppShare() {
  document.querySelectorAll("[data-share-wa]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const url = window.location.href;
      const judul = document.title || "UPTD Puskesmas Sampanahan";
      const pesan = `${judul}\nInformasi layanan, jadwal poli, UGD 24 jam, SKM & pengaduan:\n${url}`;

      if (navigator.share) {
        try {
          await navigator.share({
            title: judul,
            text: "Informasi layanan, jadwal poli, UGD 24 jam, SKM & pengaduan UPTD Puskesmas Sampanahan",
            url
          });
          return;
        } catch (err) {
          if (err && err.name === "AbortError") return;
        }
      }

      const waUrl = `https://wa.me/?text=${encodeURIComponent(pesan)}`;
      window.open(waUrl, "_blank", "noopener,noreferrer");
      showToast("Membuka WhatsApp untuk membagikan tautan...");
    });
  });
}

function initAnnouncementBanner() {
  const banner = document.getElementById("infoBanner");
  const closeBtn = document.getElementById("closeBannerBtn");
  if (!banner || !closeBtn) return;

  closeBtn.addEventListener("click", () => {
    banner.style.display = "none";
  });
}

function showToast(msg) {
  let toast = document.getElementById("siteToast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "siteToast";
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
  btn.type = "button";
  btn.className = "back-to-top no-print";
  btn.setAttribute("aria-label", "Kembali ke atas");
  btn.innerHTML = "&#8593;";
  document.body.appendChild(btn);

  window.addEventListener("scroll", () => {
    btn.classList.toggle("show", window.scrollY > 320);
  }, { passive: true });

  btn.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
}

function initScrollReveal() {
  const cards = document.querySelectorAll("main .card");
  if (cards.length === 0 || !("IntersectionObserver" in window)) return;

  cards.forEach((c) => c.classList.add("reveal"));
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.08 }
  );

  cards.forEach((c) => observer.observe(c));
}

function initSkmRatingCards() {
  const selectEl = document.getElementById("skmNilai");
  const cards = document.querySelectorAll(".rating-card");
  if (!selectEl || cards.length === 0) return;

  cards.forEach((card) => {
    card.addEventListener("click", () => {
      const val = card.getAttribute("data-value");
      selectEl.value = val;
      cards.forEach((c) => c.classList.remove("selected"));
      card.classList.add("selected");
    });
  });

  selectEl.addEventListener("change", () => {
    cards.forEach((c) => {
      c.classList.toggle("selected", c.getAttribute("data-value") === selectEl.value);
    });
  });
}

function initJadwalFilter() {
  const searchInput = document.getElementById("searchJadwal");
  const filterBtns = document.querySelectorAll("[data-jadwal-filter]");
  const tableBody = document.getElementById("jadwalTableBody");
  if (!tableBody || (!searchInput && filterBtns.length === 0)) return;

  let activeFilter = "all";

  const apply = () => {
    const q = searchInput ? searchInput.value.toLowerCase().trim() : "";
    tableBody.querySelectorAll("tr").forEach((tr) => {
      const text = tr.textContent.toLowerCase();
      const is24 = text.includes("24 jam");
      const matchFilter =
        activeFilter === "all" ||
        (activeFilter === "24jam" && is24) ||
        (activeFilter === "poli" && !is24);
      const matchQuery = !q || text.includes(q);
      tr.style.display = matchFilter && matchQuery ? "" : "none";
    });
  };

  if (searchInput) searchInput.addEventListener("input", apply);
  filterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      activeFilter = btn.getAttribute("data-jadwal-filter");
      filterBtns.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      apply();
    });
  });
}

function initEdukasiFilter() {
  const filterBtns = document.querySelectorAll("[data-edukasi-filter]");
  const cards = document.querySelectorAll("#edukasiGrid [data-topic]");
  if (filterBtns.length === 0 || cards.length === 0) return;

  filterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const topic = btn.getAttribute("data-edukasi-filter");
      filterBtns.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      cards.forEach((card) => {
        const match = topic === "all" || card.getAttribute("data-topic") === topic;
        card.style.display = match ? "" : "none";
      });
    });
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

function renderJadwalSkeleton(tableBody) {
  tableBody.innerHTML = Array.from({ length: 4 }, () => `
    <tr>
      <td><div class="skeleton-line" style="width: 75%;"></div></td>
      <td><div class="skeleton-line" style="width: 65%;"></div></td>
      <td><div class="skeleton-line" style="width: 60%;"></div></td>
      <td><div class="skeleton-line" style="width: 85%;"></div></td>
    </tr>
  `).join("");
}

async function loadJadwalPuskesmas() {
  const heroList = document.getElementById("heroJamList");
  const tableBody = document.getElementById("jadwalTableBody");
  const updatedEl = document.getElementById("jadwalUpdatedAt");

  if (!heroList && !tableBody) return;

  const fallbackTableHtml = tableBody ? tableBody.innerHTML : "";
  if (tableBody) renderJadwalSkeleton(tableBody);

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
      tableBody.innerHTML = data.jadwal_layanan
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

    if (updatedEl && data.terakhir_diperbarui) {
      updatedEl.textContent = `Terakhir diperbarui: ${data.terakhir_diperbarui} (${data.zona_waktu || "WITA"})`;
    }
  } catch (_) {
    if (tableBody) tableBody.innerHTML = fallbackTableHtml;
  }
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
      if (kapusNamaEl && data.kepala_puskesmas.nama) {
        kapusNamaEl.textContent = data.kepala_puskesmas.nama;
      }
      if (kapusJabatanEl) {
        const jbt = data.kepala_puskesmas.jabatan || "Kepala UPTD Puskesmas Sampanahan";
        const inst = data.kepala_puskesmas.instansi || "Dinas Kesehatan Kabupaten Kotabaru";
        kapusJabatanEl.textContent = `${jbt} — ${inst}`;
      }
      if (kapusCatatanEl && data.kepala_puskesmas.catatan) {
        kapusCatatanEl.textContent = data.kepala_puskesmas.catatan;
      }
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
      initScrollReveal();
    }

    if (nakesUpdatedEl && data.terakhir_diperbarui) {
      nakesUpdatedEl.textContent = `Terakhir diperbarui: ${data.terakhir_diperbarui}. Informasi disusun berdasarkan kelompok profesi/unit pelayanan.`;
    }
  } catch (_) {
    // Jika dibuka tanpa web server lokal (file://), isi bawaan HTML tetap tampil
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
