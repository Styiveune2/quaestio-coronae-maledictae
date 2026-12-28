/* ==================================
   MEDIATHECA
   Moteur d'affichage des médias
   ================================== */

window.WikiMedia = {

    images: new Map(),

    generation: 0,

    async get(id) {

        const { data: media, error } = await WikiDB
            .from("media_assets")
            .select("*")
            .eq("id", id)
            .maybeSingle();

        if (error) {
            throw error;
        }

        if (!media) {
            throw new Error("Média inaccessible ou introuvable.");
        }

        const download = await WikiDB.storage
            .from("wiki-media")
            .download(media.storage_path);

        if (download.error) {
            throw download.error;
        }

        return {
            media: media,
            blob: download.data
        };
    },

    async mount(img, id) {

        this.release(img);

        const generation = this.generation;

        const request = {
            url: null
        };

        this.images.set(img, request);

        try {

            const { media, blob } = await this.get(id);

            if (
                generation !== this.generation ||
                this.images.get(img) !== request
            ) {
                return null;
            }

            const url = URL.createObjectURL(blob);

            request.url = url;

            img.src = url;

            img.alt = media.alt_text || media.title;

            img.hidden = false;

            window.WikiLumen?.prepare(img);

            return media;

        } catch (error) {

            if (this.images.get(img) === request) {

                this.release(img);
            }

            throw error;
        }
    },

    release(img) {

        window.WikiLumen?.sourceReleased(img);
        const entry = this.images.get(img);

        if (entry?.url) {

            URL.revokeObjectURL(entry.url);
        }

        this.images.delete(img);

        img.removeAttribute("src");

        img.hidden = true;
    },

    clear() {

        this.generation++;

        for (const img of this.images.keys()) {

            this.release(img);
        }
    }
};

/* Nettoyage des images lors de la déconnexion */

WikiDB.auth.onAuthStateChange(event => {

    if (event === "SIGNED_OUT") {

        WikiMedia.clear();
    }
});

window.addEventListener("pagehide", () => {

    WikiMedia.clear();
});
/* ==================================
   ILLUSTRATIONS DANS LES ARTICLES
   ================================== */

WikiMedia.hydrate = function (root = document) {

    /* Libérer les images retirées de la page */

    for (const img of this.images.keys()) {

        if (!img.isConnected) {

            this.release(img);
        }
    }

    root.querySelectorAll("[data-wiki-media]")
        .forEach(async container => {

            if (container.dataset.loaded === "true") {
                return;
            }

            container.dataset.loaded = "true";

            const id = container.dataset.wikiMedia;

            const captionText =
                container.dataset.caption || "";

            const img = document.createElement("img");

            img.hidden = true;

            const caption = document.createElement("span");

            caption.className = "wiki-media-caption";

            container.replaceChildren(img);

            try {

                const media = await this.mount(img, id);

                if (!media || !container.isConnected) {

                    this.release(img);

                    return;
                }

                caption.textContent = captionText;

                if (captionText) {

                    container.appendChild(caption);
                }

            } catch (error) {

                container.hidden = true;
            }
        });
};