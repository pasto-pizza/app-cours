const DB_NAME = "appCoursDB";
const DB_VERSION = 1;
let db;
let currentSubject = null;

// Enregistrement du Service Worker (hors ligne)
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js");
}

// Ouverture de la base locale IndexedDB
const request = indexedDB.open(DB_NAME, DB_VERSION);
request.onupgradeneeded = (e) => {
  const database = e.target.result;
  if (!database.objectStoreNames.contains("subjects")) {
    database.createObjectStore("subjects", { keyPath: "name" });
  }
  if (!database.objectStoreNames.contains("pages")) {
    const store = database.createObjectStore("pages", { keyPath: "id", autoIncrement: true });
    store.createIndex("subject", "subject", { unique: false });
  }
};
request.onsuccess = (e) => {
  db = e.target.result;
  loadSubjects();
};

const viewSubjects = document.getElementById("view-subjects");
const viewPages = document.getElementById("view-pages");
const subjectsList = document.getElementById("subjects-list");
const pagesList = document.getElementById("pages-list");
const currentSubjectTitle = document.getElementById("current-subject-title");
const viewer = document.getElementById("viewer");
const viewerContent = document.getElementById("viewer-content");

// Ajouter une matière
document.getElementById("btn-add-subject").addEventListener("click", () => {
  const name = prompt("Nom de la matière (ex: Maths, Méca, Élec) :");
  if (!name || !name.trim()) return;
  const tx = db.transaction("subjects", "readwrite");
  tx.objectStore("subjects").put({ name: name.trim() });
  tx.oncomplete = loadSubjects;
});

// Afficher les matières
function loadSubjects() {
  subjectsList.innerHTML = "";
  const tx = db.transaction("subjects", "readonly");
  const req = tx.objectStore("subjects").getAll();
  req.onsuccess = () => {
    const subjects = req.result;
    if (subjects.length === 0) {
      subjectsList.innerHTML = "<p>Aucune matière. Clique sur « + Matière » pour commencer.</p>";
      return;
    }
    subjects.forEach((s) => {
      const card = document.createElement("div");
      card.className = "card";
      card.innerHTML = `<strong>${s.name}</strong><span>Ouvrir le dossier</span>`;
      card.onclick = () => openSubject(s.name);
      subjectsList.appendChild(card);
    });
  };
}

// Ouvrir une matière
function openSubject(name) {
  currentSubject = name;
  currentSubjectTitle.textContent = name;
  viewSubjects.classList.add("hidden");
  viewPages.classList.remove("hidden");
  loadPages(name);
}

// Retour aux matières
document.getElementById("btn-back").addEventListener("click", () => {
  viewPages.classList.add("hidden");
  viewSubjects.classList.remove("hidden");
  currentSubject = null;
});

// Ajouter une photo / PDF
document.getElementById("file-input").addEventListener("change", (e) => {
  const files = Array.from(e.target.files);
  if (!files.length || !currentSubject) return;

  files.forEach((file) => {
    const reader = new FileReader();
    reader.onload = () => {
      const tx = db.transaction("pages", "readwrite");
      tx.objectStore("pages").add({
        subject: currentSubject,
        name: file.name,
        type: file.type,
        data: reader.result,
        date: new Date().toISOString()
      });
      tx.oncomplete = () => loadPages(currentSubject);
    };
    reader.readAsDataURL(file);
  });
  e.target.value = "";
});

// Afficher les pages d'une matière
function loadPages(subject) {
  pagesList.innerHTML = "";
  const tx = db.transaction("pages", "readonly");
  const index = tx.objectStore("pages").index("subject");
  const req = index.getAll(subject);
  req.onsuccess = () => {
    const pages = req.result;
    if (pages.length === 0) {
      pagesList.innerHTML = "<p>Aucune page pour l'instant.</p>";
      return;
    }
    pages.forEach((p) => {
      const item = document.createElement("div");
      item.className = "page-item";

      if (p.type === "application/pdf") {
        const pdfBox = document.createElement("div");
        pdfBox.className = "pdf-box";
        pdfBox.textContent = "📄 PDF";
        pdfBox.onclick = () => openViewer(p);
        item.appendChild(pdfBox);
      } else {
        const img = document.createElement("img");
        img.src = p.data;
        img.onclick = () => openViewer(p);
        item.appendChild(img);
      }

      const name = document.createElement("div");
      name.className = "page-name";
      name.textContent = p.name;
      item.appendChild(name);

      const del = document.createElement("button");
      del.className = "delete-btn";
      del.textContent = "Supprimer";
      del.onclick = () => {
        const dtx = db.transaction("pages", "readwrite");
        dtx.objectStore("pages").delete(p.id);
        dtx.oncomplete = () => loadPages(currentSubject);
      };
      item.appendChild(del);

      pagesList.appendChild(item);
    });
  };
}

// Visionneuse plein écran
function openViewer(page) {
  viewerContent.innerHTML = "";
  if (page.type === "application/pdf") {
    const iframe = document.createElement("iframe");
    iframe.src = page.data;
    viewerContent.appendChild(iframe);
  } else {
    const img = document.createElement("img");
    img.src = page.data;
    viewerContent.appendChild(img);
  }
  viewer.classList.remove("hidden");
}

document.getElementById("btn-close-viewer").addEventListener("click", () => {
  viewer.classList.add("hidden");
});