// =====================================================
// Configuration : tout le contenu personnalisable ici
// =====================================================
const CONFIG = {
  prenom: "[Prénom]",
  // Format : AAAA-MM-JJTHH:MM:SS
  dateAnniversaire: "2026-12-31T00:00:00",
  message: "[Ton message ici]",
  // Fichiers placés dans assets/images/
  photos: [],
  voeux: [
    // { auteur: "Nom", texte: "Message" }
  ],
};

// =====================================================
// Remplissage de la page
// =====================================================
document.getElementById("prenom").textContent = CONFIG.prenom;
document.querySelector(".message").textContent = CONFIG.message;

const date = new Date(CONFIG.dateAnniversaire);
document.getElementById("date-anniv").textContent = date.toLocaleDateString("fr-FR", {
  weekday: "long", day: "numeric", month: "long", year: "numeric",
});

const gallery = document.getElementById("gallery");
CONFIG.photos.forEach((src) => {
  const img = document.createElement("img");
  img.src = `assets/images/${src}`;
  img.alt = "Souvenir";
  img.loading = "lazy";
  gallery.appendChild(img);
});

const wishes = document.getElementById("wishes");
CONFIG.voeux.forEach(({ auteur, texte }) => {
  const card = document.createElement("div");
  card.className = "wish";
  card.innerHTML = `<p></p><strong></strong>`;
  card.querySelector("p").textContent = `« ${texte} »`;
  card.querySelector("strong").textContent = auteur;
  wishes.appendChild(card);
});

// =====================================================
// Compte à rebours
// =====================================================
function majCompteARebours() {
  const diff = Math.max(0, date - new Date());
  const s = Math.floor(diff / 1000);
  document.getElementById("cd-jours").textContent = Math.floor(s / 86400);
  document.getElementById("cd-heures").textContent = Math.floor((s % 86400) / 3600);
  document.getElementById("cd-minutes").textContent = Math.floor((s % 3600) / 60);
  document.getElementById("cd-secondes").textContent = s % 60;
}
majCompteARebours();
setInterval(majCompteARebours, 1000);
