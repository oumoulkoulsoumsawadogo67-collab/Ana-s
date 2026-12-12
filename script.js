
let voixAnna = null;
let animationBouche = null;

function parler() {
  const message = document.getElementById("message").value.trim();
  const statut = document.getElementById("statut");
  const bouche = document.getElementById("bouche");

  if (!message) {
    statut.textContent = "Écris un message à Anna.";
    return;
  }

  window.speechSynthesis.cancel();

  voixAnna = new SpeechSynthesisUtterance(message);
  voixAnna.lang = "fr-FR";
  voixAnna.rate = 0.9;

  voixAnna.onstart = () => {
    statut.textContent = "Anna est en train de parler ❤️";
    bouche.classList.add("parle");
    animationBouche = setInterval(() => {
      bouche.style.height =
        (8 + Math.random() * 22) + "px";
    }, 100);
  };

  voixAnna.onend = () => {
    arreter();
    statut.textContent = "Anna a terminé ❤️";
  };

  voixAnna.onerror = () => {
    arreter();
    statut.textContent = "Erreur de voix.";
  };

  window.speechSynthesis.speak(voixAnna);
}

function arreter() {
  window.speechSynthesis.cancel();

  if (animationBouche) {
    clearInterval(animationBouche);
    animationBouche = null;
  }

  const bouche = document.getElementById("bouche");
  bouche.classList.remove("parle");
  bouche.style.height = "8px";
}
