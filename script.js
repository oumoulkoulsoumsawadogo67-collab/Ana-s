function parler() {
    const message = document.getElementById("message").value;

    if (message.trim() === "") {
        alert("Écris d'abord un message !");
        return;
    }

    const voix = new SpeechSynthesisUtterance(message);
    voix.lang = "fr-FR";
    voix.rate = 1;

    window.speechSynthesis.speak(voix);
}
