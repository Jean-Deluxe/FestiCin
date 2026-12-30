const navigation = document.querySelector(".site-nav");
const menuButton = document.querySelector(".site-nav__toggle");
const menu = document.querySelector("#site-menu");
const storyMenu = document.querySelector(".site-nav__item");

if (navigation && menuButton && menu && storyMenu) {
  const closeStoryMenu = () => {
    storyMenu.open = false;
  };
  const closeMenu = () => {
    closeStoryMenu();
    navigation.classList.remove("is-open");
    document.body.classList.remove("menu-open");
    menuButton.setAttribute("aria-expanded", "false");
    menuButton.setAttribute("aria-label", "Ouvrir le menu");
  };

  navigation.classList.add("is-collapsible");
  menuButton.addEventListener("click", () => {
    const isOpen = navigation.classList.toggle("is-open");
    document.body.classList.toggle("menu-open", isOpen);
    menuButton.setAttribute("aria-expanded", String(isOpen));
    menuButton.setAttribute(
      "aria-label",
      isOpen ? "Fermer le menu" : "Ouvrir le menu",
    );
    if (!isOpen) closeStoryMenu();
  });

  storyMenu.addEventListener("pointerenter", (event) => {
    if (event.pointerType === "mouse") storyMenu.open = true;
  });
  storyMenu.addEventListener("pointerleave", (event) => {
    if (
      event.pointerType === "mouse" &&
      !storyMenu.contains(document.activeElement)
    ) {
      closeStoryMenu();
    }
  });
  storyMenu.addEventListener("focusout", (event) => {
    if (
      !storyMenu.contains(event.relatedTarget) &&
      !storyMenu.matches(":hover")
    ) {
      closeStoryMenu();
    }
  });
  menu.addEventListener("click", (event) => {
    if (event.target.closest("a")) closeMenu();
  });
  document.addEventListener("click", (event) => {
    if (!navigation.contains(event.target)) closeMenu();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if (storyMenu.open) {
      closeStoryMenu();
      storyMenu.querySelector("summary").focus();
    } else if (navigation.classList.contains("is-open")) {
      closeMenu();
      menuButton.focus();
    }
  });
}
