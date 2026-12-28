/* ==========================================
   OFFICIA SCRIPTORII
   Navigation administrative
   ========================================== */

window.WikiOfficia = {

    initialized: false,

    init() {

        if (this.initialized) return;

        this.initialized = true;

        const bind = (id, action) => {

            document.getElementById(id)
                ?.addEventListener("click", action);

        };

        bind("office-edit", () => {

            this.openTabularium();

            document.getElementById("tabularium-search")
                .focus({ preventScroll: true });

        });

        bind("office-drafts", () => {

            this.openTabularium({
                status: "draft"
            });

        });

        bind("office-permissions", () => {

            this.openTabularium({
                visibility: "privata"
            });

        });

        bind("office-users", () => {

            document.getElementById("civitas")
                .scrollIntoView({
                    block: "start"
                });

        });

        bind("office-categories", () => {

            this.openTabularium();

            document.getElementById("tabularium-category")
                .focus({ preventScroll: true });

        });

        bind("office-archives", () => {

            this.openTabularium({
                status: "archived"
            });

        });

        bind("office-history", () => {

            WikiMemoria.open();

        });

        bind("office-media", () => {

            location.href = "mediatheca.html";

        });

    },

    openTabularium({

        status = "",

        visibility = ""

    } = {}) {

        document.getElementById("tabularium-search")
            .value = "";

        document.getElementById("tabularium-status")
            .value = status;

        document.getElementById("tabularium-visibility")
            .value = visibility;

        document.getElementById("tabularium-category")
            .value = "";

        WikiTabularium.page = 0;

        WikiTabularium.render();

        document.getElementById("tabularium")
            .scrollIntoView({
                block: "start"
            });

    }

};


/* ==========================================
   MEMORIA REVISIONVM
   Historique des articles
   ========================================== */

window.WikiMemoria = {

    dialog: null,

    open() {

        if (this.dialog) return;

        const dialog = document.createElement("dialog");

        this.dialog = dialog;

        dialog.className = "memoria-dialog";

        dialog.setAttribute(
            "aria-label",
            "Historique des révisions"
        );

        dialog.innerHTML = `

            <h2>MEMORIA REVISIONVM</h2>

            <p>Versions précédentes des articles.</p>

            <select id="memoria-filter"
                    aria-label="Filtrer par article">

                <option value="">
                    Tous les articles
                </option>

            </select>

            <p id="memoria-status"
               role="status"></p>

            <div id="memoria-list"></div>

            <div class="tabularium-pagination">

                <button type="button"
                        id="memoria-previous">
                    ← Précédent
                </button>

                <span id="memoria-page"></span>

                <button type="button"
                        id="memoria-next">
                    Suivant →
                </button>

            </div>

            <section id="memoria-detail" hidden>

                <h3 id="memoria-detail-title"></h3>

                <p id="memoria-detail-date"></p>

                <h4>Contenu sauvegardé</h4>

                <pre id="memoria-content"></pre>

                <h4>Infobox sauvegardée</h4>

                <pre id="memoria-infobox"></pre>

            </section>

            <button type="button"
                    class="tabularium-button"
                    id="memoria-close">

                Fermer

            </button>

        `;

        document.body.appendChild(dialog);

        const field = id =>
            dialog.querySelector("#" + id);

        const filter = field("memoria-filter");

        const list = field("memoria-list");

        const detail = field("memoria-detail");

        const status = field("memoria-status");

        const previous = field("memoria-previous");

        const next = field("memoria-next");

        const pageLabel = field("memoria-page");

        let page = 0;

        const pageSize = 10;

        let listRequest = 0;

        let detailRequest = 0;

        const articles = WikiTabularium.articles;

        for (const article of articles) {

            filter.appendChild(

                new Option(

                    article.title,

                    article.dbId

                )

            );

        }

        /* ======================================
           CONSULTATION D'UNE VERSION
           ====================================== */

        const showRevision = async revision => {

            const request = ++detailRequest;

            detail.hidden = true;

            try {

                const { data, error } = await WikiDB

                    .from("article_revisions")

                    .select("snapshot, created_at")

                    .eq("id", revision.id)

                    .maybeSingle();

                if (error) throw error;

                if (

                    !dialog.open ||

                    request !== detailRequest

                ) return;

                if (!data) {

                    throw new Error(
                        "Révision inaccessible."
                    );

                }

                const snapshot = data.snapshot || {};

                field("memoria-detail-title")
                    .textContent =

                        snapshot.title ||

                        "Version précédente";

                field("memoria-detail-date")
                    .textContent =

                        new Date(data.created_at)
                            .toLocaleString("fr-FR");

                field("memoria-content")
                    .textContent =

                        snapshot.content || "";

                field("memoria-infobox")
                    .textContent = JSON.stringify(

                        snapshot.infobox || {},

                        null,

                        2

                    );

                detail.hidden = false;

                detail.scrollIntoView({
                    block: "nearest"
                });

            } catch (error) {

                if (dialog.open) {

                    status.textContent =
                        error.message;

                }

            }

        };

        /* ======================================
           CHARGEMENT DE L'HISTORIQUE
           ====================================== */

        const load = async () => {

            const request = ++listRequest;

            detailRequest++;

            detail.hidden = true;

            list.replaceChildren();

            previous.disabled = true;

            next.disabled = true;

            status.textContent = "Chargement...";

            try {

                let query = WikiDB

                    .from("article_revisions")

                    .select(

                        "id,article_id,edit_summary,created_at",

                        { count: "exact" }

                    )

                    .order(
                        "created_at",
                        { ascending: false }
                    )

                    .order("id");

                if (filter.value) {

                    query = query.eq(

                        "article_id",

                        filter.value

                    );

                }

                const { data, error, count } =

                    await query.range(

                        page * pageSize,

                        page * pageSize + pageSize - 1

                    );

                if (error) throw error;

                if (

                    !dialog.open ||

                    request !== listRequest

                ) return;

                const pageCount = Math.max(

                    1,

                    Math.ceil(count / pageSize)

                );

                pageLabel.textContent =

                    (page + 1) + " / " + pageCount;

                previous.disabled = page === 0;

                next.disabled = page >= pageCount - 1;

                status.textContent =

                    count + " révision(s) enregistrée(s).";

                for (const revision of data) {

                    const article = articles.find(

                        item =>

                            item.dbId === revision.article_id

                    );

                    const card =
                        document.createElement("article");

                    card.className = "memoria-card";

                    const title =
                        document.createElement("h3");

                    title.textContent =

                        article?.title ||

                        "Article indisponible";

                    const date =
                        document.createElement("p");

                    date.textContent =

                        new Date(revision.created_at)
                            .toLocaleString("fr-FR");

                    const summary =
                        document.createElement("p");

                    summary.textContent =

                        revision.edit_summary ||

                        "Version précédente enregistrée.";

                    const button =
                        document.createElement("button");

                    button.type = "button";

                    button.className =
                        "tabularium-button";

                    button.textContent =

                        "Consulter cette version";

                    button.onclick = () => {

                        showRevision(revision);

                    };

                    card.append(

                        title,

                        date,

                        summary,

                        button

                    );

                    list.appendChild(card);

                }

            } catch (error) {

                if (dialog.open) {

                    status.textContent =
                        error.message;

                }

            }

        };

        filter.onchange = () => {

            page = 0;

            load();

        };

        previous.onclick = () => {

            page = Math.max(0, page - 1);

            load();

        };

        next.onclick = () => {

            page++;

            load();

        };

        field("memoria-close").onclick = () => {

            dialog.close();

        };

        dialog.addEventListener("close", () => {

            detailRequest++;

            listRequest++;

            dialog.remove();

            this.dialog = null;

        });

        dialog.showModal();

        load();

    }

};