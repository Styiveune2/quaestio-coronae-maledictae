
/* ==========================================
   MIGRATIO ARCHIVORUM
   Qvaestio Coronae Maledictae
   v0.3.0
   ========================================== */

const WikiMigration = {

    async readFile(path, json = false) {

        const response = await fetch(path);

        if (!response.ok) {
            throw new Error(
                "Fichier inaccessible : " + path
            );
        }

        return json
            ? await response.json()
            : await response.text();
    },

    async prepare() {

        const registry = await this.readFile(
            "data/articles.json",
            true
        );

        const articles = [];

        for (const article of registry) {

            const content = await this.readFile(
                article.path
            );

            const infobox = await this.readFile(
                "data/infoboxes/" + article.id + ".json",
                true
            );

            articles.push({

                slug: article.id,

                title: article.title,

                type: article.type || "libre",

                universe: article.universe || "in-universo",

                content: content,

                infobox: infobox,

                aliases: article.aliases || [],

                categories: article.categories || [],

                visibility: "publica",

                status: "published"

            });

        }

        return articles;
    },

    async preview() {

        const articles = await this.prepare();

        console.table(
            articles.map(article => ({
                slug: article.slug,
                titre: article.title,
                type: article.type,
                caracteres: article.content.length,
                infobox: Boolean(article.infobox),
                categories: article.categories.join(", "),
                visibilite: article.visibility
            }))
        );

        console.log(
            articles.length + " articles prêts à être migrés."
        );

        return articles;
    },

    async run() {

        const profile = await WikiAuth.getProfile();

        if (profile?.role !== "admin") {

            throw new Error(
                "Migration réservée à l'administrateur."
            );

        }

        const articles = await this.prepare();

        const confirmed = window.confirm(
            "Importer " + articles.length +
            " articles publics dans Supabase ?"
        );

        if (!confirmed) return;

        const rows = articles.map(article => ({

            ...article,

            created_by: profile.id,

            updated_by: profile.id

        }));

        const { data, error } = await WikiDB
            .from("articles")
            .insert(rows)
            .select("id, slug, title, visibility, status");

        if (error) {

            console.error("Migration échouée :", error);

            throw error;
        }

        console.table(data);

        console.log(
            "MIGRATIO PERFECTA — " +
            data.length +
            " articles importés."
        );

        return data;
    }

};
