/* ==========================================
   CIVITAS
   Registre administratif des lecteurs
   ========================================== */

window.WikiCivitas = {

    initialized: false,

    loading: false,

    async init() {

        if (!this.initialized) {

            this.initialized = true;

            document.getElementById("civitas-refresh")
                .onclick = () => {

                    this.load();

                };

            WikiDB.auth.onAuthStateChange(event => {

                if (event === "SIGNED_OUT") {

                    document.getElementById("civitas-list")
                        .replaceChildren();

                }

            });

        }

        await this.load();

    },

    async getAccounts() {

        const accounts = [];

        const pageSize = 100;

        let offset = 0;

        while (true) {

            const { data, error } = await WikiDB

                .rpc("list_wiki_accounts")

                .order("user_id")

                .range(
                    offset,
                    offset + pageSize - 1
                );

            if (error) throw error;

            accounts.push(...data);

            if (data.length < pageSize) break;

            offset += pageSize;

        }

        return accounts.sort((a, b) => {

            return (

                a.display_name || a.email

            ).localeCompare(

                b.display_name || b.email,

                "fr"

            );

        });

    },

    async load() {

        if (this.loading) return;

        this.loading = true;

        const list =
            document.getElementById("civitas-list");

        const message =
            document.getElementById("civitas-message");

        try {

            message.textContent =
                "Chargement des lecteurs...";

            const accounts = await this.getAccounts();

            list.replaceChildren();

            if (
                document.getElementById(
                    "scriptorium-dashboard"
                ).hidden
            ) return;

            for (const account of accounts) {

                list.appendChild(
                    this.createCard(account)
                );

            }

            message.textContent =
                accounts.length + " compte(s) enregistré(s).";

        } catch (error) {

            message.textContent = error.message;

        } finally {

            this.loading = false;

        }

    },

    createCard(account) {

        const card = document.createElement("article");

        card.className = "civitas-card";

        const details = document.createElement("div");

        const name = document.createElement("h3");

        name.textContent =
            account.display_name || "Compte sans profil";

        const email = document.createElement("p");

        email.textContent = account.email;

        details.append(name, email);

        const badge = document.createElement("span");

        badge.className = "tabularium-badge";

        if (account.role === "admin") {

            badge.textContent = "Primus Administrator";

        } else if (!account.confirmed) {

            badge.textContent =
                account.invited

                    ? "Invitation en attente"

                    : "Compte non confirmé";

        } else if (account.role === "reader") {

            badge.textContent = "Lecteur";

        } else {

            badge.textContent = "À reconnaître";

        }

        card.append(details, badge);

        if (
            account.confirmed &&
            account.role !== "admin"
        ) {

            const button =
                document.createElement("button");

            button.type = "button";

            button.className = "tabularium-button";

            button.textContent =

                account.role === "reader"

                    ? "Modifier le nom"

                    : "Reconnaître le lecteur";

            button.onclick = () => {

                this.register(account);

            };

            card.appendChild(button);

        }

        return card;

    },

    async register(account) {

        const confirmed = confirm(

            "As-tu vérifié que cette adresse appartient " +

            "bien à la personne concernée ?\n\n" +

            account.email

        );

        if (!confirmed) return;

        const name = prompt(

            "Nom du lecteur :",

            account.display_name || ""

        );

        if (!name?.trim()) return;

        try {

            const { error } = await WikiDB.rpc(

                "register_wiki_reader",

                {

                    p_user_id: account.user_id,

                    p_display_name: name.trim()

                }

            );

            if (error) throw error;

            await this.load();

        } catch (error) {

            alert(error.message);

        }

    }

};


/* ==========================================
   ACCESSVS
   Permissions individuelles des articles
   ========================================== */

window.WikiAccessus = {

    dialog: null,

    open(article) {

        if (this.dialog) return;

        const dialog = document.createElement("dialog");

        this.dialog = dialog;

        dialog.className = "accessus-dialog";

        dialog.setAttribute(
            "aria-label",
            "Permissions de l'article"
        );

        dialog.innerHTML = `

            <h2>ACCESSVS</h2>

            <h3 id="accessus-title"></h3>

            <p id="accessus-status">
                Chargement des autorisations...
            </p>

            <div id="accessus-readers"></div>

            <p class="accessus-administrator">

                L'administrateur conserve toujours
                l'accès.

            </p>

            <div class="tabularium-actions">

                <button type="button"
                        id="accessus-save"
                        class="tabularium-button"
                        disabled>

                    Enregistrer les permissions

                </button>

                <button type="button"
                        id="accessus-cancel"
                        class="tabularium-button">

                    Annuler

                </button>

            </div>

        `;

        document.body.appendChild(dialog);

        dialog.querySelector("#accessus-title")
            .textContent = article.title;

        const status = dialog.querySelector(
            "#accessus-status"
        );

        const readers = dialog.querySelector(
            "#accessus-readers"
        );

        const save = dialog.querySelector(
            "#accessus-save"
        );

        const cancel = dialog.querySelector(
            "#accessus-cancel"
        );

        let saving = false;

        let ready = false;

        cancel.onclick = () => {

            if (!saving) dialog.close();

        };

        dialog.addEventListener("cancel", event => {

            if (saving) event.preventDefault();

        });

        dialog.addEventListener("close", () => {

            dialog.remove();

            this.dialog = null;

        });

        /* ======================================
           CHARGEMENT
           ====================================== */

        const load = async () => {

            try {

                const [accounts, permissions] =
                    await Promise.all([

                        WikiCivitas.getAccounts(),

                        WikiDB.from("article_permissions")

                            .select(
                                "user_id",
                                { count: "exact" }
                            )

                            .eq(
                                "article_id",
                                article.dbId
                            )

                    ]);

                if (permissions.error) {

                    throw permissions.error;

                }

                if (
                    permissions.count !==
                    permissions.data.length
                ) {

                    throw new Error(
                        "Liste des permissions incomplète."
                    );

                }

                if (!dialog.open) return;

                const authorized = new Set(

                    permissions.data.map(

                        permission => permission.user_id

                    )

                );

                const eligible = accounts.filter(

                    account =>

                        account.confirmed &&

                        account.role === "reader"

                );

                readers.replaceChildren();

                for (const account of eligible) {

                    const label =
                        document.createElement("label");

                    label.className = "accessus-reader";

                    const checkbox =
                        document.createElement("input");

                    checkbox.type = "checkbox";

                    checkbox.value = account.user_id;

                    checkbox.checked = authorized.has(
                        account.user_id
                    );

                    const details =
                        document.createElement("span");

                    const name =
                        document.createElement("strong");

                    name.textContent =
                        account.display_name;

                    const email =
                        document.createElement("small");

                    email.textContent = account.email;

                    details.append(name, email);

                    label.append(checkbox, details);

                    readers.appendChild(label);

                }

                const eligibleIds = new Set(

                    eligible.map(
                        account => account.user_id
                    )

                );

                const obsolete = [...authorized].filter(

                    id => !eligibleIds.has(id)

                ).length;

                status.textContent = eligible.length

                    ? "Sélectionne les lecteurs autorisés."

                    : "Aucun lecteur confirmé disponible.";

                if (obsolete > 0) {

                    status.textContent +=

                        " Attention : " + obsolete +

                        " ancienne(s) permission(s) " +

                        "non éligible(s) seront retirées " +

                        "lors de l'enregistrement.";

                }

                ready = true;

                save.disabled = false;

            } catch (error) {

                status.textContent = error.message;

            }

        };

        /* ======================================
           SAUVEGARDE
           ====================================== */

        save.onclick = async () => {

            if (saving || !ready) return;

            const users = [

                ...readers.querySelectorAll(
                    'input[type="checkbox"]:checked'
                )

            ].map(input => input.value);

            if (!confirm(

                "Confirmer la liste de " +

                users.length +

                " lecteur(s) autorisé(s) ?"

            )) return;

            saving = true;

            save.disabled = true;

            cancel.disabled = true;

            try {

                const { error } = await WikiDB.rpc(

                    "set_article_access",

                    {

                        p_article_id: article.dbId,

                        p_users: users

                    }

                );

                if (error) throw error;

                dialog.close();

                alert(
                    "Permissions enregistrées."
                );

            } catch (error) {

                status.textContent = error.message;

            } finally {

                saving = false;

                save.disabled = false;

                cancel.disabled = false;

            }

        };

        dialog.showModal();

        load();

    }

};