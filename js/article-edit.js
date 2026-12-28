/* ==================================
   EDITIO
   Accès à la modification des articles
   ================================== */

document.addEventListener("DOMContentLoaded", async () => {

    const link = document.getElementById(
        "article-edit-link"
    );

    if (!link) return;

    WikiDB.auth.onAuthStateChange(event => {

        if (event === "SIGNED_OUT") {

            link.hidden = true;
        }
    });

    try {

        const profile = await WikiAuth.getProfile();

        if (profile?.role !== "admin") {
            return;
        }

        const params = new URLSearchParams(
            window.location.search
        );

        const slug = params.get("id");

        if (!slug) {
            return;
        }

        const { data, error } = await WikiDB
            .from("articles")
            .select("id")
            .eq("slug", slug)
            .maybeSingle();

        if (error || !data) {
            return;
        }

        link.href =
            "editor.html?id=" +
            encodeURIComponent(data.id);

        link.hidden = false;

    } catch (error) {

        console.error(error);
    }

});