
const WikiInfobox = {

    async fetchJSON(path) {
        const response = await fetch(path);

        if (!response.ok) {
            return null;
        }

        return response.json();
    },

    renderValue(value, articles) {

        if (Array.isArray(value)) {
            return value.map(item =>
                this.renderValue(item, articles)
            ).join("<br>");
        }

        const container = document.createElement("div");

        container.textContent = String(value);

        WikiMarkdown.renderLinks(container, articles);

        return container.innerHTML;
    },

    /* ==========================================
   TABVLA LIBERA
   Sections encyclopédiques personnalisées
   ========================================== */

hasValue(value) {

    if (value === undefined || value === null) {

        return false;
    }

    if (typeof value === "string") {

        return value.trim() !== "";
    }

    if (Array.isArray(value)) {

        return value.some(item =>
            this.hasValue(item)
        );
    }

    return typeof value === "number" ||
           typeof value === "boolean";
},

getSections(data, template) {

    /* Infobox personnalisée */

    if (data.mode === "custom") {

        if (!Array.isArray(data.sections)) {

            return [];
        }

        return data.sections

            .filter(section =>
                section &&
                typeof section.label === "string" &&
                Array.isArray(section.fields)
            )

            .map(section => ({

                title: section.label.trim(),

                fields: section.fields

                    .filter(field =>
                        field &&
                        typeof field.label === "string" &&
                        field.label.trim() !== "" &&
                        this.hasValue(field.value)
                    )

                    .map(field => ({

                        label: field.label.trim(),

                        value: field.value

                    }))
            }))

            .filter(section =>
                section.title !== "" &&
                section.fields.length > 0
            );
    }

    /* Infobox traditionnelle */

    return (template?.sections || [])

        .map(section => ({

            title: section.title,

            fields: Object.entries(
                section.fields || {}
            )

                .filter(([key]) =>
                    this.hasValue(data.fields?.[key])
                )

                .map(([key, label]) => ({

                    label: label,

                    value: data.fields[key]

                }))

        }))

        .filter(section =>
            section.fields.length > 0
        );
},
    async render(article, articles) {

        const container = document.getElementById(
            "article-infobox"
        );

        if (!container) return;

        container.hidden = true;
        container.replaceChildren();

        try {

            const data = article.infobox || {};

if (!Object.keys(data).length) return;

const custom = data.mode === "custom";

let template = null;

if (!custom) {

    template = await this.fetchJSON(
        "templates/" +
        encodeURIComponent(article.type) +
        ".json"
    );

    if (!template) return;
}

const sections = this.getSections(data, template);

            const header = document.createElement("div");

            header.className = "infobox-header";

            const title = document.createElement("h3");

            title.textContent = data.title || article.title;

            header.append(title);

            if (data.subtitle) {

                const subtitle = document.createElement("div");

                subtitle.className = "infobox-subtitle";
                subtitle.textContent = data.subtitle;

                header.append(subtitle);
            }

            container.append(header);

            if (data.image) {

                const figure = document.createElement("figure");

                figure.className = "infobox-image";

                const image = document.createElement("img");

                image.alt = data.title || article.title;

if (
    typeof data.image === "string" &&
    data.image.startsWith("media:")
) {

    const mediaId = data.image.slice(6);

    image.hidden = true;

    WikiMedia.mount(image, mediaId).catch(error => {

        console.warn("Illustration inaccessible :", error.message);

        image.hidden = true;

        figure.hidden = true;
    });

} else {

    image.src = data.image;
}

                figure.append(image);

                if (data.caption) {

                    const caption = document.createElement(
                        "figcaption"
                    );

                    caption.textContent = data.caption;

                    figure.append(caption);
                }

                container.append(figure);
            }

            if (data.offices?.length) {

                this.addSection(container, "Fonctions");

                data.offices.forEach(office => {

                    const block = document.createElement("div");

                    block.className = "infobox-office";

                    block.innerHTML = `
                        <div class="office-title">
                            ${this.renderValue(
                                office.title, articles
                            )}
                        </div>

                        <div class="office-period">
                            ${this.renderValue(
                                office.period || "", articles
                            )}
                        </div>

                        <div class="office-succession">

                            <div>
                                <small>Prédécesseur</small>
                                ${this.renderValue(
                                    office.predecessor || "—",
                                    articles
                                )}
                            </div>

                            <div>
                                <small>Successeur</small>
                                ${this.renderValue(
                                    office.successor || "—",
                                    articles
                                )}
                            </div>

                        </div>
                    `;
/* Champs personnalisés de la fonction */

if (Array.isArray(office.extraFields)) {

    const fields = office.extraFields.filter(field =>

        field &&
        typeof field.label === "string" &&
        field.label.trim() !== "" &&
        this.hasValue(field.value)

    );

    if (fields.length) {

        const table = document.createElement("table");

        table.className =
            "infobox-table infobox-office-extra-table";

        for (const field of fields) {

            const row = document.createElement("tr");

            const heading = document.createElement("th");

            heading.scope = "row";

            heading.textContent = field.label;

            const value = document.createElement("td");

            value.innerHTML = this.renderValue(
                field.value,
                articles
            );

            row.append(heading, value);

            table.append(row);

        }

        block.append(table);

    }

}
                    container.append(block);
                });
            }

            /* ==========================================
   AFFICHAGE DES SECTIONS
   ========================================== */

for (const section of sections) {

    this.addSection(
        container,
        section.title
    );

    const table = document.createElement("table");

    table.className = "infobox-table";

    for (const field of section.fields) {

        const row = document.createElement("tr");

        const heading = document.createElement("th");

        heading.textContent = field.label;

        heading.scope = "row";

        const value = document.createElement("td");

        value.innerHTML = this.renderValue(
    field.value,
    articles
);

const containsMedia = value.querySelector(
    "[data-wiki-media]"
);

if (containsMedia) {

    value.colSpan = 2;

    value.classList.add("infobox-media-cell");

    const label = document.createElement("div");

    label.className = "infobox-media-label";
    label.textContent = field.label;

    value.prepend(label);

    row.append(value);

} else {

    row.append(heading, value);

}

table.append(row);
    }

       container.append(table);
}

        container.hidden = false;
        WikiMedia.hydrate(container);

        } catch (error) {

            console.warn("Infobox indisponible :", error);

            container.hidden = true;
        }
    },

    addSection(container, title) {

        const heading = document.createElement("div");

        heading.className = "infobox-section";
        heading.textContent = title;

        container.append(heading);
    }
};
