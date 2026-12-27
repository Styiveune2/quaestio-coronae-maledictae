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

            return media;

        } catch (error) {

            if (this.images.get(img) === request) {

                this.release(img);
            }

            throw error;
        }
    },

    release(img) {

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