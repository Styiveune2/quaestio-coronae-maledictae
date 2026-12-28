/* ==========================================
   PINACOTHECA
   Compositeur de galeries
   ========================================== */

window.WikiGalleryEditor = {

    validId:
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,

    encodeCaption(value) {

        return encodeURIComponent(value)
            .replace(/[!'()*_~]/g, char => {

                return "%" +
                    char.charCodeAt(0)
                        .toString(16)
                        .toUpperCase();

            });

    },

    serialize(items) {

        if (items.length < 2 || items.length > 20) {

            throw new Error(
                "Une galerie doit contenir de 2 à 20 images."
            );

        }

        const values = [];

        for (const item of items) {

            if (!this.validId.test(item.id)) {

                throw new Error("Identifiant invalide.");

            }

            values.push(
                item.id,
                this.encodeCaption(item.caption || "")
            );

        }

        return "[[Gallery:" + values.join("|") + "]]";

    },

    parse(source) {

        const match = source.trim().match(
            /^\[\[Gallery:([^\[\]]+)\]\]$/i
        );

        if (!match) return null;

        const values = match[1].split("|");

        if (
            values.length < 4 ||
            values.length > 40 ||
            values.length % 2 !== 0
        ) return null;

        const items = [];

        try {

            for (let i = 0; i < values.length; i += 2) {

                if (!this.validId.test(values[i])) {

                    return null;

                }

                items.push({

                    id: values[i],

                    caption:
                        decodeURIComponent(values[i + 1])

                });

            }

        } catch {

            return null;

        }

        return items;

    },

    /* ======================================
       INTERFACE DE COMPOSITION
       ====================================== */

    open(onConfirm, initial = []) {

        const dialog = document.createElement("dialog");

        dialog.className =
            "media-layout-dialog gallery-editor-dialog";

        dialog.setAttribute(
            "aria-label",
            "Composer une galerie"
        );

        dialog.innerHTML = `

            <h2>PINACOTHECA</h2>

            <p>Compose ta galerie d'illustrations.</p>

            <div class="gallery-editor-list"></div>

            <p class="gallery-editor-counter"></p>

            <button type="button" class="gallery-add">
                + Ajouter une illustration
            </button>

            <div class="gallery-editor-footer">

                <button type="button" class="gallery-confirm">
                    VALIDER LA GALERIE
                </button>

                <button type="button" class="gallery-cancel">
                    Annuler
                </button>

            </div>

        `;

        document.body.appendChild(dialog);

        const list = dialog.querySelector(
            ".gallery-editor-list"
        );

        const counter = dialog.querySelector(
            ".gallery-editor-counter"
        );

        const addButton = dialog.querySelector(
            ".gallery-add"
        );

        const confirmButton = dialog.querySelector(
            ".gallery-confirm"
        );

        const update = () => {

            const count = list.children.length;

            counter.textContent =
                count + " / 20 illustrations";

            addButton.disabled = count >= 20;

            confirmButton.disabled = count < 2;

            [...list.children].forEach((row, index) => {

                row.querySelector(".gallery-up")
                    .disabled = index === 0;

                row.querySelector(".gallery-down")
                    .disabled = index === count - 1;

            });

        };

        /* Ajouter une ligne */

        const addRow = (id, caption = "") => {

            if (
                !this.validId.test(id) ||
                list.children.length >= 20
            ) return;

            const row = document.createElement("div");

            row.className = "gallery-editor-row";

            row.dataset.mediaId = id;

            row.innerHTML = `

                <img class="gallery-editor-thumbnail"
                     alt=""
                     hidden>

                <div class="gallery-editor-details">

                    <label>
                        Légende
                        <input type="text"
                               class="gallery-editor-caption"
                               maxlength="300">
                    </label>

                    <div class="gallery-editor-controls">

                        <button type="button"
                                class="gallery-up"
                                aria-label="Monter">
                            ↑
                        </button>

                        <button type="button"
                                class="gallery-down"
                                aria-label="Descendre">
                            ↓
                        </button>

                        <button type="button"
                                class="gallery-remove">
                            Retirer
                        </button>

                    </div>

                </div>

            `;

            const img = row.querySelector("img");

            row.querySelector("input").value = caption;

            list.appendChild(row);

            WikiMedia.mount(img, id)
                .catch(error => {

                    console.error(
                        "Miniature inaccessible :",
                        error
                    );

                });

            /* Monter */

            row.querySelector(".gallery-up").onclick = () => {

                const previous =
                    row.previousElementSibling;

                if (previous) {

                    list.insertBefore(row, previous);

                    update();

                }

            };

            /* Descendre */

            row.querySelector(".gallery-down").onclick = () => {

                const next =
                    row.nextElementSibling;

                if (next) {

                    list.insertBefore(next, row);

                    update();

                }

            };

            /* Retirer */

            row.querySelector(".gallery-remove").onclick = () => {

                WikiMedia.release(img);

                row.remove();

                update();

            };

            update();

        };

        /* Sélection dans Mediatheca */

        addButton.onclick = () => {

            WikiMediaPicker.open((value, media) => {

                if (!dialog.open) return;

                addRow(
                    value.slice(6),
                    media.title || ""
                );

            });

        };

        /* Validation */

        confirmButton.onclick = () => {

            const items = [...list.children].map(row => ({

                id: row.dataset.mediaId,

                caption:
                    row.querySelector("input").value.trim()

            }));

            try {

                const syntax = this.serialize(items);

                dialog.close();

                onConfirm(syntax, items);

            } catch (error) {

                alert(error.message);

            }

        };

        /* Annulation */

        dialog.querySelector(".gallery-cancel")
            .onclick = () => dialog.close();

        /* Nettoyage */

        dialog.addEventListener("close", () => {

            list.querySelectorAll("img")
                .forEach(img => {

                    WikiMedia.release(img);

                });

            dialog.remove();

        });

        dialog.showModal();

        initial.forEach(item => {

            addRow(item.id, item.caption);

        });

        update();

    }

};