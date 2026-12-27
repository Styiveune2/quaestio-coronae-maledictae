/* ==================================
   MEDIATHECA
   Importatio
   ================================== */

document.addEventListener("DOMContentLoaded", async () => {

    const panel = document.getElementById("media-panel");
    const access = document.getElementById("access-status");
    const form = document.getElementById("media-form");

    const fileInput = document.getElementById("media-file");
    const fileInfo = document.getElementById("file-info");
    const preview = document.getElementById("media-preview");

    const submit = document.getElementById("media-submit");
    const status = document.getElementById("media-status");

    const formats = {
        "image/png": "png",
        "image/jpeg": "jpg",
        "image/webp": "webp"
    };

    const maxSize = 10 * 1024 * 1024;

    let previewURL = null;

    function message(text, type = "") {

        status.textContent = text;
        status.className = type;
    }

    /* Vérification des autorisations */

    async function getAdministrator() {

        const { data, error } = await WikiDB.auth.getUser();

        if (error || !data?.user) {
            return null;
        }

        const profile = await WikiDB
            .from("profiles")
            .select("id, role")
            .eq("id", data.user.id)
            .single();

        if (profile.error || profile.data?.role !== "admin") {
            return null;
        }

        return profile.data;
    }

    try {

        const administrator = await getAdministrator();

        if (!administrator) {

            access.textContent =
                "ACCESSVS NEGATVS — Espace réservé à l'administration.";

            return;
        }

        access.hidden = true;
        panel.hidden = false;
        WikiInventory.init();

    } catch (error) {

        access.textContent =
            "Impossible de vérifier les autorisations.";

        console.error(error);
        return;
    }

    /* Prévisualisation */

    function clearPreview() {

        if (previewURL) {

            URL.revokeObjectURL(previewURL);
            previewURL = null;
        }

        preview.removeAttribute("src");
        preview.hidden = true;
    }

    function validateFile(file) {

        if (!file) {
            throw new Error("Sélectionne une image.");
        }

        if (!formats[file.type]) {
            throw new Error("Format de fichier non autorisé.");
        }

        if (file.size === 0 || file.size > maxSize) {
            throw new Error("Taille de fichier non autorisée.");
        }
    }

    fileInput.addEventListener("change", () => {

        clearPreview();
        message("");

        const file = fileInput.files[0];

        if (!file) {
            fileInfo.textContent = "Sélectionner une image";
            return;
        }

        try {

            validateFile(file);

            previewURL = URL.createObjectURL(file);

            preview.src = previewURL;
            preview.hidden = false;

            fileInfo.textContent = file.name;

            const title = document.getElementById("media-title");

            if (!title.value.trim()) {

                title.value = file.name.replace(/\.[^.]+$/, "");
            }

        } catch (error) {

            fileInput.value = "";
            fileInfo.textContent = "Sélectionner une image";

            message(error.message, "error");
        }
    });

    /* Importation */

    form.addEventListener("submit", async (event) => {

        event.preventDefault();

        submit.disabled = true;
        submit.textContent = "IMPORTATIO IN PROGRESSV...";

        let uploadedPath = null;

        try {

            const administrator = await getAdministrator();

            if (!administrator) {
                throw new Error("ACCESSVS NEGATVS");
            }

            const file = fileInput.files[0];

            validateFile(file);

            const title = document
                .getElementById("media-title")
                .value.trim();

            const description = document
                .getElementById("media-description")
                .value.trim();

            const altText = document
                .getElementById("media-alt")
                .value.trim();

            if (!title) {
                throw new Error("Le titre est obligatoire.");
            }

            const id = crypto.randomUUID();

            const path = `${id}.${formats[file.type]}`;

            /* Envoi du fichier physique */

            message("Transfert du fichier...");

            const upload = await WikiDB.storage
                .from("wiki-media")
                .upload(path, file, {
                    contentType: file.type,
                    cacheControl: "0",
                    upsert: false
                });

            if (upload.error) {
                throw upload.error;
            }

            uploadedPath = path;

            /* Enregistrement dans le registre */

            message("Enregistrement dans la médiathèque...");

            const record = await WikiDB
                .from("media_assets")
                .insert({
                    id: id,
                    title: title,
                    description: description || null,
                    alt_text: altText || null,
                    storage_path: path,
                    mime_type: file.type,
                    file_size: file.size,
                    visibility: "secreta",
                    created_by: administrator.id
                })
                .select("id")
                .single();

            if (record.error) {
                throw record.error;
            }

            form.reset();

            clearPreview();

            fileInfo.textContent =
                "PNG · JPEG · WEBP — 10 Mo maximum";

            message(
                "IMPORTATIO PERFECTA — Média enregistré avec succès.",
                "success"
            );

            console.log("Média enregistré :", record.data.id);
            WikiInventory.reload();

        } catch (error) {

            console.error(error);

            if (uploadedPath) {

                message(
                    "Le fichier a été transféré, mais son inscription " +
                    "dans le registre n'a pas été confirmée. " +
                    "Chemin : " + uploadedPath,
                    "error"
                );

            } else {

                message(
                    error.message || "Échec de l'importation.",
                    "error"
                );
            }

        } finally {

            submit.disabled = false;
            submit.textContent = "IMPORTER LE MÉDIA";
        }
    });

    window.addEventListener("pagehide", clearPreview);

});