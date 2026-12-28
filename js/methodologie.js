// Un lien vers un autre site ne force pas le téléchargement : on récupère le fichier, puis on l’enregistre
document.querySelectorAll("[data-fichier]").forEach((lien) =>
  lien.addEventListener("click", async (e) => {
    e.preventDefault();
    try {
      const reponse = await fetch(lien.href);
      if (!reponse.ok) throw new Error(reponse.status);
      const url = URL.createObjectURL(await reponse.blob());
      const a = Object.assign(document.createElement("a"), {
        href: url,
        download: lien.dataset.fichier,
      });
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      location.href = lien.href; // en cas d’échec, on ouvre le fichier
    }
  }),
);
