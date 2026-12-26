
/* ==========================================
   NOVA PAGINA
   v0.3.0
   ========================================== */

const WikiEditor = {

    profile: null,
    saving: false,
    slugEdited: false,
    dirty: false,

    field(id) {

        return document.getElementById(id);

    },

    async init() {

        try {

            this.profile = await WikiAuth.getProfile();

            this.field("editor-loading").hidden = true;

            if (this.profile?.role !== "admin") {

                this.field("editor-denied").hidden = false;

                return;

            }

            this.field("editor-panel").hidden = false;

            this.bindEvents();

        } catch (error) {

            console.error(error);

            this.field("editor-loading").hidden = true;
            this.field("editor-denied").hidden = false;

        }

    },

    generateSlug(title) {

        return title
            .toLowerCase()
            .replace(/œ/g, "oe")
            .replace(/æ/g, "ae")
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-+|-+$/g, "");

    },

    parseList(value) {

        return [...new Set(
            value
                .split(",")
                .map(item => item.trim())
                .filter(Boolean)
        )];

    },

    bindEvents() {

        const form = this.field("article-form");

        this.field("article-title")
            .addEventListener("input", event => {

                if (!this.slugEdited) {

                    this.field("article-slug").value =
                        this.generateSlug(event.target.value);

                }

            });

        this.field("article-slug")
            .addEventListener("input", () => {

                this.slugEdited = true;

            });

        this.field("article-content")
            .addEventListener("input", () => {

                this.updateCounter();

            });

        form.addEventListener("input", () => {

            this.dirty = true;

        });

        form.addEventListener("submit", event => {

            event.preventDefault();

            const status =
                event.submitter?.value === "published"
                    ? "published"
                    : "draft";

            this.save(status);

        });

        window.addEventListener("beforeunload", event => {

            if (this.dirty) {

                event.preventDefault();
                event.returnValue = "";

            }

        });

    },

    updateCounter() {

        const content =
            this.field("article-content").value;

        const words = content.trim()
            ? content.trim().split(/\s+/).length
            : 0;

        this.field("editor-counter").textContent =
            words + " mot(s) · " +
            content.length + " caractère(s)";

    },

    collectData(status) {

        return {

            title: this.field("article-title").value.trim(),

            slug: this.field("article-slug").value.trim(),

            type: this.field("article-type").value,

            universe: this.field("article-universe").value,

            visibility: document.querySelector(
                'input[name="visibility"]:checked'
            ).value,

            aliases: this.parseList(
                this.field("article-aliases").value
            ),

            categories: this.parseList(
                this.field("article-categories").value
            ),

            content: this.field("article-content").value,

            infobox: WikiInfoboxEditor.collect(),

            status: status,

            created_by: this.profile.id,

            updated_by: this.profile.id

        };

    },

    showMessage(message, type) {

        const container = this.field("editor-message");

        container.textContent = message;
        container.className = type;
        container.hidden = false;

    },

    setSaving(value) {

        this.saving = value;

        document.querySelectorAll(
            "#article-form button[type='submit']"
        ).forEach(button => {

            button.disabled = value;

        });

    },

    async save(status) {

        if (this.saving) return;

        this.setSaving(true);

        try {

            const profile = await WikiAuth.getProfile();

            if (profile?.role !== "admin") {

                throw new Error(
                    "Session administrateur requise."
                );

            }

            this.profile = profile;

            const article = this.collectData(status);

            if (!article.title || !article.slug) {

                throw new Error(
                    "Le titre et l'identifiant sont obligatoires."
                );

            }

            if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(article.slug)) {

                throw new Error(
                    "L'identifiant contient des caractères invalides."
                );

            }

            if (status === "published" &&
                !article.content.trim()) {

                throw new Error(
                    "Un article vide ne peut pas être publié."
                );

            }

            if (status === "published") {

                const messages = {

                    publica:
                        "Cet article sera accessible à tous les visiteurs.",

                    privata:
                        "Cet article sera accessible aux lecteurs autorisés.",

                    secreta:
                        "Cet article restera réservé à l'administrateur."

                };

                const confirmed = window.confirm(
                    messages[article.visibility] +
                    "\n\nConfirmer la publication ?"
                );

                if (!confirmed) return;

            }

            const { data, error } = await WikiDB
                .from("articles")
                .insert(article)
                .select("id, slug, title, status")
                .single();

            if (error) {

                if (error.code === "23505") {

                    throw new Error(
                        "Cet identifiant existe déjà. " +
                        "Choisis un autre identifiant."
                    );

                }

                throw error;

            }

            this.dirty = false;

            this.showMessage(

                status === "draft"
                    ? "Brouillon enregistré avec succès."
                    : "Article publié avec succès.",

                "success"

            );

            window.location.replace(
                "article.html?id=" +
                encodeURIComponent(data.slug)
            );

        } catch (error) {

            console.error(error);

            this.showMessage(
                error.message || "Enregistrement impossible.",
                "error"
            );

        } finally {

            this.setSaving(false);

        }

    }

};

document.addEventListener("DOMContentLoaded", () => {

    WikiEditor.init();

});
