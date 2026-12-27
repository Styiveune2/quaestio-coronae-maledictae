/* ==========================================
   PRAEVISIO
   Aperçus encyclopédiques
   ========================================== */

window.WikiPraevisio = {

    card: null,
    image: null,
    anchor: null,

    openTimer: null,
    closeTimer: null,

    requestId: 0,

    previousDescription: null,

    delay: 350,

    init() {

        if (this.card) return;

        this.card = document.createElement("aside");

        this.card.id = "praevisio";

        this.card.hidden = true;

        this.card.setAttribute(
            "aria-label",
            "Aperçu encyclopédique"
        );

        this.card.innerHTML = `

            <div class="praevisio-content">

                <img id="praevisio-image"
                     alt=""
                     hidden>

                <div class="praevisio-text">

                    <h3 id="praevisio-title"></h3>

                    <p id="praevisio-summary"></p>

                </div>

            </div>

            <a id="praevisio-link" tabindex="-1">
                Consulter l'article →
            </a>

        `;

        document.body.appendChild(this.card);

        this.image = document.getElementById(
            "praevisio-image"
        );

        this.bindEvents();

    },

    /* ======================================
       DETECTION DES LIENS
       ====================================== */

    findLink(target) {

        if (!(target instanceof Element)) return null;

        const link = target.closest("a[href]");

        if (
            !link ||
            this.card.contains(link) ||
            link.classList.contains("missing-link")
        ) return null;

        const url = new URL(link.href);

        const articleURL = new URL(
            "article.html",
            location.href
        );

        if (
            url.origin !== location.origin ||
            url.pathname !== articleURL.pathname
        ) return null;

        const slug = url.searchParams.get("id");

        if (
            !slug ||
            !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)
        ) return null;

        return {
            link,
            slug
        };

    },

    /* ======================================
       EVENEMENTS
       ====================================== */

    bindEvents() {

        document.addEventListener("pointerover", event => {

            if (event.pointerType === "touch") return;

            const result = this.findLink(event.target);

            if (!result) return;

            this.schedule(result.link, result.slug);

        });

        document.addEventListener("pointerout", event => {

            const result = this.findLink(event.target);

            if (!result || result.link !== this.anchor) return;

            const next = event.relatedTarget;

            if (
                next instanceof Node &&
                (
                    result.link.contains(next) ||
                    this.card.contains(next)
                )
            ) return;

            this.scheduleClose();

        });

        this.card.addEventListener("pointerenter", () => {

            clearTimeout(this.closeTimer);

        });

        this.card.addEventListener("pointerleave", event => {

            if (
                event.relatedTarget instanceof Node &&
                this.anchor?.contains(event.relatedTarget)
            ) return;

            this.scheduleClose();

        });

        /* Accessibilité au clavier */

        document.addEventListener("focusin", event => {

            const result = this.findLink(event.target);

            if (
                result &&
                result.link.matches(":focus-visible")
            ) {

                this.schedule(result.link, result.slug);

            }

        });

        document.addEventListener("focusout", event => {

            if (
                event.target === this.anchor ||
                this.card.contains(event.target)
            ) {

                this.scheduleClose();

            }

        });

        document.addEventListener("keydown", event => {

            if (event.key === "Escape") {

                this.close();

            }

        });

        window.addEventListener("scroll", () => {

            this.close();

        }, {
            passive: true
        });

        window.addEventListener("resize", () => {

            this.close();

        });

        window.addEventListener("pagehide", () => {

            this.close();

        });

        /* Fermer lors d'un changement de session */

        WikiDB.auth.onAuthStateChange(event => {

            if (
                event === "SIGNED_OUT" ||
                event === "SIGNED_IN" ||
                event === "USER_UPDATED"
            ) {

                this.close();

            }

        });

    },

    /* ======================================
       TEMPORISATION
       ====================================== */

    schedule(link, slug) {

        clearTimeout(this.closeTimer);

        if (this.anchor === link) return;

        this.close();

        this.anchor = link;

        this.previousDescription =
            link.getAttribute("aria-describedby");

        const request = ++this.requestId;

        this.openTimer = setTimeout(() => {

            this.show(slug, request);

        }, this.delay);

    },

    scheduleClose() {

        clearTimeout(this.closeTimer);

        this.closeTimer = setTimeout(() => {

            this.close();

        }, 250);

    },

    /* ======================================
       EXTRACTION DU RESUME
       ====================================== */

    getSummary(content) {

        const tokens = marked.lexer(
            content || "",
            { gfm: true }
        );

        for (const token of tokens) {

            if (token.type !== "paragraph") continue;

            let text = token.text || "";

            /* Retirer les médias et galeries */

            text = text.replace(
                /\[\[(?:Media|Gallery):[^\[\]]+\]\]/gi,
                ""
            );

            /* Convertir les liens encyclopédiques */

            text = text.replace(
                /\[\[([^\[\]]+)\]\]/g,
                (match, value) => {

                    const parts = value.split("|");

                    return parts[1] || parts[0];

                }
            );

            const fragment = DOMPurify.sanitize(

                marked.parseInline(text),

                {
                    ALLOWED_TAGS: [],
                    ALLOWED_ATTR: [],
                    RETURN_DOM_FRAGMENT: true
                }

            );

            text = fragment.textContent
                .replace(/\s+/g, " ")
                .trim();

            if (!text) continue;

            if (text.length > 300) {

                text = text.slice(0, 300);

                const lastSpace = text.lastIndexOf(" ");

                if (lastSpace > 250) {

                    text = text.slice(0, lastSpace);

                }

                text += "…";

            }

            return text;

        }

        return "Aucune introduction disponible.";

    },

    /* ======================================
       AFFICHAGE
       ====================================== */

    async show(slug, request) {

        try {

            const article =
                await WikiRepository.getArticle(slug);

            if (
                request !== this.requestId ||
                !this.anchor?.isConnected
            ) return;

            /* Pas d'aperçu pour les articles inaccessibles
               ou non publiés */

            if (
                !article ||
                article.status !== "published"
            ) {

                this.close();

                return;

            }

            document.getElementById(
                "praevisio-title"
            ).textContent = article.title;

            document.getElementById(
                "praevisio-summary"
            ).textContent = this.getSummary(
                article.content
            );

            document.getElementById(
                "praevisio-link"
            ).href =
                "article.html?id=" +
                encodeURIComponent(article.slug);

            this.anchor.setAttribute(

                "aria-describedby",

                [
                    this.previousDescription,
                    "praevisio-summary"
                ].filter(Boolean).join(" ")

            );

            this.card.hidden = false;

            this.position();

            /* Illustration de l'infobox */

            const reference = article.infobox?.image;

            if (
                typeof reference === "string" &&
                /^media:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(reference)
            ) {

                try {

                    await WikiMedia.mount(
                        this.image,
                        reference.slice(6)
                    );

                    if (request === this.requestId) {

                        this.position();

                    }

                } catch {

                    // Aperçu textuel si l'image
                    // est inaccessible.

                }

            }

        } catch (error) {

            if (request !== this.requestId) return;

            console.warn("PRAEVISIO :", error);

            this.close();

        }

    },

    /* ======================================
       POSITIONNEMENT
       ====================================== */

    position() {

        if (!this.anchor || this.card.hidden) return;

        const link = this.anchor.getBoundingClientRect();

        const card = this.card.getBoundingClientRect();

        const margin = 12;

        let left = link.left;

        let top = link.bottom + 8;

        /* Eviter le débordement à droite */

        left = Math.max(
            margin,
            Math.min(
                left,
                window.innerWidth - card.width - margin
            )
        );

        /* Afficher au-dessus si nécessaire */

        if (
            top + card.height >
            window.innerHeight - margin
        ) {

            top = link.top - card.height - 8;

        }

        top = Math.max(margin, top);

        this.card.style.left = left + "px";

        this.card.style.top = top + "px";

    },

    /* ======================================
       FERMETURE ET NETTOYAGE
       ====================================== */

    close() {

        clearTimeout(this.openTimer);

        clearTimeout(this.closeTimer);

        this.requestId++;

        if (this.anchor) {

            if (this.previousDescription === null) {

                this.anchor.removeAttribute(
                    "aria-describedby"
                );

            } else {

                this.anchor.setAttribute(
                    "aria-describedby",
                    this.previousDescription
                );

            }

        }

        this.anchor = null;

        this.previousDescription = null;

        if (!this.card) return;

        this.card.hidden = true;

        WikiMedia.release(this.image);

        this.image.alt = "";

        document.getElementById(
            "praevisio-title"
        ).textContent = "";

        document.getElementById(
            "praevisio-summary"
        ).textContent = "";

        document.getElementById(
            "praevisio-link"
        ).removeAttribute("href");

    }

};

document.addEventListener("DOMContentLoaded", () => {

    WikiPraevisio.init();

});