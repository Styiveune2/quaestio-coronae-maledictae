/* ==========================================
   LVMEN
   Visionneuse encyclopédique
   ========================================== */

window.WikiLumen = {

    dialog: null,
    image: null,
    caption: null,
    source: null,

    init() {

        if (this.dialog) return;

        this.dialog = document.createElement("dialog");

        this.dialog.id = "lumen-dialog";

        this.dialog.setAttribute(
            "aria-label",
            "Visionneuse d'illustrations"
        );

        this.dialog.innerHTML = `

            <div class="lumen-header">

                <span class="lumen-title">
                    LVMEN · MEDIATHECA
                </span>

                <button type="button"
                        id="lumen-close"
                        aria-label="Fermer"
                        autofocus>
                    ×
                </button>

            </div>

            <figure class="lumen-figure">

                <img id="lumen-image" alt="">

                <figcaption id="lumen-caption">
                </figcaption>

            </figure>
<nav class="lumen-navigation" hidden>

    <button type="button"
            id="lumen-previous"
            aria-label="Illustration précédente">
        ←
    </button>

    <span id="lumen-counter"
          aria-live="polite"></span>

    <button type="button"
            id="lumen-next"
            aria-label="Illustration suivante">
        →
    </button>

</nav>
        `;

        document.body.appendChild(this.dialog);

        this.image =
            document.getElementById("lumen-image");

        this.caption =
            document.getElementById("lumen-caption");

        document.getElementById("lumen-close")
            .addEventListener("click", () => {

                this.close();

            });

        this.dialog.addEventListener("click", event => {

            if (event.target === this.dialog) {

                this.close();

            }

        });

        this.dialog.addEventListener("cancel", event => {

            event.preventDefault();

            this.close();

        });

        this.dialog.addEventListener("close", () => {

            if (!this.dialog.open) {

                this.close();

            }
        this.updateNavigation();

        });

        document.getElementById("lumen-previous")
    .addEventListener("click", () => {

        this.navigate(-1);

    });

document.getElementById("lumen-next")
    .addEventListener("click", () => {

        this.navigate(1);

    });

this.dialog.addEventListener("keydown", event => {

    if (event.key === "ArrowLeft") {

        event.preventDefault();

        this.navigate(-1);

    }

    if (event.key === "ArrowRight") {

        event.preventDefault();

        this.navigate(1);

    }

});
        document.addEventListener("click", event => {

            const img = event.target.closest(
                "img.lumen-enabled"
            );

            if (!img) return;

            event.preventDefault();

            this.open(img);

        });

        document.addEventListener("keydown", event => {

            if (
                event.key !== "Enter" &&
                event.key !== " "
            ) return;

            if (!event.target.matches(
                "img.lumen-enabled"
            )) return;

            event.preventDefault();

            this.open(event.target);

        });

    },

    /* ======================================
       ACTIVATION DES ILLUSTRATIONS
       ====================================== */

    prepare(img) {

        if (!img.closest(
            "#article-body, .infobox-image"
        )) return;

        img.classList.add("lumen-enabled");

        img.tabIndex = 0;

        img.setAttribute("role", "button");

        img.setAttribute(
            "aria-label",
            "Agrandir : " + (img.alt || "Illustration")
        );
        
        if (this.dialog?.open) {

        this.updateNavigation();

        }

    },

    /* ======================================
       OUVERTURE
       ====================================== */

    open(img) {

        const media = WikiMedia.images.get(img);

        if (!media?.url || img.hidden) return;

        this.init();

        this.source = img;

        const container = img.closest(
            "[data-wiki-media], .infobox-image"
        );

        const caption = container?.querySelector(
            ".wiki-media-caption, figcaption"
        );

        this.image.src = media.url;

        this.image.alt = img.alt || "";

        this.caption.textContent =
            caption?.textContent.trim() ||
            img.alt ||
            "";

        this.caption.hidden =
            !this.caption.textContent;

        if (!this.dialog.open) {

            this.dialog.showModal();

        }
        this.updateNavigation();
    },

    /* ======================================
       FERMETURE
       ====================================== */

       /* ======================================
   PINACOTHECA — NAVIGATION
   ====================================== */

getGalleryImages() {

    const gallery =
        this.source?.closest(".wiki-gallery");

    if (!gallery) return [];

    return [...gallery.querySelectorAll(
        "img.lumen-enabled"
    )].filter(img => {

        return img.isConnected &&
            !img.closest("[hidden]") &&
            Boolean(WikiMedia.images.get(img)?.url);

    });

},

updateNavigation() {

    if (!this.dialog) return;

    const navigation = this.dialog.querySelector(
        ".lumen-navigation"
    );

    const images = this.getGalleryImages();

    const index = images.indexOf(this.source);

    navigation.hidden =
        images.length < 2 || index < 0;

    if (!navigation.hidden) {

        document.getElementById("lumen-counter")
            .textContent =
                (index + 1) + " / " + images.length;

    }

},

navigate(direction) {

    const images = this.getGalleryImages();

    if (images.length < 2) return;

    const index = images.indexOf(this.source);

    if (index < 0) return;

    const next =
        (index + direction + images.length)
        % images.length;

    this.open(images[next]);

},
    close(restoreFocus = true) {

        if (!this.dialog) return;

        const source = this.source;

        this.source = null;

        if (this.dialog.open) {

            this.dialog.close();

        }

        this.image.removeAttribute("src");

        this.image.alt = "";

        this.caption.textContent = "";

        if (
            restoreFocus &&
            source?.isConnected &&
            !source.hidden
        ) {

            source.focus({
                preventScroll: true
            });

        }

    },

    /* ======================================
       NETTOYAGE
       ====================================== */

    sourceReleased(img) {

        if (this.source === img) {

            this.close(false);

        }

        if (img.classList.contains("lumen-enabled")) {

            img.classList.remove("lumen-enabled");

            img.removeAttribute("tabindex");

            img.removeAttribute("role");

            img.removeAttribute("aria-label");

        }

    }

};

document.addEventListener("DOMContentLoaded", () => {

    WikiLumen.init();

});