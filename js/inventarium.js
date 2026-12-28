/* ==================================
   MEDIATHECA
   Inventarium
   ================================== */

window.WikiInventory = {

    page: 0,

    pageSize: 8,

    generation: 0,

    urls: [],

    timer: null,

    initialized: false,

    init() {

        if (this.initialized) {
            return;
        }

        this.initialized = true;

        this.grid = document.getElementById("inventory-grid");
        this.search = document.getElementById("inventory-search");
        this.filter = document.getElementById("inventory-filter");
        this.status = document.getElementById("inventory-status");

        this.prev = document.getElementById("inventory-prev");
        this.next = document.getElementById("inventory-next");
        this.pageLabel = document.getElementById("inventory-page");

        this.search.addEventListener("input", () => {

            clearTimeout(this.timer);

            this.timer = setTimeout(() => {

                this.reload();

            }, 300);
        });

        this.filter.addEventListener("change", () => {

            this.reload();
        });

        this.prev.addEventListener("click", () => {

            if (this.page > 0) {

                this.page--;
                this.load();
            }
        });

        this.next.addEventListener("click", () => {

            this.page++;
            this.load();
        });

        window.addEventListener("pagehide", () => {

            this.clear();
        });

        window.addEventListener("pageshow", event => {

            if (event.persisted) {
                this.reload();
            }
        });

        WikiDB.auth.onAuthStateChange(event => {

            if (event === "SIGNED_OUT") {

                clearTimeout(this.timer);

                this.clear();

                document.getElementById("media-panel").hidden = true;
            }
        });

        this.reload();
    },

    clear() {

        this.generation++;

        for (const url of this.urls) {

            URL.revokeObjectURL(url);
        }

        this.urls = [];

        this.grid.replaceChildren();
    },

    reload() {

        this.page = 0;

        return this.load();
    },

    async load() {

        this.clear();

        const generation = this.generation;

        this.status.textContent = "Chargement des médias...";

        this.prev.disabled = true;
        this.next.disabled = true;

        try {

            let query = WikiDB
                .from("media_assets")
                .select("*", { count: "exact" })
                .order("created_at", { ascending: false })
                .order("id", { ascending: true });

            const search = this.search.value.trim();

            const filter = this.filter.value;

            if (search) {

                query = query.ilike("title", `%${search}%`);
            }

            if (filter !== "all") {

                query = query.eq("visibility", filter);
            }

            const start = this.page * this.pageSize;

            const { data, error, count } = await query.range(
                start,
                start + this.pageSize - 1
            );

            if (generation !== this.generation) {
                return;
            }

            if (error) {
                throw error;
            }

            const total = count ?? data.length;

            this.status.textContent =
                `${total} média(s) enregistré(s)`;

            this.pageLabel.textContent =
                `${this.page + 1} / ${Math.max(
                    1,
                    Math.ceil(total / this.pageSize)
                )}`;

            this.prev.disabled = this.page === 0;

            this.next.disabled =
                start + this.pageSize >= total;

            for (const media of data) {

                this.createCard(media, generation);
            }

        } catch (error) {

            if (generation !== this.generation) {
                return;
            }

            console.error(error);

            this.status.textContent =
                "Impossible de charger la médiathèque.";
        }
    },

    async createCard(media, generation) {

        const card = document.createElement("article");
        card.className = "media-card";

        const thumbnail = document.createElement("div");
        thumbnail.className = "media-thumbnail";
        thumbnail.textContent = "Chargement...";

        const details = document.createElement("div");
        details.className = "media-details";

        const title = document.createElement("h3");
        title.className = "media-card-title";
        title.textContent = media.title;

        const badge = document.createElement("span");
        badge.className = "media-badge";

        if (["publica", "privata", "secreta"].includes(
            media.visibility
        )) {

            badge.classList.add(media.visibility);
        }

        badge.textContent = media.visibility.toUpperCase();

        const description = document.createElement("p");
        description.className = "media-description";
        description.textContent = media.description || "";

        const copy = document.createElement("button");

        copy.type = "button";
        copy.className = "media-copy";
        copy.textContent = "Copier l'identifiant";

        copy.addEventListener("click", async () => {

            try {

                await navigator.clipboard.writeText(media.id);

                copy.textContent = "Identifiant copié ✓";

                setTimeout(() => {

                    copy.textContent = "Copier l'identifiant";

                }, 2000);

            } catch (error) {

                copy.textContent = "Identifiant : " + media.id;
            }
        });

        const edit = document.createElement("button");

edit.type = "button";
edit.className = "media-edit";
edit.textContent = "Modifier";

edit.addEventListener("click", () => {

    WikiMediaEditor.open(media);
});

const permissions = document.createElement("button");

permissions.type = "button";
permissions.className = "media-permission-button";
permissions.textContent = "Permissions";

permissions.addEventListener("click", () => {

    WikiMediaAccess.open(media);
});

const remove = document.createElement("button");

remove.type = "button";

remove.className = "media-delete";

remove.textContent = "Supprimer";

remove.addEventListener("click", () => {

    WikiSuppressio.open(media);

});

details.append(
    title,
    badge,
    description,
    edit,
    permissions,
    copy,
    remove
);

        card.append(thumbnail, details);

        this.grid.appendChild(card);

        try {

            const { data, error } = await WikiDB.storage
                .from("wiki-media")
                .download(media.storage_path);

            if (generation !== this.generation) {
                return;
            }

            if (error) {
                throw error;
            }

            const url = URL.createObjectURL(data);

            this.urls.push(url);

            const img = document.createElement("img");

            img.src = url;
            img.alt = media.alt_text || media.title;

            img.addEventListener("error", () => {

                thumbnail.textContent = "Image illisible";
            });

            thumbnail.replaceChildren(img);

        } catch (error) {

            thumbnail.textContent = "Image indisponible";
        }
    }
};
/* ==================================
   ÉDITEUR DE MÉDIAS
   ================================== */

window.WikiMediaEditor = {

    current: null,

    initialized: false,

    saving: false,

    init() {

        if (this.initialized) {
            return;
        }

        this.initialized = true;

        this.dialog = document.getElementById("media-editor");

        this.form = document.getElementById("media-edit-form");

        this.saveButton = document.getElementById("media-edit-save");

        this.cancelButton = document.getElementById("media-edit-cancel");

        this.status = document.getElementById("media-edit-status");

        this.cancelButton.addEventListener("click", () => {

            if (!this.saving) {

                this.dialog.close();
            }
        });

        this.dialog.addEventListener("cancel", event => {

            if (this.saving) {

                event.preventDefault();
            }
        });

        this.form.addEventListener("submit", event => {

            event.preventDefault();

            this.save();
        });

    },

    open(media) {

        this.init();

        this.current = media;

        document.getElementById("edit-media-title").value =
            media.title;

        document.getElementById("edit-media-description").value =
            media.description || "";

        document.getElementById("edit-media-alt").value =
            media.alt_text || "";

        this.status.textContent = "";

        this.dialog.showModal();
    },

    async save() {

        if (!this.current || this.saving) {
            return;
        }

        this.saving = true;

        this.saveButton.disabled = true;
        this.cancelButton.disabled = true;

        this.status.textContent = "Enregistrement...";

        try {

            const title = document
                .getElementById("edit-media-title")
                .value.trim();

            const description = document
                .getElementById("edit-media-description")
                .value.trim();

            const altText = document
                .getElementById("edit-media-alt")
                .value.trim();

            if (!title) {
                throw new Error("Le titre est obligatoire.");
            }

            const { error } = await WikiDB
                .from("media_assets")
                .update({
                    title: title,
                    description: description || null,
                    alt_text: altText || null
                })
                .eq("id", this.current.id)
                .select("id")
                .single();

            if (error) {
                throw error;
            }

            this.dialog.close();

            this.current = null;

            WikiInventory.reload();

        } catch (error) {

            this.status.textContent =
                error.message || "Échec de l'enregistrement.";

            console.error(error);

        } finally {

            this.saving = false;

            this.saveButton.disabled = false;
            this.cancelButton.disabled = false;
        }
    }

};
/* ==================================
   PERMISSIONES
   ================================== */

window.WikiMediaAccess = {

    async open(media) {

        if (document.getElementById("media-permissions")) {
            return;
        }

        const dialog = document.createElement("dialog");

        dialog.id = "media-permissions";

        dialog.innerHTML = `
            <h2>PERMISSIONES</h2>

            <p id="media-access-title"></p>

            <label for="media-access-visibility">
                Visibilité
            </label>

            <select id="media-access-visibility">

                <option value="secreta">
                    SECRETA — Administrateur
                </option>

                <option value="privata">
                    PRIVATA — Utilisateurs autorisés
                </option>

                <option value="publica">
                    PUBLICA — Tous les visiteurs
                </option>

            </select>

            <div id="media-access-section" hidden>

                <h3>Utilisateurs autorisés</h3>

                <div id="media-access-users"></div>

            </div>

            <div id="media-access-status" role="status">
                Chargement...
            </div>

            <button type="button"
                    id="media-access-save"
                    disabled>
                ENREGISTRER
            </button>

            <button type="button"
                    id="media-access-cancel"
                    class="media-permission-button">
                Annuler
            </button>
        `;

        document.body.appendChild(dialog);

        const visibility = dialog.querySelector(
            "#media-access-visibility"
        );

        const users = dialog.querySelector(
            "#media-access-users"
        );

        const section = dialog.querySelector(
            "#media-access-section"
        );

        const status = dialog.querySelector(
            "#media-access-status"
        );

        const save = dialog.querySelector(
            "#media-access-save"
        );

        const cancel = dialog.querySelector(
            "#media-access-cancel"
        );

        dialog.querySelector("#media-access-title").textContent =
            media.title;

        let saving = false;

        cancel.onclick = () => {

            if (!saving) {
                dialog.close();
            }
        };

        dialog.addEventListener("cancel", event => {

            if (saving) {
                event.preventDefault();
            }
        });

        const { data: authListener } =
            WikiDB.auth.onAuthStateChange(event => {

                if (event === "SIGNED_OUT" && dialog.open) {
                    dialog.close();
                }
            });

        dialog.addEventListener("close", () => {

            authListener.subscription.unsubscribe();

            dialog.remove();
        });

        visibility.addEventListener("change", () => {

            section.hidden = visibility.value !== "privata";
        });

        visibility.disabled = true;

        dialog.showModal();

        try {

            const [asset, profiles, permissions] =
                await Promise.all([

                    WikiDB
                        .from("media_assets")
                        .select("visibility")
                        .eq("id", media.id)
                        .single(),

                    WikiDB
                        .from("profiles")
                        .select(
                            "id, display_name, role",
                            { count: "exact" }
                        )
                        .neq("role", "admin")
                        .order("display_name"),

                    WikiDB
                        .from("media_permissions")
                        .select(
                            "user_id",
                            { count: "exact" }
                        )
                        .eq("media_id", media.id)

                ]);

            if (!dialog.open) {
                return;
            }

            if (asset.error) throw asset.error;
            if (profiles.error) throw profiles.error;
            if (permissions.error) throw permissions.error;

            if (
                profiles.count !== profiles.data.length ||
                permissions.count !== permissions.data.length
            ) {
                throw new Error(
                    "Liste des permissions incomplète."
                );
            }

            const originalVisibility = asset.data.visibility;

            const allowed = new Set(
                permissions.data.map(p => p.user_id)
            );

            visibility.value = originalVisibility;

            section.hidden =
                originalVisibility !== "privata";

            for (const profile of profiles.data) {

                const label = document.createElement("label");

                label.className = "permission-user";

                const checkbox = document.createElement("input");

                checkbox.type = "checkbox";

                checkbox.value = profile.id;

                checkbox.checked =
                    originalVisibility === "privata" &&
                    allowed.has(profile.id);

                const name = document.createElement("span");

                name.textContent =
                    profile.display_name || profile.id;

                label.append(checkbox, name);

                users.appendChild(label);
            }

            status.textContent = "";

            visibility.disabled = false;
            save.disabled = false;

            save.onclick = async () => {

                if (saving) {
                    return;
                }

                const selected = Array.from(
                    users.querySelectorAll("input:checked")
                ).map(input => input.value);

                if (
                    visibility.value === "publica" &&
                    originalVisibility !== "publica"
                ) {

                    const confirmed = confirm(
                        "Rendre cette image accessible à tous, " +
                        "y compris aux visiteurs non connectés ?"
                    );

                    if (!confirmed) {
                        return;
                    }
                }

                saving = true;

                save.disabled = true;
                cancel.disabled = true;
                visibility.disabled = true;

                status.textContent = "Enregistrement...";

                try {

                    const { error } = await WikiDB.rpc(
                        "set_media_access",
                        {
                            p_media_id: media.id,
                            p_visibility: visibility.value,
                            p_users:
                                visibility.value === "privata"
                                    ? selected
                                    : []
                        }
                    );

                    if (error) {
                        throw error;
                    }

                    if (dialog.open) {

                        dialog.close();

                        WikiInventory.reload();
                    }

                } catch (error) {

                    status.textContent =
                        error.message || "Échec de l'enregistrement.";

                } finally {

                    saving = false;

                    save.disabled = false;
                    cancel.disabled = false;
                    visibility.disabled = false;
                }
            };

        } catch (error) {

            status.textContent =
                error.message || "Chargement impossible.";

            console.error(error);
        }
    }

};