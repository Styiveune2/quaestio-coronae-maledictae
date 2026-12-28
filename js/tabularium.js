/* ==========================================
   TABVLARIVM
   Registre administratif des articles
   ========================================== */

window.WikiTabularium = {

    articles: [],

    page: 0,

    pageSize: 10,

    initialized: false,

    saving: false,

    field(id) {

        return document.getElementById(id);

    },

    init(articles) {

        this.articles = articles;

        if (!this.initialized) {

            this.bindEvents();

            this.initialized = true;

        }

        this.populateCategories();

        this.render();

    },

    /* ======================================
       EVENEMENTS
       ====================================== */

    bindEvents() {

        this.field("tabularium-search")
            .addEventListener("input", () => {

                this.page = 0;

                this.render();

            });

        [

            "tabularium-status",
            "tabularium-visibility",
            "tabularium-category"

        ].forEach(id => {

            this.field(id)
                .addEventListener("change", () => {

                    this.page = 0;

                    this.render();

                });

        });

        this.field("tabularium-previous")
            .onclick = () => {

                this.page = Math.max(0, this.page - 1);

                this.render();

            };

        this.field("tabularium-next")
            .onclick = () => {

                this.page++;

                this.render();

            };

        WikiDB.auth.onAuthStateChange(event => {

            if (event === "SIGNED_OUT") {

                this.articles = [];

                this.field("tabularium-list")
                    .replaceChildren();

                this.field("scriptorium-dashboard")
                    .hidden = true;

                this.field("scriptorium-denied")
                    .hidden = false;

            }

        });

    },

    /* ======================================
       CATEGORIES
       ====================================== */

    populateCategories() {

        const select = this.field(
            "tabularium-category"
        );

        const previous = select.value;

        const categories = [...new Set(

            this.articles.flatMap(
                article => article.categories || []
            )

        )].sort(
            (a, b) => a.localeCompare(b, "fr")
        );

        select.replaceChildren(

            new Option(
                "Toutes les catégories",
                ""
            )

        );

        for (const category of categories) {

            select.appendChild(
                new Option(category, category)
            );

        }

        if (categories.includes(previous)) {

            select.value = previous;

        }

    },

    /* ======================================
       FILTRES
       ====================================== */

    normalize(value) {

        return String(value || "")

            .normalize("NFD")

            .replace(/[\u0300-\u036f]/g, "")

            .toLowerCase()

            .trim();

    },

    getFilteredArticles() {

        const search = this.normalize(

            this.field("tabularium-search").value

        );

        const status =
            this.field("tabularium-status").value;

        const visibility =
            this.field("tabularium-visibility").value;

        const category =
            this.field("tabularium-category").value;

        return this.articles.filter(article => {

            const names = this.normalize(

                [

                    article.title,

                    article.slug,

                    ...(article.aliases || [])

                ].join(" ")

            );

            return (

                (!search || names.includes(search)) &&

                (!status || article.status === status) &&

                (!visibility ||
                    article.visibility === visibility) &&

                (!category ||
                    article.categories.includes(category))

            );

        }).sort((a, b) => {

            return a.title.localeCompare(
                b.title,
                "fr"
            );

        });

    },

    /* ======================================
       AFFICHAGE
       ====================================== */

    render() {

        const list = this.field("tabularium-list");

        const articles = this.getFilteredArticles();

        const pageCount = Math.max(

            1,

            Math.ceil(articles.length / this.pageSize)

        );

        this.page = Math.min(
            this.page,
            pageCount - 1
        );

        list.replaceChildren();

        this.field("tabularium-count")
            .textContent =
                articles.length + " article(s)";

        this.field("tabularium-page")
            .textContent =
                (this.page + 1) + " / " + pageCount;

        this.field("tabularium-previous")
            .disabled = this.page === 0;

        this.field("tabularium-next")
            .disabled = this.page >= pageCount - 1;

        if (!articles.length) {

            const empty = document.createElement("p");

            empty.textContent =
                "Aucun article ne correspond à ces critères.";

            list.appendChild(empty);

            return;

        }

        const start = this.page * this.pageSize;

        articles.slice(start, start + this.pageSize)
            .forEach(article => {

                list.appendChild(
                    this.createCard(article)
                );

            });

    },

    createCard(article) {

        const card = document.createElement("article");

        card.className = "tabularium-card";

        const title = document.createElement("h3");

        title.textContent = article.title;

        /* Statut et visibilité */

        const badges = document.createElement("div");

        badges.className = "tabularium-badges";

        const status = document.createElement("span");

        const labels = {

            published: "Publié",

            draft: "Brouillon",

            archived: "Archivé"

        };

        status.className = "tabularium-badge";

        status.dataset.status = article.status;

        status.textContent =
            labels[article.status] || article.status;

        const visibility = document.createElement("span");

        visibility.className = "tabularium-badge";

        visibility.dataset.visibility = article.visibility;

        visibility.textContent =
            article.visibility.toUpperCase();

        badges.append(status, visibility);

        /* Métadonnées */

        const details = document.createElement("p");

        details.className = "tabularium-details";

        details.textContent = [

            article.type,

            ...(article.categories || [])

        ].filter(Boolean).join(" · ");

        const actions = document.createElement("div");

        actions.className = "tabularium-actions";

        /* Consultation */

        const view = document.createElement("a");

        view.href =
            "article.html?id=" +
            encodeURIComponent(article.slug);

        view.textContent = "Consulter";

        view.className = "tabularium-button";

        actions.appendChild(view);

        /* Modification */

        if (article.status !== "archived") {

            const edit = document.createElement("a");

            edit.href =
                "editor.html?id=" +
                encodeURIComponent(article.dbId);

            edit.className = "tabularium-button";

            edit.textContent = "Modifier";

            actions.appendChild(edit);

        }

/* Permissions individuelles */

if (article.visibility === "privata") {

    const permissions =
        document.createElement("button");

    permissions.type = "button";

    permissions.className =
        "tabularium-button";

    permissions.textContent = "Permissions";

    permissions.onclick = () => {

        WikiAccessus.open(article);

    };

    actions.appendChild(permissions);

}

        /* Archivage et restauration */

        const archive = document.createElement("button");

        archive.type = "button";

        archive.className =
            "tabularium-button tabularium-archive";

        archive.textContent =

            article.status === "archived"

                ? "Restaurer en brouillon"

                : "Archiver";

        archive.onclick = () => {

            this.changeStatus(article, archive);

        };

        actions.appendChild(archive);

        card.append(

            title,

            badges,

            details,

            actions

        );

        return card;

    },

    /* ======================================
       ARCHIVAGE
       ====================================== */

    async changeStatus(article, button) {

        if (this.saving) return;

        const restoring =
            article.status === "archived";

        const status = restoring

            ? "draft"

            : "archived";

        const confirmed = confirm(

            restoring

                ? "Restaurer cet article en brouillon ?"

                : "Archiver l'article « " +
                    article.title +
                    " » ?\n\nSon contenu sera conservé."

        );

        if (!confirmed) return;

        this.saving = true;

        button.disabled = true;

        const message = this.field(
            "tabularium-message"
        );

        try {

            const profile =
                await WikiAuth.getProfile();

            if (profile?.role !== "admin") {

                throw new Error(
                    "Accessus negatus."
                );

            }

            const { data, error } = await WikiDB

                .from("articles")

                .update({

                    status: status,

                    updated_by: profile.id

                })

                .eq("id", article.dbId)

                .eq("status", article.status)

                .select("id")

                .maybeSingle();

            if (error) throw error;

            if (!data) {

                throw new Error(
                    "L'article a changé. Actualise la page."
                );

            }

            message.textContent = restoring

                ? "Article restauré en brouillon."

                : "Article archivé.";

            message.hidden = false;

            await Scriptorium.loadStatistics();

        } catch (error) {

            message.textContent =

                error.message ||

                "Modification impossible.";

            message.hidden = false;

        } finally {

            this.saving = false;

            button.disabled = false;

        }

    }

};