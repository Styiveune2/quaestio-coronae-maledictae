/* ==========================================
   QVAERERE
   Moteur de recherche encyclopédique
   ========================================== */

window.WikiSearch = {

    input: null,

    container: null,

    results: null,

    list: null,

    status: null,

    matches: [],

    activeIndex: -1,

    timer: null,

    requestId: 0,

    init() {

        this.input =
            document.getElementById("wiki-search");

        this.results =
            document.getElementById("wiki-search-results");

        this.list =
            document.getElementById("wiki-search-list");

        this.status =
            document.getElementById("wiki-search-status");

        if (
            !this.input ||
            !this.results ||
            !this.list ||
            !this.status
        ) return;

        this.container =
            this.input.closest(".search-container");

        this.input.setAttribute("role", "combobox");

        this.input.setAttribute(
            "aria-autocomplete",
            "list"
        );

        this.input.setAttribute(
            "aria-controls",
            "wiki-search-list"
        );

        this.input.setAttribute(
            "aria-expanded",
            "false"
        );

        this.bindEvents();

    },

    /* ======================================
       NORMALISATION
       ====================================== */

    normalize(value) {

        return String(value || "")

            .toLowerCase()

            .replace(/œ/g, "oe")

            .replace(/æ/g, "ae")

            .normalize("NFD")

            .replace(/[\u0300-\u036f]/g, "")

            .trim()

            .replace(/\s+/g, " ");

    },

    /* ======================================
       EVENEMENTS
       ====================================== */

    bindEvents() {

        this.input.addEventListener("input", () => {

            this.schedule();

        });

        this.input.addEventListener("focus", () => {

            if (this.input.value.trim()) {

                this.schedule();

            }

        });

        this.input.addEventListener("keydown", event => {

            if (event.key === "Escape") {

                event.preventDefault();

                this.close();

            }

            if (event.key === "Tab") {

                this.close();

            }

            if (
                event.key === "ArrowDown" &&
                this.matches.length
            ) {

                event.preventDefault();

                this.move(1);

            }

            if (
                event.key === "ArrowUp" &&
                this.matches.length
            ) {

                event.preventDefault();

                this.move(-1);

            }

            if (
                event.key === "Enter" &&
                this.matches.length
            ) {

                event.preventDefault();

                const index =
                    this.activeIndex >= 0

                        ? this.activeIndex

                        : 0;

                this.openArticle(
                    this.matches[index]
                );

            }

        });

        document.addEventListener(
            "pointerdown",
            event => {

                if (!this.container.contains(event.target)) {

                    this.close();

                }

            }
        );

        document.addEventListener("focusin", event => {

            if (!this.container.contains(event.target)) {

                this.close();

            }

        });

        /* Invalider les résultats au changement
           de session */

        WikiDB.auth.onAuthStateChange(event => {

            if (
                event === "SIGNED_OUT" ||
                event === "SIGNED_IN" ||
                event === "USER_UPDATED"
            ) {

                this.close();

                this.input.value = "";

            }

        });

        window.addEventListener("pagehide", () => {

            this.close();

        });

    },

    /* ======================================
       TEMPORISATION
       ====================================== */

    schedule() {

        clearTimeout(this.timer);

        const request = ++this.requestId;

        const query = this.normalize(
            this.input.value
        );

        this.matches = [];

        this.activeIndex = -1;

        this.list.replaceChildren();

        this.input.removeAttribute(
            "aria-activedescendant"
        );

        if (!query) {

            this.close();

            return;

        }

        this.results.hidden = false;

        this.input.setAttribute(
            "aria-expanded",
            "true"
        );

        this.status.textContent =
            "Recherche...";

        this.timer = setTimeout(() => {

            this.search(query, request);

        }, 200);

    },

    /* ======================================
       CHARGEMENT DES ARTICLES ACCESSIBLES
       ====================================== */

    async getArticles(request) {

        const articles = [];

        const pageSize = 100;

        let offset = 0;

        while (true) {

            const { data, error } = await WikiDB

                .from("articles")

                .select(
                    "slug,title,aliases,categories,type"
                )

                .eq("status", "published")

                .order("slug")

                .range(
                    offset,
                    offset + pageSize - 1
                );

            if (error) throw error;

            if (request !== this.requestId) {

                return null;

            }

            articles.push(...data);

            if (data.length < pageSize) break;

            offset += pageSize;

        }

        return articles;

    },

    /* ======================================
       CLASSEMENT DES RESULTATS
       ====================================== */

    score(article, query) {

        const title =
            this.normalize(article.title);

        const slug =
            this.normalize(
                article.slug.replace(/-/g, " ")
            );

        const aliases =
            (article.aliases || []).map(

                alias => this.normalize(alias)

            );

        const categories =
            (article.categories || []).map(

                category => this.normalize(category)

            );

        const searchable = [

            title,

            slug,

            ...aliases,

            ...categories,

            this.normalize(article.type)

        ].join(" ");

        const words = query.split(" ");

        if (!words.every(

            word => searchable.includes(word)

        )) return 0;

        if (title === query) return 100;

        if (aliases.includes(query)) return 95;

        if (title.startsWith(query)) return 85;

        if (title.includes(query)) return 75;

        if (slug.includes(query)) return 65;

        if (aliases.some(

            alias => alias.includes(query)

        )) return 55;

        return 30;

    },

    async search(query, request) {

        try {

            const articles =
                await this.getArticles(request);

            if (
                !articles ||
                request !== this.requestId
            ) return;

            const matches = articles

                .map(article => ({

                    article,

                    score: this.score(article, query)

                }))

                .filter(item => item.score > 0)

                .sort((a, b) => {

                    return b.score - a.score ||

                        a.article.title.localeCompare(
                            b.article.title,
                            "fr"
                        );

                });

            this.matches = matches

                .slice(0, 10)

                .map(item => item.article);

            this.render(matches.length);

        } catch (error) {

            if (request !== this.requestId) return;

            console.error("QVAERERE :", error);

            this.status.textContent =
                "Recherche indisponible.";

        }

    },

    /* ======================================
       AFFICHAGE DES RESULTATS
       ====================================== */

    render(total) {

        this.list.replaceChildren();

        this.activeIndex = -1;

        if (!total) {

            this.status.textContent =
                "Aucun article trouvé.";

            return;

        }

        this.status.textContent = total > 10

            ? "10 résultats sur " + total

            : total + " résultat(s)";

        this.matches.forEach((article, index) => {

            const item =
                document.createElement("li");

            item.id =
                "wiki-search-option-" + index;

            item.className =
                "wiki-search-item";

            item.setAttribute("role", "option");

            item.setAttribute(
                "aria-selected",
                "false"
            );

            const title =
                document.createElement("strong");

            title.textContent = article.title;

            const details =
                document.createElement("small");

            details.textContent = [

                article.type,

                ...(article.categories || [])

            ].filter(Boolean).join(" · ");

            item.append(title, details);

            item.addEventListener("pointerdown", event => {

                if (event.pointerType === "mouse") {

                    event.preventDefault();

                }

            });

            item.addEventListener("click", () => {

                this.openArticle(article);

            });

            this.list.appendChild(item);

        });

    },

    /* ======================================
       NAVIGATION
       ====================================== */

    move(direction) {

        const count = this.matches.length;

        if (!count) return;

        if (this.activeIndex < 0) {

            this.activeIndex =
                direction > 0 ? 0 : count - 1;

        } else {

            this.activeIndex =

                (this.activeIndex + direction + count)

                % count;

        }

        [...this.list.children].forEach((item, index) => {

            const selected =
                index === this.activeIndex;

            item.classList.toggle(
                "selected",
                selected
            );

            item.setAttribute(
                "aria-selected",
                String(selected)
            );

            if (selected) {

                this.input.setAttribute(

                    "aria-activedescendant",

                    item.id

                );

                item.scrollIntoView({

                    block: "nearest"

                });

            }

        });

    },

    openArticle(article) {

        window.location.href =

            "article.html?id=" +

            encodeURIComponent(article.slug);

    },

    /* ======================================
       FERMETURE
       ====================================== */

    close() {

        clearTimeout(this.timer);

        this.requestId++;

        this.matches = [];

        this.activeIndex = -1;

        if (!this.results) return;

        this.results.hidden = true;

        this.list.replaceChildren();

        this.status.textContent = "";

        this.input.setAttribute(
            "aria-expanded",
            "false"
        );

        this.input.removeAttribute(
            "aria-activedescendant"
        );

    }

};

document.addEventListener("DOMContentLoaded", () => {

    WikiSearch.init();

});