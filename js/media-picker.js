/* ==================================
   MEDIATHECA
   Sélecteur de médias
   ================================== */

window.WikiMediaPicker = {

    open(onSelect) {

        if (document.getElementById("wiki-media-picker")) {
            return;
        }

        const dialog = document.createElement("dialog");

        dialog.id = "wiki-media-picker";

        dialog.innerHTML = `
            <h2>MEDIATHECA</h2>

            <input type="search"
                   id="picker-search"
                   placeholder="Rechercher une illustration...">

            <p id="picker-status" role="status">
                Chargement...
            </p>

            <div id="picker-grid"></div>

            <div class="picker-pagination">

                <button type="button" id="picker-prev">
                    ← Précédent
                </button>

                <button type="button" id="picker-next">
                    Suivant →
                </button>

            </div>

            <button type="button" id="picker-close">
                Annuler
            </button>
        `;

        document.body.appendChild(dialog);

        const search = dialog.querySelector("#picker-search");

        const grid = dialog.querySelector("#picker-grid");

        const status = dialog.querySelector("#picker-status");

        const prev = dialog.querySelector("#picker-prev");

        const next = dialog.querySelector("#picker-next");

        const pageSize = 8;

        let page = 0;
        let generation = 0;
        let timer = null;

        function clear() {

            generation++;

            grid.querySelectorAll("img").forEach(img => {

                WikiMedia.release(img);
            });

            grid.replaceChildren();
        }

        async function load() {

            clear();

            const currentGeneration = generation;

            status.textContent = "Chargement...";

            prev.disabled = true;
            next.disabled = true;

            try {

                let query = WikiDB
                    .from("media_assets")
                    .select("id, title, visibility", {
                        count: "exact"
                    })
                    .order("created_at", {
                        ascending: false
                    })
                    .order("id");

                if (search.value.trim()) {

                    query = query.ilike(
                        "title",
                        `%${search.value.trim()}%`
                    );
                }

                const start = page * pageSize;

                const { data, error, count } =
                    await query.range(
                        start,
                        start + pageSize - 1
                    );

                if (
                    currentGeneration !== generation ||
                    !dialog.open
                ) {
                    return;
                }

                if (error) {
                    throw error;
                }

                const total = count ?? data.length;

                status.textContent = `${total} média(s)`;

                prev.disabled = page === 0;

                next.disabled =
                    start + pageSize >= total;

                for (const media of data) {

                    const card = document.createElement("button");

                    card.type = "button";
                    card.className = "picker-card";

                    const image = document.createElement("img");

                    image.hidden = true;

                    const title = document.createElement("strong");

                    title.textContent = media.title;

                    const badge = document.createElement("span");

                    badge.className = "picker-visibility";

                    badge.textContent =
                        media.visibility.toUpperCase();

                    card.append(image, title, badge);

                    card.disabled = true;

                    grid.appendChild(card);

                    WikiMedia.mount(image, media.id)
                        .then(result => {

                            if (result && dialog.open) {

                                card.disabled = false;
                            }
                        })
                        .catch(() => {

                            badge.textContent =
                                "Image indisponible";
                        });

                    card.addEventListener("click", () => {

                        const value = `media:${media.id}`;

                        dialog.close();

                        onSelect(value, media);
                    });
                }

            } catch (error) {

                if (currentGeneration === generation) {

                    status.textContent =
                        "Impossible de charger les médias.";

                    console.error(error);
                }
            }
        }

        search.addEventListener("input", () => {

            clearTimeout(timer);

            timer = setTimeout(() => {

                page = 0;

                load();

            }, 300);
        });

        prev.onclick = () => {

            if (page > 0) {

                page--;

                load();
            }
        };

        next.onclick = () => {

            page++;

            load();
        };

        dialog.querySelector("#picker-close").onclick = () => {

            dialog.close();
        };

        const { data: authListener } =
            WikiDB.auth.onAuthStateChange(event => {

                if (event === "SIGNED_OUT" && dialog.open) {

                    dialog.close();
                }
            });

        dialog.addEventListener("close", () => {

            clearTimeout(timer);

            clear();

            authListener.subscription.unsubscribe();

            dialog.remove();
        });

        dialog.showModal();

        load();
    }
};
/* ==================================
   ILLUSTRATION DE L'INFOBOX
   ================================== */

WikiMediaPicker.refreshInfobox = async function () {

    const field = document.getElementById("infobox-image");

    const img = document.getElementById("infobox-image-preview");

    const status = document.getElementById("infobox-image-status");

    if (!field || !img || !status) {
        return;
    }

    WikiMedia.release(img);

    const value = field.value.trim();

    status.textContent = "";

    if (!value) {
        return;
    }

    if (value.startsWith("media:")) {

        status.textContent = "Chargement de l'illustration...";

        try {

            const media = await WikiMedia.mount(
                img,
                value.slice(6)
            );

            if (media && field.value.trim() === value) {

                status.textContent =
                    media.title + " — " +
                    media.visibility.toUpperCase();
            }

        } catch (error) {

            if (field.value.trim() === value) {

                status.textContent = "Illustration inaccessible.";
            }
        }

    } else {

        try {

            const url = new URL(value, window.location.href);

            if (!["http:", "https:"].includes(url.protocol)) {

                throw new Error("URL invalide");
            }

            img.src = url.href;

            img.hidden = false;

            status.textContent = "Illustration externe";

        } catch (error) {

            status.textContent = "Adresse d'image invalide.";
        }
    }
};

document.addEventListener("DOMContentLoaded", () => {

    const field = document.getElementById("infobox-image");

    const pick = document.getElementById("infobox-pick-image");

    const remove = document.getElementById("infobox-remove-image");

    if (!field || !pick || !remove) {
        return;
    }

    pick.addEventListener("click", () => {

        WikiMediaPicker.open((value, media) => {

            field.value = value;

            field.dispatchEvent(
                new Event("input", { bubbles: true })
            );

            WikiMediaPicker.refreshInfobox();

        });
    });

    remove.addEventListener("click", () => {

        field.value = "";

        field.dispatchEvent(
            new Event("input", { bubbles: true })
        );

        WikiMediaPicker.refreshInfobox();
    });

    field.addEventListener("change", () => {

        WikiMediaPicker.refreshInfobox();
    });

});