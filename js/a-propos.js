document.querySelectorAll(".cadre img").forEach((image) => {
  if (image.complete && !image.naturalWidth) {
    image.remove();
    return;
  }
  image.addEventListener("error", () => image.remove(), { once: true });
});
