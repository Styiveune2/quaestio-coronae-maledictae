
/* ==========================================
   ATRIVM SCRIPTORII
   v0.3.0
   ========================================== */

const Scriptorium = {

    profile: null,

    async init() {

        const loading = document.getElementById(
            "scriptorium-loading"
        );

        const denied = document.getElementById(
            "scriptorium-denied"
        );

        const dashboard = document.getElementById(
            "scriptorium-dashboard"
        );

        try {

            this.profile = await WikiAuth.getProfile();

            if (this.profile?.role !== "admin") {

                loading.hidden = true;
                denied.hidden = false;

                return;
            }

            document.getElementById(
                "scriptorium-greeting"
            ).textContent =
                "Salve, " + this.profile.display_name;

            loading.hidden = true;
            dashboard.hidden = false;

            document.getElementById("create-article-button")
                .addEventListener("click", () => {

                   window.location.href = "editor.html";

                });

            await this.loadStatistics();
            await WikiCivitas.init();
            WikiOfficia.init();

        } catch (error) {

            console.error(
                "Erreur du Scriptorium :",
                error
            );

            loading.hidden = true;

            if (this.profile?.role === "admin") {

                const message = document.getElementById(
                    "scriptorium-error"
                );

                message.textContent =
                    "Impossible de charger les statistiques.";

                message.hidden = false;

            } else {

                dashboard.hidden = true;
                denied.hidden = false;

            }

        }

    },

    async loadStatistics() {

        const articles = await WikiRepository.getArticles();

        const statistics = {

            total: articles.length,

            published: articles.filter(
                article => article.status === "published"
            ).length,

            drafts: articles.filter(
                article => article.status === "draft"
            ).length,

            private: articles.filter(
                article => article.visibility !== "publica"
            ).length

        };

        document.getElementById("stat-total")
            .textContent = statistics.total;

        document.getElementById("stat-published")
            .textContent = statistics.published;

        document.getElementById("stat-drafts")
            .textContent = statistics.drafts;

        document.getElementById("stat-private")
            .textContent = statistics.private;

    WikiTabularium.init(articles);

    }

};

document.addEventListener("DOMContentLoaded", () => {

    Scriptorium.init();

});
