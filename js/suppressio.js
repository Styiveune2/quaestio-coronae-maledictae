/* ==========================================
   SVPPRESSIO
   Suppression sécurisée des médias
   ========================================== */

window.WikiSuppressio = {

    dialog: null,

    busy: false,

    open(media) {

        if (this.dialog) return;

        const dialog = document.createElement("dialog");

        this.dialog = dialog;

        dialog.className = "suppressio-dialog";

        dialog.setAttribute(
            "aria-label",
            "Suppression du média"
        );

        dialog.innerHTML = `

            <h2>SVPPRESSIO</h2>

            <h3 id="suppressio-title"></h3>

            <p id="suppressio-status">
                Vérification des dépendances...
            </p>

            <ul id="suppressio-references"></ul>

            <div id="suppressio-confirmation" hidden>

                <p class="suppressio-warning">
                    Cette opération est irréversible.
                </p>

                <label for="suppressio-input">
                    Écris SUPPRIMER pour confirmer :
                </label>

                <input type="text"
                       id="suppressio-input"
                       autocomplete="off">

            </div>

            <div class="suppressio-actions">

                <button type="button"
                        id="suppressio-delete"
                        disabled>
                    Supprimer définitivement
                </button>

                <button type="button"
                        id="suppressio-cancel">
                    Annuler
                </button>

            </div>

        `;

        document.body.appendChild(dialog);

        const title = dialog.querySelector(
            "#suppressio-title"
        );

        const status = dialog.querySelector(
            "#suppressio-status"
        );

        const references = dialog.querySelector(
            "#suppressio-references"
        );

        const confirmation = dialog.querySelector(
            "#suppressio-confirmation"
        );

        const input = dialog.querySelector(
            "#suppressio-input"
        );

        const button = dialog.querySelector(
            "#suppressio-delete"
        );

        const cancel = dialog.querySelector(
            "#suppressio-cancel"
        );

        title.textContent = media.title;

        let authorized = false;

        const updateButton = () => {

            button.disabled =
                this.busy ||
                !authorized ||
                input.value.trim() !== "SUPPRIMER";

        };

        input.addEventListener("input", updateButton);

        cancel.onclick = () => {

            if (!this.busy) {

                dialog.close();

            }

        };

        dialog.addEventListener("cancel", event => {

            if (this.busy) {

                event.preventDefault();

            }

        });

        dialog.addEventListener("close", () => {

            dialog.remove();

            this.dialog = null;

        });

        /* ======================================
           INSPECTION DES DEPENDANCES
           ====================================== */

        const inspect = async () => {

            authorized = false;

            confirmation.hidden = true;

            references.replaceChildren();

            updateButton();

            try {

                const { data, error } = await WikiDB.rpc(

                    "inspect_media_deletion",

                    {
                        p_media_id: media.id
                    }

                );

                if (error) throw error;

                if (!dialog.open) return;

                if (!Array.isArray(data?.references)) {

                    throw new Error(
                        "Réponse de vérification invalide."
                    );

                }

                if (data.references.length > 0) {

                    status.textContent =
                        "Suppression impossible : " +
                        "ce média est encore utilisé.";

                    status.className = "suppressio-warning";

                    for (const article of data.references) {

                        const li = document.createElement("li");

                        const link = document.createElement("a");

                        link.href =
                            "article.html?id=" +
                            encodeURIComponent(article.slug);

                        link.target = "_blank";

                        link.rel = "noopener noreferrer";

                        link.textContent = article.title;

                        li.appendChild(link);

                        li.append(
                            " — " + article.status
                        );

                        references.appendChild(li);

                    }

                    return;

                }

                status.className = "";

                status.textContent = data.pending

                    ? "Une suppression est déjà en cours. " +
                      "Tu peux reprendre l'opération."

                    : "Aucune utilisation détectée dans les articles.";

                button.textContent = data.pending

                    ? "Reprendre la suppression"

                    : "Supprimer définitivement";

                authorized = true;

                confirmation.hidden = false;

                updateButton();

            } catch (error) {

                status.className = "suppressio-warning";

                status.textContent =
                    error.message ||
                    "Vérification impossible.";

            }

        };

        /* ======================================
           SUPPRESSION
           ====================================== */

        button.onclick = async () => {

            if (
                this.busy ||
                !authorized ||
                input.value.trim() !== "SUPPRIMER"
            ) return;

            this.busy = true;

            input.disabled = true;

            cancel.disabled = true;

            updateButton();

            try {

                status.className = "";

                status.textContent =
                    "Préparation de la suppression...";

                const begin = await WikiDB.rpc(

                    "begin_media_deletion",

                    {
                        p_media_id: media.id
                    }

                );

                if (begin.error) throw begin.error;

                const path = begin.data;

                if (typeof path !== "string" || !path) {

                    throw new Error(
                        "Chemin du média invalide."
                    );

                }

                /* Vérifier si une ancienne suppression
                   avait déjà retiré le fichier */

                let result = await WikiDB.rpc(

                    "finalize_media_deletion",

                    {
                        p_media_id: media.id
                    }

                );

                if (result.error) throw result.error;

                if (result.data !== true) {

                    status.textContent =
                        "Suppression du fichier Storage...";

                    const removal = await WikiDB.storage

                        .from("wiki-media")

                        .remove([path]);

                    /* Même si Storage renvoie une erreur,
                       vérifier si le retrait a abouti */

                    status.textContent =
                        "Vérification et finalisation...";

                    result = await WikiDB.rpc(

                        "finalize_media_deletion",

                        {
                            p_media_id: media.id
                        }

                    );

                    if (result.error) throw result.error;

                    if (result.data !== true) {

                        throw removal.error || new Error(
                            "Le fichier est toujours présent."
                        );

                    }

                }

                alert("Média supprimé avec succès.");

                location.reload();

            } catch (error) {

                status.className = "suppressio-warning";

                status.textContent =

                    "Suppression non terminée : " +

                    (error.message || "Erreur inconnue.") +

                    " Tu peux rouvrir cette fenêtre pour réessayer.";

                authorized = false;

                console.error("SVPPRESSIO :", error);

            } finally {

                this.busy = false;

                input.disabled = false;

                cancel.disabled = false;

                input.value = "";

                updateButton();

            }

        };

        dialog.showModal();

        inspect();

    }

};