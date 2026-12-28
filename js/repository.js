
/* ==========================================
   NEXUS ARCHIVORUM
   Qvaestio Coronae Maledictae
   v0.3.0
   ========================================== */

const WikiRepository = {

    async getArticles() {

        const articles = [];
        const pageSize = 100;
        let offset = 0;

        while (true) {

            const { data, error } = await WikiDB
                .from("articles")
                .select("*")
                .order("slug")
                .range(offset, offset + pageSize - 1);

            if (error) throw error;

            articles.push(...data);

            if (data.length < pageSize) break;

            offset += pageSize;
        }

        return articles.map(row => this.normalize(row));
    },

    normalize(row) {

        return {

            id: row.slug,

            dbId: row.id,

            slug: row.slug,

            title: row.title,

            type: row.type,

            universe: row.universe,

            content: row.content,

            infobox: row.infobox || {},

            aliases: row.aliases || [],

            categories: row.categories || [],

            visibility: row.visibility,

            status: row.status,

            createdBy: row.created_by,

            updatedBy: row.updated_by,

            createdAt: row.created_at,

            updatedAt: row.updated_at

        };
    },

    async getArticle(slug) {

        const { data, error } = await WikiDB
            .from("articles")
            .select("*")
            .eq("slug", slug)
            .maybeSingle();

        if (error) throw error;

        return data ? this.normalize(data) : null;
    }

};
