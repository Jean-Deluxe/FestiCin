// Chaque page en cadre envoie sa hauteur : on ajuste le bon cadre
addEventListener("message", (e) => {
  for (const cadre of document.querySelectorAll("iframe"))
    if (cadre.contentWindow === e.source && e.data.hauteur)
      cadre.style.height = e.data.hauteur + "px";
});
