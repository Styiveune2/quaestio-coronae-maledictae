
const Wiki = {

    articles: [],

    async init() {

        try {
            this.articles = await WikiRepository.getArticles();

            const params = new URLSearchParams(
                window.location.search
            );

            if (params.has("missing")) {
                this.renderMissing(params.get("missing"));

            } else if (params.has("categories")) {
                this.renderCategoryDirectory();

            } else if (params.has("random")) {
                this.openRandomArticle();

            } else if (params.has("portal")) {
                this.renderPortal(params.get("portal"));

            } else if (params.has("category")) {
                this.renderIndex(params.get("category"));

            } else if (params.has("index")) {
                this.renderIndex();

            } else if (params.has("id")) {
                await this.loadArticle(params.get("id"));

            } else {
                this.renderIndex();
            }

        } catch (error) {

            console.error(error);

            document.getElementById("article-title")
                .textContent = "Erreur de chargement";

            document.getElementById("article-body")
                .textContent =
                    "Impossible de charger les archives. " +
                    "Vérifiez les fichiers et le serveur local.";
        }
    },

    async loadArticle(id) {

        const article = this.articles.find(
            item => item.id === id
        );

        if (!article) {
            this.renderMissing(id);
            return;
        }

        const markdown = article.content || "";

        document.title =
            article.title + " — Qvaestio Coronæ Maledictæ";

        document.getElementById("article-title")
            .textContent = article.title;

        document.getElementById("article-breadcrumb")
            .textContent = article.categories?.[0] || "";

        document.getElementById("article-body")
            .innerHTML = WikiMarkdown.render(
                markdown,
                this.articles
            );

        WikiMedia.hydrate(
             document.getElementById("article-body")
        );

        this.renderNotice(article);

         await WikiInfobox.render(
             article,
             this.articles
         );

        this.renderTOC();
        this.renderCategories(article);

        await WikiBacklinks.render(
            article,
            this.articles
        );
    },

    renderNotice(article) {

        const notice = document.getElementById(
            "article-notice"
        );

        if (article.universe === "in-universo") {

            notice.className = "article-notice";

            notice.textContent =
                "In universo — Cet article peut contenir " +
                "des éléments fictifs propres à la Quête.";
        }
    },

    renderTOC() {

        const body = document.getElementById(
            "article-body"
        );

        const toc = document.getElementById(
            "article-toc"
        );

        const headings = body.querySelectorAll("h2, h3");

        if (headings.length < 2) {
            toc.hidden = true;
            return;
        }

        toc.innerHTML = "<strong>Sommaire</strong>";

        const list = document.createElement("ol");

        headings.forEach((heading, index) => {

            heading.id = "section-" + (index + 1);

            const item = document.createElement("li");

            if (heading.tagName === "H3") {
                item.classList.add("toc-subsection");
            }

            const link = document.createElement("a");

            link.href = "#" + heading.id;
            link.textContent = heading.textContent;

            item.append(link);
            list.append(item);
        });

        toc.append(list);
        toc.hidden = false;
    },

    renderCategories(article) {

        const container = document.getElementById(
            "article-categories"
        );

        if (!article.categories?.length) {
            return;
        }

        container.innerHTML = "<strong>Catégories :</strong> ";

        article.categories.forEach(category => {

            const link = document.createElement("a");

            link.href = "article.html?category=" +
                encodeURIComponent(category);

            link.textContent = category;

            container.append(link);
        });

        container.hidden = false;
    },

    /* ==========================================
   PORTAE ENCYCLOPAEDICAE
   Portails encyclopédiques
   ========================================== */

renderPortal(id) {

    const portals = {

        univers: {

            title: "Univers et histoire",

            matches: article =>
                article.universe === "in-universo"

        },

        quete: {

            title: "Déroulement de la quête",

            matches: article =>
                article.categories.includes(
                    "Déroulement de la quête"
                )

        },

        fragments: {

            title: "Fragments mémoriels",

            matches: article =>
                article.categories.includes(
                    "Fragments mémoriels"
                )

        },

        archives: {

            title: "Archives documentaires",

            matches: article =>
                article.type === "document" ||
                article.categories.includes(
                    "Archives documentaires"
                )

        },

        developpement: {

            title: "Conception et développement",

            matches: article =>
                article.categories.includes(
                    "Développement"
                ) ||
                article.categories.includes(
                    "Conception et développement"
                )

        },

        memoria: {

            title: "Mémoire de la quête",

            matches: article =>
                article.categories.some(category =>
                    [
                        "Mémoire de la quête",
                        "Participants",
                        "Souvenirs et anecdotes",
                        "Galerie artistique",
                        "La journée du 22 décembre"

                    ].includes(category)
                )

        }

    };

    if (!Object.hasOwn(portals, id)) {

        this.renderIndex();

        return;
    }

    this.renderIndex(null, portals[id]);

},
    renderIndex(category = null, portal = null) {

        const title = portal
            ? "Portail : " + portal.title
            : category
                ? "Catégorie : " + category
                : "Index des articles";

        document.title =
            title + " — Qvaestio Coronæ Maledictæ";

        document.getElementById("article-title")
            .textContent = title;

        const body = document.getElementById(
            "article-body"
        );

        const articles = this.articles
            .filter(article =>
                (
    !category ||
    article.categories?.includes(category)
) &&
(
    !portal ||
    (
        article.status === "published" &&
        portal.matches(article)
    )
)
            )
            .sort((a, b) =>
                a.title.localeCompare(b.title, "fr")
            );

        const count = document.createElement("p");

        count.className = "muted";
        count.textContent =
            articles.length + " article(s) disponible(s).";

        body.replaceChildren(count);

        const list = document.createElement("ul");

        list.className = "article-index";

        articles.forEach(article => {

            const item = document.createElement("li");
            const link = document.createElement("a");

            link.href = "article.html?id=" +
                encodeURIComponent(article.id);

            link.textContent = article.title;

            item.append(link);
            list.append(item);
        });

        body.append(list);
    },

    renderCategoryDirectory() {

        document.title =
            "Catégories — Qvaestio Coronæ Maledictæ";

        document.getElementById("article-title")
            .textContent = "Catégories";

        const body = document.getElementById(
            "article-body"
        );

        const categories = new Map();

        this.articles.forEach(article => {

            (article.categories || []).forEach(category => {

                categories.set(
                    category,
                    (categories.get(category) || 0) + 1
                );
            });
        });

        const description = document.createElement("p");

        description.className = "muted";

        description.textContent =
            categories.size + " catégories encyclopédiques.";

        body.replaceChildren(description);

        const grid = document.createElement("div");

        grid.className = "category-grid";

        [...categories.entries()]
            .sort((a, b) =>
                a[0].localeCompare(b[0], "fr")
            )
            .forEach(([category, count]) => {

                const card = document.createElement("a");

                card.className = "category-card";

                card.href = "article.html?category=" +
                    encodeURIComponent(category);

                const title = document.createElement("strong");

                title.textContent = category;

                const number = document.createElement("small");

                number.textContent = count +
                    (count === 1 ? " article" : " articles");

                card.append(title, number);
                grid.append(card);
            });

        body.append(grid);
    },

    openRandomArticle() {

        if (!this.articles.length) {
            this.renderIndex();
            return;
        }

        const index = Math.floor(
            Math.random() * this.articles.length
        );

        const article = this.articles[index];

        window.location.replace(
            "article.html?id=" +
            encodeURIComponent(article.id)
        );
    },

    renderMissing(title) {

        document.getElementById("article-title")
            .textContent = title;

        const body = document.getElementById(
            "article-body"
        );

        body.innerHTML = `
            <div class="missing-article">
                <h3>Article non créé</h3>

                <p>
                    Cette page ne fait pas encore partie
                    de notre encyclopédie.
                </p>

                <p>
                    Elle pourra être créée lors d'une
                    prochaine contribution.
                </p>

                <a href="article.html?index=all">
                    Consulter les articles existants
                </a>
            </div>
        `;
    }
};

document.addEventListener("DOMContentLoaded", () => {
    Wiki.init();
});
